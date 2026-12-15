import type { Metadata, Viewport } from "next";
import {
  Bricolage_Grotesque,
  Instrument_Serif,
  DM_Sans,
  JetBrains_Mono,
} from "next/font/google";
import localFont from "next/font/local";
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

const southernBeach = localFont({
  src: "./fonts/SouthernBeach.otf",
  weight: "400",
  style: "normal",
  variable: "--font-script-face",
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
      icon: [
        { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
        { url: "/icons/icon-48.png", sizes: "48x48", type: "image/png" },
        { url: "/icons/icon-96.png", sizes: "96x96", type: "image/png" },
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      ],
      apple: [
        {
          url: "/icons/apple-touch-icon.png",
          sizes: "180x180",
          type: "image/png",
        },
      ],
      shortcut: "/favicon.ico",
    },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: config.brand.businessName,
      title: config.seo.metaTitle,
      description: config.seo.metaDescription,
      images: [
        {
          url: config.seo.ogImageUrl || "/opengraph-image",
          width: 1200,
          height: 630,
          alt: config.seo.metaTitle || config.brand.businessName,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: config.seo.metaTitle,
      description: config.seo.metaDescription,
      images: [config.seo.ogImageUrl || "/twitter-image"],
    },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const config = await getSiteConfig();
  return {
    themeColor: config.theme.bg || "#F6F4EF",
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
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
      className={`${bricolage.variable} ${instrumentSerif.variable} ${dmSans.variable} ${jetbrainsMono.variable} ${southernBeach.variable}`}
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
