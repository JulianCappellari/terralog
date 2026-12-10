import { visitSchema, userPlaceSchema, type UserPlace, type Visit, type PartialDate, type VisitKind, type VisitStatus } from "../types";

/** Pure state transitions. Persistence is applied by the application layer. */

export interface NewPlaceInput {
  entityId: string;
  kind: UserPlace["kind"];
  name: string;
  countryIso2: string | null;
  lat: number | null;
  lng: number | null;
}

export function makePlace(input: NewPlaceInput, now = Date.now(), id = crypto.randomUUID()): UserPlace {
  return userPlaceSchema.parse({
    id, ...input, manualVisited: false, favorite: false, wishlist: false, tags: [], notes: "", createdAt: now, updatedAt: now,
  });
}

export interface NewVisitInput {
  placeId: string;
  kind?: VisitKind;
  status?: VisitStatus;
  start?: PartialDate | null;
  end?: PartialDate | null;
  rating?: number | null;
  notes?: string;
}

export function makeVisit(input: NewVisitInput, now = Date.now(), id = crypto.randomUUID()): Visit {
  const v = visitSchema.parse({
    id, kind: "visit", status: "completed", start: null, end: null, rating: null, notes: "", ...input, createdAt: now, updatedAt: now,
  });
  assertDateOrder(v.start, v.end);
  return v;
}

const key = (d: PartialDate, end: boolean) => d.year * 10000 + (d.month ?? (end ? 12 : 1)) * 100 + (d.day ?? (end ? 31 : 1));
export function assertDateOrder(start: PartialDate | null, end: PartialDate | null) {
  if (start && end && key(end, true) < key(start, false)) throw new Error("end before start");
}

/** A visit with a future start can never be "completed" (history must not include the future). */
export function isFutureDate(d: PartialDate | null, today = new Date()): boolean {
  if (!d) return false;
  const t = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
  return key(d, false) > t;
}

/**
 * Whether a place can be removed: only when it has no remaining visits and carries no
 * user-authored state (manual mark, favorite, wishlist, notes). Deleting a visit never deletes the place.
 */
export function placeIsRemovable(place: UserPlace, visits: Visit[]): boolean {
  return !visits.some((v) => v.placeId === place.id) && !place.manualVisited && !place.manualSaved
    && !place.favorite && !place.wishlist && !place.notes && !place.tags.length;
}
