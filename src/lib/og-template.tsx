import React from "react";

export function BrandedOgCard({
  businessName,
  eyebrow,
  title,
  subtitle,
  domain,
  logoDataUri,
  photoDataUri,
  priceBadge,
  compareAtBadge,
  tags = [],
  accentColor = "#EA5B0C",
  darkMode = true,
}: {
  businessName: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  domain: string;
  logoDataUri?: string | null;
  photoDataUri?: string | null;
  priceBadge?: string;
  compareAtBadge?: string;
  tags?: string[];
  accentColor?: string;
  darkMode?: boolean;
}) {
  const bg = darkMode ? "#141311" : "#F6F4EF";
  const fg = darkMode ? "#F8F6F2" : "#161513";
  const muted = darkMode ? "#B9B2A6" : "#5C5850";
  const cardBg = darkMode ? "#1F1D1A" : "#FFFFFF";
  const borderCol = darkMode ? "rgba(255,255,255,0.12)" : "#DCD6CA";

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "row",
        justifyContent: "space-between",
        background: bg,
        color: fg,
        padding: "56px",
        borderBottom: `14px solid ${accentColor}`,
        fontFamily: "sans-serif",
      }}
    >
      {/* Left Content Column */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: photoDataUri ? "610px" : "100%",
          paddingRight: photoDataUri ? "36px" : "0px",
        }}
      >
        {/* Top Brand + Eyebrow */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            {logoDataUri ? (
              <img
                src={logoDataUri}
                alt={businessName}
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 12,
                  objectFit: "cover",
                  marginRight: 16,
                  border: `1px solid ${borderCol}`,
                }}
              />
            ) : (
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 12,
                  background: accentColor,
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 24,
                  fontWeight: 800,
                  marginRight: 16,
                }}
              >
                A
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 24, fontWeight: 800, color: fg }}>
                {businessName}
              </span>
              <span style={{ fontSize: 15, color: muted }}>
                {domain}
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              padding: "8px 16px",
              borderRadius: 999,
              background: darkMode ? "rgba(234,91,12,0.16)" : "#FDECE3",
              border: `1px solid ${accentColor}`,
              color: accentColor,
              fontSize: 15,
              fontWeight: 700,
            }}
          >
            {eyebrow}
          </div>
        </div>

        {/* Headline + Copy */}
        <div style={{ display: "flex", flexDirection: "column", marginTop: 18 }}>
          <div
            style={{
              fontSize: photoDataUri ? 48 : 58,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.02em",
              color: fg,
            }}
          >
            {title.length > 76 ? `${title.slice(0, 73)}...` : title}
          </div>
          <div
            style={{
              marginTop: 16,
              fontSize: 23,
              lineHeight: 1.38,
              color: muted,
            }}
          >
            {subtitle.length > 140 ? `${subtitle.slice(0, 137)}...` : subtitle}
          </div>
        </div>

        {/* Bottom Price / Tag Strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: 20,
            borderTop: `1px solid ${borderCol}`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap" }}>
            {priceBadge && (
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  marginRight: 16,
                  padding: "8px 18px",
                  borderRadius: 12,
                  background: accentColor,
                  color: "#FFFFFF",
                }}
              >
                <span style={{ fontSize: 28, fontWeight: 800 }}>{priceBadge}</span>
                {compareAtBadge && (
                  <span
                    style={{
                      fontSize: 18,
                      textDecoration: "line-through",
                      opacity: 0.78,
                      marginLeft: 10,
                    }}
                  >
                    {compareAtBadge}
                  </span>
                )}
              </div>
            )}
            {tags.slice(0, 3).map((tag, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  padding: "7px 14px",
                  borderRadius: 999,
                  background: cardBg,
                  border: `1px solid ${borderCol}`,
                  fontSize: 15,
                  color: fg,
                  marginRight: 10,
                }}
              >
                {tag}
              </div>
            ))}
          </div>

          <span style={{ fontSize: 15, color: muted }}>
            RapidShift Labs
          </span>
        </div>
      </div>

      {/* Right Product / Showcase Photo Panel */}
      {photoDataUri && (
        <div
          style={{
            width: "440px",
            height: "100%",
            display: "flex",
            borderRadius: 20,
            overflow: "hidden",
            border: `1px solid ${borderCol}`,
            background: cardBg,
          }}
        >
          <img
            src={photoDataUri}
            alt={title}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        </div>
      )}
    </div>
  );
}
