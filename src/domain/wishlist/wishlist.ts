import { z } from "zod";
import type { UserPlace } from "../types";

export const planningSchema = z.enum(["idea", "researching", "planned"]);
export type Planning = z.infer<typeof planningSchema>;

/** Every field is optional/null by default: nothing is invented (no default prices, seasons or durations). */
export const wishSchema = z.object({
  priority: z.number().int().min(1).max(3).default(2), // 1 = low, 3 = high
  planning: planningSchema.default("idea"),
  budget: z.number().finite().min(0).max(1e9).nullable().default(null),
  currency: z.string().regex(/^[A-Z]{3}$/, "ISO 4217 code").nullable().default(null),
  durationDays: z.number().int().min(1).max(365).nullable().default(null),
  season: z.array(z.number().int().min(1).max(12)).max(12).default([]),
  interests: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
});
export type Wish = z.infer<typeof wishSchema>;

export const defaultWish = (): Wish => wishSchema.parse({});

export const wishOf = (p: UserPlace): Wish => p.wish ?? defaultWish();

/** Estimated budgets are summed PER CURRENCY (no FX conversion is ever implied); budgets without currency are counted apart. */
export function budgetTotals(places: UserPlace[]): { byCurrency: Record<string, number>; withoutCurrency: number; counted: number } {
  const byCurrency: Record<string, number> = {};
  let withoutCurrency = 0, counted = 0;
  for (const p of places) {
    if (!p.wishlist) continue;
    const w = wishOf(p);
    if (w.budget === null) continue;
    counted++;
    if (w.currency) byCurrency[w.currency] = (byCurrency[w.currency] ?? 0) + w.budget;
    else withoutCurrency += w.budget;
  }
  return { byCurrency, withoutCurrency, counted };
}

const planRank: Record<Planning, number> = { planned: 2, researching: 1, idea: 0 };
/** Priority desc, then planning stage desc, then name. Deterministic. */
export function sortWishlist(places: UserPlace[], locale = "es"): UserPlace[] {
  return places.filter((p) => p.wishlist).sort((a, b) => {
    const wa = wishOf(a), wb = wishOf(b);
    return wb.priority - wa.priority || planRank[wb.planning] - planRank[wa.planning] || a.name.localeCompare(b.name, locale);
  });
}

export function normalizeInterests(raw: string): string[] {
  return [...new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 20);
}
