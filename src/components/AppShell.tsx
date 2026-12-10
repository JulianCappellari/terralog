"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Toaster } from "sonner";
import { X, BarChart3, BookMarked, Camera, Compass, List, Map as MapIcon, Route, Settings } from "lucide-react";
import { useAtlas, type Panel } from "@/store/atlas";
import { Welcome } from "@/features/onboarding/Welcome";
import { SearchBox } from "@/features/search/SearchBox";
import { PlacePanel } from "@/features/place/PlacePanel";
import { cn } from "@/lib/cn";

/** Single source of truth for panel loaders: the same function feeds `dynamic()` and the idle preload (a different import form yields different chunks). */
const LOADERS = {
  StatsPanel: () => import("@/features/stats/StatsPanel").then((m) => m.StatsPanel),
  PlacesList: () => import("@/features/places/PlacesList").then((m) => m.PlacesList),
  SettingsPanel: () => import("@/features/settings/SettingsPanel").then((m) => m.SettingsPanel),
  TripsPanel: () => import("@/features/trips/TripsPanel").then((m) => m.TripsPanel),
  PassportPanel: () => import("@/features/passport/PassportPanel").then((m) => m.PassportPanel),
  GalleryPanel: () => import("@/features/gallery/GalleryPanel").then((m) => m.GalleryPanel),
};
const StatsPanel = dynamic(LOADERS.StatsPanel, { ssr: false });
const PlacesList = dynamic(LOADERS.PlacesList, { ssr: false });
const SettingsPanel = dynamic(LOADERS.SettingsPanel, { ssr: false });
const TripsPanel = dynamic(LOADERS.TripsPanel, { ssr: false });
const PassportPanel = dynamic(LOADERS.PassportPanel, { ssr: false });
const GalleryPanel = dynamic(LOADERS.GalleryPanel, { ssr: false });
const MapView = dynamic(() => import("@/features/map/MapView"), { ssr: false, loading: () => <div className="absolute inset-0 animate-pulse bg-[color:var(--bg)]" /> });

/** Once the page is idle, fetch every panel so the service worker caches it and all panels work offline. */
function preloadPanels() { for (const load of Object.values(LOADERS)) void load(); }

const NAV: Array<{ id: Panel; key: string; icon: typeof MapIcon }> = [
  { id: "none", key: "map", icon: MapIcon },
  { id: "trips", key: "trips", icon: Route },
  { id: "gallery", key: "gallery", icon: Camera },
  { id: "passport", key: "passport", icon: BookMarked },
  { id: "stats", key: "stats", icon: BarChart3 },
  { id: "places", key: "places", icon: List },
  { id: "settings", key: "settings", icon: Settings },
];

export function AppShell() {
  useEffect(() => {
    const idle = "requestIdleCallback" in window;
    const id = idle ? window.requestIdleCallback(preloadPanels, { timeout: 2000 }) : window.setTimeout(preloadPanels, 1500);
    return () => { if (idle) window.cancelIdleCallback(id); else window.clearTimeout(id); };
  }, []);
  useEffect(() => {
    // Esc closes the side panel unless a modal (lightbox) is open or the user is typing in a field.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const s = useAtlas.getState();
      if (s.panel === "none") return;
      if (s.panel === "place") s.select(null); else s.setPanel("none");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const t = useTranslations();
  const { panel, hydrated, error, theme } = useAtlas();
  const setPanel = useAtlas((s) => s.setPanel);
  const select = useAtlas((s) => s.select);
  const clearError = useAtlas((s) => s.clearError);
  const open = panel !== "none";
  // phone bottom sheet: compact (map stays visible) or expanded; tap or swipe the handle
  const [sheet, setSheet] = useState({ panel, expanded: false });
  if (sheet.panel !== panel) setSheet({ panel, expanded: false }); // each panel starts compact
  const expanded = sheet.expanded;
  const setExpanded = (f: boolean | ((x: boolean) => boolean)) => setSheet((s) => ({ ...s, expanded: typeof f === "function" ? f(s.expanded) : f }));
  const drag = useRef<number | null>(null);
  const onHandleUp = (clientY: number) => {
    if (drag.current === null) return;
    const dy = clientY - drag.current; drag.current = null;
    if (Math.abs(dy) < 12) setExpanded((x) => !x);
    else if (dy < 0) setExpanded(true);
    else if (expanded) setExpanded(false);
    else if (panel === "place") select(null); else setPanel("none");
  };
  const go = (p: Panel) => { if (p === "none") select(null); setPanel(p === panel ? "none" : p); };

  return (
    <div className="fixed inset-0 flex flex-col bg-[color:var(--bg)] text-[color:var(--fg)] md:flex-row">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-[color:var(--panel-solid)] focus:px-3 focus:py-2">{t("common.skip")}</a>

      <nav aria-label="Principal" className="z-20 hidden w-24 shrink-0 flex-col items-center gap-1 border-r border-[color:var(--line)] bg-[color:var(--panel-solid)] py-3 md:flex">
        <div className="mb-3 grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-[color:var(--on-accent)]" title={t("app.name")}><Compass className="size-6" /></div>
        {NAV.map(({ id, key, icon: Icon }) => {
          const active = id === "none" ? !open : panel === id;
          return (
            <button key={id} onClick={() => go(id)} aria-current={active ? "page" : undefined} className={cn("flex w-[5.25rem] flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] transition hover:bg-[color:var(--panel-hi)]", active && "bg-[color:var(--panel-hi)] text-[color:var(--accent)]")}>
              <Icon className="size-5" />{t(`nav.${key}`)}
            </button>
          );
        })}
      </nav>

      <main id="main" className="relative min-w-0 flex-1" data-theme-surface={theme}>
        <h1 className="sr-only">{t("app.name")} — {t("app.tagline")}</h1>
        <MapView />
        <div className="absolute left-3 right-16 top-3 z-20 max-w-md md:right-auto md:w-[26rem]"><SearchBox /></div>

        <Welcome />
        {!hydrated && <div className="absolute inset-x-0 top-16 z-20 mx-auto w-fit rounded-full bg-[color:var(--panel)] px-4 py-1.5 text-xs backdrop-blur" role="status">{t("common.loading")}</div>}
        {error && (
          <div role="alert" className="absolute inset-x-3 top-16 z-30 mx-auto flex max-w-md items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/90 p-3 text-sm text-rose-100">
            <p className="flex-1">{t(`errors.${error}`)}</p>
            <button onClick={clearError} aria-label={t("common.dismiss")} className="grid size-6 shrink-0 place-items-center rounded-md hover:bg-white/10"><X className="size-4" aria-hidden /></button>
          </div>
        )}

        {open && (
          <aside aria-label={t(`nav.${panel === "place" ? "map" : panel}`)} className={cn("absolute inset-x-0 bottom-0 z-20 overflow-hidden rounded-t-3xl transition-[height] duration-200 border border-[color:var(--line)] bg-[color:var(--panel-solid)] shadow-2xl md:inset-x-auto md:bottom-3 md:right-3 md:top-3 md:!h-auto md:w-[24rem] md:rounded-3xl", expanded ? "h-[88dvh]" : "h-[46dvh]")}>
            <button type="button" aria-expanded={expanded} aria-label={expanded ? t("common.collapse") : t("common.expand")}
              onPointerDown={(e) => { drag.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerUp={(e) => onHandleUp(e.clientY)} onPointerCancel={() => { drag.current = null; }}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setExpanded((x) => !x); } }}
              className="flex h-7 w-full touch-none items-center justify-center md:hidden"><span className="h-1.5 w-12 rounded-full bg-[color:var(--muted)] opacity-60" aria-hidden /></button>
            <div className="h-[calc(100%-1.75rem)] md:h-full">
              {panel === "place" && <PlacePanel />}
              {panel === "trips" && <TripsPanel />}
              {panel === "passport" && <PassportPanel />}
              {panel === "gallery" && <GalleryPanel />}
              {panel === "stats" && <StatsPanel />}
              {panel === "places" && <PlacesList />}
              {panel === "settings" && <SettingsPanel />}
            </div>
          </aside>
        )}
      </main>

      <nav aria-label="Principal" className="z-30 flex shrink-0 justify-around border-t border-[color:var(--line)] bg-[color:var(--panel-solid)] pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV.map(({ id, key, icon: Icon }) => {
          const active = id === "none" ? !open : panel === id;
          return (
            <button key={id} onClick={() => go(id)} aria-current={active ? "page" : undefined} className={cn("flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px]", active && "text-[color:var(--accent)]")}>
              <Icon className="size-5" aria-hidden /><span className="hidden min-[430px]:inline">{t(`nav.${key}`)}</span><span className="sr-only min-[430px]:hidden">{t(`nav.${key}`)}</span>
            </button>
          );
        })}
      </nav>
      <Toaster theme={theme} position="top-center" richColors closeButton />
    </div>
  );
}
