import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth-guard";
import { getSiteConfig, saveFullSiteConfig } from "@/lib/settings";

const processStepSchema = z.object({
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(300),
});

const faqSchema = z.object({
  question: z.string().trim().min(1).max(200),
  answer: z.string().trim().min(1).max(1000),
});

const settingsSchema = z.object({
  brand: z
    .object({
      businessName: z.string().trim().min(1).max(120).optional(),
      tagline: z.string().trim().max(200).optional(),
      developedBy: z.string().trim().max(120).optional(),
      logoUrl: z.string().trim().max(500).optional(),
      logoDarkUrl: z.string().trim().max(500).optional(),
      faviconUrl: z.string().trim().max(500).optional(),
      currencySymbol: z.string().trim().min(1).max(8).optional(),
      currencyCode: z.string().trim().min(2).max(8).optional(),
    })
    .optional(),
  contact: z
    .object({
      email: z.string().trim().max(120).optional(),
      phone: z.string().trim().max(40).optional(),
      whatsappNumber: z.string().trim().max(30).optional(),
      addressLine: z.string().trim().max(240).optional(),
      city: z.string().trim().max(80).optional(),
      state: z.string().trim().max(80).optional(),
      pincode: z.string().trim().max(16).optional(),
      country: z.string().trim().max(80).optional(),
      studioLat: z.number().min(-90).max(90).optional(),
      studioLng: z.number().min(-180).max(180).optional(),
      hoursWeekday: z.string().trim().max(120).optional(),
      hoursWeekend: z.string().trim().max(120).optional(),
      gstNumber: z.string().trim().max(40).optional(),
      instagramUrl: z.string().trim().max(240).optional(),
      instagramHandles: z.array(z.string().trim().min(1).max(80)).optional(),
      youtubeUrl: z.string().trim().max(240).optional(),
    })
    .optional(),
  theme: z
    .object({
      bg: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      surface: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      surfaceSubtle: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      surfaceDark: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      ink: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      inkMuted: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      border: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      accent: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      accentHover: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    })
    .optional(),
  homepage: z
    .object({
      announcementBar: z.string().trim().max(200).optional(),
      heroTitle: z.string().trim().max(140).optional(),
      heroSubtitle: z.string().trim().max(320).optional(),
      heroPrimaryCta: z.string().trim().max(60).optional(),
      heroSecondaryCta: z.string().trim().max(60).optional(),
      heroDefaultText: z.string().trim().max(40).optional(),
      featuredHeading: z.string().trim().max(140).optional(),
      featuredSubheading: z.string().trim().max(320).optional(),
      filamentHeading: z.string().trim().max(140).optional(),
      filamentSubheading: z.string().trim().max(320).optional(),
      processHeading: z.string().trim().max(140).optional(),
      processSteps: z.array(processStepSchema).optional(),
      customCtaHeading: z.string().trim().max(160).optional(),
      customCtaBody: z.string().trim().max(360).optional(),
      faqs: z.array(faqSchema).optional(),
    })
    .optional(),
  seo: z
    .object({
      siteUrl: z.string().trim().max(300).optional(),
      metaTitle: z.string().trim().max(160).optional(),
      metaDescription: z.string().trim().max(320).optional(),
      keywords: z.string().trim().max(500).optional(),
      ogImageUrl: z.string().trim().max(500).optional(),
    })
    .optional(),
  shipping: z
    .object({
      studioOriginPincode: z.string().trim().max(12).optional(),
      defaultCountry: z.string().trim().max(80).optional(),
      allowCod: z.boolean().optional(),
      upiId: z.string().trim().max(120).optional(),
      upiDisplayName: z.string().trim().max(120).optional(),
    })
    .optional(),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const config = await getSiteConfig();
  return NextResponse.json({ config });
}

export async function PUT(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid settings values.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const current = await getSiteConfig();
  const data = parsed.data;
  const updated = await saveFullSiteConfig({
    brand: data.brand ? { ...current.brand, ...data.brand } : undefined,
    contact: data.contact ? { ...current.contact, ...data.contact } : undefined,
    theme: data.theme ? { ...current.theme, ...data.theme } : undefined,
    homepage: data.homepage
      ? { ...current.homepage, ...data.homepage }
      : undefined,
    seo: data.seo ? { ...current.seo, ...data.seo } : undefined,
    shipping: data.shipping
      ? { ...current.shipping, ...data.shipping }
      : undefined,
  });

  return NextResponse.json({ ok: true, config: updated });
}
