"use client";
import { useTranslations } from "next-intl";
import { ListFilter, LocateFixed, X } from "lucide-react";
import type { Ref } from "react";
import type { StateKey } from "@/domain/rules/stats";
import { useAtlas } from "@/store/atlas";
import { cn } from "@/lib/cn";
import { PALETTES } from "./theme";

const FILTER_ORDER: readonly StateKey[] = ["visited", "planned", "wishlist", "favorite", "residenceCurrent", "residenceFormer", "transit"];

export function MapFilters({ open, empty, canFrame, id, onToggle, onClose, onFrame, controlRef, toggleRef }: {
  open: boolean;
  empty: boolean;
  canFrame: boolean;
  id: string;
  onToggle(): void;
  onClose(): void;
  onFrame(): void;
  controlRef: Ref<HTMLDivElement>;
  toggleRef: Ref<HTMLButtonElement>;
}) {
  const t = useTranslations("mapFilters");
  const selected = useAtlas((s) => s.mapFilters);
  const hydrated = useAtlas((s) => s.hydrated);
  const colors = PALETTES[useAtlas((s) => s.theme)].state;
  const count = selected.length;

  function change(key: StateKey) {
    const { mapFilters, set } = useAtlas.getState();
    void set("mapFilters", mapFilters.includes(key) ? mapFilters.filter((item) => item !== key) : [...mapFilters, key]);
  }

  return (
    <div ref={controlRef} className="atlas-map-filters pointer-events-none absolute inset-x-3 bottom-9 top-[4.5rem] z-10 flex min-h-0 flex-col items-start gap-2 md:top-16" data-map-controls
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        onClose();
      }}>
      <div className="flex max-w-full shrink-0 gap-1.5">
        <button ref={toggleRef} type="button" disabled={!hydrated} onClick={onToggle} aria-expanded={open} aria-controls={open ? id : undefined}
          aria-label={count ? t("activeLabel", { count }) : t("title")}
          className={cn("pointer-events-auto inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-solid)] px-3 text-sm font-semibold shadow-sm hover:text-[color:var(--accent)]",
            (count > 0 || open) && "border-[color:var(--accent)] text-[color:var(--accent)]")}>
          <ListFilter className="size-4" aria-hidden />{t("title")}
          {count > 0 && <span aria-hidden className="grid size-5 place-items-center rounded-full bg-[color:var(--accent)] text-xs tabular-nums text-[color:var(--on-accent)]">{count}</span>}
        </button>
        {count > 0 && canFrame && (
          <button type="button" onClick={onFrame} className="pointer-events-auto inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-solid)] px-2 text-xs font-medium shadow-sm hover:text-[color:var(--accent)]">
            <LocateFixed className="size-4 shrink-0" aria-hidden />{t("frame")}
          </button>
        )}
      </div>

      {open && (
        <section id={id} aria-labelledby={`${id}-title`} className="pointer-events-auto flex min-h-0 w-full max-w-72 flex-col overflow-hidden rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-solid)] shadow-lg">
          <div className="flex shrink-0 items-center gap-2 border-b border-[color:var(--line)] px-2 py-0.5">
            <h2 id={`${id}-title`} className="min-w-0 flex-1 pl-1 text-sm font-semibold">{t("heading")}</h2>
            <button type="button" aria-disabled={!count} onClick={() => { if (count) void useAtlas.getState().set("mapFilters", []); }}
              className={cn("min-h-11 rounded-lg px-2 text-xs font-semibold text-[color:var(--accent)] hover:bg-[color:var(--panel-hi)]", !count && "cursor-default text-[color:var(--muted)] opacity-60")}>{t("clear")}</button>
            <button type="button" aria-label={t("close")} onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[color:var(--panel-hi)]"><X className="size-4" aria-hidden /></button>
          </div>
          <div className="atlas-scroll min-h-0 overflow-y-auto px-2 py-1">
            <p className="px-2 py-1.5 text-xs leading-relaxed text-[color:var(--muted)]">{t("hint")}</p>
            {empty && <p aria-hidden className="px-2 py-1.5 text-xs font-medium text-[color:var(--muted)]">{t("empty")}</p>}
            <fieldset className="min-w-0">
              <legend className="sr-only">{t("heading")}</legend>
              {FILTER_ORDER.map((key) => (
                <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm hover:bg-[color:var(--panel-hi)]">
                  <input type="checkbox" checked={selected.includes(key)} onChange={() => change(key)} className="size-4 shrink-0 accent-emerald-500" />
                  <span className="size-2 shrink-0 rounded-full" style={{ background: colors[key] }} aria-hidden />
                  <span>{t(key)}</span>
                </label>
              ))}
            </fieldset>
          </div>
        </section>
      )}
      <p role="status" className={cn("pointer-events-none max-w-64 rounded-lg bg-[color:var(--panel-solid)] px-2.5 py-1.5 text-xs text-[color:var(--muted)] shadow-sm", (!empty || open) && "sr-only")}>
        {empty ? t("empty") : ""}
      </p>
    </div>
  );
}
