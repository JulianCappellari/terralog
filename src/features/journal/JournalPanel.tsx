"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, MapPin } from "lucide-react";
import { Flag } from "@/components/Flag";
import { useAtlas } from "@/store/atlas";
import type { PartialDate, UserPlace, Visit, VisitStatus } from "@/domain/types";
import { fmtDate } from "@/lib/formatDate";
import { cn } from "@/lib/cn";

const filters = ["all", "completed", "planned", "cancelled"] as const;
const statusColor: Record<VisitStatus, string> = {
  completed: "text-[color:var(--ok)]",
  planned: "text-[color:var(--info)]",
  cancelled: "text-[color:var(--bad)]",
};
type Entry = { visit: Visit; place: UserPlace; date: PartialDate | null };

export function JournalPanel() {
  const t = useTranslations("journal");
  const tv = useTranslations("visit");
  const visits = useAtlas((s) => s.visits);
  const places = useAtlas((s) => s.places);
  const locale = useAtlas((s) => s.locale);
  const select = useAtlas((s) => s.select);
  const setPanel = useAtlas((s) => s.setPanel);
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");

  const groups = useMemo(() => {
    const byId = new Map(places.map((p) => [p.id, p]));
    const entries = visits.flatMap((visit) => {
      const place = byId.get(visit.placeId);
      return place && (filter === "all" || visit.status === filter)
        ? [{ visit, place, date: visit.start ?? visit.end }]
        : [];
    });
    entries.sort((a, b) => (b.date?.year ?? 0) - (a.date?.year ?? 0)
      || (b.date?.month ?? 0) - (a.date?.month ?? 0)
      || (b.date?.day ?? 0) - (a.date?.day ?? 0)
      || b.visit.createdAt - a.visit.createdAt);
    const byYear = new Map<number | null, Entry[]>();
    for (const entry of entries) {
      const year = entry.date?.year ?? null;
      const group = byYear.get(year);
      if (group) group.push(entry);
      else byYear.set(year, [entry]);
    }
    return [...byYear];
  }, [visits, places, filter]);

  return (
    <div className="h-full space-y-5 overflow-y-auto p-4">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">{t("title")}</h2>
        <p className="mt-1 text-sm text-[color:var(--muted)]">{t("description")}</p>
      </header>
      <div aria-label={t("filter")} role="group" className="flex flex-wrap gap-1.5">
        {filters.map((key) => (
          <button key={key} aria-pressed={key === filter} onClick={() => setFilter(key)}
            className={cn("min-h-9 rounded-lg border px-2.5 text-xs font-medium", key === filter ? "border-[color:var(--accent)] bg-[color:var(--panel-hi)] text-[color:var(--accent)]" : "border-[color:var(--line)]")}>
            {t(key)}
          </button>
        ))}
      </div>
      {groups.length === 0 && (
        <div className="rounded-xl border border-[color:var(--line)] p-4">
          <p role="status" className="text-sm text-[color:var(--muted)]">{t(visits.length ? "noMatch" : "empty")}</p>
          {!visits.length && <button onClick={() => setPanel("none")} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-[color:var(--accent)] px-3 text-sm font-semibold text-[color:var(--on-accent)]"><MapPin className="size-4" aria-hidden />{t("explore")}</button>}
        </div>
      )}
      {groups.map(([year, entries]) => (
        <section key={year ?? "undated"} aria-label={year === null ? tv("unknownDate") : String(year)}>
          <h3 className="mb-1 text-sm font-semibold tabular-nums text-[color:var(--muted)]">{year ?? tv("unknownDate")}</h3>
          <ul className="divide-y divide-[color:var(--line)] border-y border-[color:var(--line)]">
            {entries.map(({ visit, place, date }) => (
              <li key={visit.id}>
                <button onClick={() => select(place, { fly: true })} className="flex min-h-14 w-full items-center gap-3 px-2 py-2.5 text-left hover:bg-[color:var(--panel-hi)]">
                  <span className="grid size-8 shrink-0 place-items-center" aria-hidden>{place.countryIso2 ? <Flag iso2={place.countryIso2} /> : <MapPin className="size-4 text-[color:var(--muted)]" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold">{place.name}</span>
                    <span className="block text-xs text-[color:var(--muted)]">{[fmtDate(date, locale), tv(`kinds.${visit.kind === "planned" ? "visit" : visit.kind}`)].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className={cn("text-xs", statusColor[visit.status])}>{tv(visit.status === "cancelled" ? "cancelledState" : visit.status)}</span>
                  <ArrowRight className="size-4 shrink-0 text-[color:var(--muted)]" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
