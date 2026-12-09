import type { Metadata } from "next";
import fs from "fs";
import path from "path";
import sharp from "sharp";
import type { SiteConfig } from "@/lib/settings";

export function resolveBaseUrl(siteUrl?: string): string {
  const raw = (siteUrl || "https://ams4printing.com").trim().replace(/\/+$/, "");
  try {
    const u = new URL(raw);
    return u.toString().replace(/\/+$/, "");
  } catch {
    return "https://ams4printing.com";
  }
}

export function toAbsoluteUrl(baseUrl: string, targetPath: string): string {
  const cleanBase = resolveBaseUrl(baseUrl);
  if (!targetPath) return cleanBase;
  if (targetPath.startsWith("http://") || targetPath.startsWith("https://")) {
    return targetPath;
  }
  const normalized = targetPath.startsWith("/") ? targetPath : `/${targetPath}`;
  return `${cleanBase}${normalized}`;
}

export function clampDescription(text: string, fallback: string): string {
  const clean = (text || fallback || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= 160) return clean;
  return clean.slice(0, 157).trimEnd() + "...";
}

export function getPriceValidUntilDate(anchorIso?: string): string {
  const parsed = anchorIso ? Date.parse(anchorIso) : NaN;
  const baseMs = Number.isFinite(parsed) ? parsed : Date.UTC(2026, 11, 31);
  return new Date(baseMs + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function buildPageMetadata({
  config,
  title,
  description,
  path: pagePath,
  ogImagePath,
  ogImageAlt,
  type = "website",
  noindex = false,
  absoluteTitle = false,
}: {
  config: SiteConfig;
  title: string;
  description: string;
  path: string;
  ogImagePath: string;
  ogImageAlt?: string;
  type?: "website" | "article";
  noindex?: boolean;
  absoluteTitle?: boolean;
}): Metadata {
  const baseUrl = resolveBaseUrl(config.seo.siteUrl);
  const canonicalUrl = pagePath === "/" ? `${baseUrl}/` : toAbsoluteUrl(baseUrl, pagePath);
  const brand = config.brand.businessName || "AMS 3D Printing";
  const fullSocialTitle = title.includes(brand) ? title : `${title} | ${brand}`;
  const metaDesc = clampDescription(description, config.seo.metaDescription);
  const ogImgAbs = toAbsoluteUrl(baseUrl, ogImagePath);

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description: metaDesc,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: noindex
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      type,
      locale: "en_IN",
      url: canonicalUrl,
      siteName: brand,
      title: fullSocialTitle,
      description: metaDesc,
      images: [
        {
          url: ogImgAbs,
          width: 1200,
          height: 630,
          alt: ogImageAlt || fullSocialTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullSocialTitle,
      description: metaDesc,
      images: [ogImgAbs],
    },
  };
}

/**
 * Resolves a local public/ or data/uploads/ asset and encodes a resized JPEG data URI
 * safe for next/og ImageResponse rendering (never hangs on network loops).
 */
export async function loadImageAsDataUri(
  urlOrPath?: string,
  width = 520,
  height = 520
): Promise<string | null> {
  if (!urlOrPath) return null;
  try {
    let absFile: string | null = null;
    if (urlOrPath.startsWith("/api/uploads/")) {
      const rel = urlOrPath.replace(/^\/api\/uploads\//, "").replace(/^\/+/, "");
      absFile = path.resolve(process.cwd(), "data", "uploads", rel);
    } else if (urlOrPath.startsWith("/")) {
      absFile = path.resolve(process.cwd(), "public", urlOrPath.replace(/^\/+/, ""));
    }

    let inputBuf: Buffer | null = null;
    if (absFile && fs.existsSync(absFile)) {
      inputBuf = fs.readFileSync(absFile);
    } else if (
      urlOrPath.startsWith("http://") ||
      urlOrPath.startsWith("https://")
    ) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      try {
        const res = await fetch(urlOrPath, { signal: controller.signal });
        if (res.ok) {
          inputBuf = Buffer.from(await res.arrayBuffer());
        }
      } finally {
        clearTimeout(timer);
      }
    }

    if (!inputBuf) return null;
    const resized = await sharp(inputBuf)
      .resize(width, height, { fit: "cover", position: "attention" })
      .jpeg({ quality: 84 })
      .toBuffer();

    return `data:image/jpeg;base64,${resized.toString("base64")}`;
  } catch {
    return null;
  }
}
