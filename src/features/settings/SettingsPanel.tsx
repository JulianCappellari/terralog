"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { toast } from "sonner";
import Link from "next/link";
import { Download, FileSpreadsheet, Upload, WifiOff } from "lucide-react";
import { preloadAtlasViews } from "@/components/atlasViews";
import { prepareOfflineAtlas, useConnection, useOfflineAtlas } from "@/lib/offlineAtlas";
import { toCSV, toGeoJSON } from "@/domain/exchange/exchange";
import { download } from "@/lib/download";
import { getStorageInfo, requestPersistence, type StorageInfo } from "@/infrastructure/storage";
import { useAtlas } from "@/store/atlas";
import { BackupError, exportBackup } from "@/application/repository";
import { cn } from "@/lib/cn";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";

const seg = (on: boolean) => cn("min-h-11 min-w-0 flex-1 rounded-lg px-1 text-sm", on ? "bg-[color:var(--panel-hi)] font-semibold text-[color:var(--ok)]" : "hover:bg-[color:var(--panel-hi)]");

export function SettingsPanel() {
  const t = useTranslations("settings");
  const offline = useTranslations("offline");
  const connection = useConnection();
  const availability = useOfflineAtlas();
  const { locale, theme, units, lastBackupAt, placesCount } = useAtlas(useShallow((state) => ({ locale: state.locale, theme: state.theme, units: state.units, lastBackupAt: state.lastBackupAt, placesCount: state.places.length })));
  const markBackedUp = useAtlas((s) => s.markBackedUp);
  const [photos, setPhotos] = useState(false);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [busy, setBusy] = useState<"export" | "restore" | "csv" | null>(null);
  useEffect(() => { void getStorageInfo().then(setStorage); }, [lastBackupAt]);
  const set = useAtlas((s) => s.set);
  const restore = useAtlas((s) => s.restore);
  const importCsv = useAtlas((s) => s.importCsv);
  const csvFile = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);

  async function doExport() {
    if (busy) return;
    setBusy("export");
    try {
      download(`terralog-backup-${new Date().toISOString().slice(0, 10)}.json`, await exportBackup({ photos }), "application/json");
      await markBackedUp();
      toast.success(t("exported"));
    } catch (e) { console.error("export", e); toast.error(t("exportFail")); }
    finally { setBusy(null); }
  }
  async function protect() {
    const ok = await requestPersistence();
    setStorage(await getStorageInfo());
    toast[ok ? "success" : "error"](t(ok ? "persistOk" : "persistNo"));
  }
  async function doImport(f: File | undefined) {
    if (!f || busy) return;
    setBusy("restore");
    try {
      if (f.size > 250 * 1024 * 1024) throw new Error("File too large");
      if (!window.confirm(t("importConfirm"))) return;
      const r = await restore(await f.text());
      toast.success(t("restored", r) + (r.photos ? ` · ${t("restoredPhotos", { n: r.photos })}` : ""));
    } catch (e) { toast.error(`${t("importFail")}: ${e instanceof BackupError ? t(`backupError.${e.code}`) : e instanceof Error ? e.message : String(e)}`); }
    finally { setBusy(null); if (file.current) file.current.value = ""; }
  }
  const stamp = () => new Date().toISOString().slice(0, 10);
  function exportCsv() { const { places, visits } = useAtlas.getState(); download(`terralog-visits-${stamp()}.csv`, toCSV(places, visits), "text/csv;charset=utf-8"); toast.success(t("exported")); }
  function exportGeo() { const { places, visits } = useAtlas.getState(); download(`terralog-places-${stamp()}.geojson`, JSON.stringify(toGeoJSON(places, visits), null, 2), "application/geo+json"); toast.success(t("exported")); }
  async function doImportCsv(f: File | undefined) {
    if (!f || busy) return;
    setBusy("csv");
    try {
      if (f.size > 5 * 1024 * 1024) throw new Error("File too large");
      if (!window.confirm(t("csvConfirm"))) return;
      const r = await importCsv(await f.text());
      const skipped = r.errors.length;
      toast[r.imported ? "success" : "error"](t("csvResult", { n: r.imported, skipped }), { description: skipped ? r.errors.slice(0, 5).map((e) => `L${e.line}: ${t(`csvReason.${e.reason}`)}`).join(" · ") : undefined });
    } catch (e) { console.error("csv", e); toast.error(t("importFail")); }
    finally { setBusy(null); if (csvFile.current) csvFile.current.value = ""; }
  }
  return (
    <div className="atlas-scroll h-full space-y-5 overflow-y-auto p-4">
      <WorkspaceHeader title={t("title")} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="atlas-button" onClick={() => document.getElementById("offline-h")?.focus()}>{offline("title")}</button>
        <button type="button" className="atlas-button" onClick={() => document.getElementById("data-h")?.focus()}>{t("data")}</button>
      </div>
      <div className="atlas-surface space-y-3 p-3">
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
      </div>
      <section aria-labelledby="offline-h" className="space-y-2 rounded-xl border border-[color:var(--line)] p-3">
        <h3 id="offline-h" tabIndex={-1} className="flex items-center gap-2 font-semibold"><WifiOff className="size-4 text-[color:var(--accent)]" aria-hidden />{offline("title")}</h3>
        <p role="status" className="text-sm text-[color:var(--muted)]">{offline(availability)}</p>
        {availability !== "unavailable" && (
          <button disabled={!connection || availability === "preparing"} onClick={() => void prepareOfflineAtlas(preloadAtlasViews, true)}
            className="atlas-button">
            {offline(availability === "ready" ? "recheck" : "prepare")}
          </button>
        )}
      </section>
      <section aria-labelledby="data-h">
        <h3 id="data-h" tabIndex={-1} className="mb-1 font-semibold">{t("data")}</h3>
        <p className="mb-2 text-xs text-[color:var(--muted)]">{t("dataNote")}</p>
        <dl className="mb-3 space-y-1 rounded-xl bg-[color:var(--panel-hi)] p-3 text-xs">
          <div className="flex flex-wrap justify-between gap-2"><dt className="text-[color:var(--muted)]">{t("lastBackup")}</dt><dd data-testid="last-backup" className={!lastBackupAt && placesCount > 0 ? "font-semibold text-[color:var(--warn)]" : ""}>{lastBackupAt ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(lastBackupAt) : t("never")}</dd></div>
          {storage?.usage != null && <div className="flex justify-between gap-2"><dt className="text-[color:var(--muted)]">{t("storageUsed")}</dt><dd>{(storage.usage / 1048576).toFixed(1)} MB</dd></div>}
          {storage?.persisted != null && <div className="flex justify-between gap-2"><dt className="text-[color:var(--muted)]">{t("storageProtected")}</dt><dd>{storage.persisted ? t("yes") : <button onClick={() => void protect()} className="underline">{t("protect")}</button>}</dd></div>}
        </dl>
        <label className="mb-2 flex items-start gap-2 text-xs"><input type="checkbox" checked={photos} onChange={(e) => setPhotos(e.target.checked)} className="mt-0.5 size-4 accent-emerald-500" /><span>{t("includePhotos")} <span className="text-[color:var(--muted)]">{t("includePhotosNote")}</span></span></label>
        <div className="flex flex-col gap-2">
          <button disabled={!!busy} aria-busy={busy === "export"} onClick={() => void doExport()} className="atlas-button atlas-button-primary"><Download className="size-4" aria-hidden />{t("export")}</button>
          <button disabled={!!busy} aria-busy={busy === "restore"} onClick={() => file.current?.click()} className="atlas-button"><Upload className="size-4" aria-hidden />{t("import")}</button>
          <input ref={file} type="file" accept="application/json,.json" hidden aria-label={t("import")} onChange={(e) => void doImport(e.target.files?.[0])} />
        </div>
      </section>
      <section aria-labelledby="fmt-h">
        <h3 id="fmt-h" className="mb-1 text-sm font-semibold">{t("otherFormats")}</h3>
        <div className="flex flex-col gap-2">
          <button onClick={exportCsv} className="atlas-button"><FileSpreadsheet className="size-4" aria-hidden />{t("exportCsv")}</button>
          <button onClick={exportGeo} className="atlas-button"><Download className="size-4" aria-hidden />{t("exportGeo")}</button>
          <button disabled={!!busy} aria-busy={busy === "csv"} onClick={() => csvFile.current?.click()} className="atlas-button"><Upload className="size-4" aria-hidden />{t("importCsv")}</button>
          <input ref={csvFile} type="file" accept=".csv,text/csv" hidden aria-label={t("importCsv")} onChange={(e) => void doImportCsv(e.target.files?.[0])} />
          <p className="text-[11px] text-[color:var(--muted)]">{t("csvNote")}</p>
        </div>
      </section>
      <section aria-labelledby="about-h" className="space-y-1 text-xs text-[color:var(--muted)]">
        <h3 id="about-h" className="text-sm font-semibold text-[color:var(--fg)]">{t("about")} · v{process.env.NEXT_PUBLIC_APP_VERSION}</h3>
        <p>{t("aboutText")}</p>
        {connection && <Link href="/acerca" className="inline-flex min-h-11 items-center font-semibold text-[color:var(--accent)] underline">{t("aboutLink")}</Link>}
        <p>{t("credits")}</p>
      </section>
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
