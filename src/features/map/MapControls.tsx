"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Compass, Globe2, Layers, LocateFixed, Map as MapIcon, Minus, Plus } from "lucide-react";
import { useAtlas } from "@/store/atlas";
import { cn } from "@/lib/cn";
import { PALETTES, STATE_ORDER } from "./theme";

const btn = "grid size-10 place-items-center rounded-xl border border-[color:var(--line)] bg-[color:var(--panel)] text-[color:var(--fg)] shadow-lg backdrop-blur transition hover:bg-[color:var(--panel-hi)] focus-visible:outline-2 focus-visible:outline-[color:var(--accent)]";

export function MapControls({ onZoom, onNorth }: { onZoom(d: number): void; onNorth(): void }) {
  const t = useTranslations("map");
  const tl = useTranslations("layers");
  const tg = useTranslations("legend");
  const { globe, layers, theme, panel } = useAtlas();
  const shift = panel !== "none";
  const set = useAtlas((s) => s.set);
  const toggleLayer = useAtlas((s) => s.toggleLayer);
  const requestFit = useAtlas((s) => s.requestFit);
  const hasPlaces = useAtlas((s) => s.places.some((p) => p.lat !== null));
  const [open, setOpen] = useState(false);
  const pal = PALETTES[theme];
  return (
    <>
      <div className={cn("absolute right-3 top-[4.5rem] z-10 flex flex-col gap-2 transition-[right] md:top-3", shift && "md:right-[25.5rem]")} data-map-controls>
        <button className={btn} aria-label={t("zoomIn")} onClick={() => onZoom(1)}><Plus className="size-5" /></button>
        <button className={btn} aria-label={t("zoomOut")} onClick={() => onZoom(-1)}><Minus className="size-5" /></button>
        <button className={btn} aria-label={t("north")} onClick={onNorth}><Compass className="size-5" /></button>
        {hasPlaces && <button className={btn} aria-label={t("fitMine")} title={t("fitMine")} onClick={requestFit}><LocateFixed className="size-5" /></button>}
        <button className={btn} aria-pressed={globe} aria-label={globe ? t("flat") : t("globe")} title={globe ? t("flat") : t("globe")} onClick={() => void set("globe", !globe)}>
          {globe ? <MapIcon className="size-5" /> : <Globe2 className="size-5" />}
        </button>
        <button className={cn(btn, open && "ring-2 ring-[color:var(--accent)]")} aria-expanded={open} aria-label={t("layers")} onClick={() => setOpen((o) => !o)}><Layers className="size-5" /></button>
      </div>
      {open && (
        <div role="group" aria-label={t("layers")} className={cn("absolute right-16 top-[4.5rem] z-10 w-56 rounded-2xl border border-[color:var(--line)] bg-[color:var(--panel)] p-3 shadow-2xl backdrop-blur md:top-3", shift && "md:right-[29rem]")}>
          {(["countries", "flags", "cities", "mine", "heat"] as const).map((k) => (
            <label key={k} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-[color:var(--panel-hi)]">
              <input type="checkbox" className="accent-emerald-500" checked={layers[k]} onChange={() => toggleLayer(k)} />
              {tl(k)}
            </label>
          ))}
        </div>
      )}
      <div className="pointer-events-none absolute bottom-20 left-3 z-10 hidden rounded-2xl border border-[color:var(--line)] bg-[color:var(--panel)] p-3 text-xs shadow-lg backdrop-blur md:bottom-3 md:block" aria-label={tg("title")}>
        <p className="mb-1.5 font-medium text-[color:var(--muted)]">{tg("title")}</p>
        <ul className="space-y-1">
          {STATE_ORDER.map((k) => (
            <li key={k} className="flex items-center gap-2">
              <span className="inline-block size-3 rounded-full border border-black/30" style={{ background: pal.state[k] }} aria-hidden />
              {tg(k)}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
