import React from "react";

export function BrandLogo({
  businessName,
  logoUrl,
  logoDarkUrl,
  dark = false,
  compact = false,
}: {
  businessName: string;
  logoUrl?: string;
  logoDarkUrl?: string;
  dark?: boolean;
  compact?: boolean;
}) {
  const activeLogo = dark ? logoDarkUrl || logoUrl : logoUrl;

  if (activeLogo) {
    return (
      <span className="inline-flex items-center gap-2 sm:gap-2.5 min-w-0">
        <img
          src={activeLogo}
          alt={businessName}
          className={`h-9 w-9 sm:h-11 sm:w-11 rounded-full object-cover shrink-0 ${
            dark
              ? "ring-1 ring-white/15 bg-[#141413]"
              : "ring-1 ring-black/10 bg-white"
          }`}
        />
        {!compact && (
          <span
            className={`font-display font-bold tracking-tight text-sm sm:text-lg truncate ${
              dark ? "text-[var(--ink-on-dark)]" : "text-[var(--ink)]"
            }`}
          >
            {businessName}
          </span>
        )}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 min-w-0">
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 w-8 h-8 sm:w-[34px] sm:h-[34px]"
      >
        <rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="8"
          fill={dark ? "#22211E" : "#161513"}
          stroke={dark ? "#3D3A34" : "#161513"}
        />
        <path
          d="M18 7L27.5 12.5V23.5L18 29L8.5 23.5V12.5L18 7Z"
          stroke="#F6F4EF"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 12.5L18 18L27.5 12.5"
          stroke="#F6F4EF"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M18 18V29" stroke="#F6F4EF" strokeWidth="1.6" />
        <circle cx="18" cy="12.5" r="2.6" fill="#EA5B0C" />
      </svg>
      {!compact && (
        <span
          className={`font-display font-bold tracking-tight text-sm sm:text-lg truncate ${
            dark ? "text-[var(--ink-on-dark)]" : "text-[var(--ink)]"
          }`}
        >
          {businessName}
        </span>
      )}
    </span>
  );
}
