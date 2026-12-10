import { ImageResponse } from "next/og";

export const alt = "TERRALOG — Personal World Atlas";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Generated at build time with Next's built-in renderer (no network, no extra dependency).
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(135deg,#060b14 0%,#0b2a26 100%)", color: "#e6edf6" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div style={{ width: 120, height: 120, borderRadius: 32, background: "linear-gradient(135deg,#34d399,#0f766e)", display: "flex", alignItems: "center", justifyContent: "center" }}><div style={{ width: 64, height: 64, borderRadius: 32, border: "10px solid #062c25", display: "flex", alignItems: "center", justifyContent: "center" }}><div style={{ width: 16, height: 16, borderRadius: 8, background: "#062c25" }} /></div></div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 84, fontWeight: 700, letterSpacing: 6 }}>TERRALOG</div>
            <div style={{ fontSize: 36, color: "#34d399" }}>Personal World Atlas</div>
          </div>
        </div>
        <div style={{ marginTop: 56, fontSize: 34, color: "#9fb0c5", maxWidth: 900 }}>Tu atlas personal del mundo. Privado, local y sin cuentas.</div>
      </div>
    ),
    size,
  );
}
