import type { MetadataRoute } from "next";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const config = await getSiteConfig();

  return {
    name: config.brand.businessName,
    short_name: config.brand.businessName,
    description: config.brand.tagline,
    start_url: "/",
    display: "standalone",
    background_color: config.theme.bg || "#F6F4EF",
    theme_color: config.theme.accent || "#D94E1F",
    icons: [
      {
        src: config.brand.faviconUrl || "/brand/ams3d-logo-dark.jpg",
        sizes: "512x512",
        type: "image/jpeg",
      },
      {
        src: "/icon",
        sizes: "48x48",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
