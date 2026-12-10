// One-off generator (uses system Edge via Playwright): pnpm icons
import { chromium } from "@playwright/test";
const glyph = (pad) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34d399"/><stop offset="1" stop-color="#0f766e"/></linearGradient></defs>
  <rect width="512" height="512" fill="#0b1424"/>
  <g transform="translate(256 256) scale(${1 - pad}) translate(-256 -256)">
    <rect x="40" y="40" width="432" height="432" rx="${pad ? 0 : 96}" fill="url(#g)"/>
    <circle cx="256" cy="256" r="150" fill="none" stroke="#062c25" stroke-width="22"/>
    <path d="M256 126 l46 130 -46 130 -46 -130z" fill="#062c25"/>
    <circle cx="256" cy="256" r="18" fill="#34d399"/>
  </g>
</svg>`;
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 512, height: 512 } });
const shot = async (svg, size, path) => {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<body style="margin:0;background:#0b1424">${svg.replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body>`);
  await p.screenshot({ path, clip: { x: 0, y: 0, width: size, height: size } });
};
await shot(glyph(0), 192, "public/icons/icon-192.png");
await shot(glyph(0), 512, "public/icons/icon-512.png");
await shot(glyph(0.2), 512, "public/icons/maskable-512.png"); // safe-zone padding for maskable
await shot(glyph(0), 180, "public/icons/apple-touch-icon.png");
await b.close();
console.log("icons written");
