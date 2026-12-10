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
  expect(h["permissions-policy"]).toContain("geolocation=(self)");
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

  await expect(page.getByTestId("map")).toBeVisible();
  const box = page.getByRole("combobox", { name: "Buscar lugares" });
  await box.fill("madrid");
  await page.getByRole("option", { name: /Madrid España/ }).first().click({ timeout: 15_000 });
  await page.getByRole("button", { name: "Favorito" }).click();
  await page.getByRole("button", { name: "Registrar visita" }).click();
  await page.getByLabel("Desde · Año").fill("2021");
  await page.getByRole("button", { name: "Guardar visita" }).click();
  await expect(page.getByText("Visitas · 1")).toBeVisible();
  await page.getByRole("button", { name: "Ajustes" }).first().click();
  const offline = page.getByRole("region", { name: "Acceso sin conexión" });
  await expect(offline.getByRole("status")).toContainText("Atlas listo sin conexión", { timeout: 20_000 });
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.updateViaCache)).toBe("none");
  // Model a browser evicting an asset while the tab is still open.
  const key = await page.evaluate(async () => (await caches.keys()).find((name) => name.startsWith("terralog-assets-")));
  expect(key).toBeTruthy();
  await page.evaluate(async (name) => { await (await caches.open(name!)).delete("/data/cities.json"); }, key);
  await offline.getByRole("button", { name: "Volver a comprobar" }).click();
  await expect(offline.getByRole("status")).toContainText("Atlas listo sin conexión", { timeout: 20_000 });
  expect(await page.evaluate(async () => !!await caches.match("/data/cities.json"))).toBe(true);
  expect((await page.goto("/a-route-that-does-not-exist"))?.status()).toBe(404);

  await context.setOffline(true);
  await page.goto("/");
  await expect(page.getByTestId("map")).toBeVisible();
  await page.getByRole("button", { name: "Lugares" }).first().click();
  await expect(page.getByRole("list", { name: /Lista de lugares/ })).toContainText("Madrid"); // IndexedDB data offline
  await page.getByRole("button", { name: "Bitácora" }).first().click();
  await expect(page.getByRole("complementary", { name: "Bitácora" }).getByRole("button", { name: /Madrid/ })).toBeVisible();
  await box.fill("barcelona");
  await expect(page.getByRole("option", { name: /Barcelona España/ }).first()).toBeVisible({ timeout: 15_000 }); // cached cities.json
  await context.setOffline(false);
});

test("production: SEO endpoints (robots, Open Graph image, social meta) and a calendar-clean map dataset", async ({ page }) => {
  const robots = await page.request.get("/robots.txt");
  expect(robots.ok()).toBe(true);
  expect(await robots.text()).toContain("Sitemap: http://localhost:3200/sitemap.xml");
  const sitemap = await page.request.get("/sitemap.xml");
  expect(await sitemap.text()).toContain("<loc>http://localhost:3200/acerca</loc>");
  const og = await page.request.get("/opengraph-image");
  expect(og.ok()).toBe(true);
  expect(og.headers()["content-type"]).toContain("image/png");
  const favicon = await page.request.get("/favicon.ico");
  expect(favicon.ok()).toBe(true);
  expect(favicon.headers()["content-type"]).toContain("image/");
  await page.goto("/");
  await expect(page.locator('link[rel="canonical"]')).toHaveJSProperty("href", "http://localhost:3200/");
  const data = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(data!)).toMatchObject({ "@type": "WebApplication", name: "TERRALOG" });
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /TERRALOG/);
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /atlas/i);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/acerca");
  await expect(page.getByRole("heading", { name: "Tu atlas personal de viajes" })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "http://localhost:3200/acerca");
  await expect(page.getByRole("link", { name: "Abrir el atlas" })).toHaveAttribute("href", "/");
  await page.getByRole("heading", { name: "Un atlas que llevás con vos" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("heading", { name: "Un atlas que llevás con vos" })).toBeInViewport();
  const geo = await (await page.request.get("/data/countries.geojson")).json();
  const jump = (g: { type: string; coordinates: number[][][] | number[][][][] }) => {
    const polys = (g.type === "Polygon" ? [g.coordinates] : g.coordinates) as number[][][][];
    let m = 0; for (const p of polys) for (const r of p) for (let i = 1; i < r.length; i++) m = Math.max(m, Math.abs(r[i][0] - r[i - 1][0]));
    return m;
  };
  const bad = geo.features.filter((f: { properties: { iso2: string }; geometry: never }) => f.properties.iso2 !== "AQ" && jump(f.geometry) > 180);
  expect(bad).toHaveLength(0);
});
