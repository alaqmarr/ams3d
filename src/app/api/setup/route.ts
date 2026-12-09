import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { seedStarterCatalog } from "@/db/seed";
import { hasAnyAdmin } from "@/lib/auth-guard";
import { hashPassword } from "@/lib/crypto";
import { saveFullSiteConfig } from "@/lib/settings";
import { saveR2Credentials } from "@/lib/storage";

const setupSchema = z.object({
  adminName: z.string().trim().min(2).max(80),
  adminEmail: z.string().trim().email().max(120),
  adminPassword: z.string().min(8).max(128),
  businessName: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().max(180).optional(),
  contactEmail: z.string().trim().email().optional().or(z.literal("")),
  contactPhone: z.string().trim().max(40).optional(),
  whatsappNumber: z.string().trim().max(30).optional(),
  addressLine: z.string().trim().max(200).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  pincode: z.string().trim().max(12).optional(),
  logoUrl: z.string().trim().max(500).optional(),
  seedCatalog: z.boolean().default(true),
  r2: z
    .object({
      accountId: z.string().trim(),
      accessKeyId: z.string().trim(),
      secretAccessKey: z.string().trim(),
      bucketName: z.string().trim(),
      publicUrl: z.string().trim().url(),
    })
    .optional(),
});

export async function GET() {
  return NextResponse.json({ initialized: hasAnyAdmin() });
}

export async function POST(req: Request) {
  if (hasAnyAdmin()) {
    return NextResponse.json(
      { error: "Setup is already complete. Sign in at /admin/login." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = setupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check all required setup fields.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const db = getDb();
  const now = new Date();

  db.insert(users)
    .values({
      id: crypto.randomUUID(),
      name: data.adminName,
      email: data.adminEmail.toLowerCase(),
      passwordHash: hashPassword(data.adminPassword),
      role: "super_admin",
      createdAt: now,
    })
    .run();

  await saveFullSiteConfig({
    brand: {
      businessName: data.businessName || "AMS 3D Printing",
      tagline: data.tagline || "Ideas to reality, layer by layer",
      developedBy: "RapidShift Labs",
      logoUrl: data.logoUrl || "/brand/ams3d-logo-light.jpg",
      logoDarkUrl: "/brand/ams3d-logo-dark.jpg",
      faviconUrl: "/brand/ams3d-logo-dark.jpg",
      currencySymbol: "₹",
      currencyCode: "INR",
    },
    contact: {
      email: data.contactEmail || data.adminEmail.toLowerCase(),
      phone: data.contactPhone || "+91 00000 00000",
      whatsappNumber: data.whatsappNumber || "",
      addressLine: data.addressLine || "Studio 14, Makers Industrial Estate",
      city: data.city || "Bengaluru",
      state: data.state || "Karnataka",
      pincode: data.pincode || "560001",
      country: "India",
      studioLat: 12.9716,
      studioLng: 77.5946,
      hoursWeekday: "Mon – Sat: 9:30 AM – 7:00 PM",
      hoursWeekend: "Sunday: Custom Print Queue Only",
      gstNumber: "",
      instagramUrl: "https://instagram.com/ams3d.in",
      instagramHandles: ["ams3d.in", "ams3d.store", "ams3d.shop"],
      youtubeUrl: "",
    },
  });

  if (
    data.r2 &&
    data.r2.accountId &&
    data.r2.accessKeyId &&
    data.r2.secretAccessKey &&
    data.r2.bucketName &&
    data.r2.publicUrl
  ) {
    await saveR2Credentials(data.r2);
  }

  let seeded = null;
  if (data.seedCatalog) {
    seeded = await seedStarterCatalog();
  }

  return NextResponse.json(
    {
      ok: true,
      message: "AMS 3D Printing workspace initialized.",
      seeded,
    },
    { status: 201 }
  );
}
