import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#161513",
          color: "#F6F4EF",
          fontSize: 64,
          fontWeight: 800,
          borderBottom: "14px solid #D94E1F",
        }}
      >
        AMS
      </div>
    ),
    { ...size }
  );
}
