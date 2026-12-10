import { expect, test } from "@playwright/test";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 640 } });

test("320px touch flow: search, register, filter in the journal, reopen the place", async ({ page }, testInfo) => {
  await page.goto("/");
  const nav = page.getByRole("navigation");
  for (const label of ["Mapa", "Lugares", "Viajes", "Más"]) {
    const button = nav.getByRole("button", { name: label, exact: true });
    await expect(button).toBeVisible();
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  const search = page.getByRole("combobox", { name: "Buscar lugares" });
  await search.fill("barcelona");
  await page.getByRole("option", { name: /Barcelona España/ }).first().tap();
  await page.getByRole("button", { name: "Registrar visita" }).tap();
  const form = page.getByRole("form", { name: "Guardar visita" });
  await expect(form).toBeFocused();
  await form.getByLabel("Desde · Año").fill("2020");
  await form.getByRole("button", { name: "Guardar visita" }).tap();
  await expect(page.getByText("Visitas · 1")).toBeVisible();
  await nav.getByRole("button", { name: "Más", exact: true }).tap();
  await page.getByRole("button", { name: "Bitácora" }).tap();
  const journal = page.getByRole("complementary", { name: "Bitácora" });
  await expect(journal.getByRole("heading", { name: "2020" })).toBeVisible();
  await journal.getByRole("button", { name: "Planeadas" }).tap();
  await expect(journal.getByRole("status")).toContainText("No hay registros");
  await journal.getByRole("button", { name: "Completadas", exact: true }).tap();
  const entry = journal.getByRole("button", { name: /Barcelona/ });
  await expect(entry).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(page.getByText("Visita guardada")).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath("bitacora-320.png") });
  await entry.tap();
  await expect(page.getByRole("heading", { name: "Barcelona" })).toBeVisible();
  await expect(search).toBeVisible();
  await page.waitForFunction(() => {
    const map = (window as unknown as { __terralogMap?: { getCenter(): { lng: number }; isMoving(): boolean } }).__terralogMap;
    return map && Math.abs(map.getCenter().lng - 2.16) < 0.1 && !map.isMoving();
  });
  await page.screenshot({ path: testInfo.outputPath("mapa-ficha-320.png") });
});

test("map tools create a custom place and support a short landscape viewport", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/");
  const layers = page.getByRole("button", { name: "Capas" });
  await layers.tap();
  await page.getByRole("button", { name: "Crear lugar en el centro" }).tap();
  const panel = page.getByRole("complementary", { name: "Ficha del lugar" });
  await panel.getByRole("textbox", { name: "Nombre del lugar" }).fill("Mirador propio");
  await panel.getByRole("button", { name: "Crear lugar" }).tap();
  await expect(page.getByText("Lugar guardado")).toBeVisible();
  await page.getByRole("navigation").getByRole("button", { name: "Lugares" }).tap();
  const list = page.getByRole("list", { name: /Lista de lugares/ });
  await expect(list).toContainText("Mirador propio");
  await expect(page.getByText("Lugar guardado")).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath("lugares-apaisado.png") });
  await list.getByRole("button", { name: /Mirador propio/ }).tap();
  await panel.getByRole("button", { name: "Desanclar lugar" }).tap();
  await expect(page.getByText("Lugar desanclado")).toBeVisible();
  await page.getByRole("navigation").getByRole("button", { name: "Lugares" }).tap();
  await expect(list).toHaveCount(0);
});

test("tablet keeps a usable map beside the workspace", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 820, height: 1024 });
  await page.goto("/");
  await page.getByRole("navigation").getByRole("button", { name: "Viajes" }).tap();
  const panel = page.getByRole("complementary", { name: "Viajes" });
  await expect(panel.getByRole("heading", { name: "Viajes" })).toBeVisible();
  const map = await page.getByTestId("map").boundingBox();
  const side = await panel.boundingBox();
  expect(map!.width).toBeGreaterThan(270);
  expect(map!.x + map!.width).toBeLessThanOrEqual(side!.x);
  await page.waitForFunction(() => {
    const map = (window as unknown as { __terralogMap?: { getSource(id: string): unknown; isSourceLoaded(id: string): boolean } }).__terralogMap;
    return map?.getSource("countries") && map.isSourceLoaded("countries");
  });
  await page.screenshot({ path: testInfo.outputPath("viajes-tablet.png") });
});
