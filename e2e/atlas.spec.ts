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
