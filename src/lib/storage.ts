import crypto from "crypto";
import fs from "fs";
import path from "path";
import { eq } from "drizzle-orm";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
} from "@aws-sdk/client-s3";
import { getDb } from "@/db";
import { integrationSecrets, mediaAssets } from "@/db/schema";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/crypto";

export interface R2Credentials {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

const R2_SECRET_KEY = "r2_credentials";

export async function getR2Credentials(): Promise<R2Credentials | null> {
  try {
    const db = getDb();
    const row = db
      .select()
      .from(integrationSecrets)
      .where(eq(integrationSecrets.key, R2_SECRET_KEY))
      .get();

    if (row) {
      const decrypted = decryptSecret(row.encryptedValue);
      const parsed = JSON.parse(decrypted) as Partial<R2Credentials>;
      if (
        parsed.accountId &&
        parsed.accessKeyId &&
        parsed.secretAccessKey &&
        parsed.bucketName &&
        parsed.publicUrl
      ) {
        return {
          accountId: parsed.accountId.trim(),
          accessKeyId: parsed.accessKeyId.trim(),
          secretAccessKey: parsed.secretAccessKey.trim(),
          bucketName: parsed.bucketName.trim(),
          publicUrl: parsed.publicUrl.trim().replace(/\/+$/, ""),
        };
      }
    }
  } catch {
    // Fallback to environment variables
  }

  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName = process.env.R2_BUCKET_NAME?.trim();
  const publicUrl = process.env.R2_PUBLIC_URL?.trim()?.replace(/\/+$/, "");

  if (accountId && accessKeyId && secretAccessKey && bucketName && publicUrl) {
    return {
      accountId,
      accessKeyId,
      secretAccessKey,
      bucketName,
      publicUrl,
    };
  }

  return null;
}

export async function getMaskedR2Status() {
  const creds = await getR2Credentials();
  if (!creds) {
    return {
      configured: false,
      provider: "local" as const,
      accountId: "",
      accessKeyId: "",
      secretAccessKey: "",
      bucketName: "",
      publicUrl: "",
    };
  }

  return {
    configured: true,
    provider: "r2" as const,
    accountId: maskSecret(creds.accountId),
    accessKeyId: maskSecret(creds.accessKeyId),
    secretAccessKey: maskSecret(creds.secretAccessKey),
    bucketName: creds.bucketName,
    publicUrl: creds.publicUrl,
  };
}

export async function saveR2Credentials(input: R2Credentials): Promise<void> {
  const db = getDb();
  const existing = await getR2Credentials();
  const merged: R2Credentials = {
    accountId: input.accountId.includes("•") && existing ? existing.accountId : input.accountId.trim(),
    accessKeyId: input.accessKeyId.includes("•") && existing ? existing.accessKeyId : input.accessKeyId.trim(),
    secretAccessKey: input.secretAccessKey.includes("•") && existing ? existing.secretAccessKey : input.secretAccessKey.trim(),
    bucketName: input.bucketName.trim(),
    publicUrl: input.publicUrl.trim().replace(/\/+$/, ""),
  };

  const encryptedValue = encryptSecret(JSON.stringify(merged));
  const now = new Date();

  db.insert(integrationSecrets)
    .values({
      key: R2_SECRET_KEY,
      encryptedValue,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: integrationSecrets.key,
      set: { encryptedValue, updatedAt: now },
    })
    .run();
}

export async function clearR2Credentials(): Promise<void> {
  const db = getDb();
  db.delete(integrationSecrets)
    .where(eq(integrationSecrets.key, R2_SECRET_KEY))
    .run();
}

function createR2Client(creds: R2Credentials): S3Client {
  return new S3Client({
    region: "auto",
    endpoint: `https://${creds.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: creds.accessKeyId,
      secretAccessKey: creds.secretAccessKey,
    },
  });
}

export async function testR2Connection(): Promise<{
  ok: boolean;
  message: string;
}> {
  const creds = await getR2Credentials();
  if (!creds) {
    return {
      ok: false,
      message: "R2 credentials are not configured yet. Using local fallback storage.",
    };
  }

  try {
    const client = createR2Client(creds);
    await client.send(new HeadBucketCommand({ Bucket: creds.bucketName }));
    return {
      ok: true,
      message: `Connected cleanly to Cloudflare R2 bucket "${creds.bucketName}".`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown R2 connection error";
    return {
      ok: false,
      message: `R2 connection check failed: ${msg}`,
    };
  }
}

function sanitizeFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase().replace(/[^a-z0-9.]/g, "");
  const base = path
    .basename(filename, path.extname(filename))
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${base || "asset"}-${crypto.randomBytes(4).toString("hex")}${ext || ".bin"}`;
}

export async function uploadAsset(params: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  folder?: string;
}): Promise<{
  id: string;
  key: string;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  provider: "r2" | "local";
}> {
  const safeName = sanitizeFilename(params.filename);
  const folder = (params.folder || "uploads").replace(/[^a-z0-9-_/]/gi, "");
  const key = `${folder}/${safeName}`;
  const creds = await getR2Credentials();
  let url = `/api/uploads/${key}`;
  let provider: "r2" | "local" = "local";

  if (creds) {
    const client = createR2Client(creds);
    await client.send(
      new PutObjectCommand({
        Bucket: creds.bucketName,
        Key: key,
        Body: params.buffer,
        ContentType: params.mimeType,
      })
    );
    url = `${creds.publicUrl}/${key}`;
    provider = "r2";
  } else {
    const uploadRoot = path.resolve(process.cwd(), "data", "uploads");
    const destPath = path.resolve(uploadRoot, key);
    if (!destPath.startsWith(uploadRoot)) {
      throw new Error("Invalid upload destination path");
    }
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, params.buffer);
  }

  const id = crypto.randomUUID();
  const db = getDb();
  db.insert(mediaAssets)
    .values({
      id,
      key,
      url,
      filename: params.filename,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
      provider,
      createdAt: new Date(),
    })
    .run();

  return {
    id,
    key,
    url,
    filename: params.filename,
    mimeType: params.mimeType,
    sizeBytes: params.buffer.length,
    provider,
  };
}

export async function deleteAsset(id: string): Promise<boolean> {
  const db = getDb();
  const asset = db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, id))
    .get();

  if (!asset) return false;

  if (asset.provider === "r2") {
    const creds = await getR2Credentials();
    if (creds) {
      try {
        const client = createR2Client(creds);
        await client.send(
          new DeleteObjectCommand({
            Bucket: creds.bucketName,
            Key: asset.key,
          })
        );
      } catch {
        // Proceed with DB removal even if object already gone
      }
    }
  } else {
    const uploadRoot = path.resolve(process.cwd(), "data", "uploads");
    const targetPath = path.resolve(uploadRoot, asset.key);
    if (targetPath.startsWith(uploadRoot) && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
  }

  db.delete(mediaAssets).where(eq(mediaAssets.id, id)).run();
  return true;
}
