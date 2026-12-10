"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Star } from "lucide-react";
import { daysInMonth, type PartialDate, type Visit, type VisitKind } from "@/domain/types";
import { isFutureDate } from "@/domain/rules/commands";
import { useAtlas } from "@/store/atlas";
import { cn } from "@/lib/cn";

export interface VisitValues {
  kind: VisitKind;
  status: Visit["status"];
  start: PartialDate | null;
  end: PartialDate | null;
  rating: number | null;
  notes: string;
}

interface DateDraft { y: string; m: string; d: string }
const toDraft = (d: PartialDate | null | undefined): DateDraft => ({ y: d ? String(d.year) : "", m: d?.month ? String(d.month) : "", d: d?.day ? String(d.day) : "" });
function fromDraft(x: DateDraft): PartialDate | null | "bad-year" | "bad-day" {
  if (!x.y.trim()) return x.m || x.d ? "bad-year" : null;
  const year = Number(x.y);
  if (!Number.isInteger(year) || year < 1800 || year > 2200) return "bad-year";
  const month = x.m ? Number(x.m) : undefined;
  let day: number | undefined;
  if (x.d) {
    day = Number(x.d);
    const max = daysInMonth(year, month ?? 1);
    if (!month || !Number.isInteger(day) || day < 1 || day > max) return "bad-day";
  }
  return { year, ...(month ? { month } : {}), ...(day ? { day } : {}) };
}

const field = "h-10 w-full min-w-0 rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-hi)] px-3 text-sm outline-none focus:ring-2 focus:ring-[color:var(--accent)]";

function DateFields({ label, value, onChange, disabled, idp }: { label: string; value: DateDraft; onChange(v: DateDraft): void; disabled?: boolean; idp: string }) {
  const t = useTranslations("visit");
  const locale = useAtlas((s) => s.locale);
  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="mb-1 text-xs font-medium text-[color:var(--muted)]">{label}</legend>
      <div className="grid grid-cols-[1.2fr_1.3fr_0.9fr] gap-2">
        <input aria-label={`${label} · ${t("year")}`} id={`${idp}-y`} inputMode="numeric" placeholder={t("year")} className={field} value={value.y} onChange={(e) => onChange({ ...value, y: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
        <select aria-label={`${label} · ${t("month")}`} className={field} value={value.m} onChange={(e) => onChange({ ...value, m: e.target.value })}>
          <option value="">{t("month")}</option>
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2000, i, 1)))}</option>)}
        </select>
        <input aria-label={`${label} · ${t("day")}`} inputMode="numeric" placeholder={t("day")} className={field} value={value.d} onChange={(e) => onChange({ ...value, d: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
      </div>
    </fieldset>
  );
}

export function VisitForm({ initial, today, onSubmit, onCancel }: { initial?: Visit; today?: boolean; onSubmit(v: VisitValues): Promise<void>; onCancel(): void }) {
  const t = useTranslations("visit");
  const [kind, setKind] = useState<VisitKind>(initial?.kind === "planned" ? "visit" : initial?.kind ?? "visit");
  const [start, setStart] = useState(() => {
    if (initial || !today) return toDraft(initial?.start);
    const date = new Date();
    return toDraft({ year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() });
  });
  const [end, setEnd] = useState(toDraft(initial?.end));
  const [ongoing, setOngoing] = useState(initial ? initial.kind === "residence" && initial.end === null : false);
  const [cancelled, setCancelled] = useState(initial?.status === "cancelled");
  const [rating, setRating] = useState<number | null>(initial?.rating ?? null);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const kindId = useId();
  useEffect(() => { formRef.current?.focus(); }, []);

  const s = fromDraft(start);
  const future = typeof s === "object" && s !== null && isFutureDate(s);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const sd = fromDraft(start);
    const ed = kind === "residence" && ongoing ? null : fromDraft(end);
    for (const x of [sd, ed]) {
      if (x === "bad-year") return setErr(t("errYear"));
      if (x === "bad-day") return setErr(t("errDay"));
    }
    const status: Visit["status"] = cancelled ? "cancelled" : isFutureDate(sd as PartialDate | null) ? "planned" : "completed";
    setBusy(true); setErr(null);
    try {
      await onSubmit({ kind, status, start: sd as PartialDate | null, end: ed as PartialDate | null, rating, notes: notes.trim() });
    } catch (ex) {
      console.error("visit", ex);
      setErr(ex instanceof Error && /end before start/.test(ex.message) ? t("errEnd") : t("errGeneric"));
    } finally { setBusy(false); }
  }

  return (
    <form ref={formRef} tabIndex={-1} onSubmit={submit} className="space-y-3 rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-hi)] p-3" aria-label={t("save")}>
      <div>
        <label className="mb-1 block text-xs font-medium text-[color:var(--muted)]" htmlFor={kindId}>{t("kind")}</label>
        <select id={kindId} className={cn(field, "w-full")} value={kind} onChange={(e) => setKind(e.target.value as VisitKind)}>
          <option value="visit">{t("kinds.visit")}</option>
          <option value="residence">{t("kinds.residence")}</option>
          <option value="transit">{t("kinds.transit")}</option>
        </select>
      </div>
      <DateFields idp="s" label={t("start")} value={start} onChange={setStart} />
      {kind === "residence" && (
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-emerald-500" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)} />{t("ongoing")}</label>
      )}
      <DateFields idp="e" label={t("end")} value={end} onChange={setEnd} disabled={kind === "residence" && ongoing} />
      <p className="text-xs text-[color:var(--muted)]">{future ? t("future") : t("dateHint")}</p>
      <div role="group" aria-label={t("rating")} className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} aria-pressed={rating === n} aria-label={`${n}/5`} onClick={() => setRating(rating === n ? null : n)} className="grid size-8 place-items-center rounded focus-visible:outline-2 focus-visible:outline-[color:var(--accent)] max-md:size-11">
            <Star className={cn("size-5", rating !== null && n <= rating ? "fill-amber-400 text-[color:var(--warn)]" : "text-[color:var(--muted)]")} />
          </button>
        ))}
      </div>
      <textarea aria-label={t("notes")} placeholder={t("notes")} maxLength={5000} rows={3} className={cn(field, "h-auto w-full resize-none py-2")} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-emerald-500" checked={cancelled} onChange={(e) => setCancelled(e.target.checked)} />{t("markCancelled")}</label>
      {err && <p role="alert" className="text-sm text-[color:var(--bad)]">{err}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="h-10 flex-1 rounded-xl bg-[color:var(--accent)] px-4 text-sm font-semibold text-[color:var(--on-accent)] transition hover:brightness-110 disabled:opacity-60">{t("save")}</button>
        <button type="button" onClick={onCancel} className="h-10 rounded-xl border border-[color:var(--line)] px-4 text-sm hover:bg-[color:var(--panel-hi)]">{t("cancel")}</button>
      </div>
    </form>
  );
}
