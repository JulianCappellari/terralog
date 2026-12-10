"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { averageDuration, cumulativeCountries, monthActivity, periodSummary, rankings, seasonDistribution, transportDistribution, yearsWithData, type Season } from "@/domain/analytics/analytics";
import { useAtlas } from "@/store/atlas";
import { useDerived } from "./useDerived";

function Bars({ items, max, label }: { items: Array<[string, number]>; max: number; label: string }) {
  return (
    <ul className="space-y-1" aria-label={label}>
      {items.map(([k, v]) => (
        <li key={k} className="flex items-center gap-2 text-xs">
          <span className="w-20 shrink-0 truncate">{k}</span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-[color:var(--panel-hi)]"><span className="block h-full rounded-full bg-[color:var(--accent)]" style={{ width: `${max ? (v / max) * 100 : 0}%` }} /></span>
          <span className="w-6 text-right tabular-nums text-[color:var(--muted)]">{v}</span>
        </li>
      ))}
    </ul>
  );
}

export function AdvancedStats() {
  const t = useTranslations("adv");
  const { locale } = useAtlas();
  const d = useDerived();
  const years = useMemo(() => yearsWithData(d.visits), [d.visits]);
  const [a, setA] = useState<number | null>(null);
  const [b, setB] = useState<number | null>(null);
  const ya = a ?? years.at(-2) ?? years.at(-1) ?? null, yb = b ?? years.at(-1) ?? null;

  const rk = useMemo(() => rankings(d.places, d.visits), [d.places, d.visits]);
  const seasons = useMemo(() => seasonDistribution(d.places, d.visits, d.countries), [d.places, d.visits, d.countries]);
  const months = useMemo(() => monthActivity(d.visits), [d.visits]);
  const cum = useMemo(() => cumulativeCountries(d.places, d.visits), [d.places, d.visits]);
  const avg = useMemo(() => averageDuration(d.visits), [d.visits]);
  const tr = useMemo(() => transportDistribution(d.trips), [d.trips]);
  const cmp = useMemo(() => (ya !== null && yb !== null ? [periodSummary(d.places, d.visits, ya), periodSummary(d.places, d.visits, yb)] : null), [d.places, d.visits, ya, yb]);

  if (years.length === 0 && d.visits.length === 0) return null;
  const monthName = (i: number) => new Intl.DateTimeFormat(locale, { month: "narrow" }).format(new Date(2000, i, 1));
  const maxM = Math.max(1, ...months);
  const maxC = Math.max(1, ...cum.map((c) => c.total));

  return (
    <section aria-labelledby="adv-h" className="space-y-4">
      <h3 id="adv-h" className="text-sm font-semibold">{t("title")}</h3>

      {(rk.countries.length > 0 || rk.cities.length > 0) && (
        <div className="grid grid-cols-1 gap-3">
          <div><p className="mb-1 text-xs font-medium text-[color:var(--muted)]">{t("topCountries")}</p><Bars label={t("topCountries")} max={rk.countries[0]?.[1] ?? 1} items={rk.countries.map(([iso, n]) => [d.countries.get(iso)?.name[locale] ?? iso, n])} /></div>
          <div><p className="mb-1 text-xs font-medium text-[color:var(--muted)]">{t("topCities")}</p><Bars label={t("topCities")} max={rk.cities[0]?.[1] ?? 1} items={rk.cities} /></div>
        </div>
      )}

      <div>
        <p className="mb-1 text-xs font-medium text-[color:var(--muted)]">{t("seasons")}</p>
        <Bars label={t("seasons")} max={Math.max(1, seasons.winter, seasons.spring, seasons.summer, seasons.autumn)} items={(["winter", "spring", "summer", "autumn"] as Season[]).map((s) => [t(`seasonNames.${s}`), seasons[s]])} />
        {seasons.skipped > 0 && <p className="mt-1 text-[11px] text-[color:var(--muted)]">{t("skipped", { n: seasons.skipped })}</p>}
      </div>

      <div>
        <p className="mb-1 text-xs font-medium text-[color:var(--muted)]">{t("months")}</p>
        <div className="grid grid-cols-12 gap-1" role="img" aria-label={months.map((n, i) => `${i + 1}: ${n}`).join(", ")}>
          {months.map((n, i) => (
            <div key={i} className="text-center text-[10px] text-[color:var(--muted)]">
              <div className="aspect-square rounded-md" style={{ background: n ? `color-mix(in srgb, var(--accent) ${25 + (n / maxM) * 75}%, transparent)` : "var(--panel-hi)" }} title={`${n}`} />
              {monthName(i)}
            </div>
          ))}
        </div>
      </div>

      {cum.length > 1 && (
        <div>
          <p className="mb-1 text-xs font-medium text-[color:var(--muted)]">{t("cumulative")}</p>
          <svg viewBox="0 0 200 60" className="w-full" role="img" aria-label={cum.map((c) => `${c.year}: ${c.total}`).join(", ")}>
            <polyline fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" points={cum.map((c, i) => `${(i / (cum.length - 1)) * 190 + 5},${55 - (c.total / maxC) * 48}`).join(" ")} />
            {cum.map((c, i) => <circle key={c.year} cx={(i / (cum.length - 1)) * 190 + 5} cy={55 - (c.total / maxC) * 48} r="2.5" fill="var(--accent)"><title>{`${c.year}: ${c.total}`}</title></circle>)}
          </svg>
        </div>
      )}

      <p className="text-xs"><span className="font-medium text-[color:var(--muted)]">{t("avg")}: </span>{avg ? t("avgText", { days: avg.days.toFixed(1), n: avg.sample }) : t("noAvg")}</p>

      {Object.keys(tr).length > 0 && <div><p className="mb-1 text-xs font-medium text-[color:var(--muted)]">{t("transport")}</p><Bars label={t("transport")} max={Math.max(...Object.values(tr))} items={Object.entries(tr)} /></div>}

      {years.length > 1 && cmp && ya !== null && yb !== null && (
        <div>
          <p className="mb-1 text-xs font-medium text-[color:var(--muted)]">{t("compare")}</p>
          <div className="flex items-center gap-2 text-sm">
            <select aria-label={`${t("compare")} A`} value={ya} onChange={(e) => setA(Number(e.target.value))} className="h-8 rounded-lg border border-[color:var(--line)] bg-[color:var(--panel-hi)] px-2">{years.map((y) => <option key={y}>{y}</option>)}</select>
            <span className="text-[color:var(--muted)]">{t("vs")}</span>
            <select aria-label={`${t("compare")} B`} value={yb} onChange={(e) => setB(Number(e.target.value))} className="h-8 rounded-lg border border-[color:var(--line)] bg-[color:var(--panel-hi)] px-2">{years.map((y) => <option key={y}>{y}</option>)}</select>
          </div>
          <table className="mt-2 w-full text-xs tabular-nums">
            <thead><tr className="text-[color:var(--muted)]"><th className="text-left font-normal" /><th>{cmp[0].year}</th><th>{cmp[1].year}</th></tr></thead>
            <tbody>{([["visits", "visits"], ["countries", "countries"], ["cities", "cities"]] as const).map(([k, label]) => <tr key={k}><td>{t(label)}</td><td className="text-center">{cmp[0][k]}</td><td className="text-center">{cmp[1][k]}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
