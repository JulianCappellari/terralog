import { expect, test } from "@playwright/test";

test("production: security headers, no console errors / CSP violations, map renders", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(String(e)));
  const res = await page.goto("/");
  const h = res!.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).not.toContain("unsafe-eval");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
  await expect(page.getByTestId("map")).toBeVisible();
  const box = page.getByRole("combobox", { name: "Buscar lugares" });
  await box.fill("barcelona");
  await expect(page.getByRole("option", { name: /Barcelona España/ }).first()).toBeVisible({ timeout: 15_000 }); // cities.json + search
  await page.getByRole("option", { name: /Barcelona España/ }).first().click();
  await page.getByRole("button", { name: "Registrar visita" }).click();
  await page.getByLabel("Desde · Año").fill("2019");
  await page.getByRole("button", { name: "Guardar visita" }).click();
  await expect(page.getByText("Visitas · 1")).toBeVisible();
  // data URL images (passport stamps) must not violate CSP
  await page.getByRole("button", { name: "Pasaporte" }).first().click();
  await expect(page.getByRole("img", { name: /Sello de España/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test("PWA: manifest, service worker, and the app opens fully offline with persisted data", async ({ page, context }) => {
  await page.goto("/");
  const mf = await (await page.request.get("/manifest.webmanifest")).json();
  expect(mf.display).toBe("standalone");
  expect(mf.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  for (const i of mf.icons) expect((await page.request.get(i.src)).ok()).toBe(true);

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now controlled by the SW; assets get cached
  await expect(page.getByTestId("map")).toBeVisible();
  const box = page.getByRole("combobox", { name: "Buscar lugares" });
  await box.fill("madrid");
  await page.getByRole("option", { name: /Madrid España/ }).first().click({ timeout: 15_000 });
  await page.getByRole("button", { name: "Favorito" }).click();
  await page.waitForTimeout(5000); // idle preload of panel chunks (<=2s) + /data land in the cache

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId("map")).toBeVisible();
  await page.getByRole("button", { name: "Lugares" }).first().click();
  await expect(page.getByRole("list", { name: /Lista de lugares/ })).toContainText("Madrid"); // IndexedDB data offline
  await box.fill("barcelona");
  await expect(page.getByRole("option", { name: /Barcelona España/ }).first()).toBeVisible({ timeout: 15_000 }); // cached cities.json
  await context.setOffline(false);
});
