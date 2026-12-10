"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Compass, Crosshair, Earth, Globe2, Layers, LocateFixed, Map as MapIcon, MapPinPlus, Minus, Plus } from "lucide-react";
import { useAtlas } from "@/store/atlas";
import { cn } from "@/lib/cn";
import { PALETTES, STATE_ORDER } from "./theme";
import { MapFilters } from "./MapFilters";

const btn = "grid size-11 shrink-0 place-items-center rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-solid)] text-[color:var(--fg)] shadow-sm hover:text-[color:var(--accent)] md:size-10";
const menuAction = "flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-[color:var(--panel-hi)]";

export function MapControls({ onZoom, onNorth, onWorld, onPin, onLocate, locating, hasPlaces, filtersEmpty }: {
  onZoom(d: number): void; onNorth(): void; onWorld(): void; onPin(): void; onLocate(): void; locating: boolean; hasPlaces: boolean; filtersEmpty: boolean;
}) {
  const t = useTranslations("map");
  const tl = useTranslations("layers");
  const tg = useTranslations("legend");
  const globe = useAtlas((s) => s.globe);
  const layers = useAtlas((s) => s.layers);
  const theme = useAtlas((s) => s.theme);
  const panel = useAtlas((s) => s.panel);
  const set = useAtlas((s) => s.set);
  const toggleLayer = useAtlas((s) => s.toggleLayer);
  const requestFit = useAtlas((s) => s.requestFit);
  const filtered = useAtlas((s) => s.mapFilters.length > 0);
  const [menu, setMenu] = useState<{ panel: typeof panel; kind: "layers" | "filters" } | null>(null);
  if (menu && menu.panel !== panel) setMenu(null);
  const open = menu?.panel === panel && menu.kind === "layers";
  const filtersOpen = menu?.panel === panel && menu.kind === "filters";
  const id = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const filtersToggle = useRef<HTMLButtonElement>(null);
  const layersRoot = useRef<HTMLDivElement>(null);
  const filtersRoot = useRef<HTMLDivElement>(null);
  const pal = PALETTES[theme];

  useEffect(() => {
    if (!open && !filtersOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!layersRoot.current?.contains(event.target) && !filtersRoot.current?.contains(event.target)) setMenu(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, filtersOpen]);

  return (
    <>
      <div ref={layersRoot} className="atlas-map-tools absolute bottom-10 right-3 top-[4.5rem] z-10 flex flex-col items-end md:top-3" data-map-controls
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !open) return;
          e.preventDefault();
          setMenu(null);
          toggle.current?.focus();
        }}>
        <div className="flex max-h-full flex-col gap-1.5 overflow-y-auto rounded-xl">
          <button ref={toggle} className={cn(btn, open && "border-[color:var(--accent)] text-[color:var(--accent)]")} aria-expanded={open} aria-controls={open ? id : undefined} aria-label={t("layers")} onClick={() => setMenu(open ? null : { panel, kind: "layers" })}><Layers className="size-5" aria-hidden /></button>
          <button className={btn} aria-label={t("zoomIn")} onClick={() => onZoom(1)}><Plus className="size-5" aria-hidden /></button>
          <button className={btn} aria-label={t("zoomOut")} onClick={() => onZoom(-1)}><Minus className="size-5" aria-hidden /></button>
          {hasPlaces && !filtered && <button className={btn} aria-label={t("fitMine")} title={t("fitMine")} onClick={requestFit}><LocateFixed className="size-5" aria-hidden /></button>}
        </div>
        {open && (
          <div id={id} role="group" aria-label={t("layers")} className="atlas-scroll absolute right-[3.25rem] top-0 max-h-full w-[min(16rem,calc(100dvw-5rem))] overflow-y-auto rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-solid)] p-2 shadow-lg">
            <p className="px-2 py-1 text-xs font-semibold text-[color:var(--muted)]">{t("layers")}</p>
            {(["countries", "flags", "cities", "mine", "heat"] as const).map((k) => (
              <label key={k} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm hover:bg-[color:var(--panel-hi)]">
                <input type="checkbox" className="size-4 shrink-0 accent-emerald-500" checked={layers[k]} onChange={() => toggleLayer(k)} />
                {tl(k)}
              </label>
            ))}
            <div className="my-1 border-t border-[color:var(--line)] pt-1">
              <button className={menuAction} onClick={() => { onNorth(); setMenu(null); toggle.current?.focus(); }}><Compass className="size-4" aria-hidden />{t("north")}</button>
              <button className={menuAction} onClick={() => { onWorld(); setMenu(null); toggle.current?.focus(); }}><Earth className="size-4" aria-hidden />{t("world")}</button>
              <button className={menuAction} aria-pressed={globe} onClick={() => void set("globe", !globe)}>{globe ? <MapIcon className="size-4" aria-hidden /> : <Globe2 className="size-4" aria-hidden />}{globe ? t("flat") : t("globe")}</button>
              <button className={menuAction} onClick={() => { setMenu(null); onPin(); }}><MapPinPlus className="size-4" aria-hidden />{t("pinCenter")}</button>
            </div>
            <details className="border-t border-[color:var(--line)] px-2 text-sm">
              <summary className="min-h-11 cursor-pointer content-center">{tg("title")}</summary>
              <ul className="space-y-1 pb-2 text-xs">
                {STATE_ORDER.map((k) => <li key={k} className="flex items-center gap-2"><span className="size-3 rounded-full" style={{ background: pal.state[k] }} aria-hidden />{tg(k)}</li>)}
              </ul>
            </details>
          </div>
        )}
      </div>
      <MapFilters open={filtersOpen} empty={filtersEmpty} canFrame={hasPlaces} id={`${id}-filters`} controlRef={filtersRoot} toggleRef={filtersToggle}
        onToggle={() => setMenu(filtersOpen ? null : { panel, kind: "filters" })}
        onFrame={() => { setMenu(null); requestFit(); }}
        onClose={() => { setMenu(null); filtersToggle.current?.focus(); }} />
      {!open && !filtersOpen && (
        <button data-map-controls type="button" title={t("myLocation")} aria-label={t("myLocation")} aria-busy={locating}
          onClick={onLocate} disabled={locating} className={cn(btn, "absolute bottom-12 left-3 z-10")}>
          <Crosshair className="size-5" aria-hidden />
        </button>
      )}
    </>
  );
}
