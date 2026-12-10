import { defineConfig } from "@playwright/test";

// Uses the system Microsoft Edge (Chromium) so no browser download is required.
// Firefox/WebKit projects are intentionally not configured yet (would need browser downloads).
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: 0,
  use: { locale: "es-ES", baseURL: "http://localhost:3100", channel: "msedge", viewport: { width: 1280, height: 800 }, launchOptions: { args: ["--use-gl=angle", "--enable-unsafe-swiftshader"] } },
  webServer: { command: "pnpm dev --port 3100", url: "http://localhost:3100", reuseExistingServer: true, timeout: 120_000 },
});
