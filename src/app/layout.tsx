import type { Metadata, Viewport } from "next";
import {
  Bricolage_Grotesque,
  Instrument_Serif,
  DM_Sans,
  JetBrains_Mono,
} from "next/font/google";
import React from "react";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { getSiteConfig } from "@/lib/settings";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display-face",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-editorial-face",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body-face",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig();
  const baseUrl = config.seo.siteUrl || "https://ams4printing.com";
  let metadataBase: URL | undefined;
  try {
    metadataBase = new URL(baseUrl);
  } catch {
    metadataBase = new URL("https://ams4printing.com");
  }

  return {
    metadataBase,
    title: {
      default: config.seo.metaTitle || `${config.brand.businessName} | Custom 3D Printing`,
      template: `%s | ${config.brand.businessName}`,
    },
    description: config.seo.metaDescription,
    keywords: config.seo.keywords,
    applicationName: config.brand.businessName,
    icons: {
      icon: config.brand.faviconUrl || "/brand/ams3d-logo-dark.jpg",
      apple: config.brand.faviconUrl || "/brand/ams3d-logo-dark.jpg",
    },
    openGraph: {
      type: "website",
      siteName: config.brand.businessName,
      title: config.seo.metaTitle,
      description: config.seo.metaDescription,
      images: config.seo.ogImageUrl ? [{ url: config.seo.ogImageUrl }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: config.seo.metaTitle,
      description: config.seo.metaDescription,
    },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const config = await getSiteConfig();
  return {
    themeColor: config.theme.bg || "#F6F4EF",
    width: "device-width",
    initialScale: 1,
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const config = await getSiteConfig();
  const themeVars = {
    "--bg": config.theme.bg,
    "--surface": config.theme.surface,
    "--surface-subtle": config.theme.surfaceSubtle,
    "--surface-dark": config.theme.surfaceDark,
    "--ink": config.theme.ink,
    "--ink-muted": config.theme.inkMuted,
    "--border": config.theme.border,
    "--accent": config.theme.accent,
    "--accent-hover": config.theme.accentHover,
  } as React.CSSProperties;

  return (
    <html
      lang="en"
      style={themeVars}
      className={`${bricolage.variable} ${instrumentSerif.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh flex flex-col bg-[var(--bg)] text-[var(--ink)] antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-[var(--radius-md)] focus:bg-[var(--surface-dark)] focus:text-white focus:text-sm focus:font-medium"
        >
          Skip to main content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
