import { z } from "zod";
import { partialDateSchema, type PartialDate } from "../types";
import { greatCircle, haversineKm, splitAtAntimeridian, type LngLat } from "../geo/geodesy";

export const transportSchema = z.enum(["flight", "train", "car", "bus", "boat", "walk", "bike", "unknown"]);
export type Transport = z.infer<typeof transportSchema>;
export const tripStatusSchema = z.enum(["draft", "planned", "confirmed", "ongoing", "finished", "cancelled"]);
export type TripStatus = z.infer<typeof tripStatusSchema>;

export const tripStopSchema = z.object({
  id: z.string().uuid(),
  placeId: z.string().uuid(),
  /** a stopover is a layover: it appears in the route but never derives a visited country */
  stopover: z.boolean().default(false),
  /** transport used to ARRIVE at this stop from the previous one (ignored for the first stop) */
  transport: transportSchema.default("unknown"),
  date: partialDateSchema.nullable().default(null),
});
export type TripStop = z.infer<typeof tripStopSchema>;

export const expenseCategorySchema = z.enum(["transport", "lodging", "food", "activities", "other"]);
export type ExpenseCategory = z.infer<typeof expenseCategorySchema>;
export const expenseSchema = z.object({
  id: z.string().uuid(),
  label: z.string().trim().min(1).max(120),
  amount: z.number().positive().max(1e9),
  currency: z.string().regex(/^[A-Z]{3}$/),
  category: expenseCategorySchema.default("other"),
});
export type Expense = z.infer<typeof expenseSchema>;

/** Totals PER CURRENCY and category. No FX conversion is ever implied. */
export function expenseTotals(trip: Pick<Trip, "expenses">): { byCurrency: Record<string, number>; byCategory: Record<string, Partial<Record<ExpenseCategory, number>>> } {
  const byCurrency: Record<string, number> = {}, byCategory: Record<string, Partial<Record<ExpenseCategory, number>>> = {};
  for (const e of trip.expenses) {
    byCurrency[e.currency] = Math.round(((byCurrency[e.currency] ?? 0) + e.amount) * 100) / 100;
    const c = (byCategory[e.currency] ??= {});
    c[e.category] = Math.round(((c[e.category] ?? 0) + e.amount) * 100) / 100;
  }
  return { byCurrency, byCategory };
}

export const tripSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  description: z.string().max(2000).default(""),
  start: partialDateSchema.nullable().default(null),
  end: partialDateSchema.nullable().default(null),
  status: tripStatusSchema.default("draft"),
  rating: z.number().int().min(1).max(5).nullable().default(null),
  notes: z.string().max(5000).default(""),
  stops: z.array(tripStopSchema).max(200).default([]),
  expenses: z.array(expenseSchema).max(500).default([]),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type Trip = z.infer<typeof tripSchema>;

export function makeTrip(name: string, now = Date.now(), id = crypto.randomUUID()): Trip {
  return tripSchema.parse({ id, name, createdAt: now, updatedAt: now });
}

export function makeStop(placeId: string, over: Partial<TripStop> = {}): TripStop {
  return tripStopSchema.parse({ id: crypto.randomUUID(), placeId, ...over });
}

export function moveStop(stops: TripStop[], from: number, to: number): TripStop[] {
  if (from < 0 || from >= stops.length || to < 0 || to >= stops.length || from === to) return stops;
  const next = stops.slice();
  const [s] = next.splice(from, 1);
  next.splice(to, 0, s);
  return next;
}

/** Duplicate with fresh ids; status resets to draft so a copy never counts as done. */
export function duplicateTrip(t: Trip, now = Date.now()): Trip {
  return tripSchema.parse({
    ...t, id: crypto.randomUUID(), name: `${t.name} (copia)`.slice(0, 120), status: "draft", rating: null, createdAt: now, updatedAt: now,
    stops: t.stops.map((s) => ({ ...s, id: crypto.randomUUID() })),
    expenses: t.expenses.map((e) => ({ ...e, id: crypto.randomUUID() })),
  });
}

export interface Leg {
  fromStopId: string;
  toStopId: string;
  mode: Transport;
  from: LngLat;
  to: LngLat;
  /** Great-circle distance between the stops. ALWAYS an estimate, never "distance travelled". */
  estimatedKm: number;
  /** Unwrapped polyline (continuous across the antimeridian) used for length/playback. */
  path: LngLat[];
  /** Always "approximate": no imported GPS tracks or provider routing exist yet. */
  source: "approximate";
}

/** Builds legs between consecutive stops whose coordinates are known; unknown coords break the chain (no invention). */
export function legsOf(trip: Trip, coordsOf: (placeId: string) => LngLat | null): Leg[] {
  const legs: Leg[] = [];
  for (let i = 1; i < trip.stops.length; i++) {
    const a = trip.stops[i - 1], b = trip.stops[i];
    const from = coordsOf(a.placeId), to = coordsOf(b.placeId);
    if (!from || !to) continue;
    legs.push({
      fromStopId: a.id, toStopId: b.id, mode: b.transport, from, to,
      estimatedKm: haversineKm(from, to),
      path: greatCircle(from, to, b.transport === "flight" || b.transport === "unknown" ? 64 : 32),
      source: "approximate",
    });
  }
  return legs;
}

export const totalEstimatedKm = (legs: Leg[]) => legs.reduce((s, l) => s + l.estimatedKm, 0);

/** Countries a trip would visit, excluding stopovers. Only informational: trips never alter historical stats. */
export function tripCountries(trip: Trip, countryOf: (placeId: string) => string | null): string[] {
  return [...new Set(trip.stops.filter((s) => !s.stopover).map((s) => countryOf(s.placeId)).filter((x): x is string => !!x))];
}

/** Position along the concatenated legs at `fraction` ∈ [0,1] by cumulative geodesic length. Returns drawn path + head. */
export function pathAt(legs: Leg[], fraction: number): { drawn: LngLat[][]; head: LngLat | null } {
  const total = totalEstimatedKm(legs);
  if (!legs.length || total === 0) return { drawn: [], head: null };
  let remaining = Math.min(1, Math.max(0, fraction)) * total;
  const drawn: LngLat[][] = [];
  let head: LngLat | null = legs[0].from;
  for (const leg of legs) {
    if (remaining <= 0) break;
    if (remaining >= leg.estimatedKm) {
      drawn.push(...splitAtAntimeridian(leg.path));
      remaining -= leg.estimatedKm;
      head = leg.to;
    } else {
      const part = [leg.path[0]];
      let acc = 0;
      for (let i = 1; i < leg.path.length; i++) {
        const seg = haversineKm(leg.path[i - 1], leg.path[i]);
        if (acc + seg >= remaining) {
          const t = seg === 0 ? 0 : (remaining - acc) / seg;
          const p: LngLat = [leg.path[i - 1][0] + (leg.path[i][0] - leg.path[i - 1][0]) * t, leg.path[i - 1][1] + (leg.path[i][1] - leg.path[i - 1][1]) * t];
          part.push(p);
          head = p;
          break;
        }
        acc += seg;
        part.push(leg.path[i]);
      }
      drawn.push(...splitAtAntimeridian(part));
      remaining = 0;
    }
  }
  if (head) head = [((((head[0] + 180) % 360) + 360) % 360) - 180, head[1]];
  return { drawn, head };
}

/**
 * Heuristic visiting order: Nearest Neighbour from the fixed first point, then 2-opt until no improving swap.
 * NOT guaranteed optimal (it is a local optimum). O(n²) per 2-opt pass; fine for n ≤ ~200.
 */
export function optimizeOrder(points: LngLat[]): number[] {
  const n = points.length;
  if (n <= 2) return points.map((_, i) => i);
  const d = (i: number, j: number) => haversineKm(points[i], points[j]);
  const order = [0];
  const left = new Set(Array.from({ length: n - 1 }, (_, i) => i + 1));
  while (left.size) {
    const last = order[order.length - 1];
    let best = -1, bd = Infinity;
    for (const j of left) { const dj = d(last, j); if (dj < bd) { bd = dj; best = j; } }
    order.push(best); left.delete(best);
  }
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 1; i < n - 1; i++) {
      for (let k = i + 1; k < n; k++) {
        const before = d(order[i - 1], order[i]) + (k + 1 < n ? d(order[k], order[k + 1]) : 0);
        const after = d(order[i - 1], order[k]) + (k + 1 < n ? d(order[i], order[k + 1]) : 0);
        if (after + 1e-9 < before) {
          order.splice(i, k - i + 1, ...order.slice(i, k + 1).reverse());
          improved = true;
        }
      }
    }
  }
  return order;
}
export const pathLength = (pts: LngLat[], order: number[]) => order.slice(1).reduce((s, v, i) => s + haversineKm(pts[order[i]], pts[v]), 0);

export type { PartialDate };

const startKey = (d: PartialDate) => d.year * 10000 + (d.month ?? 1) * 100 + (d.day ?? 1);
const endKey = (d: PartialDate) => d.year * 10000 + (d.month ?? 12) * 100 + (d.day ?? 31);

/**
 * Builds a trip from existing visits whose start date falls in [from, to] (inclusive, YYYY-MM-DD strings or null = open).
 * Stops follow chronological order (same start: earlier end first, then place id, so the result never depends on storage order); transit and cancelled visits and undated visits are left out.
 * Nothing is invented: every stop is an existing visit, and the trip is "finished" only if all of them are completed.
 */
export function tripFromVisits(
  name: string,
  visits: Array<{ placeId: string; kind: string; status: string; start: PartialDate | null; end: PartialDate | null }>,
  range: { from: string | null; to: string | null },
  now = Date.now(),
): Trip | null {
  const parse = (s: string | null) => (s ? Number(s.replaceAll("-", "")) : null);
  const lo = parse(range.from), hi = parse(range.to);
  const picked = visits
    .filter((v) => v.start && v.kind !== "transit" && v.status !== "cancelled" && (lo === null || startKey(v.start) >= lo) && (hi === null || startKey(v.start) <= hi))
    .sort((a, b) => startKey(a.start!) - startKey(b.start!) || endKey(a.end ?? a.start!) - endKey(b.end ?? b.start!) || a.placeId.localeCompare(b.placeId)); // ties: earlier end first, then a stable id order
  if (!picked.length) return null;
  const last = picked.reduce((m, v) => Math.max(m, endKey(v.end ?? v.start!)), 0);
  const lastVisit = picked.find((v) => endKey(v.end ?? v.start!) === last)!;
  const trip = makeTrip(name, now);
  return tripSchema.parse({
    ...trip,
    start: picked[0].start,
    end: lastVisit.end ?? lastVisit.start,
    status: picked.every((v) => v.status === "completed") ? "finished" : "planned",
    stops: picked.map((v) => makeStop(v.placeId, { date: v.start })),
  });
}
