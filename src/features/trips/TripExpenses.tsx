"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { expenseCategorySchema, expenseSchema, expenseTotals, type ExpenseCategory, type Trip } from "@/domain/trips/trips";
import { useAtlas } from "@/store/atlas";
import { notifyError } from "@/lib/notify";

const labelClass = "grid min-w-0 gap-1 text-sm font-medium";

export function TripExpenses({ trip }: { trip: Trip }) {
  const t = useTranslations("expenses");
  const locale = useAtlas((s) => s.locale);
  const updateTrip = useAtlas((s) => s.updateTrip);
  const [label, setLabel] = useState(""); const [amount, setAmount] = useState(""); const [cur, setCur] = useState(""); const [cat, setCat] = useState<ExpenseCategory>("other");
  const [adding, setAdding] = useState(false);
  const totals = expenseTotals(trip);
  const money = (n: number, c: string) => { try { return new Intl.NumberFormat(locale, { style: "currency", currency: c }).format(n); } catch { return `${n} ${c}`; } };

  async function add() {
    const r = expenseSchema.safeParse({ id: crypto.randomUUID(), label: label.trim(), amount: amount.trim() ? Number(amount.replace(",", ".")) : NaN, currency: cur.toUpperCase(), category: cat });
    if (!r.success) { toast.error(t("invalid")); return; }
    setAdding(true);
    try {
      await updateTrip(trip.id, (current) => ({ ...current, expenses: [...current.expenses, r.data] }));
      setLabel(""); setAmount("");
    } catch (error) {
      notifyError(error);
    } finally {
      setAdding(false);
    }
  }

  return (
    <section aria-labelledby="exp-h" className="atlas-surface space-y-3 p-3">
      <h3 id="exp-h" className="font-semibold">{t("title")}</h3>
      {trip.expenses.length === 0 && <p className="text-xs text-[color:var(--muted)]">{t("empty")}</p>}
      <ul className="space-y-1">
        {trip.expenses.map((e) => (
          <li key={e.id} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{e.label} <span className="text-xs text-[color:var(--muted)]">· {t(`cat.${e.category}`)}</span></span>
            <span className="tabular-nums">{money(e.amount, e.currency)}</span>
            <button aria-label={`${t("remove")} ${e.label}`} onClick={() => void updateTrip(trip.id, (current) => ({ ...current, expenses: current.expenses.filter((x) => x.id !== e.id) }))} className="grid size-7 shrink-0 place-items-center rounded-lg text-[color:var(--bad)] hover:bg-rose-500/10 max-md:size-11"><Trash2 className="size-4" /></button>
          </li>
        ))}
      </ul>
      {Object.keys(totals.byCurrency).length > 0 && (
        <p className="text-sm font-semibold tabular-nums" data-testid="expense-totals">{Object.entries(totals.byCurrency).map(([c, n]) => money(n, c)).join(" + ")}</p>
      )}
      <form className="grid grid-cols-2 gap-3" onSubmit={(event) => { event.preventDefault(); if (!adding) void add(); }}>
        <label className={`${labelClass} col-span-2`}>{t("label")}<input className="atlas-field" maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} /></label>
        <label className={labelClass}>{t("amount")}<input inputMode="decimal" className="atlas-field" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d,.]/g, ""))} /></label>
        <label className={labelClass}>{t("currency")}<input placeholder="EUR" maxLength={3} className="atlas-field uppercase" value={cur} onChange={(e) => setCur(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} /></label>
        <label className={`${labelClass} col-span-2`}>{t("category")}<select className="atlas-field" value={cat} onChange={(e) => setCat(e.target.value as ExpenseCategory)}>
          {expenseCategorySchema.options.map((c) => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}
        </select></label>
        <button type="submit" disabled={adding} aria-busy={adding} className="atlas-button col-span-2 justify-self-start"><Plus className="size-4" aria-hidden />{t("add")}</button>
      </form>
      <p className="text-[11px] text-[color:var(--muted)]">{t("note")}</p>
    </section>
  );
}
