import { ImageResponse } from "next/og";

export const alt = "XYRO — The operating system for modern gyms";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#F9F8F6",
          padding: "72px 80px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 18,
              background: "#8B5E34",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 36,
              fontWeight: 800,
            }}
          >
            X
          </div>
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: 8, color: "#33281E" }}>
            XYRO
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 68, fontWeight: 800, color: "#33281E", lineHeight: 1.1 }}>
            Run your gym. Better.
          </div>
          <div style={{ fontSize: 30, color: "#6B5B4D", maxWidth: 900 }}>
            Members, memberships, payments, attendance and growth in one platform.
          </div>
        </div>

        <div style={{ display: "flex", height: 10, borderRadius: 999, background: "#8B5E34" }} />
      </div>
    ),
    size
  );
}
