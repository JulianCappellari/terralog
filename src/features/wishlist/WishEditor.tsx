"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { UserPlace } from "@/domain/types";
import { normalizeInterests, planningSchema, wishOf, wishSchema, type Wish } from "@/domain/wishlist/wishlist";
import { notifyError } from "@/lib/notify";
import { useAtlas } from "@/store/atlas";
import { cn } from "@/lib/cn";

const field = "h-9 w-full min-w-0 rounded-lg border border-[color:var(--line)] bg-[color:var(--panel-hi)] px-2 text-sm outline-none focus:ring-2 focus:ring-[color:var(--accent)]";

/** Autosaves each field. Text/number fields commit on blur; invalid values are rejected with a message and reverted. */
export function WishEditor({ place }: { place: UserPlace }) {
  const t = useTranslations("wish");
  const w = wishOf(place);
  const [budget, setBudget] = useState(w.budget === null ? "" : String(w.budget));
  const [cur, setCur] = useState(w.currency ?? "");
  const [days, setDays] = useState(w.durationDays === null ? "" : String(w.durationDays));
  const [interests, setInterests] = useState(w.interests.join(", "));
  const [notes, setNotes] = useState(place.notes);

  // Authoritative local copy + serial queue: fast consecutive edits (blur → blur) must never overwrite each other.
  const current = useRef<Wish>(w);
  const queue = useRef<Promise<void>>(Promise.resolve());
  function commit(patch: Partial<Wish>, extra: { notes?: string } = {}) {
    let next: Wish;
    try { next = wishSchema.parse({ ...current.current, ...patch }); }
    catch {
      notifyError(new Error("invalid wish"), "invalidInput");
      setBudget(current.current.budget === null ? "" : String(current.current.budget)); setCur(current.current.currency ?? ""); setDays(current.current.durationDays === null ? "" : String(current.current.durationDays));
      return;
    }
    current.current = next;
    queue.current = queue.current.then(async () => { await useAtlas.getState().mark({ wish: next, ...extra }); }).catch((e) => { notifyError(e); });
  }
  const locale = useAtlas((s) => s.locale);
  const month = (m: number) => new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2000, m - 1, 1)));

  return (
    <section aria-label={t("title")} className="space-y-3 rounded-2xl border border-[color:var(--line)] p-3">
      <h3 className="text-sm font-semibold">{t("title")}</h3>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-[color:var(--muted)]">{t("priority")}
          <select className={cn(field, "mt-1 text-[color:var(--fg)]")} value={w.priority} onChange={(e) => commit({ priority: Number(e.target.value) })}>
            {[3, 2, 1].map((p) => <option key={p} value={p}>{t(`priorities.${p}`)}</option>)}
          </select>
        </label>
        <label className="text-xs text-[color:var(--muted)]">{t("planning")}
          <select className={cn(field, "mt-1 text-[color:var(--fg)]")} value={w.planning} onChange={(e) => commit({ planning: planningSchema.parse(e.target.value) })}>
            {planningSchema.options.map((p) => <option key={p} value={p}>{t(`plannings.${p}`)}</option>)}
          </select>
        </label>
        <label className="text-xs text-[color:var(--muted)]">{t("budget")}
          <input inputMode="decimal" className={cn(field, "mt-1 text-[color:var(--fg)]")} value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^\d.]/g, ""))}
            onBlur={() => commit({ budget: budget === "" ? null : Number(budget), currency: budget === "" ? null : cur || null })} />
        </label>
        <label className="text-xs text-[color:var(--muted)]">{t("currency")}
          <input maxLength={3} placeholder="USD" className={cn(field, "mt-1 uppercase text-[color:var(--fg)]")} value={cur} onChange={(e) => setCur(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
            onBlur={() => commit({ currency: cur.length === 3 ? cur : null })} />
        </label>
        <label className="col-span-2 text-xs text-[color:var(--muted)]">{t("duration")}
          <input inputMode="numeric" className={cn(field, "mt-1 text-[color:var(--fg)]")} value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, "").slice(0, 3))}
            onBlur={() => commit({ durationDays: days === "" ? null : Number(days) })} />
        </label>
      </div>
      <fieldset>
        <legend className="mb-1 text-xs text-[color:var(--muted)]">{t("season")}</legend>
        <div className="flex flex-wrap gap-1">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
            const on = w.season.includes(m);
            return <button type="button" key={m} aria-pressed={on} onClick={() => { const cs = current.current.season; commit({ season: cs.includes(m) ? cs.filter((x) => x !== m) : [...cs, m].sort((a, b) => a - b) }); }} className={cn("h-7 min-w-10 rounded-full border px-2 text-xs", on ? "border-emerald-500 bg-emerald-500/15 text-[color:var(--ok)]" : "border-[color:var(--line)] hover:bg-[color:var(--panel-hi)]")}>{month(m)}</button>;
          })}
        </div>
      </fieldset>
      <label className="block text-xs text-[color:var(--muted)]">{t("interests")}
        <input className={cn(field, "mt-1 text-[color:var(--fg)]")} value={interests} onChange={(e) => setInterests(e.target.value)} onBlur={() => commit({ interests: normalizeInterests(interests) })} />
      </label>
      <label className="block text-xs text-[color:var(--muted)]">{t("notes")}
        <textarea rows={2} maxLength={5000} className={cn(field, "mt-1 h-auto resize-none py-2 text-[color:var(--fg)]")} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => { if (notes !== place.notes) commit({}, { notes }); }} />
      </label>
      <p className="text-[11px] text-[color:var(--muted)]">{t("dataNote")}</p>
    </section>
  );
}
