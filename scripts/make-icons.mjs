// Render the source logo for installed apps, the favicon and social previews. Run pnpm icons.
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const svg = await readFile("public/icons/terralog.svg", "utf8");
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage();
  async function render(size, { maskable = false, transparent = false } = {}) {
    await page.setViewportSize({ width: size, height: size });
    const inset = maskable ? size * 0.19 : 0;
    const dimension = size - 2 * inset;
    await page.setContent(`<body style="margin:0;background:${transparent ? "transparent" : "#0b1720"};display:grid;place-items:center;height:100vh">${svg.replace('width="64" height="64"', `width="${dimension}" height="${dimension}"`)}</body>`);
    return page.screenshot({ omitBackground: transparent });
  }
  await writeFile("public/icons/icon-192.png", await render(192));
  await writeFile("public/icons/icon-512.png", await render(512));
  await writeFile("public/icons/maskable-512.png", await render(512, { maskable: true }));
  await writeFile("public/icons/apple-touch-icon.png", await render(180));
  const favicon = await render(32, { transparent: true });
  const icoHeader = Buffer.from([0, 0, 1, 0, 1, 0, 32, 32, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 22, 0, 0, 0]);
  icoHeader.writeUInt32LE(favicon.length, 14);
  await writeFile("src/app/favicon.ico", Buffer.concat([icoHeader, favicon]));
} finally {
  await browser.close();
}
