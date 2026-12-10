"use client";
import { Flag } from "@/components/Flag";
import { useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, Heart, Plus, Star, Trash2, Pencil, Bookmark, MapPin, X } from "lucide-react";
import { notifyError } from "@/lib/notify";
import { useAtlas } from "@/store/atlas";
import { COUNTRY_BY_ISO } from "@/domain/geo/reference";
import { placeStates } from "@/domain/rules/stats";
import type { Visit } from "@/domain/types";
import { VisitForm, type VisitValues } from "./VisitForm";
import { WishEditor } from "@/features/wishlist/WishEditor";
import { cn } from "@/lib/cn";
import { fmtDate } from "@/lib/formatDate";

const chip = "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm transition focus-visible:outline-2 focus-visible:outline-[color:var(--accent)]";

export function PlacePanel({ onEditVisit }: { onEditVisit(): void }) {
  const t = useTranslations("place");
  const tv = useTranslations("visit");
  const tc = useTranslations("continents");
  const tg = useTranslations("gallery");
  const { target, places, visits, locale, media } = useAtlas(useShallow((state) => ({ target: state.target, places: state.places, visits: state.visits, locale: state.locale, media: state.media })));
  const { mark, addVisit, editVisit, removeVisit, select, setPanel, saveCustomPlace } = useAtlas.getState();
  const [form, setForm] = useState<{ visit?: Visit; today?: boolean } | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const place = useMemo(() => places.find((p) => p.entityId === target?.entityId), [places, target]);
  const mine = useMemo(() => (place ? visits.filter((v) => v.placeId === place.id).sort((a, b) => (b.start?.year ?? 0) * 100 + (b.start?.month ?? 0) - ((a.start?.year ?? 0) * 100 + (a.start?.month ?? 0))) : []), [place, visits]);
  if (!target) return null;

  const country = target.countryIso2 ? COUNTRY_BY_ISO.get(target.countryIso2) : undefined;
  const st = place ? placeStates(place, visits) : null;
  const isCustom = target.kind === "custom";
  const needsName = isCustom && !target.name.trim();
  const close = () => { select(null); setPanel("none"); };
  const run = async (fn: () => Promise<void>, ok?: string) => {
    try { await fn(); if (ok) toast.success(ok, { duration: 2000 }); } catch (e) { notifyError(e); }
  };

  async function save(values: VisitValues) {
    if (form?.visit) await editVisit(form.visit.id, values);
    else await addVisit({ ...values });
    setForm(null);
    toast.success(tv("saved"), { duration: 2000 });
  }

  return (
    <div className="atlas-scroll h-full overflow-y-auto">
      <header className="atlas-place-header flex items-start gap-3 px-4 pb-3 pt-4">
        <div className="atlas-place-emblem grid size-12 shrink-0 place-items-center rounded-xl bg-[color:var(--panel-hi)]" aria-hidden>{country ? <Flag iso2={target.countryIso2} className="h-5 w-7" /> : <MapPin className="size-5 text-[color:var(--ok)]" />}</div>
        <div className="min-w-0 flex-1">
          {isCustom ? (
            <input aria-label={t("customName")} placeholder={t("customName")} maxLength={200} className="h-9 w-full rounded-lg border border-[color:var(--line)] bg-transparent px-2 text-lg font-semibold outline-none focus:ring-2 focus:ring-[color:var(--accent)]" value={target.name} onChange={(e) => select({ ...target, name: e.target.value })} />
          ) : (
            <h2 className="text-xl font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]">{target.name}</h2>
          )}
          <p className="truncate text-sm text-[color:var(--muted)]">
            {isCustom ? `${t("customPlace")} · ${target.lat?.toFixed(4)}, ${target.lng?.toFixed(4)}` : target.kind === "city" ? country?.name[locale] : country ? tc(country.continent.toLowerCase().replace(" ", "-")) : ""}
            {target.isCapital && <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-[color:var(--ok)]">{t("capital")}</span>}
          </p>
        </div>
        <button aria-label={t("close")} onClick={close} className="grid size-9 shrink-0 place-items-center rounded-xl hover:bg-[color:var(--panel-hi)] max-md:size-11"><X className="size-5" /></button>
      </header>

      <div className="min-w-0 space-y-4 px-4 pb-4">
        {target.kind === "country" && country?.capital && (
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-xl bg-[color:var(--panel-hi)] p-3"><dt className="text-xs text-[color:var(--muted)]">{t("capital")}</dt><dd className="font-medium">{country.capital.name}</dd></div>
            <div className="rounded-xl bg-[color:var(--panel-hi)] p-3"><dt className="text-xs text-[color:var(--muted)]">{t("continent")}</dt><dd className="font-medium">{tc(country.continent.toLowerCase().replace(" ", "-"))}</dd></div>
          </dl>
        )}

        <div className="flex flex-wrap gap-2" role="group">
          {isCustom && (!place?.manualSaved || place.name !== target.name.trim()) && (
            <button disabled={needsName} className={cn(chip, "border-transparent bg-[color:var(--accent)] font-semibold text-[color:var(--on-accent)]")}
              onClick={() => run(saveCustomPlace, t("customSaved"))}><MapPin className="size-4" aria-hidden />{t(place ? "saveName" : "saveCustom")}</button>
          )}
          {isCustom && place?.manualSaved && place.name === target.name.trim() && (
            <button className={cn(chip, "border-[color:var(--line)] hover:bg-[color:var(--panel-hi)]")}
              onClick={() => run(() => mark({ manualSaved: false }), t("customUnpinned"))}><MapPin className="size-4" aria-hidden />{t("unpinCustom")}</button>
          )}
          {target.kind === "country" && (
            <button disabled={needsName} aria-pressed={!!place?.manualVisited} className={cn(chip, place?.manualVisited ? "border-emerald-500 bg-emerald-500/15 text-[color:var(--ok)]" : "border-[color:var(--line)] hover:bg-[color:var(--panel-hi)]")} onClick={() => run(() => mark({ manualVisited: !place?.manualVisited }))}>
              <Check className="size-4" />{place?.manualVisited ? t("unmarkVisited") : t("markVisited")}
            </button>
          )}
          <button disabled={needsName} aria-pressed={!!place?.favorite} className={cn(chip, place?.favorite ? "border-pink-500 bg-pink-500/15 text-[color:var(--fav)]" : "border-[color:var(--line)] hover:bg-[color:var(--panel-hi)]")} onClick={() => run(() => mark({ favorite: !place?.favorite }))}><Heart className={cn("size-4", place?.favorite && "fill-current")} />{t("favorite")}</button>
          <button disabled={needsName} aria-pressed={!!place?.wishlist} className={cn(chip, place?.wishlist ? "border-amber-500 bg-amber-500/15 text-[color:var(--warn)]" : "border-[color:var(--line)] hover:bg-[color:var(--panel-hi)]")} onClick={() => run(() => mark({ wishlist: !place?.wishlist }))}><Bookmark className={cn("size-4", place?.wishlist && "fill-current")} />{t("wishlist")}</button>
        </div>
        {target.kind === "country" && <p className="text-xs text-[color:var(--muted)]">{t("manualNote")}</p>}

        {place?.wishlist && <WishEditor key={place.id} place={place} />}

        <section aria-labelledby="visits-h">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 id="visits-h" className="text-sm font-semibold">{t("visits")} {mine.length > 0 && <span className="text-[color:var(--muted)]">· {mine.length}</span>}</h3>
            {!form && (
              <div className="flex flex-wrap gap-2">
                <button disabled={needsName} onClick={() => { setForm({ today: true }); onEditVisit(); }} className="min-h-9 rounded-lg border border-[color:var(--line)] px-3 text-sm font-medium hover:bg-[color:var(--panel-hi)]">{t("visitToday")}</button>
                <button disabled={needsName} onClick={() => { setForm({}); onEditVisit(); }} className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[color:var(--accent)] px-3 text-sm font-semibold text-[color:var(--on-accent)] hover:brightness-110 disabled:opacity-50"><Plus className="size-4" aria-hidden />{t("addVisit")}</button>
              </div>
            )}
          </div>
          {form && <VisitForm key={form.visit?.id ?? "new"} initial={form.visit} today={form.today} onSubmit={save} onCancel={() => setForm(null)} />}
          {!form && mine.length === 0 && <p className="rounded-xl border border-dashed border-[color:var(--line)] p-4 text-sm text-[color:var(--muted)]">{t("noVisits")}</p>}
          <ul className="space-y-2">
            {mine.map((v) => (
              <li key={v.id} className="rounded-xl border border-[color:var(--line)] p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {tv(`kinds.${v.kind === "planned" ? "visit" : v.kind}`)}
                      <span className={cn("ml-2 rounded-full px-2 py-0.5 text-xs", v.status === "completed" ? "bg-emerald-500/15 text-[color:var(--ok)]" : v.status === "planned" ? "bg-sky-500/15 text-[color:var(--info)]" : "bg-rose-500/15 text-[color:var(--bad)]")}>{tv(v.status === "completed" ? "completed" : v.status === "planned" ? "planned" : "cancelledState")}</span>
                    </p>
                    <p className="text-[color:var(--muted)]">
                      {v.start || v.end ? [fmtDate(v.start, locale), v.end ? fmtDate(v.end, locale) : v.kind === "residence" ? "…" : ""].filter(Boolean).join(" → ") : tv("unknownDate")}
                    </p>
                    {v.rating && <p className="mt-1 flex" aria-label={`${v.rating}/5`}>{Array.from({ length: v.rating }, (_, i) => <Star key={i} className="size-3.5 fill-amber-400 text-[color:var(--warn)]" />)}</p>}
                    {v.notes && <p className="mt-1 whitespace-pre-wrap break-words">{v.notes}</p>}
                  </div>
                  <div className="flex shrink-0">
                    <button aria-label={t("editVisit")} onClick={() => { setForm({ visit: v }); onEditVisit(); }} className="grid size-8 place-items-center rounded-lg hover:bg-[color:var(--panel-hi)]"><Pencil className="size-4" /></button>
                    <button aria-label={t("deleteVisit")} onClick={() => setConfirmId(v.id)} className="grid size-8 place-items-center rounded-lg text-[color:var(--bad)] hover:bg-rose-500/10"><Trash2 className="size-4" /></button>
                  </div>
                </div>
                {confirmId === v.id && (
                  <div role="alertdialog" aria-label={t("deleteVisit")} className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-rose-500/10 p-2 text-xs">
                    <span>{t("confirmDelete")}</span>
                    <span className="flex gap-1">
                      <button className="rounded-lg bg-rose-500 px-2 py-1 font-semibold text-white" onClick={() => run(async () => { await removeVisit(v.id); setConfirmId(null); }, t("deleteVisit"))}>{t("deleteVisit")}</button>
                      <button className="rounded-lg px-2 py-1 hover:bg-[color:var(--panel-hi)]" onClick={() => setConfirmId(null)}>{tv("cancel")}</button>
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
        {place && (
          <button onClick={() => useAtlas.getState().openGallery(place.id)} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--line)] px-3 text-sm hover:bg-[color:var(--panel-hi)]">
            {tg("manage")} · {tg("count", { n: media.filter((m) => m.placeId === place.id).length })}
          </button>
        )}
        {st && <p className="sr-only">{Object.entries(st).filter(([, v]) => v).map(([k]) => k).join(", ")}</p>}
      </div>
    </div>
  );
}
