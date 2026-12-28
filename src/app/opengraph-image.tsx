import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "XYRO — The Intelligent Operating System for Modern Gyms";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#F9F8F6",
          padding: "72px",
          border: "14px solid #E5D9C5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "18px",
              backgroundColor: "#8B5E34",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#FFFFFF",
              fontSize: "34px",
              fontWeight: 800,
            }}
          >
            X
          </div>
          <div
            style={{
              fontSize: "28px",
              fontWeight: 800,
              letterSpacing: "0.22em",
              color: "#33281E",
            }}
          >
            XYRO
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "66px",
              fontWeight: 800,
              lineHeight: 1.08,
              color: "#33281E",
              maxWidth: "960px",
            }}
          >
            Run Your Gym.{" "}
            <span style={{ color: "#8B5E34" }}>Smarter &amp; Faster.</span>
          </div>
          <div
            style={{
              fontSize: "26px",
              color: "#6B5B4D",
              maxWidth: "860px",
            }}
          >
            Dynamic QR attendance, GST invoicing, member mobile app, trainer coaching &amp; renewal automation.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "20px",
            color: "#8B5E34",
            fontWeight: 700,
          }}
        >
          <div>xyro.fitness</div>
          <div>Web · Windows Desktop · Android Member App</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
