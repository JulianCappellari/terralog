"use client";
import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { useTranslations } from "next-intl";
import { useAtlas } from "@/store/atlas";
import { COUNTRIES, COUNTRY_BY_ISO } from "@/domain/geo/reference";
import { Achievements } from "@/features/analytics/Achievements";
import { AdvancedStats } from "@/features/analytics/AdvancedStats";
import { computeStats, countingUniverse, progress, type CountCriterion } from "@/domain/rules/stats";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";

const CONTINENTS = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"];

export function StatsPanel() {
  const t = useTranslations("stats");
  const tc = useTranslations("continents");
  const slug = (c: string) => c.toLowerCase().replace(" ", "-");
  const { places, visits, cities, criterion } = useAtlas(useShallow((state) => ({ places: state.places, visits: state.visits, cities: state.cities, criterion: state.criterion })));
  const set = useAtlas((s) => s.set);
  const capSet = useMemo(() => new Set(cities.filter((c) => c.isCapital).map((c) => c.id)), [cities]);
  const stats = useMemo(() => computeStats(places, visits, COUNTRY_BY_ISO, (p) => capSet.has(p.entityId)), [places, visits, capSet]);
  const universe = useMemo(() => countingUniverse(COUNTRIES, criterion), [criterion]);
  const prog = progress(stats.countries, universe);

  const byContinent = CONTINENTS.map((c) => {
    const total = universe.filter((u) => u.continent === c).length;
    const got = stats.countries.filter((iso) => { const u = COUNTRY_BY_ISO.get(iso); return u && u.continent === c && universe.includes(u); }).length;
    return { c, total, got };
  });
  const years = Object.entries(stats.visitsByYear).sort(([a], [b]) => Number(a) - Number(b));
  const maxY = Math.max(1, ...years.map(([, n]) => n));
  const empty = stats.totalVisits === 0 && stats.countries.length === 0;
  const R = 52, C = 2 * Math.PI * R;

  const kpis: Array<[string, number]> = [
    [t("continents"), stats.continents.length], [t("cities"), stats.cities.length], [t("capitals"), stats.capitals.length],
    [t("visits"), stats.totalVisits], [t("future"), stats.futureTrips], [t("wishlist"), stats.wishlist],
  ];

  return (
    <div className="atlas-scroll h-full space-y-5 overflow-y-auto p-4">
      <WorkspaceHeader title={t("title")} />
      <section aria-label={t("worldProgress")} className="flex items-center gap-4 rounded-2xl bg-[color:var(--panel-hi)] p-4">
        <svg viewBox="0 0 120 120" className="size-24 shrink-0 -rotate-90 min-[380px]:size-28" aria-hidden>
          <circle cx="60" cy="60" r={R} fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth="10" />
          <circle cx="60" cy="60" r={R} fill="none" stroke="var(--accent)" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - prog.pct)} style={{ transition: "stroke-dashoffset .6s ease" }} />
        </svg>
        <div>
          <p className="text-4xl font-semibold tabular-nums">{prog.counted}<span className="ml-1 text-base font-normal text-[color:var(--muted)]">{t("ofTotal", { total: prog.total })}</span></p>
          <p className="text-sm text-[color:var(--muted)]">{t("countries")} · {(prog.pct * 100).toFixed(1)}%</p>
          {prog.outside > 0 && <p className="mt-1 text-xs text-[color:var(--warn)]">{t("outside", { n: prog.outside })}</p>}
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3">
        {kpis.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-[color:var(--line)] p-3"><dd className="text-2xl font-semibold tabular-nums">{v}</dd><dt className="text-xs text-[color:var(--muted)]">{k}</dt></div>
        ))}
      </dl>
      {empty && <p className="rounded-xl border border-dashed border-[color:var(--line)] p-4 text-sm text-[color:var(--muted)]">{t("empty")}</p>}

      <section aria-labelledby="cont-h">
        <h3 id="cont-h" className="mb-2 text-sm font-semibold">{t("byContinent")}</h3>
        <ul className="space-y-2">
          {byContinent.map(({ c, total, got }) => (
            <li key={c} className="text-sm">
              <div className="mb-1 flex justify-between"><span>{tc(slug(c))}</span><span className="tabular-nums text-[color:var(--muted)]">{got}/{total}</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-[color:var(--panel-hi)]" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={got} aria-label={tc(slug(c))}>
                <div className="h-full rounded-full bg-[color:var(--accent)] transition-all" style={{ width: `${total ? (got / total) * 100 : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      {years.length > 0 && (
        <section aria-labelledby="year-h">
          <h3 id="year-h" className="mb-2 text-sm font-semibold">{t("byYear")}</h3>
          <div className="flex h-28 items-end gap-1" role="img" aria-label={years.map(([y, n]) => `${y}: ${n}`).join(", ")}>
            {years.map(([y, n]) => (
              <div key={y} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div className="w-full rounded-t bg-[color:var(--accent)]" style={{ height: `${(n / maxY) * 80}px` }} title={`${y}: ${n}`} />
                <span className="text-[10px] text-[color:var(--muted)]">{years.length <= 8 ? y : `’${String(y).slice(2)}`}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <AdvancedStats />
      <Achievements />

      <section>
        <label htmlFor="crit" className="mb-1 block text-sm font-semibold">{t("criterion")}</label>
        <select id="crit" value={criterion} onChange={(e) => void set("criterion", e.target.value as CountCriterion)} className="h-10 w-full rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-hi)] px-3 text-sm">
          {(["un195", "un193", "all"] as const).map((k) => <option key={k} value={k}>{t(`criteria.${k}`)}</option>)}
        </select>
        <p className="mt-2 text-xs text-[color:var(--muted)]">{t("criterionNote")}</p>
      </section>
    </div>
  );
}
