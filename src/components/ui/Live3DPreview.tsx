"use client";

import React, { useState } from "react";

export type PreviewPreset =
  | "nameplate"
  | "keychain"
  | "stand"
  | "lamp"
  | "planter"
  | "general";

function darkenHex(hex: string, amount = 0.28): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#2B2926";
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `rgb(${r}, ${g}, ${b})`;
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 168;
}

export function Live3DPreview({
  preset = "nameplate",
  primaryText = "Aarav Studio",
  subtitleText = "",
  baseHex = "#1B1A18",
  baseName = "Carbon Black",
  accentHex = "#D94E1F",
  fontStyle = "grotesk",
  dimensionsText = "220 × 55 × 32 mm",
  finish = "matte",
  compact = false,
}: {
  preset?: PreviewPreset;
  primaryText?: string;
  subtitleText?: string;
  baseHex?: string;
  baseName?: string;
  accentHex?: string;
  fontStyle?: string;
  dimensionsText?: string;
  finish?: "matte" | "silk" | "glossy" | "metallic";
  compact?: boolean;
}) {
  const [angle, setAngle] = useState<"iso" | "front">("iso");
  const displayPrimary = primaryText.trim() || "Your Name";
  const baseShadow = darkenHex(baseHex, 0.36);
  const accentShadow = darkenHex(accentHex, 0.32);
  const lightBase = isLightHex(baseHex);

  const normalizedFont = fontStyle.toLowerCase();
  const fontClass =
    normalizedFont.includes("script") || normalizedFont.includes("cursive")
      ? "font-script font-bold tracking-normal text-[1.12em]"
      : normalizedFont.includes("serif") || normalizedFont.includes("editorial")
      ? "font-editorial tracking-normal"
      : normalizedFont.includes("mono")
      ? "font-mono tracking-tight"
      : normalizedFont.includes("slab")
      ? "font-display font-extrabold tracking-tight uppercase"
      : "font-display font-bold tracking-tight";

  const finishOverlay =
    finish === "silk"
      ? "linear-gradient(125deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.02) 48%, rgba(0,0,0,0.18) 100%)"
      : finish === "glossy"
      ? "linear-gradient(145deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0) 45%)"
      : finish === "metallic"
      ? "linear-gradient(110deg, rgba(255,255,255,0.22) 0%, rgba(0,0,0,0.25) 55%, rgba(255,255,255,0.14) 100%)"
      : "none";

  return (
    <div
      className={`relative rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-subtle)] overflow-hidden ${
        compact ? "p-4" : "p-6 sm:p-8"
      }`}
    >
      {/* Calibrated build-plate grid */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-45 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(22,21,19,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(22,21,19,0.06) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Top calibration bar */}
      <div className="relative z-10 flex items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
            style={{ backgroundColor: baseHex }}
          />
          <span className="text-xs font-medium text-[var(--ink-muted)] truncate">
            {baseName} · {finish}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setAngle((a) => (a === "iso" ? "front" : "iso"))}
          className="min-h-[30px] px-2.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-medium text-[var(--ink)] hover:border-[var(--border-strong)] cursor-pointer"
        >
          {angle === "iso" ? "Front view" : "3D angle"}
        </button>
      </div>

      {/* Extruded 3D Object Stage */}
      <div
        className={`relative z-10 flex items-center justify-center ${
          compact ? "min-h-[170px]" : "min-h-[240px] sm:min-h-[270px]"
        }`}
        style={{ perspective: "920px" }}
      >
        {preset === "keychain" ? (
          <div
            className="transition-transform duration-500 ease-[var(--ease-out)] flex items-center"
            style={{
              transform:
                angle === "iso"
                  ? "rotateX(16deg) rotateY(-14deg) rotateZ(-2deg)"
                  : "rotateX(0deg) rotateY(0deg)",
              transformStyle: "preserve-3d",
            }}
          >
            {/* Stainless split ring */}
            <div
              className="w-9 h-9 -mr-3 rounded-full border-[4px] border-[#8A8780] shadow-md z-0"
              aria-hidden="true"
            />
            {/* Keychain body */}
            <div
              className="relative z-10 px-6 py-3.5 rounded-full border border-white/15 flex items-center gap-3"
              style={{
                backgroundColor: baseHex,
                backgroundImage: finishOverlay,
                boxShadow: `0 6px 0 ${baseShadow}, 0 18px 32px rgba(22,21,19,0.28)`,
              }}
            >
              <span className="w-3.5 h-3.5 rounded-full bg-[var(--surface-subtle)] border border-black/25 shadow-inner" />
              <span
                className={`${fontClass} text-xl sm:text-2xl leading-none select-none`}
                style={{
                  color: accentHex,
                  textShadow: `0 2px 0 ${accentShadow}, 0 3px 6px rgba(0,0,0,0.28)`,
                }}
              >
                {displayPrimary}
              </span>
            </div>
          </div>
        ) : preset === "lamp" ? (
          <div
            className="transition-transform duration-500 ease-[var(--ease-out)] flex flex-col items-center"
            style={{
              transform:
                angle === "iso" ? "rotateX(8deg) rotateY(-16deg)" : "none",
            }}
          >
            <div
              className="w-36 h-36 sm:w-44 sm:h-44 rounded-[var(--radius-md)] border border-white/30 flex flex-col items-center justify-center p-4 text-center relative overflow-hidden"
              style={{
                backgroundColor: baseHex,
                backgroundImage:
                  "radial-gradient(circle at 50% 48%, rgba(255,232,175,0.85) 0%, rgba(255,199,110,0.22) 56%, rgba(0,0,0,0.12) 100%)",
                boxShadow: `8px 10px 0 ${baseShadow}, 0 24px 44px rgba(217,78,31,0.24)`,
              }}
            >
              <span
                className={`${fontClass} text-lg sm:text-xl leading-tight`}
                style={{ color: lightBase ? "#3E3225" : "#FFF8EA" }}
              >
                {displayPrimary}
              </span>
              {subtitleText && (
                <span className="text-xs mt-1 opacity-80" style={{ color: lightBase ? "#3E3225" : "#FFF8EA" }}>
                  {subtitleText}
                </span>
              )}
            </div>
            <div
              className="w-40 sm:w-48 h-4 rounded-b-[var(--radius-sm)] mt-0.5"
              style={{
                backgroundColor: accentHex,
                boxShadow: `0 5px 0 ${accentShadow}, 0 12px 24px rgba(0,0,0,0.22)`,
              }}
            />
          </div>
        ) : preset === "stand" ? (
          <div
            className="transition-transform duration-500 ease-[var(--ease-out)] flex flex-col items-center"
            style={{
              transform: angle === "iso" ? "rotateX(10deg) rotateY(-12deg)" : "none",
            }}
          >
            <div
              className="w-40 sm:w-48 h-28 rounded-t-[var(--radius-md)] border border-white/15 flex items-center justify-center p-4"
              style={{
                backgroundColor: baseHex,
                backgroundImage: finishOverlay,
                boxShadow: `6px 0 0 ${baseShadow}`,
              }}
            >
              <div
                className="w-16 h-3 rounded-full"
                style={{ backgroundColor: accentHex }}
              />
            </div>
            <div
              className="w-56 sm:w-64 px-5 py-3.5 rounded-[var(--radius-md)] border border-white/15 text-center"
              style={{
                backgroundColor: baseHex,
                backgroundImage: finishOverlay,
                boxShadow: `0 8px 0 ${baseShadow}, 0 22px 34px rgba(22,21,19,0.28)`,
              }}
            >
              <div
                className={`${fontClass} text-lg sm:text-xl leading-tight truncate`}
                style={{
                  color: accentHex,
                  textShadow: `0 2px 0 ${accentShadow}`,
                }}
              >
                {displayPrimary}
              </div>
            </div>
          </div>
        ) : preset === "planter" ? (
          <div
            className="transition-transform duration-500 ease-[var(--ease-out)] flex flex-col items-center"
            style={{
              transform: angle === "iso" ? "rotateX(10deg) rotateY(-14deg)" : "none",
            }}
          >
            <div
              className="w-48 sm:w-56 h-36 rounded-[18px] border border-white/15 flex flex-col items-center justify-center p-4 relative"
              style={{
                backgroundColor: baseHex,
                backgroundImage: `repeating-linear-gradient(135deg, rgba(255,255,255,0.06) 0 8px, rgba(0,0,0,0.08) 8px 16px)`,
                boxShadow: `8px 8px 0 ${baseShadow}, 0 22px 38px rgba(22,21,19,0.25)`,
              }}
            >
              <div
                className="px-4 py-1.5 rounded-[var(--radius-sm)] border border-white/15"
                style={{
                  backgroundColor: accentHex,
                  boxShadow: `0 3px 0 ${accentShadow}`,
                }}
              >
                <span
                  className={`${fontClass} text-base sm:text-lg ${
                    isLightHex(accentHex) ? "text-[#161513]" : "text-white"
                  }`}
                >
                  {displayPrimary}
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Default Nameplate / General Dual-Layer Extruded Plaque */
          <div
            className="transition-transform duration-500 ease-[var(--ease-out)] w-full max-w-[380px]"
            style={{
              transform:
                angle === "iso"
                  ? "rotateX(14deg) rotateY(-12deg)"
                  : "rotateX(0deg) rotateY(0deg)",
              transformStyle: "preserve-3d",
            }}
          >
            <div
              className="relative rounded-[14px] border border-white/15 px-6 py-6 sm:px-7 sm:py-7 flex flex-col items-center justify-center text-center"
              style={{
                backgroundColor: baseHex,
                backgroundImage: finishOverlay,
                boxShadow: `6px 10px 0 ${baseShadow}, 0 24px 40px rgba(22, 21, 19, 0.26)`,
              }}
            >
              {/* Raised 3D Lettering */}
              <div
                className={`${fontClass} text-2xl sm:text-3xl leading-tight break-words max-w-full select-none`}
                style={{
                  color: accentHex,
                  textShadow: `0 2px 0 ${accentShadow}, 0 4px 10px rgba(0,0,0,0.22)`,
                }}
              >
                {displayPrimary}
              </div>

              {subtitleText && (
                <div
                  className="mt-1.5 text-xs sm:text-sm font-medium tracking-wide opacity-90"
                  style={{ color: lightBase ? "#2A2825" : "#E6E1D7" }}
                >
                  {subtitleText}
                </div>
              )}

              {/* Dual-layer accent bevel */}
              <div
                className="mt-4 h-2 w-24 rounded-full"
                style={{
                  backgroundColor: accentHex,
                  boxShadow: `0 2px 0 ${accentShadow}`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom technical telemetry bar */}
      <div className="relative z-10 mt-6 pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <span className="font-mono tabular-nums">{dimensionsText}</span>
        <span>0.20mm layer height · Multi-color AMS</span>
      </div>
    </div>
  );
}
