"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Heart, Trash2, X, CalendarPlus } from "lucide-react";
import { notifyError } from "@/lib/notify";
import { useAtlas } from "@/store/atlas";
import { createVisitFromPhoto, deleteMedia, getMediaBlob, patchMedia } from "@/application/repository";
import type { MediaMeta } from "@/domain/media/media";
import { useObjectUrl } from "./useObjectUrl";
import { cn } from "@/lib/cn";

export function Lightbox({ items, index, onIndex, onClose }: { items: MediaMeta[]; index: number; onIndex(i: number): void; onClose(): void }) {
  const t = useTranslations("gallery");
  const common = useTranslations("common");
  const places = useAtlas((s) => s.places);
  const trips = useAtlas((s) => s.trips);
  const locale = useAtlas((s) => s.locale);
  const reload = useAtlas((s) => s.reload);
  const item = items[index];
  const [full, setFull] = useState<Blob | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const confirm = confirmId !== null && confirmId === items[index]?.id;
  const url = useObjectUrl(full);
  const dlgRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // modal behaviour: remember who opened us and give focus back on close
  useEffect(() => {
    const dialog = dlgRef.current;
    if (!dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    closeRef.current?.focus();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    if (item) void getMediaBlob(item.id).then((b) => { if (alive) setFull(b); });
    return () => { alive = false; setFull(null); };
  }, [item]);
  if (!item) return null;

  const place = places.find((p) => p.id === item.placeId);
  const act = async (fn: () => Promise<void>) => { try { await fn(); await reload(); } catch (e) { notifyError(e); } };

  return (
    <dialog ref={dlgRef} role="dialog" aria-label={item.name} aria-modal="true" className="atlas-lightbox fixed inset-0 m-0 h-full max-h-none w-full max-w-none flex-col bg-[#080d16] text-white open:flex"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onKeyDown={(e) => {
        if (e.key === "Tab") {
          const items = [...e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), select:not(:disabled)")];
          const first = items[0], last = items.at(-1);
          if (e.shiftKey && e.target === first) { e.preventDefault(); last?.focus(); }
          if (!e.shiftKey && e.target === last) { e.preventDefault(); first?.focus(); }
        }
        if (e.target instanceof HTMLSelectElement) return;
        if (e.key === "ArrowRight" && index < items.length - 1) onIndex(index + 1);
        if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
      }}>
      <div className="flex items-center justify-between gap-2 p-3">
        <p className="min-w-0 truncate text-sm">{item.name} · {index + 1}/{items.length}</p>
        <div className="flex shrink-0 gap-1">
          <button aria-pressed={item.favorite} aria-label={t("favorite")} onClick={() => act(() => patchMedia(item.id, { favorite: !item.favorite }))} className="grid size-11 place-items-center rounded-xl hover:bg-white/10"><Heart className={cn("size-5", item.favorite && "fill-pink-400 text-pink-400")} aria-hidden /></button>
          <button aria-label={t("delete")} onClick={() => setConfirmId(item.id)} className="grid size-11 place-items-center rounded-xl text-rose-300 hover:bg-white/10"><Trash2 className="size-5" aria-hidden /></button>
          <button ref={closeRef} aria-label={t("close")} onClick={onClose} className="grid size-11 place-items-center rounded-xl hover:bg-white/10"><X className="size-5" aria-hidden /></button>
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-12">
        {index > 0 && <button aria-label={t("prev")} onClick={() => onIndex(index - 1)} className="absolute left-2 grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"><ChevronLeft className="size-6" /></button>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt={item.name} className="max-h-full max-w-full object-contain" /> : <p className="text-sm text-white/60">{t("loading")}</p>}
        {index < items.length - 1 && <button aria-label={t("next")} onClick={() => onIndex(index + 1)} className="absolute right-2 grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"><ChevronRight className="size-6" /></button>}
      </div>
      <div className="max-h-[45%] space-y-2 overflow-y-auto p-3 text-sm">
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-white/70">
          <div><dt className="inline">{t("takenAt")}: </dt><dd className="inline text-white">{item.takenAt ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(item.takenAt) : t("noDate")}</dd></div>
          <div><dt className="inline">{t("size")}: </dt><dd className="inline text-white">{item.width}×{item.height} · {Math.round(item.size / 1024)} KB</dd></div>
        </dl>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2">{t("place")}
            <select className="h-9 max-w-44 rounded-lg bg-white/10 px-2" value={item.placeId ?? ""} onChange={(e) => act(() => patchMedia(item.id, { placeId: e.target.value || null, visitId: null, exifLat: null, exifLng: null }))}>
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
          {place && item.takenAt !== null && !item.visitId && (
            <button onClick={() => act(async () => { await createVisitFromPhoto(item.id); toast.success(t("visitCreated")); })} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 hover:bg-white/20"><CalendarPlus className="size-4" />{t("createVisit")}</button>
          )}
        </div>
        {confirm && (
          <div role="alertdialog" aria-label={t("delete")} className="space-y-2 rounded-lg bg-rose-500/20 p-3">
            <span>{t("confirmDelete")}</span>
            <div className="flex flex-wrap gap-2"><button className="atlas-button text-rose-200" onClick={() => act(async () => { await deleteMedia(item.id); setConfirmId(null); if (items.length <= 1) onClose(); else onIndex(index > 0 ? index - 1 : 1); })}>{t("delete")}</button><button className="atlas-button" onClick={() => setConfirmId(null)}>{common("cancel")}</button></div>
          </div>
        )}
      </div>
    </dialog>
  );
}
