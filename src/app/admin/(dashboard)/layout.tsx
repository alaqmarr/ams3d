import React from "react";
import { requireAdminPage } from "@/lib/auth-guard";
import { getSiteConfig } from "@/lib/settings";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, config] = await Promise.all([
    requireAdminPage(),
    getSiteConfig(),
  ]);

  return (
    <AdminShell
      businessName={config.brand.businessName}
      logoUrl={config.brand.logoUrl}
      logoDarkUrl={config.brand.logoDarkUrl}
      adminName={session.user?.name || "Admin"}
      adminEmail={session.user?.email || ""}
    >
      {children}
    </AdminShell>
  );
}
