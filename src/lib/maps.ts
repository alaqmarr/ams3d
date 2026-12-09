import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { integrationSecrets } from "@/db/schema";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/crypto";

const MAPS_SECRET_KEY = "carto_api_key";

export async function getCartoApiKey(): Promise<string> {
  try {
    const db = getDb();
    const row = db
      .select()
      .from(integrationSecrets)
      .where(eq(integrationSecrets.key, MAPS_SECRET_KEY))
      .get();

    if (row?.encryptedValue) {
      const decrypted = decryptSecret(row.encryptedValue).trim();
      if (decrypted) return decrypted;
    }
  } catch {
    // Fallback to environment variable
  }

  return (process.env.CARTO_API_KEY || "").trim();
}

export async function getMaskedMapsStatus(): Promise<{
  configured: boolean;
  maskedKey: string;
}> {
  const key = await getCartoApiKey();
  if (!key) {
    return { configured: false, maskedKey: "" };
  }
  return { configured: true, maskedKey: maskSecret(key) };
}

export async function saveCartoApiKey(apiKey: string): Promise<void> {
  const trimmed = apiKey.trim();
  const existing = await getCartoApiKey();
  const finalKey =
    trimmed.includes("•") && existing ? existing : trimmed;

  const db = getDb();
  if (!finalKey) {
    db.delete(integrationSecrets)
      .where(eq(integrationSecrets.key, MAPS_SECRET_KEY))
      .run();
    return;
  }

  const encryptedValue = encryptSecret(finalKey);
  const now = new Date();
  db.insert(integrationSecrets)
    .values({
      key: MAPS_SECRET_KEY,
      encryptedValue,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: integrationSecrets.key,
      set: { encryptedValue, updatedAt: now },
    })
    .run();
}

export async function testCartoKey(): Promise<{ ok: boolean; message: string }> {
  const key = await getCartoApiKey();
  if (!key) {
    return {
      ok: false,
      message: "No CARTO Basemaps API key configured.",
    };
  }

  try {
    const url = `https://a.basemaps.cartocdn.com/rastertiles/voyager/15/23447/15165.png?key=${encodeURIComponent(
      key
    )}`;
    const res = await fetch(url);
    if (!res.ok) {
      return {
        ok: false,
        message: `CARTO tile endpoint returned HTTP ${res.status}.`,
      };
    }
    return {
      ok: true,
      message: "CARTO Basemaps tile endpoint authenticated (HTTP 200).",
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Map tile test failed.",
    };
  }
}
