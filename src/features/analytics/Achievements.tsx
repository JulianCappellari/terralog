"use client";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Trophy } from "lucide-react";
import { ACHIEVEMENTS, computeMetrics, evaluate } from "@/domain/achievements/achievements";
import { useAtlas } from "@/store/atlas";
import { useDerived } from "./useDerived";
import { cn } from "@/lib/cn";

export function Achievements() {
  const t = useTranslations("ach");
  const d = useDerived();
  const locale = useAtlas((s) => s.locale);
  const results = useMemo(() => evaluate(computeMetrics(d.places, d.visits, d.trips, d.countries, d.isCapital, d.coordsOf)), [d]);
  const n = results.filter((r) => r.unlocked).length;
  return (
    <section aria-labelledby="ach-h">
      <h3 id="ach-h" className="mb-1 text-sm font-semibold">{t("title")} · <span data-testid="ach-count">{t("unlocked", { n, total: ACHIEVEMENTS.length })}</span></h3>
      <ul className="grid grid-cols-1 gap-1.5">
        {results.map(({ def, value, progress, unlocked }) => (
          <li key={def.id} data-unlocked={unlocked} className={cn("flex items-center gap-3 rounded-xl border p-2.5 text-sm", unlocked ? "border-emerald-500/50 bg-emerald-500/10" : "border-[color:var(--line)]")}>
            <Trophy className={cn("size-5 shrink-0", unlocked ? "text-[color:var(--warn)]" : "text-[color:var(--muted)]")} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{t(`defs.${def.id}`)} <span className="sr-only">{unlocked ? "✔" : ""}</span></p>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[color:var(--panel-hi)]" role="progressbar" aria-valuemin={0} aria-valuemax={def.threshold} aria-valuenow={Math.min(value, def.threshold)} aria-label={t(`defs.${def.id}`)}>
                <div className="h-full rounded-full bg-[color:var(--accent)]" style={{ width: `${progress * 100}%` }} />
              </div>
            </div>
            <span className="shrink-0 text-xs tabular-nums text-[color:var(--muted)]">{Math.min(value, def.threshold).toLocaleString(locale)}/{def.threshold.toLocaleString(locale)}{unlocked ? " ✔" : ""}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-[color:var(--muted)]">{t("note")}</p>
    </section>
  );
}
