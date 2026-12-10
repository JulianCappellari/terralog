"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Map as MapGL, Marker, setWorkerUrl, type GeoJSONSource, type Map as MLMap, type Point, type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useShallow } from "zustand/react/shallow";
import { useAtlas } from "@/store/atlas";
import { COUNTRIES, COUNTRY_BY_ISO } from "@/domain/geo/reference";
import { countsAsHistorical } from "@/domain/rules/stats";
import { mapStatuses, projectMapFilters } from "@/domain/geo/mapFilters";
import { createFlagPainter } from "./flagFill";
import { PALETTES, STATE_ORDER } from "./theme";
import { MapControls } from "./MapControls";
import { coordsOfPlace, useTripGeometry } from "@/features/trips/useTripGeometry";
import { pathAt } from "@/domain/trips/trips";
import { pointBounds } from "@/domain/geo/antimeridian";
import type { LngLat } from "@/domain/geo/geodesy";
import { useConnection } from "@/lib/offlineAtlas";

setWorkerUrl("/vendor/maplibre/maplibre-gl-worker.mjs");

const SRC_COUNTRIES = "countries";
const SRC_REF = "ref-cities";
const SRC_MINE = "my-places";
const SRC_HEAT = "heat";
const SRC_ROUTE = "trip-route";
const SRC_PROG = "trip-progress";
const SRC_HEAD = "trip-head";
const EMPTY = { type: "FeatureCollection" as const, features: [] };
const MAPTILER_KEY = process.env.NEXT_PUBLIC_MAPTILER_KEY;
const DOM_PIN_LIMIT = 48;
const PIN_PATH = "M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z";
const NEUTRAL_PIN = "#e2e8f0";

function installPinIcons(map: MLMap, colors: Record<string, string>) {
  const canvas = document.createElement("canvas");
  canvas.width = 52;
  canvas.height = 68;
  const context = canvas.getContext("2d")!;
  const shape = new Path2D(PIN_PATH);
  context.scale(2, 2);
  context.translate(1, 1);
  context.strokeStyle = "rgba(0,0,0,.35)";
  for (const [status, color] of Object.entries({ ...colors, none: NEUTRAL_PIN })) {
    if (map.hasImage(`pin-${status}`)) continue;
    context.clearRect(-1, -1, 26, 34);
    context.fillStyle = color;
    context.fill(shape);
    context.stroke(shape);
    context.fillStyle = "#fff";
    context.beginPath();
    context.arc(12, 12, 4.6, 0, 2 * Math.PI);
    context.fill();
    map.addImage(`pin-${status}`, context.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio: 2 });
  }
}

function mapIndicator(map: MLMap, point: LngLat, kind: "selection" | "location") {
  const element = document.createElement("div");
  element.className = `tl-${kind}`;
  element.setAttribute("aria-hidden", "true");
  const dot = document.createElement("span");
  dot.className = `tl-${kind}-dot`;
  element.appendChild(dot);
  return new Marker({ element, subpixelPositioning: true }).setLngLat(point).addTo(map);
}

function baseStyle(theme: "dark" | "light", remote: boolean): StyleSpecification | string {
  const p = PALETTES[theme];
  if (remote) {
    return `https://api.maptiler.com/maps/${theme === "dark" ? "dataviz-dark" : "dataviz"}/style.json?key=${MAPTILER_KEY}`;
  }
  return {
    version: 8,
    sources: {},
    layers: [{ id: "ocean", type: "background", paint: { "background-color": p.ocean } }],
  };
}

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function framePoints(map: MLMap, points: LngLat[], duration: number) {
  const bounds = pointBounds(points);
  if (!bounds) return;
  map.resize();
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  map.fitBounds(bounds, {
    padding: { top: Math.min(76, height * 0.24), bottom: Math.min(30, height * 0.12), left: Math.min(32, width * 0.14), right: Math.min(68, width * 0.22) },
    maxZoom: 6,
    duration: reduceMotion() ? 0 : duration,
  });
}

export default function MapView({ preview }: { preview: boolean }) {
  const t = useTranslations("map");
  const remote = useConnection() && !!MAPTILER_KEY;
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [painter] = useState(createFlagPainter);
  const pins = useRef(new Map<string, Marker>());
  const tipRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const locationPin = useRef<Marker | null>(null);

  const { places, visits, cities, theme, globe, layers, mapFilters, focus, target, trips, activeTripId, playback, panel, fitTick, hydrated } = useAtlas(useShallow((s) => ({
    places: s.places, visits: s.visits, cities: s.cities, theme: s.theme, globe: s.globe, layers: s.layers,
    mapFilters: s.mapFilters, focus: s.focus, target: s.target, trips: s.trips, activeTripId: s.activeTripId,
    playback: s.playback, panel: s.panel, fitTick: s.fitTick, hydrated: s.hydrated,
  })));
  const filtering = mapFilters.length > 0;
  const statuses = useMemo(() => mapStatuses(places, visits, trips), [places, visits, trips]);
  const { countries: countryStates, visiblePlaces } = useMemo(() => projectMapFilters(places, statuses, mapFilters), [places, statuses, mapFilters]);
  const didFit = useRef(false);
  const activeTrip = panel === "trips" ? trips.find((x) => x.id === activeTripId) ?? null : null;
  const { legs, coords } = useTripGeometry(activeTrip);
  const tripPoints = useMemo(() => activeTrip?.stops.flatMap((stop) => {
    const point = coords(stop.placeId);
    return point ? [point] : [];
  }) ?? [], [activeTrip, coords]);
  // Expense/status changes have no effect on which points the camera should frame.
  const tripFrame = JSON.stringify(tripPoints);
  const ownPoints = useMemo(() => places.flatMap((place) => {
    if (!visiblePlaces.has(place.entityId)) return [];
    const point = coordsOfPlace(place);
    return point ? [point] : [];
  }), [places, visiblePlaces]);
  const routeGeo = useMemo(() => ({ type: "FeatureCollection" as const, features: legs.flatMap((l) => pathAt([l], 1).drawn.map((c) => ({ type: "Feature" as const, properties: { mode: l.mode }, geometry: { type: "LineString" as const, coordinates: c } }))) }), [legs]);
  const progGeo = useMemo(() => { const { drawn, head } = pathAt(legs, playback.t); return { prog: { type: "FeatureCollection" as const, features: drawn.map((c) => ({ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: c } })) }, head: { type: "FeatureCollection" as const, features: head ? [{ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: head } }] : [] } }; }, [legs, playback.t]);

  const cityGeo = useMemo(() => ({
    type: "FeatureCollection" as const,
    features: cities.map((c) => ({ type: "Feature" as const, properties: { id: c.id, n: c.name, pop: c.population, cap: c.isCapital ? 1 : 0 }, geometry: { type: "Point" as const, coordinates: [c.lng, c.lat] } })),
  }), [cities]);
  const mineGeo = useMemo(() => {
    const features = places.flatMap((p) => {
      const st = visiblePlaces.get(p.entityId);
      if (!st) return [];
      const country = p.countryIso2 ? COUNTRY_BY_ISO.get(p.countryIso2) : undefined;
      const coords = coordsOfPlace(p) ?? country?.centroid;
      if (!coords) return [];
      return [{ type: "Feature" as const, properties: { id: p.entityId, n: p.name, s: st, saved: !!p.manualSaved }, geometry: { type: "Point" as const, coordinates: coords } }];
    });
    return { type: "FeatureCollection" as const, features };
  }, [places, visiblePlaces]);
  const domPins = mineGeo.features.length <= DOM_PIN_LIMIT;

  const heatGeo = useMemo(() => {
    const n = new Map<string, number>();
    for (const v of visits) if (countsAsHistorical(v)) n.set(v.placeId, (n.get(v.placeId) ?? 0) + 1);
    const features = places.flatMap((p) => (visiblePlaces.has(p.entityId) && p.lat !== null && p.lng !== null && n.has(p.id) ? [{ type: "Feature" as const, properties: { w: n.get(p.id) }, geometry: { type: "Point" as const, coordinates: [p.lng, p.lat] } }] : []));
    return { type: "FeatureCollection" as const, features };
  }, [places, visits, visiblePlaces]);

  const selection = useMemo((): LngLat | null => {
    if (!target) return null;
    if (target.lng !== null && target.lat !== null) return [target.lng, target.lat];
    return target.countryIso2 ? COUNTRY_BY_ISO.get(target.countryIso2)?.centroid ?? null : null;
  }, [target]);

  // latest data for style.load re-application without re-creating the map
  const latest = useRef({ countryStates, visiblePlaces, filtering, ownPoints, cityGeo, mineGeo, domPins, heatGeo, routeGeo, progGeo, layers, theme, remote });
  latest.current = { countryStates, visiblePlaces, filtering, ownPoints, cityGeo, mineGeo, domPins, heatGeo, routeGeo: activeTrip ? routeGeo : EMPTY, progGeo: activeTrip ? progGeo : { prog: EMPTY, head: EMPTY }, layers, theme, remote };

  function installOverlays(map: MLMap) {
    const { theme: th } = latest.current;
    const p = PALETTES[th];
    const stateColor: unknown[] = ["match", ["feature-state", "s"]];
    for (const k of STATE_ORDER) stateColor.push(k, p.state[k]);
    stateColor.push(p.land);
    if (!map.getSource(SRC_COUNTRIES)) map.addSource(SRC_COUNTRIES, { type: "geojson", data: "/data/countries.geojson", promoteId: "iso2" });
    if (!map.getLayer("countries-fill")) {
      map.addLayer({ id: "countries-fill", type: "fill", source: SRC_COUNTRIES, paint: { "fill-color": stateColor as never, "fill-opacity": latest.current.remote ? 0.55 : 1 } });
      map.addLayer({ id: "countries-line", type: "line", source: SRC_COUNTRIES, paint: { "line-color": p.border, "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.4, 6, 1.2] } });
    }
    if (!map.getSource(SRC_REF)) map.addSource(SRC_REF, { type: "geojson", data: latest.current.cityGeo });
    if (!map.getLayer("ref-cities")) {
      map.addLayer({
        id: "ref-cities", type: "circle", source: SRC_REF, minzoom: 3,
        filter: ["any", [">=", ["get", "pop"], 3000000], ["==", ["get", "cap"], 1], [">=", ["zoom"], 5]],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 1.5, 8, 4, 12, 6],
          "circle-color": th === "dark" ? "#cbd5e1" : "#475569",
          "circle-opacity": 0.75,
          "circle-stroke-width": ["case", ["==", ["get", "cap"], 1], 1.5, 0],
          "circle-stroke-color": th === "dark" ? "#f8fafc" : "#0f172a",
        },
      });
    }
    if (!map.getSource(SRC_HEAT)) map.addSource(SRC_HEAT, { type: "geojson", data: latest.current.heatGeo });
    if (!map.getLayer("heat")) {
      map.addLayer({ id: "heat", type: "heatmap", source: SRC_HEAT, paint: {
        "heatmap-weight": ["interpolate", ["linear"], ["get", "w"], 1, 0.4, 10, 1],
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 0, 14, 6, 40, 12, 60],
        "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 0, 0.8, 9, 2],
        "heatmap-opacity": 0.85,
        "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(16,185,129,0)", 0.25, "rgba(45,212,191,0.5)", 0.55, "rgba(250,204,21,0.8)", 1, "rgba(244,63,94,0.95)"],
      } });
    }
    if (!map.getSource(SRC_MINE)) map.addSource(SRC_MINE, { type: "geojson", data: latest.current.mineGeo });
    if (!map.getLayer("my-places")) {
      installPinIcons(map, p.state);
      map.addLayer({
        id: "my-places", type: "symbol", source: SRC_MINE,
        filter: ["any", ["!=", ["get", "s"], "none"], ["==", ["get", "saved"], true]],
        layout: {
          "icon-image": ["concat", "pin-", ["get", "s"]],
          "icon-anchor": "bottom",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "icon-size": ["interpolate", ["linear"], ["zoom"], 1, 0.55, 3.2, 0.75, 5, 1],
        },
      });
    }
    if (!map.getSource(SRC_ROUTE)) map.addSource(SRC_ROUTE, { type: "geojson", data: latest.current.routeGeo });
    if (!map.getSource(SRC_PROG)) map.addSource(SRC_PROG, { type: "geojson", data: latest.current.progGeo.prog });
    if (!map.getSource(SRC_HEAD)) map.addSource(SRC_HEAD, { type: "geojson", data: latest.current.progGeo.head });
    if (!map.getLayer("trip-route")) {
      // dashed = estimated geodesic connection (never a recorded track)
      map.addLayer({ id: "trip-route", type: "line", source: SRC_ROUTE, layout: { "line-cap": "round" }, paint: { "line-color": "#60a5fa", "line-width": 2, "line-opacity": 0.55, "line-dasharray": [2, 2] } });
      map.addLayer({ id: "trip-progress", type: "line", source: SRC_PROG, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#34d399", "line-width": 3.5 } });
      map.addLayer({ id: "trip-head", type: "circle", source: SRC_HEAD, paint: { "circle-radius": 6, "circle-color": "#ffffff", "circle-stroke-width": 3, "circle-stroke-color": "#10b981" } });
    }
    applyVisibility(map);
    applyStates(map);
    painter.reset(); // a new style drops every layer: repaint the flags
    syncFlags(map);
  }

  /** Visited / resident countries get their flag stretched over their shape; planned or wishlist stay as plain colour. */
  const syncFlags = useCallback((map: MLMap) => {
    const { countryStates: st, layers: l } = latest.current;
    const isos = new Set(Object.entries(st).filter(([, v]) => v === "visited" || v === "residenceCurrent" || v === "residenceFormer").map(([k]) => k));
    void painter.sync(map, isos, l.flags && l.countries).catch(() => undefined);
  }, [painter]);

  const applyPinDensity = useCallback((map: MLMap) => {
    if (!map.getLayer("my-places")) return;
    const { domPins, layers } = latest.current;
    map.setLayoutProperty("my-places", "visibility", layers.mine && !domPins ? "visible" : "none");
  }, []);

  const applyVisibility = useCallback((map: MLMap) => {
    const { layers: l, filtering, remote } = latest.current;
    const vis = (on: boolean) => (on ? "visible" : "none");
    if (map.getLayer("countries-fill")) {
      map.setLayoutProperty("countries-fill", "visibility", vis(l.countries));
      map.setLayoutProperty("countries-line", "visibility", vis(l.countries));
      const opacity = remote ? 0.55 : 1;
      map.setPaintProperty("countries-fill", "fill-opacity", filtering
        ? ["case", ["==", ["feature-state", "s"], "none"], opacity * 0.45, opacity]
        : opacity);
    }
    if (map.getLayer("ref-cities")) map.setLayoutProperty("ref-cities", "visibility", vis(l.cities && !filtering));
    applyPinDensity(map);
    if (map.getLayer("heat")) map.setLayoutProperty("heat", "visibility", vis(l.heat));
  }, [applyPinDensity]);

  function applyStates(map: MLMap) {
    if (!map.getSource(SRC_COUNTRIES)) return;
    const st = latest.current.countryStates;
    for (const c of COUNTRIES) map.setFeatureState({ source: SRC_COUNTRIES, id: c.iso2 }, { s: st[c.iso2] ?? "none" });
  }

  function mapHit(map: MLMap, point: Point) {
    const { filtering, countryStates, visiblePlaces } = latest.current;
    const layers = ["my-places", "ref-cities", "countries-fill"].filter((layer) => map.getLayer(layer));
    return map.queryRenderedFeatures(point, { layers }).find((feature) => {
      if (!filtering) return true;
      if (feature.layer.id === "countries-fill") return !!countryStates[String(feature.properties?.iso2)];
      return feature.layer.id === "my-places" && visiblePlaces.has(String(feature.properties?.id));
    });
  }

  // init once
  useEffect(() => {
    if (!el.current) return;
    const cam = useAtlas.getState().camera;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    let map: MLMap;
    try {
      map = new MapGL({
        container: el.current,
        style: baseStyle(latest.current.theme, !!MAPTILER_KEY && navigator.onLine),
        center: cam ? [cam.lng, cam.lat] : [10, 25],
        zoom: cam?.zoom ?? 1.4,
        bearing: cam?.bearing ?? 0,
        pitch: cam?.pitch ?? 0,
        minZoom: 0.6,
        maxZoom: 18,
        attributionControl: { compact: true, customAttribution: "Natural Earth · GeoNames" },
        pixelRatio: touch ? Math.min(window.devicePixelRatio, 1.5) : undefined,
        canvasContextAttributes: { antialias: !touch },
        touchPitch: !touch,
        clickTolerance: touch ? 6 : 3,
      });
    } catch {
      queueMicrotask(() => setFailed(true));
      return;
    }
    mapRef.current = map;
    if (touch) map.touchZoomRotate.disableRotation();
    if (process.env.NODE_ENV !== "production") (window as unknown as { __terralogMap?: MLMap }).__terralogMap = map; // test/debug hook
    map.on("error", (e) => console.warn("[map]", e.error?.message ?? e));
    map.on("style.load", () => {
      map.setProjection({ type: useAtlas.getState().globe ? "globe" : "mercator" });
      installOverlays(map);
      setReady(true);
    });
    let timer: ReturnType<typeof setTimeout>;
    map.on("moveend", (event) => {
      clearTimeout(timer);
      if ("atlasLocation" in event) return;
      timer = setTimeout(() => {
        const c = map.getCenter();
        useAtlas.getState().setCamera({ lng: c.lng, lat: c.lat, zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() });
      }, 400);
    });
    map.on("click", (e) => {
      const h = mapHit(map, e.point);
      if (!h) return;
      const s = useAtlas.getState();
      if (h.layer.id === "countries-fill") {
        const c = COUNTRY_BY_ISO.get(String(h.properties?.iso2));
        if (c) s.select({ entityId: c.id, kind: "country", name: c.name[s.locale], countryIso2: c.iso2, lat: null, lng: null }, { fly: false });
      } else {
        const id = String(h.properties?.id);
        const mine = s.places.find((p) => p.entityId === id);
        if (mine) { s.select({ entityId: mine.entityId, kind: mine.kind, name: mine.name, countryIso2: mine.countryIso2, lat: mine.lat, lng: mine.lng }); return; }
        const city = s.cities.find((c) => c.id === id);
        if (city) s.select({ entityId: city.id, kind: "city", name: city.name, countryIso2: city.iso2, lat: city.lat, lng: city.lng, isCapital: city.isCapital });
      }
    });
    if (!touch) map.on("mousemove", (e) => {
      const h = mapHit(map, e.point);
      map.getCanvas().style.cursor = h ? "pointer" : "";
      const tip = tipRef.current;
      if (!tip) return;
      const name = !h ? "" : h.layer.id === "countries-fill" ? COUNTRY_BY_ISO.get(String(h.properties?.iso2))?.name[useAtlas.getState().locale] ?? "" : String(h.properties?.n ?? "");
      if (!name) { tip.style.display = "none"; return; }
      tip.textContent = name;
      tip.style.display = "block";
      tip.style.transform = `translate(${Math.min(e.point.x + 14, map.getContainer().clientWidth - tip.offsetWidth - 8)}px, ${e.point.y + 14}px)`;
    });
    map.on("mouseout", () => { if (tipRef.current) tipRef.current.style.display = "none"; });
    return () => {
      clearTimeout(timer);
      locationPin.current?.remove();
      locationPin.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // data sync
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource(SRC_REF) as GeoJSONSource | undefined)?.setData(cityGeo);
  }, [cityGeo, ready]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource(SRC_MINE) as GeoJSONSource | undefined)?.setData(mineGeo);
    (map.getSource(SRC_HEAT) as GeoJSONSource | undefined)?.setData(heatGeo);
    applyPinDensity(map);
    applyStates(map);

    syncFlags(map);
  }, [mineGeo, heatGeo, countryStates, ready, applyPinDensity, syncFlags]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource(SRC_ROUTE) as GeoJSONSource | undefined)?.setData(activeTrip ? routeGeo : EMPTY);
    (map.getSource(SRC_PROG) as GeoJSONSource | undefined)?.setData(activeTrip ? progGeo.prog : EMPTY);
    (map.getSource(SRC_HEAD) as GeoJSONSource | undefined)?.setData(activeTrip ? progGeo.head : EMPTY);
  }, [routeGeo, progGeo, activeTrip, ready]);
  // Map pins with the city name. DOM markers: the offline base style has no glyphs for symbol labels.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const container = map.getContainer();
    const setLabels = () => { const z = map.getZoom(); container.dataset.labels = z >= 3.2 ? "1" : "0"; container.style.setProperty("--pin-scale", String(Math.max(0.5, Math.min(1, 0.45 + z * 0.12)))); };
    setLabels();
    map.on("zoom", setLabels);
    return () => { map.off("zoom", setLabels); };
  }, [ready]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const live = pins.current;
    const want = new Map(mineGeo.features.filter((f) => domPins && layers.mine && (f.properties.s !== "none" || f.properties.saved)).map((f) => [f.properties.id, f]));
    for (const [id, m] of [...live]) if (!want.has(id)) { m.remove(); live.delete(id); }
    const palette = PALETTES[theme].state;
    for (const [id, f] of want) {
      const color = (palette as Record<string, string>)[f.properties.s] ?? NEUTRAL_PIN;
      const old = live.get(id);
      if (old) { old.setLngLat(f.geometry.coordinates as [number, number]); const el = old.getElement(); el.style.setProperty("--pin", color); (el.querySelector(".tl-label") as HTMLElement).textContent = f.properties.n; continue; }
      const el = document.createElement("div"); // decorative: the places list is the accessible equivalent
      el.setAttribute("aria-hidden", "true"); el.className = "tl-pin"; el.style.setProperty("--pin", color);
      el.innerHTML = `<svg viewBox="0 0 24 32" width="26" height="34" aria-hidden="true"><path d="${PIN_PATH}" fill="var(--pin)" stroke="rgba(0,0,0,.35)" stroke-width="1"/><circle cx="12" cy="12" r="4.6" fill="#fff"/></svg><span class="tl-label"></span>`;
      (el.querySelector(".tl-label") as HTMLElement).textContent = f.properties.n;
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const st = useAtlas.getState();
        const mine = st.places.find((p) => p.entityId === id);
        if (mine) st.select({ entityId: mine.entityId, kind: mine.kind, name: mine.name, countryIso2: mine.countryIso2, lat: mine.lat, lng: mine.lng });
      });
      live.set(id, new Marker({ element: el, anchor: "bottom" }).setLngLat(f.geometry.coordinates as [number, number]).addTo(map));
    }
  }, [mineGeo, domPins, layers.mine, theme, ready]);
  useEffect(() => () => { for (const m of pins.current.values()) m.remove(); pins.current.clear(); }, []);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !selection || panel !== "place") return;
    const marker = mapIndicator(map, selection, "selection");
    return () => { marker.remove(); };
  }, [selection, panel, ready]);
  useEffect(() => {
    const map = mapRef.current;
    if (map && ready) { applyVisibility(map); syncFlags(map); }
    if (tipRef.current) tipRef.current.style.display = "none";
  }, [layers, filtering, ready, applyVisibility, syncFlags]);
  useEffect(() => {
    const map = mapRef.current;
    const type = globe ? "globe" : "mercator";
    if (map && ready && map.getLayer("countries-fill") && map.getProjection()?.type !== type) map.setProjection({ type });
  }, [globe, ready]);
  // theme: restyle then overlays are re-installed on style.load
  const appliedStyle = useRef({ theme, remote });
  useEffect(() => {
    const map = mapRef.current;
    if (!map || (appliedStyle.current.theme === theme && appliedStyle.current.remote === remote)) return;
    appliedStyle.current = { theme, remote };
    setReady(false);
    map.setStyle(baseStyle(theme, remote), { diff: false });
  }, [theme, remote]);
  useEffect(() => {
    const map = mapRef.current;
    if (map && ready) framePoints(map, JSON.parse(tripFrame) as LngLat[], 650);
  }, [tripFrame, preview, ready]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !hydrated || didFit.current) return;
    didFit.current = true;
    const saved = useAtlas.getState().camera;
    if (saved) map.jumpTo({ center: [saved.lng, saved.lat], zoom: saved.zoom, bearing: saved.bearing, pitch: saved.pitch });
    else if (!useAtlas.getState().focus) framePoints(map, ownPoints, 0);
  }, [ready, hydrated, ownPoints]);
  useEffect(() => {
    if (mapRef.current && fitTick > 0) framePoints(mapRef.current, latest.current.ownPoints, 650);
  }, [fitTick]);
  // fly requests
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus) return;
    map.resize();
    const opts = { center: [focus.lng, focus.lat] as [number, number], zoom: focus.zoom };
    if (reduceMotion()) map.jumpTo(opts); else map.flyTo({ ...opts, duration: 800 });
  }, [focus]);

  function locateMe() {
    const map = mapRef.current;
    if (!map || locating) return;
    if (!navigator.geolocation) { toast.error(t("locationError")); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (mapRef.current !== map) return;
      setLocating(false);
      const point: LngLat = [coords.longitude, coords.latitude];
      locationPin.current?.remove();
      locationPin.current = mapIndicator(map, point, "location");
      map.easeTo({ center: point, zoom: Math.max(9, map.getZoom()), duration: reduceMotion() ? 0 : 400 }, { atlasLocation: true });
    }, (error) => {
      if (mapRef.current !== map) return;
      setLocating(false);
      toast.error(t(error.code === 1 ? "locationDenied" : "locationError"));
    }, { timeout: 10_000, maximumAge: 30_000 });
  }

  return (
    <div className="absolute inset-0" role="application" aria-label={t("locate")}>
      <div ref={el} className="h-full w-full" data-testid="map" />
      {/* hover name (mouse only; touch users get the name from the side panel on tap) */}
      <div ref={tipRef} aria-hidden className="pointer-events-none absolute left-0 top-0 z-10 hidden max-w-56 truncate rounded-lg border border-[color:var(--line)] bg-[color:var(--panel-solid)] px-2 py-1 text-xs shadow-lg" />
      {!failed && <MapControls
        hasPlaces={ownPoints.length > 0}
        locating={locating}
        onLocate={locateMe}
        filtersEmpty={hydrated && filtering && visiblePlaces.size === 0}
        onZoom={(d) => mapRef.current?.zoomTo(mapRef.current.getZoom() + d, { duration: reduceMotion() ? 0 : 200 })}
        onNorth={() => mapRef.current?.easeTo({ bearing: 0, pitch: 0, duration: reduceMotion() ? 0 : 250 })}
        onWorld={() => mapRef.current?.easeTo({ center: [10, 25], zoom: 1.4, bearing: 0, pitch: 0, duration: reduceMotion() ? 0 : 350 })}
        onPin={() => {
          const center = mapRef.current?.getCenter().wrap();
          if (!center) return;
          useAtlas.getState().select({ entityId: `custom:${crypto.randomUUID()}`, kind: "custom", name: "", countryIso2: null, lat: center.lat, lng: center.lng });
        }}
      />}
      {failed && <div role="status" className="absolute inset-0 grid place-items-center p-8 text-center text-[color:var(--muted)]">{t("loadError")}</div>}
    </div>
  );
}
