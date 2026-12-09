import React from "react";
import { redirect } from "next/navigation";
import { hasAnyAdmin } from "@/lib/auth-guard";
import { SetupWizardClient } from "@/components/admin/SetupWizardClient";

export const dynamic = "force-dynamic";

export default function SetupPage() {
  if (hasAnyAdmin()) {
    redirect("/admin/login");
  }
  return <SetupWizardClient />;
}
