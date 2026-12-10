"use client";
import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Compass, Earth, Globe2, Layers, LocateFixed, Map as MapIcon, MapPinPlus, Minus, Plus } from "lucide-react";
import { useAtlas } from "@/store/atlas";
import { cn } from "@/lib/cn";
import { PALETTES, STATE_ORDER } from "./theme";

const btn = "grid size-11 shrink-0 place-items-center rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-solid)] text-[color:var(--fg)] shadow-sm hover:text-[color:var(--accent)] md:size-10";
const menuAction = "flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-[color:var(--panel-hi)]";

export function MapControls({ onZoom, onNorth, onWorld, onPin }: { onZoom(d: number): void; onNorth(): void; onWorld(): void; onPin(): void }) {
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
  const hasPlaces = useAtlas((s) => s.places.some((p) => p.lat !== null || (p.kind === "country" && p.countryIso2 !== null)));
  const [menuPanel, setMenuPanel] = useState<typeof panel | null>(null);
  const open = menuPanel === panel;
  const id = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const pal = PALETTES[theme];
  return (
    <>
      <div className="atlas-map-tools absolute bottom-10 right-3 top-[4.5rem] z-10 flex flex-col items-end md:top-3" data-map-controls
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !open) return;
          e.preventDefault();
          setMenuPanel(null);
          toggle.current?.focus();
        }}>
        <div className="flex max-h-full flex-col gap-1.5 overflow-y-auto rounded-xl">
          <button ref={toggle} className={cn(btn, open && "border-[color:var(--accent)] text-[color:var(--accent)]")} aria-expanded={open} aria-controls={open ? id : undefined} aria-label={t("layers")} onClick={() => setMenuPanel(open ? null : panel)}><Layers className="size-5" aria-hidden /></button>
          <button className={btn} aria-label={t("zoomIn")} onClick={() => onZoom(1)}><Plus className="size-5" aria-hidden /></button>
          <button className={btn} aria-label={t("zoomOut")} onClick={() => onZoom(-1)}><Minus className="size-5" aria-hidden /></button>
          {hasPlaces && <button className={btn} aria-label={t("fitMine")} title={t("fitMine")} onClick={requestFit}><LocateFixed className="size-5" aria-hidden /></button>}
        </div>
        {open && (
          <div id={id} role="group" aria-label={t("layers")} className="absolute right-[3.25rem] top-0 max-h-full w-[min(16rem,calc(100dvw-5rem))] overflow-y-auto overscroll-contain rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-solid)] p-2 shadow-lg">
            <p className="px-2 py-1 text-xs font-semibold text-[color:var(--muted)]">{t("layers")}</p>
            {(["countries", "flags", "cities", "mine", "heat"] as const).map((k) => (
              <label key={k} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm hover:bg-[color:var(--panel-hi)]">
                <input type="checkbox" className="size-4 shrink-0 accent-emerald-500" checked={layers[k]} onChange={() => toggleLayer(k)} />
                {tl(k)}
              </label>
            ))}
            <div className="my-1 border-t border-[color:var(--line)] pt-1">
              <button className={menuAction} onClick={() => { onNorth(); setMenuPanel(null); toggle.current?.focus(); }}><Compass className="size-4" aria-hidden />{t("north")}</button>
              <button className={menuAction} onClick={() => { onWorld(); setMenuPanel(null); toggle.current?.focus(); }}><Earth className="size-4" aria-hidden />{t("world")}</button>
              <button className={menuAction} aria-pressed={globe} onClick={() => void set("globe", !globe)}>{globe ? <MapIcon className="size-4" aria-hidden /> : <Globe2 className="size-4" aria-hidden />}{globe ? t("flat") : t("globe")}</button>
              <button className={menuAction} onClick={() => { setMenuPanel(null); onPin(); }}><MapPinPlus className="size-4" aria-hidden />{t("pinCenter")}</button>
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
    </>
  );
}
