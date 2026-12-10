"use client";
import { notifyError } from "@/lib/notify";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { TripExpenses } from "./TripExpenses";
import { download } from "@/lib/download";
import { tripToGPX, tripToKML } from "@/domain/exchange/exchange";
import { ArrowDown, ArrowLeft, ArrowUp, CalendarDays, ChevronRight, Copy, MapPin, Pause, Play, Plus, Route, Trash2, Wand2, X } from "lucide-react";
import { useAtlas, type Target } from "@/store/atlas";
import { ensurePlace } from "@/application/repository";
import { duplicateTrip, makeStop, makeTrip, tripFromVisits, moveStop, optimizeOrder, totalEstimatedKm, tripCountries, transportSchema, tripStatusSchema, type Trip } from "@/domain/trips/trips";
import { kmToMiles } from "@/domain/geo/geodesy";
import { SearchBox } from "@/features/search/SearchBox";
import { useTripGeometry } from "./useTripGeometry";
import { cn } from "@/lib/cn";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";

const field = "atlas-field";
const formLabel = "grid min-w-0 gap-1.5 text-sm font-medium";

function TripDateField({ label, value, onChange, description, invalid }: { label: string; value: string; onChange(value: string): void; description: string; invalid: boolean }) {
  const t = useTranslations("trips");
  const id = useId();
  return (
    <div className={formLabel}>
      <label htmlFor={id}>{label}</label>
      <span className="atlas-date-control relative block" data-empty={!value}>
        <input id={id} type="date" className={`${field} atlas-date-field`} value={value} aria-describedby={description}
          aria-invalid={invalid || undefined} onChange={(event) => onChange(event.target.value)} />
        {!value && <span aria-hidden className="atlas-date-placeholder pointer-events-none absolute inset-y-0 left-3 flex items-center font-normal text-[color:var(--muted)]">{t("anyDate")}</span>}
        <CalendarDays aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[color:var(--muted)]" />
      </span>
    </div>
  );
}

export function TripsPanel({ onShowRoute }: { onShowRoute(): void }) {
  const t = useTranslations("trips");
  const common = useTranslations("common");
  const trips = useAtlas((s) => s.trips);
  const activeTripId = useAtlas((s) => s.activeTripId);
  const visits = useAtlas((s) => s.visits);
  const { setActiveTrip, saveTrip } = useAtlas.getState();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState<"new" | "visits" | null>(null);
  const [saving, setSaving] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [fromName, setFromName] = useState("");
  const invalidRange = !!from && !!to && from > to;
  const canUseVisits = visits.some((v) => v.start && v.kind !== "transit" && v.status !== "cancelled");
  const preview = useMemo(() => creating === "visits" && !invalidRange
    ? tripFromVisits("preview", visits, { from: from || null, to: to || null }) : null, [creating, invalidRange, visits, from, to]);
  const trip = trips.find((x) => x.id === activeTripId) ?? null;
  const formHeading = useRef<HTMLHeadingElement>(null);
  const newButton = useRef<HTMLButtonElement>(null);
  const visitsButton = useRef<HTMLButtonElement>(null);
  const returningFrom = useRef<typeof creating>(null);
  const tripList = useRef<HTMLDivElement>(null);
  const openedTrip = useRef<string | null>(null);

  const byYear = useMemo(() => {
    const m = new Map<string, Trip[]>();
    for (const tr of [...trips].sort((a, b) => (b.start?.year ?? 0) - (a.start?.year ?? 0) || b.createdAt - a.createdAt)) {
      const k = tr.start?.year ? String(tr.start.year) : t("year");
      m.set(k, [...(m.get(k) ?? []), tr]);
    }
    return [...m.entries()];
  }, [trips, t]);

  useEffect(() => {
    if (creating) formHeading.current?.focus({ preventScroll: true });
    else if (returningFrom.current) {
      (returningFrom.current === "new" ? newButton : visitsButton).current?.focus({ preventScroll: true });
      returningFrom.current = null;
    }
  }, [creating]);
  useEffect(() => {
    if (activeTripId) openedTrip.current = activeTripId;
    else if (openedTrip.current) {
      const button = tripList.current?.querySelector<HTMLButtonElement>(`button[data-trip-id="${CSS.escape(openedTrip.current)}"]`);
      button?.focus();
      openedTrip.current = null;
    }
  }, [activeTripId]);

  if (trip) return <TripDetail key={trip.id} trip={trip} onBack={() => setActiveTrip(null)} onShowRoute={onShowRoute} />;

  function cancelCreation() {
    returningFrom.current = creating;
    setCreating(null);
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (saving || !creating || (creating === "new" ? !name.trim() : !preview)) return;
    setSaving(true);
    try {
      const next = creating === "new" ? makeTrip(name)
        : tripFromVisits(fromName.trim() || t("fromVisitsDefault"), visits, { from: from || null, to: to || null });
      if (!next) return;
      await saveTrip(next);
      setName(""); setFromName(""); setFrom(""); setTo(""); setCreating(null); setActiveTrip(next.id);
    } catch (error) { notifyError(error); }
    finally { setSaving(false); }
  }

  return (
    <div ref={tripList} className="atlas-scroll @container h-full space-y-5 overflow-y-auto p-4">
      <WorkspaceHeader title={t("title")} description={trips.length ? t("count", { n: trips.length }) : undefined}
        actions={!creating && <button ref={newButton} type="button" onClick={() => setCreating("new")} className="atlas-button atlas-button-primary"><Plus className="size-4" aria-hidden />{t("new")}</button>} />
      {!creating && canUseVisits && <button ref={visitsButton} type="button" onClick={() => setCreating("visits")} className="atlas-button">
        <CalendarDays className="size-4 text-[color:var(--accent)]" aria-hidden />{t("fromVisitsAction")}
      </button>}
      {creating && <form id="trip-create" aria-labelledby="trip-create-title" className="atlas-surface space-y-3 p-4" onSubmit={create}
        onKeyDown={(event) => { if (event.key === "Escape" && !saving) { event.stopPropagation(); cancelCreation(); } }}>
        <h3 id="trip-create-title" ref={formHeading} tabIndex={-1} className="font-semibold">{t(creating === "new" ? "new" : "fromVisits")}</h3>
        {creating === "visits" && <>
          <p id="trip-date-hint" className="text-sm text-[color:var(--muted)]">{t("fromVisitsHint")}</p>
          <div className="grid gap-3 @[28rem]:grid-cols-2" role="group" aria-label={t("dateRange")}>
            <TripDateField label={t("from")} value={from} onChange={setFrom} invalid={invalidRange} description={invalidRange ? "trip-date-error" : "trip-date-hint"} />
            <TripDateField label={t("to")} value={to} onChange={setTo} invalid={invalidRange} description={invalidRange ? "trip-date-error" : "trip-date-hint"} />
          </div>
          {invalidRange && <p id="trip-date-error" role="alert" className="text-sm text-[color:var(--bad)]">{t("invalidRange")}</p>}
        </>}
        <label className={formLabel}>{t("name")}
          <input maxLength={120} className={field} required={creating === "new"} placeholder={creating === "visits" ? t("fromVisitsDefault") : undefined}
            value={creating === "new" ? name : fromName} onChange={(event) => (creating === "new" ? setName : setFromName)(event.target.value)} />
        </label>
        {creating === "visits" && !invalidRange && <p role="status" className={preview ? "sr-only" : "text-sm text-[color:var(--muted)]"}>{preview ? t("stopCount", { n: preview.stops.length }) : t("fromVisitsNone")}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={saving || (creating === "new" ? !name.trim() : !preview)} className="atlas-button atlas-button-primary">{creating === "visits" && preview ? t("fromVisitsGo", { n: preview.stops.length }) : t("create")}</button>
          <button type="button" disabled={saving} onClick={cancelCreation} className="atlas-button">{common("cancel")}</button>
        </div>
      </form>}
      {!creating && (trips.length === 0 ? <p className="atlas-surface p-4 text-sm text-[color:var(--muted)]">{t("empty")}</p> : (
        <div className="space-y-5">
          {byYear.map(([year, list]) => (
            <section key={year} aria-label={year}>
              <h3 className="mb-2 text-sm font-semibold tabular-nums text-[color:var(--muted)]">{year}</h3>
              <ul className="atlas-surface atlas-list">
                {list.map((tr) => (
                  <li key={tr.id}>
                    <button data-trip-id={tr.id} onClick={() => setActiveTrip(tr.id)} className="atlas-row">
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[color:var(--panel-hi)]"><Route className="size-5 text-[color:var(--ok)]" aria-hidden /></span>
                      <span className="min-w-0 flex-1"><span className="block font-semibold [overflow-wrap:anywhere]">{tr.name}</span><span className="mt-1 block text-xs text-[color:var(--muted)]">{t(`statuses.${tr.status}`)} · {t("stopCount", { n: tr.stops.length })}</span></span>
                      <ChevronRight className="size-4 shrink-0 text-[color:var(--muted)]" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ))}
    </div>
  );
}

function TripDetail({ trip, onBack, onShowRoute }: { trip: Trip; onBack(): void; onShowRoute(): void }) {
  const t = useTranslations("trips");
  const common = useTranslations("common");
  const places = useAtlas((s) => s.places);
  const units = useAtlas((s) => s.units);
  const locale = useAtlas((s) => s.locale);
  const { saveTrip, updateTrip, removeTrip, setActiveTrip } = useAtlas.getState();
  const { legs, missing, byId, coords } = useTripGeometry(trip);
  const [confirm, setConfirm] = useState(false);
  const [draftName, setDraftName] = useState(trip.name);
  const backButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { backButton.current?.focus({ preventScroll: true }); }, []);

  const km = totalEstimatedKm(legs);
  const dist = units === "km" ? `${Math.round(km).toLocaleString(locale)} km` : `${Math.round(kmToMiles(km)).toLocaleString(locale)} mi`;
  const countries = tripCountries(trip, (id) => byId.get(id)?.countryIso2 ?? null);
  const edit = async (change: Parameters<typeof updateTrip>[1]) => {
    try { await updateTrip(trip.id, change); } catch (e) { notifyError(e); }
  };

  function addStop(target: Target) {
    return edit(async (current) => {
      const place = await ensurePlace(target);
      return { ...current, stops: [...current.stops, makeStop(place.id)] };
    });
  }
  function optimize() {
    return edit((current) => {
      const pts = current.stops.map((s) => coords(s.placeId));
      if (pts.some((p) => !p) || pts.length < 3) return current;
      const order = optimizeOrder(pts as [number, number][]);
      return { ...current, stops: order.map((i) => current.stops[i]) };
    });
  }
  function reorder(stopId: string, offset: number) {
    return edit((current) => {
      const from = current.stops.findIndex((stop) => stop.id === stopId);
      return from < 0 ? current : { ...current, stops: moveStop(current.stops, from, from + offset) };
    });
  }
  return (
    <div className="atlas-scroll h-full overflow-y-auto">
      <header className="space-y-2 px-4 pb-4 pt-3">
        <button ref={backButton} aria-label={t("back")} onClick={onBack} className="inline-flex min-h-11 items-center gap-2 rounded-lg pr-2 text-sm font-medium text-[color:var(--muted)] hover:text-[color:var(--fg)]"><ArrowLeft className="size-5" aria-hidden />{t("title")}</button>
        <label className={formLabel}>{t("name")}
          <input className={`${field} font-semibold`} value={draftName} maxLength={120}
            onChange={(e) => setDraftName(e.target.value)} onBlur={() => {
              const name = draftName.trim();
              if (name && name !== trip.name) void edit((current) => ({ ...current, name }));
              else setDraftName(trip.name);
            }} />
        </label>
      </header>
      <div className="min-w-0 space-y-5 px-4 pb-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className={`${formLabel} flex-1`}>{t("status")}
            <select className={field} value={trip.status} onChange={(e) => {
              const status = tripStatusSchema.parse(e.target.value);
              void edit((current) => ({ ...current, status }));
            }}>
              {tripStatusSchema.options.map((s) => <option key={s} value={s}>{t(`statuses.${s}`)}</option>)}
            </select>
          </label>
          {legs.length > 0 && <button type="button" onClick={onShowRoute} className="atlas-button"><MapPin className="size-4 text-[color:var(--accent)]" aria-hidden />{t("show")}</button>}
        </div>

        <section aria-labelledby="stops-h">
          <h3 id="stops-h" className="mb-2 font-semibold">{t("stops")} <span className="ml-1 font-medium text-[color:var(--muted)]">{trip.stops.length}</span></h3>
          <div className="relative z-10 mb-3"><SearchBox placeholder={t("addStop")} onChoose={(target) => void addStop(target)} /></div>
          <ol className="space-y-2">
            {trip.stops.map((s, i) => {
              const p = byId.get(s.placeId);
              return (
                <li key={s.id} className="rounded-xl border border-[color:var(--line)] p-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[color:var(--panel-hi)] text-xs tabular-nums">{i + 1}</span>
                    <span className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{p?.name ?? "?"}</span>
                    <div className="flex shrink-0">
                      <button aria-label={t("up")} disabled={i === 0} onClick={() => void reorder(s.id, -1)} className="grid size-11 place-items-center rounded-md hover:bg-[color:var(--panel-hi)]"><ArrowUp className="size-4" aria-hidden /></button>
                      <button aria-label={t("down")} disabled={i === trip.stops.length - 1} onClick={() => void reorder(s.id, 1)} className="grid size-11 place-items-center rounded-md hover:bg-[color:var(--panel-hi)]"><ArrowDown className="size-4" aria-hidden /></button>
                      <button aria-label={`${t("remove")}: ${p?.name ?? ""}`} onClick={() => void edit((current) => ({ ...current, stops: current.stops.filter((x) => x.id !== s.id) }))} className="grid size-11 place-items-center rounded-md text-[color:var(--bad)] hover:bg-rose-500/10"><X className="size-4" aria-hidden /></button>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    {i > 0 && (
                      <select aria-label={`${t("arrive")} ${p?.name ?? ""}`} className={cn(field, "flex-1")} value={s.transport} onChange={(e) => {
                        const transport = transportSchema.parse(e.target.value);
                        void edit((current) => ({ ...current, stops: current.stops.map((x) => x.id === s.id ? { ...x, transport } : x) }));
                      }}>
                        {transportSchema.options.map((m) => <option key={m} value={m}>{t(`transport.${m}`)}</option>)}
                      </select>
                    )}
                    <label className="flex min-h-11 shrink-0 items-center gap-1.5 px-1 text-xs"><input type="checkbox" className="accent-emerald-500" checked={s.stopover} title={t("stopover")} onChange={(e) => {
                      const stopover = e.target.checked;
                      void edit((current) => ({ ...current, stops: current.stops.map((x) => x.id === s.id ? { ...x, stopover } : x) }));
                    }} />{t("stopover").split(" (")[0]}</label>
                  </div>
                </li>
              );
            })}
          </ol>
          {trip.stops.length >= 3 && <><button onClick={() => void optimize()} className="atlas-button mt-3"><Wand2 className="size-4" aria-hidden />{t("optimize")}</button><p className="mt-1 text-xs text-[color:var(--muted)]">{t("optimizeNote")}</p></>}
        </section>

        <section aria-label={t("legs")} className="space-y-2">
          {legs.length === 0 ? <p className="rounded-xl border border-dashed border-[color:var(--line)] p-3 text-sm text-[color:var(--muted)]">{t("noStops")}</p> : (
            <>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-[color:var(--panel-hi)] p-3"><dt className="text-xs text-[color:var(--muted)]">{t("total")}</dt><dd className="text-lg font-semibold tabular-nums" data-testid="trip-total">≈ {dist}</dd></div>
                <div className="rounded-xl bg-[color:var(--panel-hi)] p-3"><dt className="text-xs text-[color:var(--muted)]">{t("countries")}</dt><dd className="text-lg font-semibold tabular-nums">{countries.length}</dd></div>
              </dl>
              <p className="text-xs text-[color:var(--muted)]">{t("estimate")}</p>
              <TripPlayback onShowRoute={onShowRoute} />
            </>
          )}
          {missing > 0 && <p className="text-xs text-[color:var(--warn)]">{t("noCoords")}</p>}
        </section>

        <TripExpenses trip={trip} />

        <div className="flex flex-wrap gap-2">
          <button onClick={async () => { const d = duplicateTrip(trip); await saveTrip(d); setActiveTrip(d.id); toast.success(t("saved")); }} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--line)] px-3 text-sm hover:bg-[color:var(--panel-hi)]"><Copy className="size-4" />{t("duplicate")}</button>
          <button onClick={() => { download(`${trip.name.replace(/[^\w-]+/g, "_") || "trip"}.gpx`, tripToGPX(trip, places), "application/gpx+xml"); }} className="inline-flex h-9 items-center rounded-xl border border-[color:var(--line)] px-3 text-sm hover:bg-[color:var(--panel-hi)]">{t("exportGpx")}</button>
          <button onClick={() => { download(`${trip.name.replace(/[^\w-]+/g, "_") || "trip"}.kml`, tripToKML(trip, places), "application/vnd.google-earth.kml+xml"); }} className="inline-flex h-9 items-center rounded-xl border border-[color:var(--line)] px-3 text-sm hover:bg-[color:var(--panel-hi)]">{t("exportKml")}</button>
          <button onClick={() => setConfirm(true)} className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm text-[color:var(--bad)] hover:bg-rose-500/10"><Trash2 className="size-4" />{t("delete")}</button>
        </div>
        {confirm && (
          <div role="group" aria-label={t("delete")} className="atlas-surface space-y-2 p-3 text-sm">
            <span>{t("confirmDelete")}</span>
            <div className="flex flex-wrap gap-2"><button className="atlas-button text-[color:var(--bad)]" onClick={() => void removeTrip(trip.id).catch(notifyError)}>{t("delete")}</button><button className="atlas-button" onClick={() => setConfirm(false)}>{common("cancel")}</button></div>
          </div>
        )}
      </div>
    </div>
  );
}

function TripPlayback({ onShowRoute }: { onShowRoute(): void }) {
  const t = useTranslations("trips");
  const playback = useAtlas((s) => s.playback);
  const setPlayback = useAtlas((s) => s.setPlayback);

  // Keep per-frame changes inside the player and the map.
  useEffect(() => {
    if (!playback.playing) return;
    let frame = 0;
    let last = performance.now();
    function tick(now: number) {
      const { t, speed } = useAtlas.getState().playback;
      const position = Math.min(1, t + ((now - last) * speed) / 12_000);
      last = now;
      setPlayback({ t: position, playing: position < 1 });
      if (position < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playback.playing, setPlayback]);

  return (
    <div className="atlas-surface flex items-center gap-2 p-2">
      <button type="button" aria-label={t(playback.playing ? "pause" : "play")} onClick={() => {
        if (playback.playing) setPlayback({ playing: false });
        else { onShowRoute(); setPlayback({ t: playback.t >= 1 ? 0 : playback.t, playing: true }); }
      }} className="atlas-button atlas-button-primary size-11 shrink-0 p-0">{playback.playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}</button>
      <input type="range" aria-label={t("progress")} min={0} max={1000} value={Math.round(playback.t * 1000)} onChange={(e) => setPlayback({ t: Number(e.target.value) / 1000, playing: false })} className="min-w-0 flex-1 accent-emerald-500" />
      <select aria-label={t("speed")} className="atlas-field w-auto px-1.5" value={playback.speed} onChange={(e) => setPlayback({ speed: Number(e.target.value) })}>
        {[0.5, 1, 2, 4].map((v) => <option key={v} value={v}>{v}×</option>)}
      </select>
    </div>
  );
}
