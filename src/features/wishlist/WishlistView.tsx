"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useAtlas } from "@/store/atlas";
import { COUNTRY_BY_ISO } from "@/domain/geo/reference";
import { budgetTotals, sortWishlist, wishOf } from "@/domain/wishlist/wishlist";
import { recommend } from "@/domain/recommendations/recommend";
import { computeStats, placeStates } from "@/domain/rules/stats";
import { coordsOfPlace } from "@/features/trips/useTripGeometry";
import { normalizeInterests } from "@/domain/wishlist/wishlist";
import { cn } from "@/lib/cn";
import type { UserPlace } from "@/domain/types";

const PRIO_COLOR: Record<number, string> = { 3: "bg-amber-500/20 text-[color:var(--warn)]", 2: "bg-sky-500/15 text-[color:var(--info)]", 1: "bg-slate-500/20 text-[color:var(--muted)]" };

function Recommendations() {
  const t = useTranslations("rec");
  const { places, visits, locale } = useAtlas();
  const [days, setDays] = useState(""); const [budget, setBudget] = useState(""); const [cur, setCur] = useState("");
  const [month, setMonth] = useState(""); const [interests, setInterests] = useState("");
  const recs = useMemo(() => {
    const stats = computeStats(places, visits, COUNTRY_BY_ISO);
    const home = places.find((p) => placeStates(p, visits).residenceCurrent);
    return recommend(places, {
      availableDays: days ? Number(days) : null, maxBudget: budget ? Number(budget) : null, currency: cur.length === 3 ? cur : null,
      month: month ? Number(month) : null, interests: normalizeInterests(interests), origin: home ? coordsOfPlace(home) : null,
    }, coordsOfPlace, new Set(stats.countries), undefined, locale).slice(0, 5);
  }, [places, visits, days, budget, cur, month, interests, locale]);
  const f = "h-8 w-full min-w-0 rounded-lg border border-[color:var(--line)] bg-[color:var(--panel-hi)] px-2 text-xs";
  return (
    <section aria-labelledby="rec-h" className="space-y-2 rounded-2xl border border-[color:var(--line)] p-3">
      <h3 id="rec-h" className="text-sm font-semibold">{t("title")}</h3>
      <div className="grid grid-cols-2 gap-2 text-[11px] text-[color:var(--muted)]">
        <label>{t("days")}<input inputMode="numeric" className={cn(f, "mt-0.5")} value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, "").slice(0, 3))} /></label>
        <label>{t("month")}<select className={cn(f, "mt-0.5")} value={month} onChange={(e) => setMonth(e.target.value)}><option value="">{t("any")}</option>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date(2000, i, 1))}</option>)}</select></label>
        <label>{t("budget")}<input inputMode="decimal" className={cn(f, "mt-0.5")} value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^\d.]/g, ""))} /></label>
        <label>{t("currency")}<input maxLength={3} placeholder="USD" className={cn(f, "mt-0.5 uppercase")} value={cur} onChange={(e) => setCur(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} /></label>
        <label className="col-span-2">{t("interests")}<input className={cn(f, "mt-0.5")} value={interests} onChange={(e) => setInterests(e.target.value)} /></label>
      </div>
      <ol className="space-y-1.5" data-testid="recs">
        {recs.map((r, i) => (
          <li key={r.place.id} className="rounded-xl bg-[color:var(--panel-hi)] p-2 text-xs">
            <p className="flex justify-between font-medium"><span>{i + 1}. {r.place.name}</span><span className="tabular-nums">{t("score")} {Math.round(r.total * 100)}%</span></p>
            <ul className="mt-1 space-y-0.5 text-[color:var(--muted)]" aria-label={t("why")}>
              {r.factors.map((x) => {
                const key = x.note.startsWith("km:") || x.note.startsWith("prio:") || x.note.startsWith("match:") ? null : x.note;
                const extra = key === null ? x.note.split(":")[1] + (x.note.startsWith("km:") ? " km" : "") : "";
                return <li key={x.factor}>{t(`factors.${x.factor}`)}: {x.score === null ? t("notes.nodata") : `${Math.round(x.score * 100)}%`}{key ? ` · ${t(`notes.${key}`)}` : x.score !== null && extra ? ` · ${extra}` : ""}</li>;
              })}
            </ul>
          </li>
        ))}
      </ol>
      <p className="text-[11px] text-[color:var(--muted)]">{t("note")}</p>
    </section>
  );
}

export function WishlistView({ places, searching }: { places: UserPlace[]; searching: boolean }) {
  const t = useTranslations("wish");
  const locale = useAtlas((s) => s.locale);
  const select = useAtlas((s) => s.select);
  const list = useMemo(() => sortWishlist([...places], locale), [places, locale]);
  const totals = useMemo(() => budgetTotals(places), [places]);
  const fmt = (n: number, cur?: string) => (cur ? new Intl.NumberFormat(locale, { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n) : n.toLocaleString(locale));
  const entries = Object.entries(totals.byCurrency);
  const month = (m: number) => new Intl.DateTimeFormat(locale, { month: "short" }).format(new Date(2000, m - 1, 1));

  if (!list.length) return <p className="rounded-xl border border-dashed border-[color:var(--line)] p-4 text-sm text-[color:var(--muted)]">{t("emptyWish")}</p>;
  return (
    <div className="space-y-3">
      <section aria-label={t("totals")} className="rounded-2xl bg-[color:var(--panel-hi)] p-3 text-sm">
        <p className="text-xs text-[color:var(--muted)]">{t("count", { n: list.length })} · {t("totals")}</p>
        {entries.length === 0 && totals.withoutCurrency === 0 ? <p className="mt-1">{t("noBudget")}</p> : (
          <ul className="mt-1 space-y-0.5 font-semibold tabular-nums" data-testid="wish-totals">
            {entries.map(([c, n]) => <li key={c}>{fmt(n, c)}</li>)}
            {totals.withoutCurrency > 0 && <li>{fmt(totals.withoutCurrency)} <span className="text-xs font-normal text-[color:var(--muted)]">({t("noCurrency")})</span></li>}
          </ul>
        )}
        {entries.length > 1 && <p className="mt-1 text-xs text-[color:var(--muted)]">{t("separate")}</p>}
      </section>
      <ul className="space-y-1.5">
        {list.map((p) => {
          const w = wishOf(p);
          const iso = p.countryIso2 && COUNTRY_BY_ISO.has(p.countryIso2) ? p.countryIso2 : "·";
          const details = [w.budget !== null ? fmt(w.budget, w.currency ?? undefined) : null, w.durationDays ? t("days", { n: w.durationDays }) : null, w.season.length ? w.season.map(month).join(" · ") : null].filter(Boolean);
          return (
            <li key={p.id}>
              <button onClick={() => select({ entityId: p.entityId, kind: p.kind, name: p.name, countryIso2: p.countryIso2, lat: p.lat, lng: p.lng }, { fly: true })} className="flex w-full items-start gap-3 rounded-xl border border-[color:var(--line)] p-3 text-left hover:bg-[color:var(--panel-hi)]">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[color:var(--panel-hi)] text-xs font-semibold tracking-wider" aria-hidden>{iso}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2"><span className="truncate text-sm font-medium">{p.name}</span><span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px]", PRIO_COLOR[w.priority])}>{t(`priorities.${w.priority}`)}</span></span>
                  <span className="block text-xs text-[color:var(--muted)]">{t(`plannings.${w.planning}`)}{details.length ? ` · ${details.join(" · ")}` : ` · ${t("unset")}`}</span>
                  {w.interests.length > 0 && <span className="mt-1 block truncate text-xs">{w.interests.join(", ")}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {!searching && <Recommendations />}
    </div>
  );
}
