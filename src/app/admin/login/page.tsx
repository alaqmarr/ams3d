import React from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasAnyAdmin } from "@/lib/auth-guard";
import { getSiteConfig } from "@/lib/settings";
import { AdminLoginClient } from "@/components/admin/AdminLoginClient";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  if (!hasAnyAdmin()) {
    redirect("/setup");
  }

  const session = await auth();
  if (session?.user?.id) {
    redirect("/admin");
  }

  const [{ setup }, config] = await Promise.all([
    searchParams,
    getSiteConfig(),
  ]);

  return (
    <AdminLoginClient
      businessName={config.brand.businessName}
      logoUrl={config.brand.logoUrl}
      setupComplete={setup === "complete"}
    />
  );
}
