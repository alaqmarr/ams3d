"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { sileo } from "sileo";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Input, Switch } from "@/components/ui/Fields";
import { IconArrowRight, IconCheck } from "@/components/ui/Icons";

export function SetupWizardClient() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);

  // Step 1: First Admin
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  // Step 2: Brand & Contact
  const [businessName, setBusinessName] = useState("AMS 3D Printing");
  const [tagline, setTagline] = useState("Ideas to reality, layer by layer");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("Secunderabad");
  const [stateName, setStateName] = useState("Telangana");
  const [pincode, setPincode] = useState("500015");

  // Step 3: R2 & Seed
  const [configureR2, setConfigureR2] = useState(false);
  const [r2AccountId, setR2AccountId] = useState("");
  const [r2AccessKeyId, setR2AccessKeyId] = useState("");
  const [r2SecretAccessKey, setR2SecretAccessKey] = useState("");
  const [r2BucketName, setR2BucketName] = useState("");
  const [r2PublicUrl, setR2PublicUrl] = useState("");
  const [seedCatalog, setSeedCatalog] = useState(true);

  const nextFromStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPassword.length < 8) {
      sileo.warning({
        title: "Password too short",
        description: "Use at least 8 characters for the Super Admin account.",
      });
      return;
    }
    if (!contactEmail) setContactEmail(adminEmail);
    setStep(2);
  };

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        adminName,
        adminEmail,
        adminPassword,
        businessName,
        tagline,
        contactEmail: contactEmail || adminEmail,
        contactPhone,
        whatsappNumber,
        addressLine,
        city,
        state: stateName,
        pincode,
        seedCatalog,
      };

      if (
        configureR2 &&
        r2AccountId &&
        r2AccessKeyId &&
        r2SecretAccessKey &&
        r2BucketName &&
        r2PublicUrl
      ) {
        payload.r2 = {
          accountId: r2AccountId,
          accessKeyId: r2AccessKeyId,
          secretAccessKey: r2SecretAccessKey,
          bucketName: r2BucketName,
          publicUrl: r2PublicUrl,
        };
      }

      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({
          title: "Setup failed",
          description: data.error || "Please review your setup details.",
        });
        return;
      }

      sileo.success({
        title: "Workspace initialized",
        description: "Sign in with your new Super Admin credentials.",
      });
      router.push("/admin/login?setup=complete");
      router.refresh();
    } catch {
      sileo.error({
        title: "Network error",
        description: "Unable to complete setup right now.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg)] flex flex-col justify-center px-4 py-10">
      <div className="max-w-xl w-full mx-auto flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <BrandLogo
            businessName={businessName || "AMS 3D Printing"}
            logoUrl="/brand/ams3d-logo-light.jpg"
            logoDarkUrl="/brand/ams3d-logo-dark.jpg"
          />
          <span className="font-mono text-xs px-2.5 py-1 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]">
            Step {step} of 3
          </span>
        </div>

        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 shadow-[var(--shadow-md)]">
          <div className="flex items-center gap-2 mb-6">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${
                  idx <= step ? "bg-[var(--accent)]" : "bg-[var(--surface-subtle)]"
                }`}
              />
            ))}
          </div>

          {step === 1 && (
            <form onSubmit={nextFromStep1} className="flex flex-col gap-4">
              <div>
                <h1 className="font-display font-bold text-2xl text-[var(--ink)]">
                  Create first Super Admin
                </h1>
                <p className="text-sm text-[var(--ink-muted)] mt-1">
                  This route locks permanently once the first admin account is created.
                </p>
              </div>

              <Input
                label="Full name"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Owner Name"
              />
              <Input
                label="Admin email"
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@ams3dprinting.com"
              />
              <Input
                label="Password"
                type="password"
                required
                minLength={8}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                hint="Hashed with Node crypto.scrypt before saving to SQLite."
              />

              <div className="pt-2">
                <Button type="submit" variant="accent" fullWidth size="lg">
                  <span>Continue to business profile</span>
                  <IconArrowRight size={16} />
                </Button>
              </div>
            </form>
          )}

          {step === 2 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setStep(3);
              }}
              className="flex flex-col gap-4"
            >
              <div>
                <h1 className="font-display font-bold text-2xl text-[var(--ink)]">
                  Store &amp; contact profile
                </h1>
                <p className="text-sm text-[var(--ink-muted)] mt-1">
                  You can update all branding, logo uploads, and studio pins anytime in Admin Settings.
                </p>
              </div>

              <Input
                label="Business name"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
              />
              <Input
                label="Tagline"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Support email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
                <Input
                  label="Phone number"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91 …"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="WhatsApp number"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="91XXXXXXXXXX"
                />
                <Input
                  label="Origin PIN code"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="font-mono"
                />
              </div>
              <Input
                label="Street address (optional)"
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="e.g. Street / Flat / Locality"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
                <Input
                  label="State"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setStep(1)}
                >
                  Back
                </Button>
                <Button type="submit" variant="accent" fullWidth size="lg">
                  <span>Continue to storage &amp; catalog</span>
                  <IconArrowRight size={16} />
                </Button>
              </div>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleComplete} className="flex flex-col gap-5">
              <div>
                <h1 className="font-display font-bold text-2xl text-[var(--ink)]">
                  Storage &amp; starter catalog
                </h1>
                <p className="text-sm text-[var(--ink-muted)] mt-1">
                  Configure Cloudflare R2 now (stored encrypted in SQLite) or skip and add it later in Settings.
                </p>
              </div>

              <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-4">
                <Switch
                  checked={seedCatalog}
                  onChange={setSeedCatalog}
                  label="Seed customizable 3D starter catalog"
                  description="Adds 4 categories, 8 AMS filaments, 6 customizable products, shipping methods, and Indian PIN code rules."
                />
              </div>

              <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-4 flex flex-col gap-4">
                <Switch
                  checked={configureR2}
                  onChange={setConfigureR2}
                  label="Configure Cloudflare R2 credentials now"
                  description="Optional. Without R2, uploads save cleanly to local studio storage."
                />

                {configureR2 && (
                  <div className="grid grid-cols-1 gap-3 pt-2 border-t border-[var(--border)]">
                    <Input
                      label="Cloudflare Account ID"
                      required={configureR2}
                      value={r2AccountId}
                      onChange={(e) => setR2AccountId(e.target.value)}
                      className="font-mono"
                    />
                    <Input
                      label="R2 Access Key ID"
                      required={configureR2}
                      value={r2AccessKeyId}
                      onChange={(e) => setR2AccessKeyId(e.target.value)}
                      className="font-mono"
                    />
                    <Input
                      label="R2 Secret Access Key"
                      type="password"
                      required={configureR2}
                      value={r2SecretAccessKey}
                      onChange={(e) => setR2SecretAccessKey(e.target.value)}
                      className="font-mono"
                    />
                    <Input
                      label="Bucket name"
                      required={configureR2}
                      value={r2BucketName}
                      onChange={(e) => setR2BucketName(e.target.value)}
                    />
                    <Input
                      label="Public Bucket URL"
                      type="url"
                      required={configureR2}
                      value={r2PublicUrl}
                      onChange={(e) => setR2PublicUrl(e.target.value)}
                      placeholder="https://cdn.yourdomain.com"
                    />
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setStep(2)}
                >
                  Back
                </Button>
                <Button
                  type="submit"
                  variant="accent"
                  fullWidth
                  size="lg"
                  loading={submitting}
                >
                  <IconCheck size={17} />
                  <span>Initialize AMS 3D Printing</span>
                </Button>
              </div>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-[var(--ink-muted)]">
          Development partner: RapidShift Labs · SQLite WAL + 50MB Redis ready
        </p>
      </div>
    </div>
  );
}
