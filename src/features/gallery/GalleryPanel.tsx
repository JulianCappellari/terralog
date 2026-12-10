"use client";
import { useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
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
import { WorkspaceHeader } from "@/components/WorkspaceHeader";

type F = "all" | "fav" | "noplace" | "place";

function Thumb({ m, onOpen, label }: { m: MediaMeta; onOpen(): void; label: string }) {
  const url = useObjectUrl(m.thumb);
  return (
    <li className="relative aspect-square overflow-hidden rounded-xl bg-[color:var(--panel-hi)]">
      <button onClick={onOpen} aria-label={`${label}: ${m.name}`} className="absolute inset-0 focus-visible:-outline-offset-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url && <img src={url} alt="" loading="lazy" decoding="async" className="size-full object-cover" />}
      </button>
      {m.favorite && <Heart aria-hidden className="pointer-events-none absolute right-1.5 top-1.5 size-4 fill-pink-400 text-[color:var(--fav)] drop-shadow" />}
    </li>
  );
}

export function GalleryPanel() {
  const t = useTranslations("gallery");
  const { media, cities, galleryPlaceId } = useAtlas(useShallow((state) => ({ media: state.media, cities: state.cities, galleryPlaceId: state.galleryPlaceId })));
  const addFiles = useAtlas((s) => s.addFiles);
  const reload = useAtlas((s) => s.reload);
  const [f, setF] = useState<F>(galleryPlaceId ? "place" : "all");
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const items = useMemo(() => media.filter((m) => f === "all" || (f === "fav" ? m.favorite : f === "noplace" ? !m.placeId : m.placeId === galleryPlaceId)), [media, f, galleryPlaceId]);
  const openedIndex = items.findIndex((image) => image.id === openedId);
  const suggestions = useMemo(() => suggestionsFor(media, cities), [media, cities]);
  const filters: Array<[F, string]> = [["all", "filterAll"], ["fav", "filterFav"], ["noplace", "filterNoPlace"], ...(galleryPlaceId ? ([["place", "filterPlace"]] as Array<[F, string]>) : [])];

  async function ingest(files: FileList | File[] | null) {
    const list = files ? Array.from(files) : [];
    if (!list.length || busy) return;
    setBusy(true);
    try {
      const r = await addFiles(list, { placeId: galleryPlaceId });
      if (r.added) toast.success(t("added", { n: r.added }));
      if (r.rejected.length) toast.error(t("rejected", { n: r.rejected.length, names: r.rejected.slice(0, 3).map((x) => x.name).join(", ") }));
    } catch (error) { notifyError(error); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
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
    <div className="atlas-scroll h-full space-y-4 overflow-y-auto p-4"
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDrag(true); } }}
      onDragLeave={(e) => { if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setDrag(false); }}
      onDrop={(e) => { e.preventDefault(); setDrag(false); void ingest(e.dataTransfer.files); }}>
      <WorkspaceHeader title={t("title")} description={media.length ? t("count", { n: media.length }) : undefined} />
      <div className={cn("atlas-surface space-y-2 p-3", drag && "border-[color:var(--accent)] bg-[color:var(--panel-hi)]")}>
        <button onClick={() => input.current?.click()} disabled={busy} aria-busy={busy} className="atlas-button atlas-button-primary"><ImagePlus className="size-4" aria-hidden />{busy ? t("loading") : t("choose")}</button>
        <input ref={input} data-testid="photo-input" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => void ingest(e.target.files)} />
        <p className="text-xs text-[color:var(--muted)]">{t("hint")}</p>
      </div>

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

      {media.length > 0 && <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("filter")}>
        {filters.map(([k, label]) => <button key={k} aria-pressed={f === k} onClick={() => { setF(k); setOpenedId(null); }} className="atlas-filter-chip">{t(label)}</button>)}
      </div>}
      {items.length === 0 ? <p role="status" className="atlas-surface p-4 text-sm text-[color:var(--muted)]">{t(media.length ? "noMatch" : "empty")}</p> : (
        <ul className="grid grid-cols-2 content-start gap-2 min-[375px]:grid-cols-3" aria-label={t("title")}>
          {items.map((m) => <Thumb key={m.id} m={m} label={t("open")} onOpen={() => setOpenedId(m.id)} />)}
        </ul>
      )}
      {openedIndex >= 0 && <Lightbox items={items} index={openedIndex} onIndex={(index) => setOpenedId(items[index]?.id ?? null)} onClose={() => setOpenedId(null)} />}
    </div>
  );
}
