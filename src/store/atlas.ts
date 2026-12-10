"use client";
import { create } from "zustand";
import * as repo from "@/application/repository";
import { getDb } from "@/infrastructure/db";
import type { CityRef, UserPlace, Visit } from "@/domain/types";
import type { CountCriterion, StateKey } from "@/domain/rules/stats";
import { readMapFilters } from "@/domain/geo/mapFilters";
import { isFutureDate, type NewPlaceInput, type NewVisitInput } from "@/domain/rules/commands";
import { planImport, type ImportError } from "@/domain/exchange/exchange";
import { createResolver } from "@/domain/exchange/resolve";
import { normalize } from "@/domain/search/normalize";
import { COUNTRIES, COUNTRY_BY_ISO, loadCities } from "@/domain/geo/reference";
import type { Trip } from "@/domain/trips/trips";
import { MAX_BATCH, validateFile, type MediaMeta } from "@/domain/media/media";
import { processImage } from "@/infrastructure/image";
import { PASSPORT_STYLES_SETTING, passportStylesSchema, type PassportStyles, type StampStyle } from "@/domain/passport/stampStyle";

export type Panel = "none" | "place" | "stats" | "places" | "settings" | "trips" | "passport" | "gallery" | "journal" | "more";
export type Locale = "es" | "en";
export type Theme = "dark" | "light";

/** A geographic target the user is looking at; it only becomes a UserPlace once they act on it. */
export interface Target extends NewPlaceInput {
  isCapital?: boolean;
}

export interface LayerToggles { countries: boolean; flags: boolean; cities: boolean; mine: boolean; heat: boolean }
export interface Camera { lng: number; lat: number; zoom: number; bearing: number; pitch: number }

interface AtlasState {
  hydrated: boolean;
  /** machine code, translated in the UI: "storage" (IndexedDB unavailable) | "unexpected" */
  error: "storage" | "unexpected" | null;
  places: UserPlace[];
  visits: Visit[];
  trips: Trip[];
  media: MediaMeta[];
  galleryPlaceId: string | null;
  activeTripId: string | null;
  playback: { t: number; playing: boolean; speed: number };
  cities: CityRef[];
  target: Target | null;
  panel: Panel;
  focus: { lng: number; lat: number; zoom: number; seq: number } | null;
  fitTick: number; // incremented to ask the map to frame the current selection of places
  requestFit(): void;
  globe: boolean;
  layers: LayerToggles;
  mapFilters: StateKey[];
  passportStyles: PassportStyles;
  saveStampStyle(iso2: string, style: StampStyle | null): Promise<void>;
  locale: Locale;
  theme: Theme;
  criterion: CountCriterion;
  units: "km" | "mi";
  camera: Camera | null;
  recents: string[];
  init(): Promise<void>;
  setCities(c: CityRef[]): void;
  select(t: Target | null, opts?: { fly?: boolean }): void;
  setPanel(p: Panel): void;
  flyTo(lng: number, lat: number, zoom: number): void;
  setCamera(c: Camera): void;
  set<K extends "globe" | "locale" | "theme" | "criterion" | "units" | "mapFilters">(k: K, v: AtlasState[K]): Promise<void>;
  toggleLayer(k: keyof LayerToggles): void;
  pushRecent(q: string): void;
  /** mutations: persist then reload (single source of truth is IndexedDB) */
  mark(patch: Partial<Pick<UserPlace, "manualVisited" | "manualSaved" | "favorite" | "wishlist" | "wish" | "notes">>): Promise<void>;
  saveCustomPlace(): Promise<void>;
  addVisit(input: Omit<repo.NewVisitInputT, "placeId">): Promise<void>;
  editVisit(id: string, patch: Parameters<typeof repo.updateVisit>[1]): Promise<void>;
  removeVisit(id: string): Promise<void>;
  reload(): Promise<void>;
  clearError(): void;
  welcomeDismissed: boolean;
  dismissWelcome(): void;
  lastBackupAt: number | null;
  markBackedUp(): Promise<void>;
  openGallery(placeId?: string | null): void;
  addFiles(files: File[], ctx?: { placeId?: string | null }): Promise<{ added: number; rejected: Array<{ name: string; reason: string }> }>;
  setActiveTrip(id: string | null): void;
  setPlayback(p: Partial<{ t: number; playing: boolean; speed: number }>): void;
  saveTrip(t: Trip): Promise<void>;
  updateTrip(id: string, change: Parameters<typeof repo.updateTrip>[1]): Promise<void>;
  removeTrip(id: string): Promise<void>;
  importCsv(text: string): Promise<{ imported: number; errors: ImportError[]; places: number }>;
  restore(json: string): Promise<{ places: number; visits: number; trips: number; photos: number }>;
}

const SETTINGS = ["globe", "locale", "theme", "criterion", "units", "layers", "recents", "lastBackupAt"] as const;
async function saveSetting(key: string, value: unknown) {
  try { await getDb().settings.put({ key, value }); } catch (e) { console.error("settings", e); }
}

export const useAtlas = create<AtlasState>((set, get) => ({
  hydrated: false,
  error: null,
  places: [],
  visits: [],
  trips: [],
  media: [],
  galleryPlaceId: null,
  activeTripId: null,
  playback: { t: 1, playing: false, speed: 1 },
  cities: [],
  target: null,
  panel: "none",
  focus: null,
  fitTick: 0,
  requestFit: () => set({ fitTick: get().fitTick + 1 }),
  globe: false,
  layers: { countries: true, flags: true, cities: true, mine: true, heat: false },
  mapFilters: [],
  passportStyles: {},
  async saveStampStyle(iso2, style) {
    set({ passportStyles: await repo.saveStampStyle(iso2, style) });
  },
  locale: "es",
  theme: "dark",
  criterion: "un195",
  units: "km",
  camera: null,
  recents: [],

  async init() {
    if (get().hydrated) return;
    try {
      const db = getDb();
      const [{ places, visits, trips }, media, rows] = await Promise.all([repo.loadAll(), repo.loadMedia(), db.settings.toArray()]);
      const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
      const patch: Partial<AtlasState> = { places, visits, trips, media, hydrated: true, camera: (s.camera as Camera) ?? null };
      for (const k of SETTINGS) if (s[k] !== undefined) (patch as Record<string, unknown>)[k] = s[k];
      patch.layers = { ...get().layers, ...((s.layers as Partial<LayerToggles>) ?? {}) }; // older saves lack newer toggles
      patch.mapFilters = readMapFilters(s.mapFilters);
      const stampStyles = passportStylesSchema.safeParse(s[PASSPORT_STYLES_SETTING]);
      if (stampStyles.success) patch.passportStyles = stampStyles.data;
      patch.welcomeDismissed = s.welcomeDismissed === true;
      if (s.locale === undefined && typeof navigator !== "undefined" && /^en\b/i.test(navigator.language)) patch.locale = "en"; // first run: follow the browser
      set(patch);
    } catch (e) {
      console.error("init", e);
      set({ hydrated: true, error: "storage" });
    }
  },
  setCities: (cities) => set({ cities }),
  clearError: () => set({ error: null }),
  welcomeDismissed: true, // until hydrated, so the card never flashes for returning users
  dismissWelcome() { set({ welcomeDismissed: true }); void saveSetting("welcomeDismissed", true); },
  lastBackupAt: null,
  async markBackedUp() { const t = Date.now(); set({ lastBackupAt: t }); await saveSetting("lastBackupAt", t); },
  select(t, opts) {
    set({ target: t, panel: t ? "place" : get().panel === "place" ? "none" : get().panel });
    if (!t || !opts?.fly) return;
    const coords = t.lat !== null && t.lng !== null ? [t.lng, t.lat]
      : t.kind === "country" && t.countryIso2 ? COUNTRY_BY_ISO.get(t.countryIso2)?.centroid : null;
    if (coords) get().flyTo(coords[0], coords[1], t.kind === "country" ? 3.8 : 8);
  },
  setPanel: (panel) => set({ panel }),
  flyTo: (lng, lat, zoom) => set({ focus: { lng, lat, zoom, seq: (get().focus?.seq ?? 0) + 1 } }),
  setCamera(camera) {
    set({ camera });
    void saveSetting("camera", camera);
  },
  async set(k, v) {
    set({ [k]: v } as Partial<AtlasState>);
    await saveSetting(k, v);
  },
  toggleLayer(k) {
    const layers = { ...get().layers, [k]: !get().layers[k] };
    set({ layers });
    void saveSetting("layers", layers);
  },
  pushRecent(q) {
    const recents = [q, ...get().recents.filter((r) => r !== q)].slice(0, 8);
    set({ recents });
    void saveSetting("recents", recents);
  },
  async reload() {
    const [{ places, visits, trips }, media] = await Promise.all([repo.loadAll(), repo.loadMedia()]);
    set({ places, visits, trips, media });
  },
  openGallery: (placeId = null) => set({ galleryPlaceId: placeId, panel: "gallery" }),
  async addFiles(files, ctx) {
    const rejected: Array<{ name: string; reason: string }> = [];
    let added = 0;
    for (const f of files.slice(0, MAX_BATCH)) {
      const v = validateFile(f);
      if (!v.ok) { rejected.push({ name: f.name, reason: v.reason }); continue; }
      try {
        const p = await processImage(f);
        await repo.addMedia({
          full: p.full, thumb: p.thumb,
          meta: { id: crypto.randomUUID(), placeId: ctx?.placeId ?? null, tripId: null, visitId: null, name: f.name.slice(0, 200), mime: "image/jpeg", width: p.width, height: p.height, size: p.full.size, takenAt: p.takenAt, favorite: false, exifLat: ctx?.placeId ? null : p.lat, exifLng: ctx?.placeId ? null : p.lng, createdAt: Date.now() },
        });
        added++;
      } catch { rejected.push({ name: f.name, reason: "decode" }); }
    }
    for (const f of files.slice(MAX_BATCH)) rejected.push({ name: f.name, reason: "batch" });
    await get().reload();
    return { added, rejected };
  },
  setActiveTrip: (id) => set({ activeTripId: id, playback: { ...get().playback, t: 1, playing: false } }),
  setPlayback: (p) => set({ playback: { ...get().playback, ...p } }),
  async saveTrip(t) {
    await repo.saveTrip(t);
    await get().reload();
  },
  async updateTrip(id, change) {
    await repo.updateTrip(id, change);
    await get().reload();
  },
  async removeTrip(id) {
    await repo.deleteTrip(id);
    if (get().activeTripId === id) set({ activeTripId: null });
    await get().reload();
  },
  async mark(patch) {
    const t = get().target;
    if (!t) return;
    try {
      await repo.markPlace(t, patch);
      await get().reload();
    } catch (e) { console.error("mark", e); set({ error: "unexpected" }); throw e; }
  },
  async saveCustomPlace() {
    const target = get().target;
    if (!target) return;
    const place = await repo.saveCustomPlace(target);
    if (get().target === target) set({ target: { ...target, name: place.name } });
    await get().reload();
  },
  async addVisit(input) {
    const t = get().target;
    if (!t) return;
    await repo.addVisitForPlace(t, input);
    await get().reload();
  },
  async editVisit(id, patch) {
    await repo.updateVisit(id, patch);
    await get().reload();
  },
  async removeVisit(id) {
    await repo.deleteVisit(id);
    await get().reload();
  },
  async importCsv(text) {
    const plan = planImport(text);
    const cities = get().cities.length ? get().cities : plan.rows.length ? await loadCities().catch(() => []) : [];
    if (cities.length && !get().cities.length) set({ cities });
    const resolve = createResolver(COUNTRIES, cities);
    const errors = [...plan.errors];
    const items: Array<{ place: NewPlaceInput; visit: Omit<NewVisitInput, "placeId"> }> = [];
    const coordinateKey = (place: NewPlaceInput) => JSON.stringify([place.kind, normalize(place.name), place.countryIso2, place.lat, place.lng]);
    const knownCoordinates = new Map(get().places.filter((p) => p.lat !== null && p.lng !== null).map((p) => [coordinateKey(p), p.entityId]));
    for (const r of plan.rows) {
      // bundled list first; a place the row describes with explicit coordinates is created as given (never guessed)
      let place = resolve(r.place, r.countryIso2, get().locale, r.placeKind);
      if (!place && r.coords && r.placeKind !== "country") {
        place = { entityId: `custom:${crypto.randomUUID()}`, kind: r.placeKind ?? "city", name: r.place, countryIso2: r.countryIso2, lat: r.coords.lat, lng: r.coords.lng };
        const key = coordinateKey(place);
        place.entityId = knownCoordinates.get(key) ?? place.entityId;
        knownCoordinates.set(key, place.entityId);
      }
      if (!place) { errors.push({ line: r.line, reason: "unresolved" }); continue; }
      // the future can never be history: a "completed" future date becomes planned
      items.push({ place, visit: { kind: r.visitKind, status: r.status === "completed" && isFutureDate(r.start) ? "planned" : r.status, start: r.start, end: r.end, rating: r.rating, notes: r.notes } });
    }
    const res = items.length ? await repo.importVisits(items) : { places: 0, visits: 0 };
    await get().reload();
    return { imported: res.visits, errors, places: res.places };
  },
  async restore(json) {
    const r = await repo.restoreBackup(json);
    set({ passportStyles: await repo.loadStampStyles() });
    await get().reload();
    return r;
  },
}));

export const entityIdOf = (t: Target | null) => t?.entityId ?? null;
