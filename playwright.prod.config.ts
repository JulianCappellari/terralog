import { defineConfig } from "@playwright/test";

// Runs against the PRODUCTION build (service worker, CSP, headers). Edge channel; no downloads.
export default defineConfig({
  testDir: "e2e-prod",
  timeout: 90_000,
  use: { locale: "es-ES", baseURL: "http://localhost:3200", channel: "msedge", viewport: { width: 1280, height: 800 }, launchOptions: { args: ["--use-gl=angle", "--enable-unsafe-swiftshader"] } },
  webServer: { command: "pnpm build && pnpm start --port 3200", url: "http://localhost:3200", env: { NEXT_PUBLIC_SITE_URL: "http://localhost:3200" }, reuseExistingServer: true, timeout: 240_000 },
});
