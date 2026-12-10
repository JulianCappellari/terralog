import { expect, test, type Page } from "@playwright/test";

async function visitBarcelona(page: Page) {
  await page.goto("/");
  const search = page.getByRole("combobox", { name: "Buscar lugares" });
  await search.fill("barcelona");
  await page.getByRole("option", { name: /Barcelona España/ }).first().tap();
  await page.getByRole("button", { name: "Registrar visita", exact: true }).tap();
  await page.getByLabel("Desde · Año").fill("2024");
  await page.getByRole("button", { name: "Guardar visita", exact: true }).tap();
  await expect(page.getByText("Visitas · 1")).toBeVisible();
}

test("Safari-sized trips stay visible and date fields fit while building from visits", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await visitBarcelona(page);
  const nav = page.getByRole("navigation");
  await nav.getByRole("button", { name: "Viajes", exact: true }).tap();
  const panel = page.getByRole("complementary", { name: "Viajes", exact: true });
  await panel.getByRole("button", { name: "Nuevo viaje", exact: true }).tap();
  const newTrip = panel.getByRole("form", { name: "Nuevo viaje" });
  await newTrip.getByLabel("Nombre del viaje").fill("Próximas vacaciones");
  await newTrip.getByRole("button", { name: "Crear", exact: true }).tap();
  await panel.getByRole("button", { name: "Volver", exact: true }).tap();
  const saved = panel.getByRole("button", { name: /Próximas vacaciones/ });
  await expect(saved).toBeInViewport();
  const fromVisits = panel.getByRole("button", { name: "Desde mis visitas", exact: true });
  const form = panel.getByRole("form", { name: "Armar desde mis visitas", exact: true });
  await expect(form).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("viajes-320.png"), scale: "css" });
  await fromVisits.tap();
  const start = form.getByLabel("Desde", { exact: true });
  const end = form.getByLabel("Hasta", { exact: true });
  const bounds = (await form.boundingBox())!;
  const a = (await start.boundingBox())!;
  const b = (await end.boundingBox())!;
  for (const date of [a, b]) {
    expect(date.x).toBeGreaterThanOrEqual(bounds.x);
    expect(date.x + date.width).toBeLessThanOrEqual(bounds.x + bounds.width);
    expect(date.height).toBeGreaterThanOrEqual(44);
  }
  expect(a.y + a.height).toBeLessThanOrEqual(b.y);
  await start.fill("2024-12-31");
  await end.fill("2024-01-01");
  await expect(form.getByRole("alert")).toContainText("fecha de fin");
  await expect(form.getByRole("button", { name: "Crear", exact: true })).toBeDisabled();
  await start.fill("2024-01-01");
  await end.fill("2024-12-31");
  await expect(form.getByRole("alert")).toHaveCount(0);
  await expect(form.getByRole("button", { name: "Armar viaje con 1 parada", exact: true })).toBeEnabled();
  await page.screenshot({ path: testInfo.outputPath("rango-fechas-320.png"), scale: "css" });
  await form.getByRole("button", { name: "Cancelar", exact: true }).tap();
  await expect(form).toHaveCount(0);
  await expect(fromVisits).toBeFocused();
  await expect(saved).toBeVisible();
});

test("narrow workspaces have an accessible heading and stay within their scroll width", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await visitBarcelona(page);
  const nav = page.getByRole("navigation");
  for (const name of ["Lugares", "Bitácora", "Pasaporte", "Fotos", "Estadísticas", "Ajustes"]) {
    if (name === "Lugares") await nav.getByRole("button", { name, exact: true }).tap();
    else {
      await nav.getByRole("button", { name: "Más", exact: true }).tap();
      await page.getByRole("button", { name, exact: true }).tap();
    }
    const panel = page.getByRole("complementary", { name, exact: true });
    await expect(panel.getByRole("heading", { level: 2 })).toBeVisible();
    const overflow = await panel.locator(".atlas-scroll").first().evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(overflow, name).toBeLessThanOrEqual(1);
  }
  const settings = page.getByRole("complementary", { name: "Ajustes" });
  await settings.getByRole("button", { name: "Tus datos", exact: true }).tap();
  await expect(settings.getByRole("heading", { name: "Tus datos", exact: true })).toBeFocused();
  await nav.getByRole("button", { name: "Mapa", exact: true }).tap();
  const search = page.getByRole("combobox", { name: "Buscar lugares" });
  await search.fill("cualquier palabra");
  await page.getByRole("button", { name: "Borrar búsqueda" }).tap();
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();
});
