"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { sileo } from "sileo";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Fields";

export function AdminLoginClient({
  businessName,
  logoUrl,
  setupComplete = false,
}: {
  businessName: string;
  logoUrl: string;
  setupComplete?: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (res?.error) {
        sileo.error({
          title: "Invalid credentials",
          description: "Check your admin email and password.",
        });
        return;
      }

      sileo.success({ title: "Signed in to studio console" });
      router.push("/admin");
      router.refresh();
    } catch {
      sileo.error({
        title: "Sign in failed",
        description: "Unable to authenticate right now.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-dvh bg-[var(--bg)] flex flex-col justify-center px-4 py-12">
      <div className="max-w-md w-full mx-auto flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <Link href="/">
            <BrandLogo businessName={businessName} logoUrl={logoUrl} />
          </Link>
          <Link
            href="/"
            className="text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            Back to store
          </Link>
        </div>

        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 shadow-[var(--shadow-md)]">
          {setupComplete && (
            <div className="mb-4 rounded-[var(--radius-sm)] border border-[var(--ok)]/30 bg-[var(--ok-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--ok)]">
              Studio workspace initialized. Sign in with your Super Admin account.
            </div>
          )}

          <h1 className="font-display font-bold text-2xl text-[var(--ink)]">
            Admin sign in
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1 mb-6">
            Manage products, customization fields, PIN codes, orders, and Cloudflare R2 settings.
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input
              label="Admin email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@ams3dprinting.com"
            />
            <Input
              label="Password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <Button
              type="submit"
              variant="accent"
              size="lg"
              fullWidth
              loading={loading}
              className="mt-2"
            >
              Sign in to studio admin
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
}
