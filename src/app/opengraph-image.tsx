import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#F6F4EF",
          color: "#161513",
          padding: "72px",
          borderBottom: "18px solid #D94E1F",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            fontSize: 28,
            fontWeight: 700,
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: "#161513",
              color: "#F6F4EF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            A
          </div>
          <span>AMS 3D Printing</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.06 }}>
            Custom 3D prints shaped around your name
          </div>
          <div style={{ fontSize: 28, color: "#5C5850" }}>
            Multi-color nameplates, personalized gifts, and precision studio gear by RapidShift Labs.
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
