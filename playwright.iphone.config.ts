import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e-iphone",
  outputDir: "test-results/iphone",
  fullyParallel: true,
  timeout: 60_000,
  use: { ...devices["iPhone 15"], browserName: "webkit", locale: "es-ES", baseURL: "http://localhost:3231", trace: "retain-on-failure" },
  webServer: { command: "pnpm build && pnpm start --port 3231", url: "http://localhost:3231", reuseExistingServer: true, timeout: 240_000 },
});
