"use client";
import { useRef } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { toCSV, toGeoJSON } from "@/domain/exchange/exchange";
import { download } from "@/lib/download";
import { useAtlas } from "@/store/atlas";
import { exportBackup } from "@/application/repository";
import { cn } from "@/lib/cn";

const seg = (on: boolean) => cn("h-9 flex-1 rounded-lg text-sm transition", on ? "bg-[color:var(--accent)] font-semibold text-[color:var(--on-accent)]" : "hover:bg-[color:var(--panel-hi)]");

export function SettingsPanel() {
  const t = useTranslations("settings");
  const { locale, theme, units } = useAtlas();
  const set = useAtlas((s) => s.set);
  const restore = useAtlas((s) => s.restore);
  const importCsv = useAtlas((s) => s.importCsv);
  const csvFile = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);

  async function doExport() {
    const blob = new Blob([await exportBackup()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `terralog-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast.success(t("exported"));
  }
  async function doImport(f: File | undefined) {
    if (!f) return;
    try {
      if (f.size > 20 * 1024 * 1024) throw new Error("File too large");
      if (!window.confirm(t("importConfirm"))) return;
      const r = await restore(await f.text());
      toast.success(t("restored", r));
    } catch (e) { toast.error(`${t("importFail")}: ${e instanceof Error ? e.message : e}`); }
    finally { if (file.current) file.current.value = ""; }
  }
  const stamp = () => new Date().toISOString().slice(0, 10);
  function exportCsv() { const { places, visits } = useAtlas.getState(); download(`terralog-visits-${stamp()}.csv`, toCSV(places, visits), "text/csv;charset=utf-8"); toast.success(t("exported")); }
  function exportGeo() { const { places, visits } = useAtlas.getState(); download(`terralog-places-${stamp()}.geojson`, JSON.stringify(toGeoJSON(places, visits), null, 2), "application/geo+json"); toast.success(t("exported")); }
  async function doImportCsv(f: File | undefined) {
    if (!f) return;
    try {
      if (f.size > 5 * 1024 * 1024) throw new Error("File too large");
      if (!window.confirm(t("csvConfirm"))) return;
      const r = await importCsv(await f.text());
      const skipped = r.errors.length;
      toast[r.imported ? "success" : "error"](t("csvResult", { n: r.imported, skipped }), { description: skipped ? r.errors.slice(0, 5).map((e) => `L${e.line}: ${t(`csvReason.${e.reason}`)}`).join(" · ") : undefined });
    } catch (e) { toast.error(`${t("importFail")}: ${e instanceof Error ? e.message : e}`); }
    finally { if (csvFile.current) csvFile.current.value = ""; }
  }
  return (
    <div className="h-full space-y-5 overflow-y-auto p-4">
      <h2 className="text-lg font-semibold">{t("title")}</h2>
      <Group label={t("language")}>
        <button aria-pressed={locale === "es"} className={seg(locale === "es")} onClick={() => void set("locale", "es")}>Español</button>
        <button aria-pressed={locale === "en"} className={seg(locale === "en")} onClick={() => void set("locale", "en")}>English</button>
      </Group>
      <Group label={t("theme")}>
        <button aria-pressed={theme === "dark"} className={seg(theme === "dark")} onClick={() => void set("theme", "dark")}>{t("dark")}</button>
        <button aria-pressed={theme === "light"} className={seg(theme === "light")} onClick={() => void set("theme", "light")}>{t("light")}</button>
      </Group>
      <Group label={t("units")}>
        <button aria-pressed={units === "km"} className={seg(units === "km")} onClick={() => void set("units", "km")}>{t("km")}</button>
        <button aria-pressed={units === "mi"} className={seg(units === "mi")} onClick={() => void set("units", "mi")}>{t("mi")}</button>
      </Group>
      <section>
        <h3 className="mb-1 text-sm font-semibold">{t("data")}</h3>
        <p className="mb-1 text-xs text-[color:var(--muted)]">{t("dataNote")}</p>
        <p className="mb-3 text-xs text-[color:var(--warn)]">{t("photosNote")}</p>
        <div className="flex flex-col gap-2">
          <button onClick={() => void doExport()} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[color:var(--line)] text-sm hover:bg-[color:var(--panel-hi)]"><Download className="size-4" />{t("export")}</button>
          <button onClick={() => file.current?.click()} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[color:var(--line)] text-sm hover:bg-[color:var(--panel-hi)]"><Upload className="size-4" />{t("import")}</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void doImport(e.target.files?.[0])} />
          <button onClick={exportCsv} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[color:var(--line)] text-sm hover:bg-[color:var(--panel-hi)]"><FileSpreadsheet className="size-4" />{t("exportCsv")}</button>
          <button onClick={exportGeo} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[color:var(--line)] text-sm hover:bg-[color:var(--panel-hi)]"><Download className="size-4" />{t("exportGeo")}</button>
          <button onClick={() => csvFile.current?.click()} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[color:var(--line)] text-sm hover:bg-[color:var(--panel-hi)]"><Upload className="size-4" />{t("importCsv")}</button>
          <input ref={csvFile} type="file" accept=".csv,text/csv" hidden aria-label={t("importCsv")} onChange={(e) => void doImportCsv(e.target.files?.[0])} />
          <p className="text-[11px] text-[color:var(--muted)]">{t("csvNote")}</p>
        </div>
      </section>
      <section><h3 className="mb-1 text-sm font-semibold">{t("about")}</h3><p className="text-xs text-[color:var(--muted)]">{t("aboutText")}</p></section>
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 text-xs font-medium text-[color:var(--muted)]">{label}</p>
      <div className="flex gap-1 rounded-xl border border-[color:var(--line)] p-1">{children}</div>
    </div>
  );
}
