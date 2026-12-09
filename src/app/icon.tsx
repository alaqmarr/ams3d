import { ImageResponse } from "next/og";

export const size = { width: 48, height: 48 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#161513",
          borderRadius: "10px",
          color: "#F6F4EF",
          fontSize: 22,
          fontWeight: 700,
          border: "2px solid #D94E1F",
        }}
      >
        A
      </div>
    ),
    { ...size }
  );
}
