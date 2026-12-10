"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast, Toaster } from "sonner";
import { X, BarChart3, BookMarked, CalendarDays, Camera, ChevronRight, Ellipsis, Keyboard, List, Map as MapIcon, Route, Settings, WifiOff } from "lucide-react";
import { useAtlas, type Panel } from "@/store/atlas";
import { Welcome } from "@/features/onboarding/Welcome";
import { SearchBox } from "@/features/search/SearchBox";
import { PlacePanel } from "@/features/place/PlacePanel";
import { cn } from "@/lib/cn";
import { useMobileKeyboard } from "./useMobileKeyboard";
import { atlasViews, preloadAtlasViews } from "./atlasViews";
import { BrandMark } from "./BrandMark";
import { prepareOfflineAtlas, useConnection } from "@/lib/offlineAtlas";
import { WorkspaceHeader } from "./WorkspaceHeader";

function WorkspaceLoading() {
  const t = useTranslations("common");
  return <p className="p-4 text-sm text-[color:var(--muted)]" role="status">{t("loading")}</p>;
}

const StatsPanel = dynamic(atlasViews.StatsPanel, { ssr: false, loading: WorkspaceLoading });
const PlacesList = dynamic(atlasViews.PlacesList, { ssr: false, loading: WorkspaceLoading });
const SettingsPanel = dynamic(atlasViews.SettingsPanel, { ssr: false, loading: WorkspaceLoading });
const TripsPanel = dynamic(atlasViews.TripsPanel, { ssr: false, loading: WorkspaceLoading });
const PassportPanel = dynamic(atlasViews.PassportPanel, { ssr: false, loading: WorkspaceLoading });
const GalleryPanel = dynamic(atlasViews.GalleryPanel, { ssr: false, loading: WorkspaceLoading });
const JournalPanel = dynamic(atlasViews.JournalPanel, { ssr: false, loading: WorkspaceLoading });
const MapView = dynamic(atlasViews.MapView, { ssr: false, loading: () => <div className="absolute inset-0 animate-pulse bg-[color:var(--bg)]" /> });

function prepareInBackground() {
  void prepareOfflineAtlas(preloadAtlasViews);
}

const NAV: Array<{ id: Panel; key: string; icon: typeof MapIcon }> = [
  { id: "none", key: "map", icon: MapIcon },
  { id: "trips", key: "trips", icon: Route },
  { id: "gallery", key: "gallery", icon: Camera },
  { id: "passport", key: "passport", icon: BookMarked },
  { id: "stats", key: "stats", icon: BarChart3 },
  { id: "places", key: "places", icon: List },
  { id: "journal", key: "journal", icon: CalendarDays },
  { id: "settings", key: "settings", icon: Settings },
];
const MOBILE_NAV = [
  { id: "none", key: "map", icon: MapIcon },
  { id: "places", key: "places", icon: List },
  { id: "trips", key: "trips", icon: Route },
  { id: "more", key: "more", icon: Ellipsis },
] as const;
const MORE = NAV.filter(({ id }) => !MOBILE_NAV.some((entry) => entry.id === id));

export function AppShell() {
  const t = useTranslations();
  const online = useConnection();
  const panel = useAtlas((s) => s.panel);
  const targetId = useAtlas((s) => s.target?.entityId);
  const activeTripId = useAtlas((s) => s.activeTripId);
  const galleryPlaceId = useAtlas((s) => s.galleryPlaceId);
  const hydrated = useAtlas((s) => s.hydrated);
  const error = useAtlas((s) => s.error);
  const theme = useAtlas((s) => s.theme);
  const setPanel = useAtlas((s) => s.setPanel);
  const select = useAtlas((s) => s.select);
  const clearError = useAtlas((s) => s.clearError);
  const open = panel !== "none";
  const canPreview = panel === "place" || (panel === "trips" && !!activeTripId);
  const viewKey = panel === "place" ? targetId : panel;
  const [preview, setPreview] = useState({ key: viewKey, active: panel === "place" });
  if (preview.key !== viewKey) setPreview({ key: viewKey, active: panel === "place" });
  const compact = canPreview && preview.active;
  const setCompact = (active: boolean) => setPreview({ key: viewKey, active });
  const panelRef = useRef<HTMLElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const mobileRef = useRef<HTMLElement>(null);
  const drag = useRef<number | null>(null);
  const swiped = useRef(false);
  useMobileKeyboard(shellRef);

  useEffect(() => {
    if (panel !== "none") panelRef.current?.focus({ preventScroll: true });
    else if (document.activeElement === document.body) {
      mobileRef.current?.querySelector<HTMLElement>('button[aria-current="page"]')?.focus({ preventScroll: true });
    }
  }, [panel, viewKey]);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    const idle = "requestIdleCallback" in window;
    const id = idle ? window.requestIdleCallback(prepareInBackground, { timeout: 2000 }) : window.setTimeout(prepareInBackground, 1500);
    return () => { if (idle) window.cancelIdleCallback(id); else window.clearTimeout(id); };
  }, []);
  useEffect(() => {
    // Esc closes the side panel unless a modal (lightbox) is open or the user is typing in a field.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"], dialog[open]')) return;
      const s = useAtlas.getState();
      if (s.panel === "none") return;
      if (s.panel === "place") s.select(null); else s.setPanel("none");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const go = (p: Panel) => {
    if (p !== panel) toast.dismiss();
    if (p === "none") select(null);
    if (p === "gallery") useAtlas.getState().openGallery();
    else setPanel(p);
  };

  return (
    <div ref={shellRef} className="atlas-shell fixed inset-0 flex flex-col bg-[color:var(--bg)] text-[color:var(--fg)] md:flex-row">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-[color:var(--panel-solid)] focus:px-3 focus:py-2">{t("common.skip")}</a>

      <nav aria-label={t("nav.primary")} className="atlas-desktop-nav z-20 hidden w-24 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-[color:var(--line)] bg-[color:var(--panel-solid)] py-3 md:flex">
        <div className="mb-3 grid size-11 place-items-center" title={t("app.name")}><BrandMark size={44} /></div>
        {NAV.map(({ id, key, icon: Icon }) => {
          const active = id === "none" ? !open || panel === "place" : panel === id;
          return (
            <button key={id} onClick={() => go(id)} aria-current={active ? "page" : undefined} className={cn("flex w-[5.25rem] flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] transition hover:bg-[color:var(--panel-hi)]", active && "bg-[color:var(--panel-hi)] text-[color:var(--accent)]")}>
              <Icon className="size-5" />{t(`nav.${key}`)}
            </button>
          );
        })}
      </nav>

      <main id="main" tabIndex={-1} className="atlas-workspace relative min-h-0 min-w-0 flex-1" data-theme-surface={theme} data-panel={panel} data-preview={compact}>
        <h1 className="sr-only">{t("app.name")} — {t("app.tagline")}</h1>
        <div className="atlas-map absolute inset-0">
          <MapView preview={compact} />
          <div className="atlas-map-search absolute left-3 right-3 top-3 z-20 flex items-center gap-2 md:right-auto">
            <span className="atlas-map-brand grid size-11 shrink-0 place-items-center md:hidden" aria-hidden><BrandMark size={44} /></span>
            <SearchBox className="min-w-0 flex-1" />
          </div>
          <Welcome />
        </div>
        <p role="status" className={cn("atlas-connection", online && "sr-only")}>
          {!online && <><WifiOff className="size-3.5" aria-hidden />{t("offline.badge")}</>}
        </p>

        {!hydrated && <div className="absolute inset-x-0 top-16 z-20 mx-auto w-fit rounded-full bg-[color:var(--panel)] px-4 py-1.5 text-xs backdrop-blur" role="status">{t("common.loading")}</div>}
        {error && (
          <div role="alert" className="absolute inset-x-3 top-16 z-30 mx-auto flex max-w-md items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/90 p-3 text-sm text-rose-100">
            <p className="flex-1">{t(`errors.${error}`)}</p>
            <button onClick={clearError} aria-label={t("common.dismiss")} className="grid size-6 shrink-0 place-items-center rounded-md hover:bg-white/10"><X className="size-4" aria-hidden /></button>
          </div>
        )}

        {open && (
          <aside ref={panelRef} tabIndex={-1} aria-label={t(`nav.${panel === "place" ? "place" : panel}`)} className="atlas-panel absolute inset-x-0 bottom-0 z-20 flex min-h-0 flex-col overflow-hidden bg-[color:var(--panel-solid)] outline-none md:inset-x-auto md:bottom-3 md:right-3 md:top-3 md:rounded-2xl md:border md:border-[color:var(--line)]">
            {canPreview && (
              <button type="button" aria-expanded={!compact} aria-label={compact ? t("common.expand") : t("common.collapse")}
                onPointerDown={(e) => {
                  if (!e.isPrimary || e.button !== 0) return;
                  swiped.current = false;
                  drag.current = e.clientY;
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerUp={(e) => {
                  if (drag.current === null) return;
                  const distance = e.clientY - drag.current;
                  drag.current = null;
                  if (Math.abs(distance) < 32) return;
                  swiped.current = true;
                  if (distance < 0) setCompact(false);
                  else if (!compact) setCompact(true);
                  else go("none");
                }}
                onPointerCancel={() => { drag.current = null; }}
                onLostPointerCapture={() => { drag.current = null; }}
                onClick={(e) => { if (!swiped.current || e.detail === 0) setCompact(!compact); }}
                className="atlas-sheet-toggle flex min-h-11 w-full touch-none shrink-0 items-center justify-center gap-2 border-b border-[color:var(--line)] px-4 text-xs font-medium text-[color:var(--muted)] md:hidden">
                <span className="h-1 w-8 rounded-full bg-current" aria-hidden />
                {t(compact ? "common.details" : "common.showMap")}
              </button>
            )}
            <div className="min-h-0 flex-1">
              {panel === "place" && <PlacePanel key={targetId} onEditVisit={() => setCompact(false)} />}
              {panel === "trips" && <TripsPanel onShowRoute={() => setCompact(true)} />}
              {panel === "passport" && <PassportPanel />}
              {panel === "gallery" && <GalleryPanel key={galleryPlaceId ?? "all"} />}
              {panel === "stats" && <StatsPanel />}
              {panel === "places" && <PlacesList />}
              {panel === "settings" && <SettingsPanel />}
              {panel === "journal" && <JournalPanel />}
              {panel === "more" && (
                <div className="atlas-scroll h-full space-y-4 overflow-y-auto p-4">
                  <WorkspaceHeader title={t("nav.more")} />
                  <ul className="atlas-surface atlas-list">
                    {MORE.map(({ id, key, icon: Icon }) => (
                      <li key={id}>
                        <button className="atlas-row font-medium" onClick={() => go(id)}>
                          <Icon className="size-5 text-[color:var(--accent)]" aria-hidden />
                          <span className="flex-1">{t(`nav.${key}`)}</span>
                          <ChevronRight className="size-4 text-[color:var(--muted)]" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </aside>
        )}
      </main>

      <nav ref={mobileRef} aria-label={t("nav.primary")} className="atlas-mobile-nav z-30 grid shrink-0 grid-cols-4 gap-0.5 border-t border-[color:var(--line)] bg-[color:var(--panel-solid)] px-1 pt-1 md:hidden">
        {MOBILE_NAV.map(({ id, key, icon: Icon }) => {
          const active = id === "none" ? !open || panel === "place" : id === "more" ? panel === "more" || MORE.some((entry) => entry.id === panel) : panel === id;
          return (
            <button key={id} onClick={() => go(id)} aria-current={active ? "page" : undefined} className={cn("flex min-h-13 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 text-xs font-medium text-[color:var(--muted)]", active && "bg-[color:var(--panel-hi)] text-[color:var(--accent)]")}>
              <Icon className="size-5" aria-hidden />{t(`nav.${key}`)}
            </button>
          );
        })}
      </nav>
      <div className="atlas-keyboard-actions shrink-0 justify-end border-t border-[color:var(--line)] bg-[color:var(--panel-solid)] px-3">
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium"
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); }}>
          <Keyboard className="size-4" aria-hidden />{t("common.dismissKeyboard")}
        </button>
      </div>
      <Toaster theme={theme} position="bottom-center" mobileOffset={{ bottom: "calc(5rem + env(safe-area-inset-bottom))", left: 16, right: 16 }} richColors closeButton />
    </div>
  );
}
