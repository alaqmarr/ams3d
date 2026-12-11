import React from "react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function StorefrontLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const config = await getSiteConfig();
  return <StorefrontShell config={config}>{children}</StorefrontShell>;
}
