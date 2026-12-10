import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SITE_TITLE } from "@/lib/site";

export const alt = SITE_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Generated at build time with Next's built-in renderer (no network, no extra dependency).
export default function OpengraphImage() {
  const logo = readFileSync(join(process.cwd(), "public/icons/icon-192.png")).toString("base64");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 50, padding: 80, backgroundColor: "#0b1720", color: "#f5eee2" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/png;base64,${logo}`} alt="" width={192} height={192} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 78, fontWeight: 700, letterSpacing: 4 }}>TERRALOG</div>
          <div style={{ fontSize: 38, color: "#80e5ba" }}>Tu atlas personal de viajes</div>
          <div style={{ marginTop: 24, fontSize: 27, color: "#bac9c5" }}>Mapamundi, bitácora y pasaporte digital.</div>
        </div>
      </div>
    ),
    size,
  );
}
