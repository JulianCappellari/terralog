"use client";
import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Heart, ImagePlus } from "lucide-react";
import { notifyError } from "@/lib/notify";
import { useAtlas } from "@/store/atlas";
import { assignMediaToPlace, patchMedia } from "@/application/repository";
import { suggestionsFor, type MediaMeta } from "@/domain/media/media";
import { useObjectUrl } from "./useObjectUrl";
import { Lightbox } from "./Lightbox";
import { cn } from "@/lib/cn";

type F = "all" | "fav" | "noplace" | "place";

function Thumb({ m, onOpen, label }: { m: MediaMeta; onOpen(): void; label: string }) {
  const url = useObjectUrl(m.thumb);
  return (
    <li className="relative aspect-square overflow-hidden rounded-xl bg-[color:var(--panel-hi)]">
      <button onClick={onOpen} aria-label={`${label}: ${m.name}`} className="absolute inset-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url && <img src={url} alt="" loading="lazy" decoding="async" className="size-full object-cover" />}
      </button>
      {m.favorite && <Heart aria-label="favorite" className="pointer-events-none absolute right-1.5 top-1.5 size-4 fill-pink-400 text-[color:var(--fav)] drop-shadow" />}
    </li>
  );
}

export function GalleryPanel() {
  const t = useTranslations("gallery");
  const { media, cities, places, galleryPlaceId, locale } = useAtlas();
  const addFiles = useAtlas((s) => s.addFiles);
  const reload = useAtlas((s) => s.reload);
  const [f, setF] = useState<F>(galleryPlaceId ? "place" : "all");
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const items = useMemo(() => media.filter((m) => f === "all" || (f === "fav" ? m.favorite : f === "noplace" ? !m.placeId : m.placeId === galleryPlaceId)), [media, f, galleryPlaceId]);
  const suggestions = useMemo(() => suggestionsFor(media, cities), [media, cities]);
  const filters: Array<[F, string]> = [["all", "filterAll"], ["fav", "filterFav"], ["noplace", "filterNoPlace"], ...(galleryPlaceId ? ([["place", "filterPlace"]] as Array<[F, string]>) : [])];

  async function ingest(files: FileList | File[] | null) {
    const list = files ? Array.from(files) : [];
    if (!list.length) return;
    setBusy(true);
    try {
      const r = await addFiles(list, { placeId: galleryPlaceId });
      if (r.added) toast.success(t("added", { n: r.added }));
      if (r.rejected.length) toast.error(t("rejected", { n: r.rejected.length, names: r.rejected.slice(0, 3).map((x) => x.name).join(", ") }));
    } finally { setBusy(false); if (input.current) input.current.value = ""; }
  }

  async function confirm(assetId: string, cityId: string) {
    const s = suggestionsFor(media, cities).find((x) => x.assetId === assetId && x.city.id === cityId);
    if (!s) return;
    try {
      await assignMediaToPlace(assetId, { entityId: s.city.id, kind: "city", name: s.city.name, countryIso2: s.city.iso2, lat: s.city.lat, lng: s.city.lng });
      await reload();
    } catch (e) { notifyError(e); }
  }

  return (
    <div className="flex h-full min-h-0 flex-col p-4"
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); void ingest(e.dataTransfer.files); }}>
      <h2 className="mb-2 text-lg font-semibold">{t("title")} <span className="text-sm font-normal text-[color:var(--muted)]">· {t("count", { n: media.length })}</span></h2>
      <button onClick={() => input.current?.click()} disabled={busy}
        className={cn("mb-1 flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed px-3 py-3 text-sm transition", drag ? "border-emerald-400 bg-emerald-500/10" : "border-[color:var(--line)] hover:bg-[color:var(--panel-hi)]")}>
        <ImagePlus className="size-5 text-[color:var(--accent)]" />{busy ? t("loading") : t("drop")}
      </button>
      <input ref={input} data-testid="photo-input" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => void ingest(e.target.files)} />
      <p className="mb-3 text-xs text-[color:var(--muted)]">{t("hint")}</p>

      {suggestions.length > 0 && (
        <section aria-label={t("suggestions")} className="mb-3 space-y-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3">
          <h3 className="text-sm font-semibold">{t("suggestions")} · {suggestions.length}</h3>
          <ul className="space-y-2">
            {suggestions.slice(0, 5).map((s) => {
              const a = media.find((m) => m.id === s.assetId)!;
              return (
                <li key={s.assetId} className="text-xs">
                  <p>{t("suggestionText", { name: a.name, km: Math.round(s.distanceKm), city: s.city.name })}</p>
                  <div className="mt-1 flex gap-1.5">
                    <button onClick={() => void confirm(s.assetId, s.city.id)} className="h-8 rounded-lg bg-[color:var(--accent)] px-3 font-semibold text-[color:var(--on-accent)]">{t("confirm")}</button>
                    <button onClick={async () => { await patchMedia(s.assetId, { exifLat: null, exifLng: null }); await reload(); }} className="h-8 rounded-lg px-3 hover:bg-[color:var(--panel-hi)]">{t("dismiss")}</button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="text-[11px] text-[color:var(--muted)]">{t("privacyNote")}</p>
        </section>
      )}

      <div className="mb-3 flex flex-wrap gap-1.5" role="group">
        {filters.map(([k, label]) => <button key={k} aria-pressed={f === k} onClick={() => setF(k)} className={cn("h-8 rounded-full border px-3 text-xs", f === k ? "border-emerald-500 bg-emerald-500/15 text-[color:var(--ok)]" : "border-[color:var(--line)] hover:bg-[color:var(--panel-hi)]")}>{t(label)}</button>)}
      </div>
      {items.length === 0 ? <p className="rounded-xl border border-dashed border-[color:var(--line)] p-4 text-sm text-[color:var(--muted)]">{t("empty")}</p> : (
        <ul className="grid min-h-0 flex-1 grid-cols-3 content-start gap-1.5 overflow-y-auto" aria-label={t("title")}>
          {items.map((m, i) => <Thumb key={m.id} m={m} label={t("open")} onOpen={() => setOpen(i)} />)}
        </ul>
      )}
      {open !== null && <Lightbox items={items} index={Math.min(open, items.length - 1)} onIndex={setOpen} onClose={() => setOpen(null)} />}
      <span className="sr-only">{places.length}{locale}</span>
    </div>
  );
}
