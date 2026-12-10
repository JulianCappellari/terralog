"use client";
import { notifyError } from "@/lib/notify";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { TripExpenses } from "./TripExpenses";
import { download } from "@/lib/download";
import { tripToGPX, tripToKML } from "@/domain/exchange/exchange";
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Pause, Play, Plus, Route, Trash2, Wand2, X } from "lucide-react";
import { useAtlas, type Target } from "@/store/atlas";
import { ensurePlace } from "@/application/repository";
import { duplicateTrip, makeStop, makeTrip, tripFromVisits, moveStop, optimizeOrder, totalEstimatedKm, tripCountries, transportSchema, tripStatusSchema, type Trip } from "@/domain/trips/trips";
import { kmToMiles } from "@/domain/geo/geodesy";
import { SearchBox } from "@/features/search/SearchBox";
import { useTripGeometry } from "./useTripGeometry";
import { cn } from "@/lib/cn";

const field = "h-9 w-full min-w-0 rounded-lg border border-[color:var(--line)] bg-[color:var(--panel-hi)] px-2 text-sm outline-none focus:ring-2 focus:ring-[color:var(--accent)]";

export function TripsPanel({ onShowRoute }: { onShowRoute(): void }) {
  const t = useTranslations("trips");
  const trips = useAtlas((s) => s.trips);
  const activeTripId = useAtlas((s) => s.activeTripId);
  const visits = useAtlas((s) => s.visits);
  const { setActiveTrip, saveTrip } = useAtlas.getState();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [fromName, setFromName] = useState("");
  const preview = useMemo(() => tripFromVisits("preview", visits, { from: from || null, to: to || null }), [visits, from, to]);
  const trip = trips.find((x) => x.id === activeTripId) ?? null;

  const byYear = useMemo(() => {
    const m = new Map<string, Trip[]>();
    for (const tr of [...trips].sort((a, b) => (b.start?.year ?? 0) - (a.start?.year ?? 0) || b.createdAt - a.createdAt)) {
      const k = tr.start?.year ? String(tr.start.year) : t("year");
      m.set(k, [...(m.get(k) ?? []), tr]);
    }
    return [...m.entries()];
  }, [trips, t]);

  if (trip) return <TripDetail key={trip.id} trip={trip} onBack={() => setActiveTrip(null)} onShowRoute={onShowRoute} />;

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const tr = makeTrip(name);
      await saveTrip(tr);
      setName(""); setCreating(false); setActiveTrip(tr.id);
    } catch { toast.error(t("name")); }
  }

  async function fromVisits(e: React.FormEvent) {
    e.preventDefault();
    const tr = tripFromVisits(fromName.trim() || t("fromVisitsDefault"), visits, { from: from || null, to: to || null });
    if (!tr) return;
    try { await saveTrip(tr); setActiveTrip(tr.id); } catch (err) { notifyError(err); }
  }

  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        {!creating && <button onClick={() => setCreating(true)} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[color:var(--accent)] px-3 text-sm font-semibold text-[color:var(--on-accent)] hover:brightness-110"><Plus className="size-4" />{t("new")}</button>}
      </div>
      {creating && (
        <form onSubmit={create} className="mb-3 flex gap-2">
          <input autoFocus aria-label={t("name")} placeholder={t("name")} maxLength={120} className={field} value={name} onChange={(e) => setName(e.target.value)} />
          <button type="submit" disabled={!name.trim()} className="h-9 rounded-lg bg-[color:var(--accent)] px-3 text-sm font-semibold text-[color:var(--on-accent)] disabled:opacity-50">{t("create")}</button>
        </form>
      )}
      {visits.some((v) => v.start) && (
        <form onSubmit={fromVisits} aria-label={t("fromVisits")} className="mb-3 space-y-2 rounded-2xl border border-[color:var(--line)] bg-[color:var(--panel-hi)] p-3">
          <p className="text-sm font-medium">{t("fromVisits")}</p>
          <p className="text-xs text-[color:var(--muted)]">{t("fromVisitsHint")}</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="min-w-0 text-xs text-[color:var(--muted)]">{t("from")}<input type="date" className={field} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label className="min-w-0 text-xs text-[color:var(--muted)]">{t("to")}<input type="date" className={field} value={to} onChange={(e) => setTo(e.target.value)} /></label>
          </div>
          <input aria-label={t("name")} placeholder={t("fromVisitsDefault")} maxLength={120} className={field} value={fromName} onChange={(e) => setFromName(e.target.value)} />
          <button type="submit" disabled={!preview} className="h-9 w-full rounded-lg bg-[color:var(--accent)] px-3 text-sm font-semibold text-[color:var(--on-accent)] disabled:opacity-50">{preview ? t("fromVisitsGo", { n: preview.stops.length }) : t("fromVisitsNone")}</button>
        </form>
      )}
      {trips.length === 0 ? <p className="rounded-xl border border-dashed border-[color:var(--line)] p-4 text-sm text-[color:var(--muted)]">{t("empty")}</p> : (
        <div className="space-y-4">
          {byYear.map(([year, list]) => (
            <section key={year} aria-label={year}>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-[color:var(--muted)]">{year}</h3>
              <ul className="space-y-1">
                {list.map((tr) => (
                  <li key={tr.id}>
                    <button onClick={() => setActiveTrip(tr.id)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-[color:var(--panel-hi)]">
                      <Route className="size-5 shrink-0 text-[color:var(--accent)]" aria-hidden />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{tr.name}</span><span className="block text-xs text-[color:var(--muted)]">{t(`statuses.${tr.status}`)} · {tr.stops.length} {t("stops").toLowerCase()}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function TripDetail({ trip, onBack, onShowRoute }: { trip: Trip; onBack(): void; onShowRoute(): void }) {
  const t = useTranslations("trips");
  const places = useAtlas((s) => s.places);
  const units = useAtlas((s) => s.units);
  const playback = useAtlas((s) => s.playback);
  const locale = useAtlas((s) => s.locale);
  const { saveTrip, updateTrip, removeTrip, setActiveTrip, setPlayback } = useAtlas.getState();
  const { legs, missing, byId, coords } = useTripGeometry(trip);
  const [confirm, setConfirm] = useState(false);
  const [draftName, setDraftName] = useState(trip.name);
  const raf = useRef<number | null>(null);

  const km = totalEstimatedKm(legs);
  const dist = units === "km" ? `${Math.round(km).toLocaleString(locale)} km` : `${Math.round(kmToMiles(km)).toLocaleString(locale)} mi`;
  const countries = tripCountries(trip, (id) => byId.get(id)?.countryIso2 ?? null);
  const edit = async (change: Parameters<typeof updateTrip>[1]) => {
    try { await updateTrip(trip.id, change); } catch (e) { notifyError(e); }
  };

  // playback loop: 12 s for the whole route at speed 1; never auto-starts (reduced-motion friendly)
  useEffect(() => {
    if (!playback.playing) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000; last = now;
      const st = useAtlas.getState().playback;
      const nt = Math.min(1, st.t + (dt / 12) * st.speed);
      useAtlas.getState().setPlayback({ t: nt, playing: nt < 1 });
      if (nt < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [playback.playing]);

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
  const start = () => {
    onShowRoute();
    setPlayback({ t: playback.t >= 1 ? 0 : playback.t, playing: true });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-2 px-4 pb-2 pt-4">
        <button aria-label={t("back")} onClick={onBack} className="grid size-9 place-items-center rounded-xl hover:bg-[color:var(--panel-hi)]"><ArrowLeft className="size-5" /></button>
        <input aria-label={t("tripName")} className="h-9 min-w-0 flex-1 rounded-lg bg-transparent px-2 text-lg font-semibold outline-none focus:ring-2 focus:ring-[color:var(--accent)]" value={draftName} maxLength={120}
          onChange={(e) => setDraftName(e.target.value)} onBlur={() => {
            const name = draftName.trim();
            if (name && name !== trip.name) void edit((current) => ({ ...current, name }));
            else setDraftName(trip.name);
          }} />
      </header>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-4 pb-4">
        <div>
          <label htmlFor="trip-status" className="mb-1 block text-xs text-[color:var(--muted)]">{t("status")}</label>
          <select id="trip-status" className={field} value={trip.status} onChange={(e) => {
            const status = tripStatusSchema.parse(e.target.value);
            void edit((current) => ({ ...current, status }));
          }}>
            {tripStatusSchema.options.map((s) => <option key={s} value={s}>{t(`statuses.${s}`)}</option>)}
          </select>
        </div>

        <section aria-labelledby="stops-h">
          <h3 id="stops-h" className="mb-2 text-sm font-semibold">{t("stops")} · {trip.stops.length}</h3>
          <ol className="space-y-2">
            {trip.stops.map((s, i) => {
              const p = byId.get(s.placeId);
              return (
                <li key={s.id} className="rounded-xl border border-[color:var(--line)] p-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[color:var(--panel-hi)] text-xs tabular-nums">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{p?.name ?? "?"}{s.stopover && <span className="ml-1 text-xs text-[color:var(--warn)]">· {t("stopover").split(" (")[0]}</span>}</span>
                    <button aria-label={t("up")} disabled={i === 0} onClick={() => void reorder(s.id, -1)} className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-[color:var(--panel-hi)] max-md:size-11"><ArrowUp className="size-4" /></button>
                    <button aria-label={t("down")} disabled={i === trip.stops.length - 1} onClick={() => void reorder(s.id, 1)} className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-[color:var(--panel-hi)] max-md:size-11"><ArrowDown className="size-4" /></button>
                    <button aria-label={`${t("remove")}: ${p?.name ?? ""}`} onClick={() => void edit((current) => ({ ...current, stops: current.stops.filter((x) => x.id !== s.id) }))} className="grid size-7 shrink-0 place-items-center rounded-md text-[color:var(--bad)] hover:bg-rose-500/10 max-md:size-11"><X className="size-4" /></button>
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
                    <label className="flex shrink-0 items-center gap-1.5 text-xs"><input type="checkbox" className="accent-emerald-500" checked={s.stopover} onChange={(e) => {
                      const stopover = e.target.checked;
                      void edit((current) => ({ ...current, stops: current.stops.map((x) => x.id === s.id ? { ...x, stopover } : x) }));
                    }} />{t("stopover").split(" (")[0]}</label>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="mt-2"><SearchBox placeholder={t("addStop")} onChoose={(tg) => void addStop(tg)} /></div>
          {trip.stops.length >= 3 && <><button onClick={() => void optimize()} className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--line)] px-3 text-sm hover:bg-[color:var(--panel-hi)]"><Wand2 className="size-4" />{t("optimize")}</button><p className="mt-1 text-xs text-[color:var(--muted)]">{t("optimizeNote")}</p></>}
        </section>

        <section aria-label={t("legs")} className="space-y-2">
          {legs.length === 0 ? <p className="rounded-xl border border-dashed border-[color:var(--line)] p-3 text-sm text-[color:var(--muted)]">{t("noStops")}</p> : (
            <>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-[color:var(--panel-hi)] p-3"><dt className="text-xs text-[color:var(--muted)]">{t("total")}</dt><dd className="text-lg font-semibold tabular-nums" data-testid="trip-total">≈ {dist}</dd></div>
                <div className="rounded-xl bg-[color:var(--panel-hi)] p-3"><dt className="text-xs text-[color:var(--muted)]">{t("countries")}</dt><dd className="text-lg font-semibold tabular-nums">{countries.length}</dd></div>
              </dl>
              <p className="text-xs text-[color:var(--muted)]">{t("estimate")}</p>
              <div className="flex items-center gap-2 rounded-xl border border-[color:var(--line)] p-2">
                <button aria-label={playback.playing ? t("pause") : t("play")} onClick={() => (playback.playing ? setPlayback({ playing: false }) : start())} className="grid size-9 shrink-0 place-items-center rounded-lg bg-[color:var(--accent)] text-[color:var(--on-accent)]">{playback.playing ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
                <input type="range" aria-label={t("progress")} min={0} max={1000} value={Math.round(playback.t * 1000)} onChange={(e) => setPlayback({ t: Number(e.target.value) / 1000, playing: false })} className="min-w-0 flex-1 accent-emerald-500" />
                <select aria-label={t("speed")} className="h-9 rounded-lg border border-[color:var(--line)] bg-[color:var(--panel-hi)] px-1 text-xs" value={playback.speed} onChange={(e) => setPlayback({ speed: Number(e.target.value) })}>
                  {[0.5, 1, 2, 4].map((v) => <option key={v} value={v}>{v}×</option>)}
                </select>
              </div>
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
          <div role="alertdialog" aria-label={t("delete")} className="flex items-center justify-between gap-2 rounded-lg bg-rose-500/10 p-2 text-xs">
            <span>{t("confirmDelete")}</span>
            <span className="flex gap-1"><button className="rounded-lg bg-rose-500 px-2 py-1 font-semibold text-white" onClick={() => void removeTrip(trip.id)}>{t("delete")}</button><button className="rounded-lg px-2 py-1 hover:bg-[color:var(--panel-hi)]" onClick={() => setConfirm(false)}>×</button></span>
          </div>
        )}
      </div>
    </div>
  );
}
