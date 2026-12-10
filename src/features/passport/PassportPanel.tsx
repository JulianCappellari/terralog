"use client";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Download } from "lucide-react";
import { useAtlas } from "@/store/atlas";
import { COUNTRY_BY_ISO } from "@/domain/geo/reference";
import { passportEntries, passportSvg, stampSvg } from "@/domain/passport/passport";

export function PassportPanel() {
  const t = useTranslations("passport");
  const { places, visits, cities, locale } = useAtlas();
  const capSet = useMemo(() => new Set(cities.filter((c) => c.isCapital).map((c) => c.id)), [cities]);
  const entries = useMemo(() => passportEntries(places, visits, COUNTRY_BY_ISO, (p) => capSet.has(p.entityId)), [places, visits, capSet]);

  function exportSvg() {
    const blob = new Blob([passportSvg(entries, "TERRALOG Passport", locale)], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "terralog-passport.svg";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return (
    <div className="flex h-full min-h-0 flex-col p-4">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        <button disabled={!entries.length} onClick={exportSvg} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--line)] px-3 text-sm hover:bg-[color:var(--panel-hi)]"><Download className="size-4" />{t("export")}</button>
      </div>
      <p className="mb-3 text-xs text-[color:var(--muted)]">{t("countries", { n: entries.length })} · {t("unofficial")}</p>
      {entries.length === 0 ? <p className="rounded-xl border border-dashed border-[color:var(--line)] p-4 text-sm text-[color:var(--muted)]">{t("empty")}</p> : (
        <ul className="grid min-h-0 flex-1 grid-cols-2 content-start gap-2 overflow-y-auto" aria-label={t("title")}>
          {entries.map((e) => {
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">${stampSvg(e, locale)}</svg>`;
            return (
              <li key={e.iso2} className="rounded-xl bg-[color:var(--panel-hi)] p-1">
                {/* data: URI inside <img> cannot run scripts; all text is escaped in stampSvg */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt={t("stampLabel", { name: e.name[locale], year: e.firstYear ?? "—" })} src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} className="aspect-square w-full" />
                {e.manualOnly && <p className="px-2 pb-1 text-center text-[10px] text-[color:var(--muted)]">{t("manual")}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
