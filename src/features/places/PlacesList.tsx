"use client";
import { useMemo, useState } from "react";
import { ArrowDownWideNarrow, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAtlas } from "@/store/atlas";
import { COUNTRY_BY_ISO } from "@/domain/geo/reference";
import { placeStates, countsAsHistorical } from "@/domain/rules/stats";
import { WishlistView } from "@/features/wishlist/WishlistView";
import { Flag } from "@/components/Flag";
import { normalize } from "@/domain/search/normalize";
import type { Visit } from "@/domain/types";
import { cn } from "@/lib/cn";

type F = "all" | "visited" | "planned" | "wishlist" | "favorite";
const FILTERS: Array<[F, string]> = [["all", "filterAll"], ["visited", "filterVisited"], ["planned", "filterPlanned"], ["wishlist", "filterWishlist"], ["favorite", "filterFavorite"]];

/** Accessible, keyboard-navigable alternative to the map. */
export function PlacesList() {
  const t = useTranslations("places");
  const tg = useTranslations("legend");
  const places = useAtlas((s) => s.places);
  const visits = useAtlas((s) => s.visits);
  const locale = useAtlas((s) => s.locale);
  const select = useAtlas((s) => s.select);
  const setPanel = useAtlas((s) => s.setPanel);
  const [f, setF] = useState<F>("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"name" | "recent">("name");

  const records = useMemo(() => {
    const byPlace = new Map<string, Visit[]>();
    for (const visit of visits) {
      const group = byPlace.get(visit.placeId);
      if (group) group.push(visit);
      else byPlace.set(visit.placeId, [visit]);
    }
    return places.map((p) => {
      const group = byPlace.get(p.id) ?? [];
      const country = p.countryIso2 ? COUNTRY_BY_ISO.get(p.countryIso2)?.name[locale] : undefined;
      const lastEdited = group.reduce((latest, visit) => Math.max(latest, visit.updatedAt), p.updatedAt);
      return { p, s: placeStates(p, group), n: group.filter(countsAsHistorical).length, searchText: normalize(`${p.name} ${country ?? ""}`), lastEdited };
    });
  }, [places, visits, locale]);
  const query = normalize(q.trim());
  const rows = useMemo(() => records
    .filter(({ s, searchText }) => (f === "all" || s[f]) && searchText.includes(query))
    .sort((a, b) => (sort === "recent" ? b.lastEdited - a.lastEdited : 0) || a.p.name.localeCompare(b.p.name, locale)), [records, f, query, sort, locale]);
  const wishlist = useMemo(() => rows.map(({ p }) => p), [rows]);

  return (
    <div className="h-full overflow-y-auto p-4">
      <h2 className="mb-3 text-xl font-semibold tracking-tight">{t("title")}</h2>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[color:var(--muted)]" aria-hidden />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("filterText")} aria-label={t("filterText")} className="h-10 w-full rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-hi)] pl-9 pr-3 text-sm" />
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label={t("filterStatus")}>
        {FILTERS.map(([k, label]) => (
          <button key={k} aria-pressed={f === k} onClick={() => setF(k)} className={cn("h-8 rounded-full border px-3 text-xs", f === k ? "border-emerald-500 bg-emerald-500/15 text-[color:var(--ok)]" : "border-[color:var(--line)] hover:bg-[color:var(--panel-hi)]")}>{t(label)}</button>
        ))}
      </div>
      {f !== "wishlist" && rows.length > 0 && (
        <label className="mb-2 flex w-fit items-center gap-2 text-xs text-[color:var(--muted)]">
          <ArrowDownWideNarrow className="size-4" aria-hidden />
          <select aria-label={t("sort")} className="min-h-9 rounded-lg border border-[color:var(--line)] bg-[color:var(--panel-solid)] px-2 text-[color:var(--fg)]" value={sort}
            onChange={(e) => setSort(e.target.value === "recent" ? "recent" : "name")}>
            <option value="name">{t("sortName")}</option>
            <option value="recent">{t("sortRecent")}</option>
          </select>
        </label>
      )}
      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[color:var(--line)] p-4 text-sm text-[color:var(--muted)]">
          <p role="status">{t(places.length ? "noMatch" : "empty")}</p>
          {!places.length && <button className="mt-2 font-medium text-[color:var(--accent)] underline" onClick={() => setPanel("none")}>{t("explore")}</button>}
        </div>
      ) : f === "wishlist" ? <WishlistView places={wishlist} searching={!!query} /> : (
        <ul aria-label={t("listLabel")} className="divide-y divide-[color:var(--line)] border-y border-[color:var(--line)]">
          {rows.map(({ p, s, n }) => {
            const badges = (["visited", "residenceCurrent", "residenceFormer", "planned", "wishlist", "favorite"] as const).filter((k) => s[k]);
            const flag = p.countryIso2 && COUNTRY_BY_ISO.has(p.countryIso2) ? p.countryIso2 : "·";
            return (
              <li key={p.id}>
                <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-[color:var(--panel-hi)]"
                  onClick={() => select({ entityId: p.entityId, kind: p.kind, name: p.name, countryIso2: p.countryIso2, lat: p.lat, lng: p.lng }, { fly: true })}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[color:var(--panel-hi)]" aria-hidden>{flag === "·" ? "·" : <Flag iso2={flag} />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{p.name}</span>
                    <span className="block truncate text-xs text-[color:var(--muted)]">{[p.kind !== "country" && p.countryIso2 ? COUNTRY_BY_ISO.get(p.countryIso2)?.name[locale] : null, ...badges.map((b) => tg(b))].filter(Boolean).join(" · ")}</span>
                  </span>
                  {n > 0 && <span className="text-xs tabular-nums text-[color:var(--muted)]">{t("visitsCount", { n })}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
