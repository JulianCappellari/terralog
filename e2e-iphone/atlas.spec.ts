import { expect, test, type Page } from "@playwright/test";

// Desktop WebKit emulates iPhone touch and layout. Model the native keyboard's visual viewport
// separately because Playwright does not launch the iOS software keyboard.
async function modelKeyboard(page: Page) {
  await page.addInitScript(() => {
    const viewport = window.visualViewport!;
    window.addEventListener("test-keyboard", (event) => {
      const { height, offset } = (event as CustomEvent<{ height?: number; offset?: number }>).detail;
      if (height) {
        Object.defineProperty(viewport, "height", { configurable: true, value: height });
        Object.defineProperty(viewport, "offsetTop", { configurable: true, value: offset ?? 0 });
      } else {
        Reflect.deleteProperty(viewport, "height");
        Reflect.deleteProperty(viewport, "offsetTop");
      }
      viewport.dispatchEvent(new Event("resize"));
      viewport.dispatchEvent(new Event("scroll"));
    });
  });
}

async function keyboard(page: Page, height?: number, offset?: number) {
  await page.evaluate((detail) => window.dispatchEvent(new CustomEvent("test-keyboard", { detail })), { height, offset });
}

async function openBarcelona(page: Page) {
  const search = page.getByRole("combobox", { name: "Buscar lugares" });
  await search.fill("barcelona");
  const result = page.getByRole("option", { name: /Barcelona España/ }).first();
  await expect(result).toBeVisible({ timeout: 12_000 });
  await result.tap();
}

test("installed iPhone viewport fits the bottom navigation again on resume", async ({ page }, testInfo) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await modelKeyboard(page);
  await page.goto("/");
  const shell = page.locator(".atlas-shell");
  const nav = page.getByRole("navigation");
  const installedHeight = page.viewportSize()!.height - 54;
  await expect(shell).toHaveAttribute("data-standalone", "");
  await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute("content", "black");
  await page.evaluate((height) => {
    Object.defineProperty(window.visualViewport!, "height", { configurable: true, value: height });
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  }, installedHeight);
  const navBottom = async () => {
    const box = (await nav.boundingBox())!;
    return box.y + box.height;
  };
  await expect.poll(navBottom).toBeCloseTo(installedHeight, 0);
  await expect.poll(() => page.getByTestId("map").evaluate((map) => map.getBoundingClientRect().bottom))
    .toBeLessThan(installedHeight);
  await openBarcelona(page);
  await page.getByRole("button", { name: "Registrar visita" }).tap();
  const notes = page.getByRole("textbox", { name: "Notas" });
  await notes.tap();
  await keyboard(page, 330, 22);
  await expect(shell).toHaveAttribute("data-keyboard", "form");
  await expect(nav).toBeHidden();
  await page.getByRole("button", { name: "Cerrar teclado" }).tap();
  await keyboard(page, installedHeight);
  await expect.poll(navBottom).toBeCloseTo(installedHeight, 0);
  await nav.getByRole("button", { name: "Mapa", exact: true }).tap({ timeout: 5_000 });
  await shell.screenshot({ path: testInfo.outputPath("pantalla-de-inicio.png") });
});

test("touch opens, expands and restores the map sheet", async ({ page }, testInfo) => {
  await page.goto("/");
  await openBarcelona(page);
  const panel = page.getByRole("complementary", { name: "Ficha del lugar" });
  const map = page.getByTestId("map");
  await expect(panel.getByRole("heading", { name: "Barcelona" })).toBeVisible();
  await expect(map).toBeVisible();
  await expect(map.locator("canvas")).toBeVisible();
  await expect.poll(() => map.locator("canvas").evaluate((canvas) => ({
    deviceRatio: window.devicePixelRatio,
    mapRatio: canvas instanceof HTMLCanvasElement ? canvas.width / canvas.clientWidth : 0,
  }))).toMatchObject({ deviceRatio: 3, mapRatio: expect.closeTo(1.5, 1) });
  await panel.getByRole("button", { name: "Expandir panel" }).tap();
  await expect(map).toBeHidden();
  await panel.getByRole("button", { name: "Reducir panel" }).tap();
  await expect(map).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("ficha-iphone.png") });
  await panel.getByRole("button", { name: "Cerrar", exact: true }).tap();
  await expect(panel).toHaveCount(0);
});

test("a visual keyboard keeps map search and focused visit fields above it", async ({ page }, testInfo) => {
  await modelKeyboard(page);
  await page.goto("/");
  await openBarcelona(page);
  const search = page.getByRole("combobox", { name: "Buscar lugares" });
  await search.tap();
  await keyboard(page, 330, 22);
  await search.fill("madrid");
  const result = page.getByRole("option", { name: /Madrid España/ }).first();
  await expect(result).toBeVisible();
  await expect(page.getByRole("button", { name: "Cerrar teclado" })).toBeVisible();
  const resultBounds = (await result.boundingBox())!;
  expect(resultBounds.y).toBeGreaterThanOrEqual(22);
  expect(resultBounds.y + resultBounds.height).toBeLessThanOrEqual(352);
  await result.tap();
  await keyboard(page);
  await page.getByRole("button", { name: "Registrar visita" }).tap();
  const form = page.getByRole("form", { name: "Guardar visita" });
  const notes = form.getByRole("textbox", { name: "Notas" });
  await notes.tap();
  await keyboard(page, 330, 22);
  await expect.poll(async () => {
    const bounds = (await notes.boundingBox())!;
    return bounds.y >= 22 && bounds.y + bounds.height <= 352;
  }).toBe(true);
  await notes.fill("Prueba de teclado");
  await page.locator(".atlas-shell").screenshot({ path: testInfo.outputPath("teclado-iphone.png") });
  await page.setViewportSize({ width: 852, height: 393 });
  await keyboard(page, 205);
  await expect(page.getByRole("button", { name: "Cerrar teclado" })).toBeVisible();
  await expect(notes).toHaveValue("Prueba de teclado");
  await expect.poll(async () => {
    const bounds = (await notes.boundingBox())!;
    return bounds.y >= 0 && bounds.y + bounds.height <= 205;
  }).toBe(true);
  await page.getByRole("button", { name: "Cerrar teclado" }).tap();
  await expect(notes).not.toBeFocused();
  await keyboard(page);
  await expect(page.getByRole("navigation").getByRole("button", { name: "Más", exact: true })).toBeVisible();
  await form.getByRole("button", { name: "Guardar visita" }).tap();
  await expect(page.getByText("Prueba de teclado")).toBeVisible();
});

test("first online visit can be reopened offline with the local city index", async ({ page, context }) => {
  await page.goto("/");
  await openBarcelona(page);
  await page.getByRole("button", { name: "Favorito" }).tap();
  await expect(page.getByRole("button", { name: "Favorito" })).toHaveAttribute("aria-pressed", "true");
  const nav = page.getByRole("navigation");
  await nav.getByRole("button", { name: "Más", exact: true }).tap();
  await page.getByRole("button", { name: "Ajustes", exact: true }).tap();
  const offline = page.getByRole("region", { name: "Acceso sin conexión" });
  await expect(offline.getByRole("status")).toContainText("Atlas listo sin conexión", { timeout: 20_000 });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId("map")).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate(() => fetch("/robots.txt", { cache: "no-store" }).then(() => false, () => true))).toBe(true);
  await expect(page.getByText("Sin conexión", { exact: true })).toBeVisible();
  await nav.getByRole("button", { name: "Lugares", exact: true }).tap();
  await expect(page.getByRole("list", { name: /Lista de lugares/ })).toContainText("Barcelona");
  await nav.getByRole("button", { name: "Mapa", exact: true }).tap();
  const filtersButton = page.getByRole("button", { name: "Filtros", exact: true });
  await filtersButton.tap();
  const filters = page.getByRole("region", { name: "Filtrar el mapa" });
  await filters.getByText("Visitados", { exact: true }).tap();
  await filters.getByRole("button", { name: "Cerrar filtros" }).tap();
  await expect(page.getByText("No hay lugares con estos filtros.", { exact: true })).toBeVisible();
  await expect(page.locator(".tl-pin")).toHaveCount(0);
  await page.getByRole("button", { name: "Filtros (1 activo)" }).tap();
  await filters.getByText("Favoritos", { exact: true }).tap();
  await expect(page.locator(".tl-pin")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Filtros (2 activos)" })).toBeVisible();
  await filters.getByRole("button", { name: "Limpiar" }).tap();
  await filters.getByRole("button", { name: "Cerrar filtros" }).tap();
  await page.getByRole("combobox", { name: "Buscar lugares" }).fill("madrid");
  await expect(page.getByRole("option", { name: /Madrid España/ }).first()).toBeVisible();
});
