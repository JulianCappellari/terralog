import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { Map as AtlasMap } from "maplibre-gl";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 640 } });

test("dense saved places stay shaped like pins and can be opened by touch", async ({ page }, testInfo) => {
  await page.goto("/");
  const nav = page.getByRole("navigation");
  await nav.getByRole("button", { name: "Más", exact: true }).tap();
  await page.getByRole("button", { name: "Ajustes", exact: true }).tap();
  page.on("dialog", (dialog) => void dialog.accept());
  const places = Array.from({ length: 52 }, (_, index) => {
    const id = randomUUID();
    return {
      id, entityId: `custom:${id}`, kind: "custom", name: `Pin ${index + 1}`, countryIso2: null,
      lat: 40.4 + Math.floor(index / 9) * 0.7, lng: -3.7 + index % 9 * 0.7,
      manualSaved: true, favorite: index % 2 === 0, createdAt: 1, updatedAt: 1,
    };
  });
  await page.getByLabel("Restaurar respaldo").setInputFiles({
    name: "atlas.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "terralog", schema: 1, places, visits: [] })),
  });
  await expect(page.getByText(/52 lugares/)).toBeVisible();
  await nav.getByRole("button", { name: "Mapa", exact: true }).tap();
  await page.waitForFunction(() => (window as unknown as { __terralogMap?: AtlasMap }).__terralogMap?.getLayer("my-places"));
  const point = await page.evaluate(() => {
    const map = (window as unknown as { __terralogMap: AtlasMap }).__terralogMap;
    map.jumpTo({ center: [-3.7, 40.4], zoom: 5 });
    const position = map.project([-3.7, 40.4]);
    return { x: position.x, y: position.y - 10 };
  });
  await expect.poll(() => page.evaluate(({ x, y }) => {
    const map = (window as unknown as { __terralogMap: AtlasMap }).__terralogMap;
    return {
      layer: map.getLayer("my-places")?.type,
      image: map.hasImage("pin-favorite"),
      hit: map.queryRenderedFeatures([x, y], { layers: ["my-places"] })[0]?.properties.n,
    };
  }, point)).toEqual({ layer: "symbol", image: true, hit: "Pin 1" });
  await expect(page.locator(".tl-pin")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("pines-densos.png") });
  await page.touchscreen.tap(point.x, point.y);
  await expect(page.getByRole("textbox", { name: "Nombre del lugar" })).toHaveValue("Pin 1");
});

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

test("320px filters combine visited, planned and wishlist places and can be cleared", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const search = page.getByRole("combobox", { name: "Buscar lugares" });
  const sheet = page.getByRole("complementary", { name: "Ficha del lugar" });

  for (const [query, city, action] of [
    ["barcelona", /Barcelona España/, "visited"],
    ["lima", /Lima Perú/, "planned"],
    ["paris", /Paris Francia/, "wishlist"],
  ] as const) {
    await search.fill(query);
    await page.getByRole("option", { name: city }).first().tap();
    if (action === "wishlist") {
      const wish = sheet.getByRole("button", { name: "Quiero ir", exact: true });
      await wish.tap();
      await expect(wish).toHaveAttribute("aria-pressed", "true");
    } else {
      await sheet.getByRole("button", { name: "Registrar visita" }).tap();
      if (action === "planned") await sheet.getByLabel("Desde · Año").fill("2099");
      await sheet.getByRole("button", { name: "Guardar visita" }).tap();
      await expect(sheet.getByText(action === "planned" ? "Planeada" : "Realizada", { exact: true })).toBeVisible();
    }
    await sheet.getByRole("button", { name: "Cerrar", exact: true }).tap();
  }
  const pins = () => page.locator(".tl-pin .tl-label").allTextContents().then((labels) => labels.sort());
  await expect.poll(pins).toEqual(["Barcelona", "Lima", "Paris"]);
  await page.getByRole("button", { name: "Filtros", exact: true }).tap();
  const filters = page.getByRole("region", { name: "Filtrar el mapa" });
  await filters.getByText("Visitados", { exact: true }).tap();
  await expect.poll(pins).toEqual(["Barcelona"]);
  await expect.poll(() => page.evaluate(() => {
    type DebugMap = { getFeatureState(feature: { source: string; id: string }): { s?: string }; getLayoutProperty(layer: string, name: string): string };
    const map = (window as unknown as { __terralogMap: DebugMap }).__terralogMap;
    return ["ES", "PE", "FR"].map((id) => map.getFeatureState({ source: "countries", id }).s).concat(map.getLayoutProperty("ref-cities", "visibility"));
  })).toEqual(["visited", "none", "none", "none"]);
  await filters.getByText("Planeados", { exact: true }).tap();
  await expect.poll(pins).toEqual(["Barcelona", "Lima"]);
  await filters.getByText("Visitados", { exact: true }).tap();
  await filters.getByText("Planeados", { exact: true }).tap();
  await filters.getByText("Quiero visitar", { exact: true }).tap();
  await expect.poll(pins).toEqual(["Paris"]);
  await expect(page.getByText("Visita guardada", { exact: true })).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath("filtros-mapamundi-320.png"), scale: "css" });
  await page.getByRole("button", { name: "Ver resultados" }).tap();
  await expect(filters).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Filtros (1 activo)" })).toBeVisible();
  await expect.poll(pins).toEqual(["Paris"]);
  await page.getByRole("button", { name: "Filtros (1 activo)" }).tap();
  await filters.getByRole("button", { name: "Limpiar" }).tap();
  await expect.poll(pins).toEqual(["Barcelona", "Lima", "Paris"]);
  await filters.getByRole("checkbox", { name: "Visitados" }).focus();
  await page.keyboard.press("Space");
  await expect.poll(pins).toEqual(["Barcelona"]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Filtros (1 activo)" })).toBeFocused();
});

test("touch panning, pinch zoom and native panel scrolling stay independent", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 660 });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 40.416, longitude: -3.703, accuracy: 10 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Mi ubicación" }).tap();
  await expect(page.locator(".tl-location")).toBeVisible();
  const camera = () => page.evaluate(() => {
    const map = (window as unknown as { __terralogMap: { getZoom(): number; getCenter(): { lng: number }; getPixelRatio(): number } }).__terralogMap;
    return { longitude: map.getCenter().lng, zoom: map.getZoom(), scale: map.getPixelRatio() };
  });
  await expect.poll(async () => Math.abs((await camera()).longitude - -3.703)).toBeLessThan(0.05);
  expect((await camera()).scale).toBeLessThanOrEqual(1.5);

  const cdp = await context.newCDPSession(page);
  type Point = { x: number; y: number };
  async function drag(start: Point[], end: Point[]) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: start });
    for (let step = 1; step <= 8; step++) {
      const touchPoints = start.map((point, i) => ({
        x: point.x + (end[i].x - point.x) * step / 8,
        y: point.y + (end[i].y - point.y) * step / 8,
      }));
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  const start = await camera();
  await drag([{ x: 140, y: 280 }], [{ x: 260, y: 310 }]);
  await expect.poll(async () => Math.abs((await camera()).longitude - start.longitude)).toBeGreaterThan(0.1);
  const zoom = (await camera()).zoom;
  await drag([{ x: 140, y: 280 }, { x: 240, y: 280 }], [{ x: 75, y: 280 }, { x: 305, y: 280 }]);
  await expect.poll(async () => (await camera()).zoom).toBeGreaterThan(zoom + 0.35);

  await page.getByRole("combobox", { name: "Buscar lugares" }).fill("madrid");
  await page.getByRole("option", { name: /Madrid España/ }).first().tap();
  await expect(page.locator(".tl-selection")).toBeVisible();
  const sheet = page.getByRole("complementary", { name: "Ficha del lugar" });
  await sheet.getByRole("button", { name: "Registrar hoy", exact: true }).tap();
  const scroll = sheet.locator(".atlas-scroll");
  await scroll.evaluate((element) => { element.scrollTop = 0; });
  const bounds = (await scroll.boundingBox())!;
  await drag([{ x: bounds.x + 9, y: bounds.y + 155 }], [{ x: bounds.x + 9, y: bounds.y + 20 }]);
  await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(50);
  await sheet.getByRole("button", { name: "Guardar visita" }).tap();
  await expect(sheet.getByText("Visitas · 1")).toBeVisible();
  await expect(page.locator(".tl-pin", { hasText: "Madrid" })).toHaveCount(1);
});

test("mobile passport saves an individual design, exports it and can reset it", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("combobox", { name: "Buscar lugares" }).fill("España");
  await page.getByRole("option", { name: /España País/ }).first().tap();
  await page.getByRole("button", { name: "Marcar como conocido" }).tap();
  await expect(page.getByRole("button", { name: "Quitar marca de conocido" })).toBeVisible();
  await expect(page.locator(".tl-pin", { hasText: "España" })).toHaveCount(1);
  await page.getByRole("button", { name: "Más", exact: true }).tap();
  await page.getByRole("button", { name: "Pasaporte", exact: true }).tap();
  await page.getByRole("button", { name: "Personalizar sello de España" }).tap();
  await page.getByRole("button", { name: "Rojo ladrillo" }).tap();
  await page.getByLabel("Forma").selectOption("octagon");
  await page.getByLabel("Símbolo").selectOption("mountain");
  await page.getByLabel("Texto corto (opcional)").fill("Ruta del norte");
  await page.getByRole("button", { name: "Guardar sello" }).tap();
  const stamp = page.getByRole("img", { name: /Sello de España/ });
  await expect(stamp).toHaveAttribute("src", /Ruta%20del%20norte/);
  await page.screenshot({ path: testInfo.outputPath("pasaporte-personalizado.png"), scale: "css" });
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar SVG" }).tap();
  const path = await (await downloadPromise).path();
  expect(await (await import("node:fs/promises")).readFile(path, "utf8")).toContain("Ruta del norte");
  await page.reload();
  await page.getByRole("button", { name: "Más", exact: true }).tap();
  await page.getByRole("button", { name: "Pasaporte", exact: true }).tap();
  await expect(stamp).toHaveAttribute("src", /Ruta%20del%20norte/);
  await page.getByRole("button", { name: "Personalizar sello de España" }).tap();
  await page.getByRole("button", { name: "Restablecer diseño" }).tap();
  await expect(stamp).not.toHaveAttribute("src", /Ruta%20del%20norte/);
});
