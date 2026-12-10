import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function searchAndOpen(page: Page, q: string, label: string) {
  const box = page.getByRole("combobox", { name: "Buscar lugares" });
  await box.click();
  await box.fill(q);
  const opt = page.getByRole("option", { name: new RegExp(label) }).first();
  await expect(opt).toBeVisible({ timeout: 15_000 }); // cities load lazily
  await opt.click();
}

async function logVisit(page: Page, year: string) {
  await page.getByRole("button", { name: "Registrar visita" }).click();
  await page.getByLabel("Desde · Año").fill(year);
  await page.getByRole("button", { name: "Guardar visita" }).click();
}

test.beforeEach(async ({ page }) => { await page.goto("/"); await expect(page.getByTestId("map")).toBeVisible(); });

test("visit derives country + stats, persists, and deleting recomputes", async ({ page }) => {
  await searchAndOpen(page, "barcelona", "Barcelona España");
  await logVisit(page, "2019");
  await logVisit(page, "2021");
  await expect(page.getByText("Visitas · 2")).toBeVisible();

  await page.getByRole("button", { name: "Estadísticas" }).first().click();
  await expect(page.getByRole("region", { name: "Progreso mundial" })).toContainText("1");
  await expect(page.locator("dt", { hasText: "Visitas" }).locator("..")).toContainText("2");
  await expect(page.locator("dt", { hasText: "Ciudades" }).locator("..")).toContainText("1");

  await page.reload();
  await page.getByRole("button", { name: "Lugares" }).first().click();
  await expect(page.getByRole("list", { name: /Lista de lugares/ })).toContainText("Barcelona");

  await page.getByRole("button", { name: /Barcelona/ }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Eliminar visita" }).first().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar visita" }).click();
  }
  await page.getByRole("button", { name: "Estadísticas" }).first().click();
  await expect(page.getByText("Aún no hay datos")).toBeVisible();
});

test("planned (future) visit does not count as history", async ({ page }) => {
  await searchAndOpen(page, "tokyo", "Tokyo|Tōkyō|Tokio");
  await logVisit(page, "2100");
  await page.getByRole("button", { name: "Estadísticas" }).first().click();
  await expect(page.locator("dt", { hasText: "Viajes futuros" }).locator("..")).toContainText("1");
  await expect(page.locator("dt", { hasText: "Visitas" }).locator("..")).toContainText("0");
});

test("manual country mark counts only the country", async ({ page }) => {
  await searchAndOpen(page, "alemania", "Alemania");
  await page.getByRole("button", { name: "Marcar como conocido" }).click();
  await page.getByRole("button", { name: "Estadísticas" }).first().click();
  await expect(page.locator("dt", { hasText: "Ciudades" }).locator("..")).toContainText("0");
  await expect(page.getByRole("region", { name: "Progreso mundial" })).toContainText("1");
});

test("backup export downloads valid JSON", async ({ page }) => {
  await searchAndOpen(page, "francia", "Francia");
  await page.getByRole("button", { name: "Favorito" }).click();
  await page.getByRole("button", { name: "Ajustes" }).first().click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Exportar respaldo/ }).click()]);
  const path = await dl.path();
  const json = JSON.parse(await (await import("node:fs/promises")).readFile(path, "utf8"));
  expect(json.app).toBe("terralog");
  expect(json.places).toHaveLength(1);
});

test("language and theme switch", async ({ page }) => {
  await page.getByRole("button", { name: "Ajustes" }).first().click();
  await page.getByRole("button", { name: "Claro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("button", { name: "Stats" }).first()).toBeVisible();
});

test("a11y: no serious/critical axe violations on the shell", async ({ page }) => {
  const r = await new AxeBuilder({ page }).disableRules(["color-contrast"]).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
});

test("mobile: bottom nav and sheet", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const page = await ctx.newPage();
  await page.goto("/");
  await page.getByRole("navigation").last().getByRole("button", { name: "Lugares" }).click();
  await expect(page.getByRole("heading", { name: "Mis lugares" })).toBeVisible();
  await ctx.close();
});

test("trip: stops, estimated distance, reorder, playback, persistence; trip does not alter history", async ({ page }) => {
  await page.getByRole("button", { name: "Viajes" }).first().click();
  await page.getByRole("button", { name: "Nuevo viaje" }).click();
  await page.getByLabel("Nombre del viaje").fill("Iberia");
  await page.getByRole("button", { name: "Crear" }).click();
  const add = page.getByRole("combobox", { name: "Añadir parada (buscar lugar)" });
  for (const [q, label] of [["barcelona", "Barcelona España"], ["madrid", "Madrid España"]] as const) {
    await add.click(); await add.fill(q);
    await page.getByRole("option", { name: new RegExp(label) }).first().click({ timeout: 15_000 });
  }
  await expect(page.getByTestId("trip-total")).toContainText("≈ 5"); // ~505 km
  await page.getByLabel(/Llegada en Madrid/).selectOption("train");
  await page.getByRole("button", { name: "Reproducir" }).click();
  await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reproducir" })).toBeVisible({ timeout: 20_000 }); // finished
  await page.getByRole("button", { name: "Bajar" }).first().click();

  await page.reload();
  await page.getByRole("button", { name: "Viajes" }).first().click();
  await expect(page.getByRole("button", { name: /Iberia/ })).toContainText("2 paradas");

  await page.getByRole("button", { name: "Estadísticas" }).first().click(); // planning a trip never counts as history
  await expect(page.getByText("Aún no hay datos")).toBeVisible();
});

test("passport stamps only real visits", async ({ page }) => {
  await searchAndOpen(page, "barcelona", "Barcelona España");
  await logVisit(page, "2019");
  await page.getByRole("button", { name: "Pasaporte" }).first().click();
  await expect(page.getByRole("img", { name: /Sello de España, 2019/ })).toBeVisible();
  await expect(page.getByText("1 país")).toBeVisible();
});

/** Inserts a minimal big-endian EXIF APP1 (GPS only) after the SOI marker of a JPEG. */
function withGps(jpeg: Buffer, lat: [number, number, number], lng: [number, number, number]): Buffer {
  const t = Buffer.alloc(128);
  t.write("MM", 0); t.writeUInt16BE(0x2a, 2); t.writeUInt32BE(8, 4);
  t.writeUInt16BE(1, 8); t.writeUInt16BE(0x8825, 10); t.writeUInt16BE(4, 12); t.writeUInt32BE(1, 14); t.writeUInt32BE(26, 18); t.writeUInt32BE(0, 22);
  t.writeUInt16BE(4, 26);
  const entry = (i: number, tag: number, type: number, count: number, val: () => void) => { const o = 28 + i * 12; t.writeUInt16BE(tag, o); t.writeUInt16BE(type, o + 2); t.writeUInt32BE(count, o + 4); val.call(null); return o + 8; };
  let o = entry(0, 1, 2, 2, () => {}); t.write("N", o);
  o = entry(1, 2, 5, 3, () => {}); t.writeUInt32BE(80, o);
  o = entry(2, 3, 2, 2, () => {}); t.write("E", o);
  o = entry(3, 4, 5, 3, () => {}); t.writeUInt32BE(104, o);
  [...lat, ...lng].forEach((v, i) => { t.writeUInt32BE(v, 80 + i * 8); t.writeUInt32BE(1, 84 + i * 8); });
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), Buffer.from([0, 0]), Buffer.from("Exif\0\0", "binary"), t]);
  app1.writeUInt16BE(app1.length - 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)]);
}

test("photos: compress, EXIF → confirmable suggestion, no auto-visit, EXIF stripped, lightbox, delete", async ({ page }) => {
  const b64 = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 400; c.height = 300; const x = c.getContext("2d")!; x.fillStyle = "#3b82f6"; x.fillRect(0, 0, 400, 300); return c.toDataURL("image/jpeg", 0.9).split(",")[1]; });
  const jpeg = withGps(Buffer.from(b64, "base64"), [41, 23, 6], [2, 10, 24]); // ≈ Barcelona
  const png = Buffer.from(await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 50; c.height = 50; return c.toDataURL("image/png").split(",")[1]; }), "base64");

  await page.getByRole("button", { name: "Fotos" }).first().click();
  await page.getByTestId("photo-input").setInputFiles([
    { name: "bcn.jpg", mimeType: "image/jpeg", buffer: jpeg },
    { name: "plain.png", mimeType: "image/png", buffer: png },
    { name: "evil.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>1</script></svg>") },
  ]);
  await expect(page.getByRole("list", { name: "Fotos" }).getByRole("button")).toHaveCount(2, { timeout: 15_000 });
  await expect(page.getByText(/No se pudieron agregar 1/).first()).toBeVisible();

  const sug = page.getByRole("region", { name: "Ubicaciones sugeridas" });
  await expect(sug).toContainText("bcn.jpg");
  await expect(sug).toContainText("Barcelona");

  // stored copy carries no EXIF
  const hasExif = await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((res, rej) => { const r = indexedDB.open("terralog"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all: Array<{ blob: Blob }> = await new Promise((res) => { const q = db.transaction("mediaData").objectStore("mediaData").getAll(); q.onsuccess = () => res(q.result); });
    for (const { blob } of all) { const s = new TextDecoder("latin1").decode(await blob.arrayBuffer()); if (s.includes("Exif")) return true; }
    return all.length === 0;
  });
  expect(hasExif).toBe(false);

  await sug.getByRole("button", { name: "Asociar" }).click();
  await expect(page.getByRole("region", { name: "Ubicaciones sugeridas" })).toHaveCount(0);

  // confirming a location links the photo but never creates a visit
  await page.getByRole("button", { name: "Estadísticas" }).first().click();
  await expect(page.getByText("Aún no hay datos")).toBeVisible();
  await page.getByRole("button", { name: "Lugares" }).first().click();
  await expect(page.getByRole("list", { name: /Lista de lugares/ })).toContainText("Barcelona");

  await page.getByRole("button", { name: "Fotos" }).first().click();
  await page.getByRole("button", { name: /Abrir foto: bcn.jpg/ }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByRole("button", { name: "Favorita" }).click();
  await expect(dlg.getByRole("button", { name: "Favorita" })).toHaveAttribute("aria-pressed", "true");
  await dlg.getByRole("button", { name: "Eliminar foto" }).click();
  await dlg.getByRole("alertdialog").getByRole("button", { name: "Eliminar foto" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("list", { name: "Fotos" }).getByRole("button")).toHaveCount(1);
});

test("wishlist: fields persist, budgets sum per currency, nothing invented", async ({ page }) => {
  for (const [q, label, budget, cur] of [["tokyo", "Tokyo|Tokio|Tōkyō", "3000", "USD"], ["rome", "Rome Italia", "1200", "EUR"], ["lisbon", "Lisbon Portugal", "800", "EUR"]] as const) {
    await searchAndOpen(page, q, label);
    await page.getByRole("button", { name: "Quiero ir" }).click();
    const sec = page.getByRole("region", { name: "Planificación" });
    await expect(sec).toBeVisible();
    await sec.getByLabel("Presupuesto estimado").fill(budget);
    await sec.getByLabel("Moneda (ISO)").fill(cur);
    await sec.getByLabel("Moneda (ISO)").blur();
    await sec.getByRole("button", { name: "ene" }).click();
  }
  await page.reload();
  await page.getByRole("button", { name: "Lugares" }).first().click();
  await page.getByRole("button", { name: "Quiero ir", exact: true }).click();
  const totals = page.getByTestId("wish-totals");
  await expect(totals).toContainText(/2\.?000\s*€/); // 1200 + 800 EUR
  await expect(totals).toContainText(/3\.?000\s*US\$/);
  await expect(totals.locator("li")).toHaveCount(2); // EUR and USD never mixed
  await expect(page.getByRole("button", { name: /Rome|Lisbon|Tokyo|Tokio|Tōkyō/ }).first()).toContainText("ene"); // preferred season shown on the card
  // wishlisting is not a visit
  await page.getByRole("button", { name: "Estadísticas" }).first().click();
  await expect(page.getByText("Aún no hay datos")).toBeVisible();
});

test("achievements recompute after deleting; advanced stats; heatmap layer toggles", async ({ page }) => {
  await searchAndOpen(page, "barcelona", "Barcelona España");
  await logVisit(page, "2019");
  await searchAndOpen(page, "tokyo", "Tokyo|Tokio|Tōkyō");
  await logVisit(page, "2021");
  await page.getByRole("button", { name: "Estadísticas" }).first().click();
  await expect(page.getByTestId("ach-count")).toContainText("2 de 15"); // first country + first intercontinental
  await expect(page.getByRole("heading", { name: "Análisis" })).toBeVisible();
  await expect(page.getByRole("img", { name: /2019: 1, 2021: 2|2019: 1/ }).first()).toBeVisible();

  await page.getByRole("button", { name: "Lugares" }).first().click();
  await page.getByRole("button", { name: /Tokyo|Tokio|Tōkyō/ }).first().click();
  await page.getByRole("button", { name: "Eliminar visita" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar visita" }).click();
  await page.getByRole("button", { name: "Estadísticas" }).first().click();
  await expect(page.getByTestId("ach-count")).toContainText("1 de 15");

  await page.getByRole("button", { name: "Capas" }).click();
  await page.getByRole("checkbox", { name: "Mapa de calor" }).check();
  const vis = await page.evaluate(() => (window as unknown as { __terralogMap: { getLayoutProperty(l: string, p: string): string } }).__terralogMap.getLayoutProperty("heat", "visibility"));
  expect(vis).toBe("visible");
});

test("recommendations: explainable, budget-aware, missing data flagged", async ({ page }) => {
  for (const [q, label, budget] of [["lisbon", "Lisbon Portugal", "500"], ["tokyo", "Tokyo|Tokio|Tōkyō", "5000"]] as const) {
    await searchAndOpen(page, q, label);
    await page.getByRole("button", { name: "Quiero ir" }).click();
    const sec = page.getByRole("region", { name: "Planificación" });
    await sec.getByLabel("Presupuesto estimado").fill(budget);
    await sec.getByLabel("Moneda (ISO)").fill("EUR");
    await sec.getByLabel("Moneda (ISO)").blur();
  }
  await page.getByRole("button", { name: "Lugares" }).first().click();
  await page.getByRole("button", { name: "Quiero ir", exact: true }).click();
  const rec = page.getByRole("region", { name: "Recomendaciones" });
  await rec.getByLabel("Presupuesto máximo").fill("1000");
  await rec.getByLabel("Moneda", { exact: true }).fill("EUR");
  const first = rec.getByTestId("recs").locator("li").first();
  await expect(first).toContainText("Lisbon");
  await expect(first).toContainText("entra en tu límite");
  await expect(first).toContainText("sin datos"); // e.g. season/interests never invented
});

test("CSV import: valid rows added, unknown places skipped (never invented), export round-trips", async ({ page }) => {
  await page.waitForFunction(() => !!(window as unknown as { __terralogMap?: unknown }).__terralogMap);
  await page.getByRole("button", { name: "Ajustes" }).first().click();
  page.on("dialog", (d) => void d.accept());
  const csv = "place,country_iso2,start,end,rating,notes\nBarcelona,ES,2019-05-01,2019-05-08,4,\"playa, tapas\"\nAtlantis,,2020,,,\nParis,FR,2022-13,,,\n";
  await page.getByLabel("Importar visitas (CSV)").setInputFiles({ name: "v.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("1 visitas importadas, 2 filas omitidas")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Estadísticas" }).first().click();
  await expect(page.getByText("Aún no hay datos")).toBeHidden();

  await page.getByRole("button", { name: "Ajustes" }).first().click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Exportar visitas \(CSV\)/ }).click()]);
  const text = await (await import("node:fs/promises")).readFile((await dl.path())!, "utf8");
  expect(text).toContain("Barcelona");
  expect(text).toContain('"playa, tapas"');
  expect(text).not.toContain("Atlantis");
});

test("trip: expenses per currency (no conversion) and GPX export", async ({ page }) => {
  await page.getByRole("button", { name: "Viajes" }).first().click();
  await page.getByRole("button", { name: "Nuevo viaje" }).click();
  await page.getByLabel("Nombre del viaje").fill("Gastos");
  await page.getByRole("button", { name: "Crear" }).click();
  const add = page.getByRole("combobox", { name: "Añadir parada (buscar lugar)" });
  for (const [q, label] of [["barcelona", "Barcelona España"], ["madrid", "Madrid España"]] as const) {
    await add.click(); await add.fill(q);
    await page.getByRole("option", { name: new RegExp(label) }).first().click({ timeout: 15_000 });
  }
  const exp = page.getByRole("region", { name: "Gastos" });
  const addExpense = async (label: string, amount: string, cur: string) => {
    await exp.getByLabel("Concepto").fill(label); await exp.getByLabel("Monto").fill(amount); await exp.getByLabel("Moneda").fill(cur);
    await exp.getByRole("button", { name: "Agregar gasto" }).click();
  };
  await addExpense("Hotel", "120.50", "EUR");
  await addExpense("Taxi", "30", "USD");
  await expect(exp.getByTestId("expense-totals")).toContainText(/120,50.*€.*\+.*30,00.*US\$|120,50.*€.*\+.*US\$.*30,00/);
  await exp.getByLabel("Concepto").fill("x"); await exp.getByLabel("Monto").fill("3"); await exp.getByLabel("Moneda").fill(""); // no currency → rejected
  await exp.getByRole("button", { name: "Agregar gasto" }).click();
  await expect(exp.getByRole("listitem")).toHaveCount(2); // rejected: no currency

  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar GPX" }).click()]);
  const gpx = await (await import("node:fs/promises")).readFile((await dl.path())!, "utf8");
  expect(gpx).toContain("<rtept");
  expect(gpx).toContain("Barcelona");
  await page.reload();
  await page.getByRole("button", { name: "Viajes" }).first().click();
  await page.getByRole("button", { name: /Gastos/ }).first().click();
  await expect(page.getByRole("region", { name: "Gastos" }).getByRole("listitem")).toHaveCount(2); // persisted
});

test("backup with photos round-trips; last backup is recorded; invalid file shows a localized error", async ({ page }) => {
  page.on("dialog", (d) => void d.accept());
  const png = Buffer.from(await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 60; c.height = 40; const x = c.getContext("2d")!; x.fillStyle = "#ef4444"; x.fillRect(0, 0, 60, 40); return c.toDataURL("image/png").split(",")[1]; }), "base64");
  await page.getByRole("button", { name: "Fotos" }).first().click();
  await page.getByTestId("photo-input").setInputFiles({ name: "rojo.png", mimeType: "image/png", buffer: png });
  await expect(page.getByRole("list", { name: "Fotos" }).getByRole("button")).toHaveCount(1, { timeout: 15_000 });

  await page.getByRole("button", { name: "Ajustes" }).first().click();
  await expect(page.getByTestId("last-backup")).toHaveText("Nunca");
  await page.getByLabel(/Incluir fotos en el respaldo/).check();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Exportar respaldo/ }).click()]);
  const path = (await dl.path())!;
  const json = JSON.parse(await (await import("node:fs/promises")).readFile(path, "utf8"));
  expect(json.media).toHaveLength(1);
  expect(json.media[0].full).toMatch(/^data:image\/jpeg;base64,/);
  await expect(page.getByTestId("last-backup")).not.toHaveText("Nunca");

  // delete the photo, then restore everything from the file
  await page.getByRole("button", { name: "Fotos" }).first().click();
  await page.getByRole("button", { name: /Abrir foto: rojo.png/ }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByRole("button", { name: "Eliminar foto" }).click();
  await dlg.getByRole("alertdialog").getByRole("button", { name: "Eliminar foto" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("list", { name: "Fotos" })).toHaveCount(0);

  await page.getByRole("button", { name: "Ajustes" }).first().click();
  await page.getByLabel("Restaurar respaldo").setInputFiles(path);
  await expect(page.getByText(/1 fotos/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Fotos" }).first().click();
  await expect(page.getByRole("list", { name: "Fotos" }).getByRole("button")).toHaveCount(1);

  await page.getByRole("button", { name: "Ajustes" }).first().click();
  await page.getByLabel("Restaurar respaldo").setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{nope") });
  await expect(page.getByText(/El archivo no es un JSON válido/)).toBeVisible();
});

test("first run: welcome card, dismissed for good; hidden once there is data", async ({ page }) => {
  const card = page.getByRole("region", { name: "Bienvenido a TERRALOG" });
  await expect(card).toBeVisible({ timeout: 8000 });
  await expect(card).toContainText("sin cuentas ni servidores");
  await card.getByRole("button", { name: "Cerrar bienvenida" }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await page.waitForFunction(() => !!(window as unknown as { __terralogMap?: unknown }).__terralogMap);
  await expect(page.getByRole("region", { name: "Bienvenido a TERRALOG" })).toHaveCount(0);
});

test("welcome 'Buscar un lugar' focuses the search; any data hides the card", async ({ page }) => {
  await page.getByRole("button", { name: "Buscar un lugar" }).click({ timeout: 8000 });
  await expect(page.getByRole("combobox", { name: "Buscar lugares" })).toBeFocused();
  await searchAndOpen(page, "francia", "Francia");
  await page.getByRole("button", { name: "Favorito" }).click();
  await page.keyboard.press("Escape"); // closes the place panel
  await expect(page.getByRole("region", { name: "Bienvenido a TERRALOG" })).toHaveCount(0);
});

test("first run follows the browser language (English)", async ({ browser }) => {
  const ctx = await browser.newContext({ locale: "en-US", baseURL: "http://localhost:3100" });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Settings" }).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Welcome to TERRALOG" })).toBeVisible({ timeout: 8000 });
  await ctx.close();
});

test("Esc closes the side panel; places list filters by name or country", async ({ page }) => {
  for (const [q, label] of [["barcelona", "Barcelona España"], ["lisbon", "Lisbon Portugal"]] as const) {
    await searchAndOpen(page, q, label);
    await page.getByRole("button", { name: "Favorito" }).click();
  }
  await page.getByRole("button", { name: "Lugares" }).first().click();
  const list = page.getByRole("list", { name: /Lista de lugares/ });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  const filter = page.getByLabel("Filtrar por nombre o país");
  await filter.fill("portu"); // matches the country name, accent/case-insensitive
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toContainText("Lisbon");
  await filter.fill("BARCE");
  await expect(list).toContainText("Barcelona");
  await filter.fill("zzz");
  await expect(page.getByText("Ningún lugar coincide con estos filtros.")).toBeVisible();
  await page.locator("main").click({ position: { x: 300, y: 400 } }); // leave the input
  await page.keyboard.press("Escape");
  await expect(page.getByRole("complementary")).toHaveCount(0);
});

test("map hover shows the city name, or the country name away from cities", async ({ page }) => {
  await page.waitForFunction(() => !!(window as unknown as { __terralogMap?: unknown }).__terralogMap);
  await page.waitForTimeout(1500);
  type M = { setProjection(p: { type: string }): void; jumpTo(o: object): void; project(l: [number, number]): { x: number; y: number }; getContainer(): HTMLElement };
  await page.evaluate(() => { const m = (window as unknown as { __terralogMap: M }).__terralogMap; m.setProjection({ type: "mercator" }); m.jumpTo({ center: [-3.7, 40.4], zoom: 4 }); });
  await page.waitForTimeout(1200);
  const at = (lng: number, lat: number) => page.evaluate(([a, b]) => { const m = (window as unknown as { __terralogMap: M }).__terralogMap; const p = m.project([a, b]); const r = m.getContainer().getBoundingClientRect(); return { x: r.left + p.x, y: r.top + p.y }; }, [lng, lat]);
  const tip = page.locator("main div.pointer-events-none").filter({ hasText: /^(Madrid|España)$/ });
  let pt = await at(-3.7, 40.4);
  await page.mouse.move(pt.x - 5, pt.y - 5); await page.mouse.move(pt.x, pt.y); await page.mouse.move(pt.x + 1, pt.y + 1);
  await expect(tip).toHaveText("Madrid");
  pt = await at(-5.5, 39.3); // inland Extremadura/Castilla: no reference city nearby
  await page.mouse.move(pt.x - 4, pt.y - 4); await page.mouse.move(pt.x, pt.y);
  await expect(tip).toHaveText("España");
});

test("lightbox is a real modal: focus trapped, Esc closes, focus returns to the opener", async ({ page }) => {
  const png = Buffer.from(await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 40; c.height = 40; return c.toDataURL("image/png").split(",")[1]; }), "base64");
  await page.getByRole("button", { name: "Fotos" }).first().click();
  await page.getByTestId("photo-input").setInputFiles({ name: "uno.png", mimeType: "image/png", buffer: png });
  const opener = page.getByRole("button", { name: /Abrir foto: uno.png/ });
  await expect(opener).toBeVisible({ timeout: 15_000 });
  await opener.focus(); await page.keyboard.press("Enter");
  const dlg = page.getByRole("dialog");
  await expect(dlg).toBeVisible();
  for (let i = 0; i < 14; i++) { // far more tabs than controls: focus must never leave the dialog
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dlg).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(page.getByRole("complementary")).toHaveCount(1); // Esc closed only the lightbox, not the panel
});

test("CSV: a 'completed' visit dated in the future is stored as planned and never counts as history", async ({ page }) => {
  page.on("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Ajustes" }).first().click();
  await page.getByLabel("Importar visitas (CSV)").setInputFiles({ name: "f.csv", mimeType: "text/csv", buffer: Buffer.from("place,country_iso2,status,start\nTokyo,JP,completed,2099-05\n") });
  await expect(page.getByText("1 visitas importadas")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Estadísticas" }).first().click();
  await expect(page.getByText("Aún no hay datos")).toBeVisible();
});

test("search accepts coordinates with decimal commas and hemisphere letters", async ({ page }) => {
  const box = page.getByRole("combobox", { name: "Buscar lugares" });
  await box.fill("41,38 2,17");
  await expect(page.getByRole("option", { name: /41\.3800, 2\.1700/ })).toBeVisible();
  await box.fill("34.6°S 58.4°O");
  await expect(page.getByRole("option", { name: /-34\.6000, -58\.4000/ })).toBeVisible();
});

test("visited countries are filled with their flag; the layer toggle removes it; no CSP errors", async ({ page }) => {
  const errs: string[] = []; page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  await searchAndOpen(page, "paris", "Paris Francia");
  await logVisit(page, "2024");
  const count = () => page.evaluate(() => (window as unknown as { __terralogMap: { getStyle(): { layers: { id: string }[] } } }).__terralogMap.getStyle().layers.filter((l) => l.id.startsWith("flag-FR")).length);
  await expect.poll(count, { timeout: 15_000 }).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Capas" }).click();
  await page.getByLabel("Banderas en países visitados").uncheck();
  await expect.poll(count).toBe(0);
  await page.getByLabel("Banderas en países visitados").check();
  await expect.poll(count, { timeout: 15_000 }).toBeGreaterThan(0);
  expect(errs.filter((e) => /Content Security Policy|Refused|Connecting to/.test(e))).toEqual([]);
});

test("city pins carry the name; clicking a pin opens the place", async ({ page }) => {
  await searchAndOpen(page, "barcelona", "Barcelona España");
  await logVisit(page, "2024");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !!(window as unknown as { __terralogMap?: { getZoom(): number } }).__terralogMap);
  await page.evaluate(() => (window as unknown as { __terralogMap: { jumpTo(o: object): void } }).__terralogMap.jumpTo({ center: [2.17, 41.38], zoom: 5 }));
  const pin = page.locator(".tl-pin", { hasText: "Barcelona" });
  await expect(pin).toBeVisible();
  await expect(pin.locator(".tl-label")).toBeVisible();
  await pin.locator("svg").click();
  await expect(page.getByRole("complementary").getByRole("heading", { name: /Barcelona/ })).toBeVisible();
});

test("build a trip from visits: real itinerary CSV → 12 stops in date order", async ({ page }) => {
  page.on("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Ajustes" }).first().click();
  await page.getByLabel("Importar visitas (CSV)").setInputFiles("examples/itinerario-europa-2025-2026.csv");
  await expect(page.getByText("12 visitas importadas")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Viajes" }).first().click();
  await page.getByRole("button", { name: "Desde mis visitas", exact: true }).click();
  const form = page.getByRole("form", { name: "Armar desde mis visitas" });
  await form.getByLabel("Desde").fill("2025-12-01");
  await form.getByLabel("Hasta").fill("2026-01-31");
  await form.getByLabel("Nombre del viaje").fill("Europa 2025-26");
  await form.getByRole("button", { name: "Armar viaje con 12 paradas" }).click();
  await expect(page.locator("input[value=\"Europa 2025-26\"]")).toBeVisible();
  const stops = page.locator("section[aria-labelledby=stops-h] ol > li");
  await expect(stops).toHaveCount(12);
  await expect(stops.first()).toContainText("Madrid", { timeout: 15_000 });
  await expect(stops.nth(1)).toContainText("Barcelona", { timeout: 15_000 });
  await expect(stops.last()).toContainText("Madrid", { timeout: 15_000 });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("mobile: full workspaces, expandable place preview and map framing", async ({ page }) => {
    page.on("dialog", (d) => void d.accept());
    await page.getByRole("button", { name: "Más", exact: true }).click();
    await page.getByRole("button", { name: "Ajustes" }).last().click();
    await page.getByLabel("Importar visitas (CSV)").setInputFiles("examples/itinerario-europa-2025-2026.csv");
    await expect(page.getByText("12 visitas importadas")).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Más", exact: true }).click();
    await page.getByRole("button", { name: "Estadísticas" }).last().click();
    const sheet = page.getByRole("complementary");
    const h = async () => (await sheet.boundingBox())!.height;
    await expect.poll(h).toBeGreaterThan(844 * 0.8);
    await expect(page.getByRole("combobox", { name: "Buscar lugares" })).toHaveCount(0);
    await page.getByRole("button", { name: "Mapa", exact: true }).click();
    await page.getByRole("combobox", { name: "Buscar lugares" }).fill("barcelona");
    await page.getByRole("option", { name: /Barcelona España/ }).first().tap();
    await expect.poll(h).toBeLessThan(844 * 0.5);
    await page.getByRole("button", { name: "Expandir panel" }).click();
    await expect.poll(h).toBeGreaterThan(844 * 0.8);
    await page.getByRole("button", { name: "Reducir panel" }).click();
    await expect.poll(h).toBeLessThan(844 * 0.5);
    // swipe down on the handle closes it
    const hb = (await page.getByRole("button", { name: "Expandir panel" }).boundingBox())!;
    await page.mouse.move(hb.x + hb.width / 2, hb.y + 10); await page.mouse.down(); await page.mouse.move(hb.x + hb.width / 2, hb.y + 120, { steps: 6 }); await page.mouse.up();
    await expect(sheet).toHaveCount(0);
    // the framing button puts every pin inside the visible map
    await page.getByRole("button", { name: "Ver todos mis lugares" }).click();
    await expect(page.locator(".tl-pin")).toHaveCount(11);
    await expect.poll(() => page.locator(".tl-pin").evaluateAll((els) => els.every((e) => {
      const r = e.getBoundingClientRect();
      const map = e.closest(".maplibregl-map")!.getBoundingClientRect();
      return r.left >= map.left && r.right <= map.right && r.top >= map.top && r.bottom <= map.bottom;
    }))).toBe(true);
  });
});

test("CSV: a place missing from the city list is created only when the row gives explicit coordinates", async ({ page }) => {
  page.on("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Ajustes" }).first().click();
  const csv = "place,kind,country_iso2,lat,lng,visit_kind,status\nBayahibe,city,DO,18.3667,-68.8333,visit,completed\nLugarInventado,,,,,visit,completed\nMalCoord,city,DO,95,10,visit,completed\n";
  await page.getByLabel("Importar visitas (CSV)").setInputFiles({ name: "c.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("1 visitas importadas, 2 filas omitidas")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Lugares" }).first().click();
  const list = page.getByRole("list", { name: /Lista de lugares/ });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toContainText("Bayahibe");
});
