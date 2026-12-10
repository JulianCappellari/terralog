import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Full axe pass (including colour contrast) over every panel in both themes.
const PANELS = ["Viajes", "Fotos", "Pasaporte", "Estadísticas", "Lugares", "Bitácora", "Ajustes"];

for (const theme of ["dark", "light"] as const) {
  test(`axe (incl. contrast) — all panels — ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); // no mid-transition colours
    await page.goto("/");
    await expect(page.getByTestId("map")).toBeVisible();
    // seed some data so panels render real content
    const box = page.getByRole("combobox", { name: "Buscar lugares" });
    await box.fill("barcelona");
    await page.getByRole("option", { name: /Barcelona España/ }).first().click({ timeout: 15_000 });
    await page.getByRole("button", { name: "Quiero ir" }).click();
    await page.getByRole("button", { name: "Registrar visita" }).click();
    await page.getByLabel("Desde · Año").fill("2019");
    await page.getByRole("button", { name: "Guardar visita" }).click();
    await page.getByRole("button", { name: "Ajustes" }).first().click();
    await page.getByRole("button", { name: theme === "dark" ? "Oscuro" : "Claro" }).click();

    const found: string[] = [];
    const scan = async (name: string) => {
      const r = await new AxeBuilder({ page }).exclude(".maplibregl-map").exclude("[data-nextjs-toast]").exclude("nextjs-portal").exclude("[data-nextjs-dev-tools-button]").exclude('div[data-title=""]').analyze();
      for (const v of r.violations) if (v.impact === "serious" || v.impact === "critical") found.push(`${name} · ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
    };
    await scan("place");
    for (const p of PANELS) { await page.getByRole("button", { name: p }).first().click(); await scan(p); }
    expect(found).toEqual([]);
  });
}
