"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Heart, Trash2, X, CalendarPlus } from "lucide-react";
import { notifyError } from "@/lib/notify";
import { useAtlas } from "@/store/atlas";
import { deleteMedia, getMediaBlob, patchMedia, addVisit as repoAddVisit } from "@/application/repository";
import { dateParts, type MediaMeta } from "@/domain/media/media";
import { useObjectUrl } from "./useObjectUrl";
import { cn } from "@/lib/cn";

export function Lightbox({ items, index, onIndex, onClose }: { items: MediaMeta[]; index: number; onIndex(i: number): void; onClose(): void }) {
  const t = useTranslations("gallery");
  const { places, trips, locale } = useAtlas();
  const reload = useAtlas((s) => s.reload);
  const item = items[index];
  const [full, setFull] = useState<Blob | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const confirm = confirmId !== null && confirmId === items[index]?.id;
  const url = useObjectUrl(full);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dlgRef = useRef<HTMLDivElement>(null);

  // modal behaviour: remember who opened us and give focus back on close
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    return () => { if (opener && document.contains(opener)) opener.focus(); };
  }, []);

  useEffect(() => {
    let alive = true;
    if (item) void getMediaBlob(item.id).then((b) => { if (alive) setFull(b); });
    return () => { alive = false; setFull(null); };
  }, [item]);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && dlgRef.current) { // trap focus inside the dialog
        const f = [...dlgRef.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !(x as HTMLButtonElement).disabled);
        if (f.length === 0) return;
        const first = f[0], last = f[f.length - 1], active = document.activeElement;
        if (e.shiftKey && (active === first || !dlgRef.current.contains(active))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (active === last || !dlgRef.current.contains(active))) { e.preventDefault(); first.focus(); }
      }
      if (e.key === "ArrowRight" && index < items.length - 1) onIndex(index + 1);
      if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, items.length, onIndex, onClose]);
  if (!item) return null;

  const place = places.find((p) => p.id === item.placeId);
  const act = async (fn: () => Promise<void>) => { try { await fn(); await reload(); } catch (e) { notifyError(e); } };

  return (
    <div ref={dlgRef} role="dialog" aria-modal="true" aria-label={item.name} className="fixed inset-0 z-50 flex flex-col bg-black/90 text-white">
      <div className="flex items-center justify-between gap-2 p-3">
        <p className="min-w-0 truncate text-sm">{item.name} · {index + 1}/{items.length}</p>
        <div className="flex gap-1">
          <button aria-pressed={item.favorite} aria-label={t("favorite")} onClick={() => act(() => patchMedia(item.id, { favorite: !item.favorite }))} className="grid size-10 place-items-center rounded-xl hover:bg-white/10"><Heart className={cn("size-5", item.favorite && "fill-pink-400 text-pink-400")} /></button>
          <button aria-label={t("delete")} onClick={() => setConfirmId(item.id)} className="grid size-10 place-items-center rounded-xl text-rose-300 hover:bg-white/10"><Trash2 className="size-5" /></button>
          <button ref={closeRef} aria-label={t("close")} onClick={onClose} className="grid size-10 place-items-center rounded-xl hover:bg-white/10"><X className="size-5" /></button>
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-12">
        {index > 0 && <button aria-label={t("prev")} onClick={() => onIndex(index - 1)} className="absolute left-2 grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"><ChevronLeft className="size-6" /></button>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt={item.name} className="max-h-full max-w-full object-contain" /> : <p className="text-sm text-white/60">{t("loading")}</p>}
        {index < items.length - 1 && <button aria-label={t("next")} onClick={() => onIndex(index + 1)} className="absolute right-2 grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"><ChevronRight className="size-6" /></button>}
      </div>
      <div className="space-y-2 p-3 text-sm">
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-white/70">
          <div><dt className="inline">{t("takenAt")}: </dt><dd className="inline text-white">{item.takenAt ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(item.takenAt) : t("noDate")}</dd></div>
          <div><dt className="inline">{t("size")}: </dt><dd className="inline text-white">{item.width}×{item.height} · {Math.round(item.size / 1024)} KB</dd></div>
        </dl>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2">{t("place")}
            <select className="h-9 max-w-44 rounded-lg bg-white/10 px-2" value={item.placeId ?? ""} onChange={(e) => act(() => patchMedia(item.id, { placeId: e.target.value || null, exifLat: null, exifLng: null }))}>
              <option value="">{t("none")}</option>
              {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2">{t("trip")}
            <select className="h-9 max-w-44 rounded-lg bg-white/10 px-2" value={item.tripId ?? ""} onChange={(e) => act(() => patchMedia(item.id, { tripId: e.target.value || null }))}>
              <option value="">{t("none")}</option>
              {trips.map((tr) => <option key={tr.id} value={tr.id}>{tr.name}</option>)}
            </select>
          </label>
          {place && item.takenAt && (
            <button onClick={() => act(async () => { const d = dateParts(item.takenAt!); const v = await repoAddVisit({ placeId: place.id, start: d }); await patchMedia(item.id, { visitId: v.id }); toast.success(t("visitCreated")); })} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 hover:bg-white/20"><CalendarPlus className="size-4" />{t("createVisit")}</button>
          )}
        </div>
        {confirm && (
          <div role="alertdialog" aria-label={t("delete")} className="flex items-center justify-between gap-2 rounded-lg bg-rose-500/20 p-2">
            <span>{t("confirmDelete")}</span>
            <span className="flex gap-2"><button className="rounded-lg bg-rose-500 px-3 py-1 font-semibold" onClick={() => act(async () => { await deleteMedia(item.id); setConfirmId(null); if (items.length <= 1) onClose(); else onIndex(Math.max(0, index - 1)); })}>{t("delete")}</button><button className="rounded-lg px-3 py-1 hover:bg-white/10" onClick={() => setConfirmId(null)}>×</button></span>
          </div>
        )}
      </div>
    </div>
  );
}
