import { getDb } from "@/infrastructure/db";
import { assertDateOrder, makePlace, makeVisit, placeIsRemovable, type NewPlaceInput, type NewVisitInput } from "@/domain/rules/commands";
import { userPlaceSchema, visitSchema, type UserPlace, type Visit } from "@/domain/types";
import { z } from "zod";
import { tripSchema, type Trip } from "@/domain/trips/trips";
import { dateParts, mediaSchema, type MediaMeta } from "@/domain/media/media";
import { blobToDataUrl, dataUrlToBlob, isImageDataUrl } from "@/infrastructure/blob";
import { PASSPORT_STYLES_SETTING, passportStylesSchema, stampStyleSchema, type StampStyle } from "@/domain/passport/stampStyle";

export type NewVisitInputT = NewVisitInput;

/** Application layer: transactional use-cases over Dexie. */

export async function loadAll(): Promise<{ places: UserPlace[]; visits: Visit[]; trips: Trip[] }> {
  const db = getDb();
  return db.transaction("r", db.places, db.visits, db.trips, async () => {
    const [places, visits, trips] = await Promise.all([db.places.toArray(), db.visits.toArray(), db.trips.toArray()]);
    return { places, visits, trips };
  });
}

export async function saveTrip(trip: Trip): Promise<Trip> {
  const parsed = tripSchema.parse({ ...trip, updatedAt: Date.now() });
  const db = getDb();
  await db.transaction("rw", db.trips, db.places, async () => {
    const ids = new Set((await db.places.bulkGet(parsed.stops.map((s) => s.placeId))).filter(Boolean).map((p) => p!.id));
    if (parsed.stops.some((s) => !ids.has(s.placeId))) throw new Error("trip references an unknown place");
    await db.trips.put(parsed);
  });
  return parsed;
}

export async function updateTrip(id: string, change: (trip: Trip) => Trip | Promise<Trip>): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.trips, db.places, async () => {
    const current = await db.trips.get(id);
    if (!current) throw new Error("trip not found");
    await saveTrip({ ...await change(current), id });
  });
}

export async function deleteTrip(id: string): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.trips, db.media, async () => {
    await db.trips.delete(id);
    await db.media.where("tripId").equals(id).modify({ tripId: null });
  });
}

/** A place referenced by a trip or a photo must never be garbage-collected. */
async function placeInTrip(placeId: string): Promise<boolean> {
  const db = getDb();
  if ((await db.trips.toArray()).some((t) => t.stops.some((s) => s.placeId === placeId))) return true;
  return (await db.media.where("placeId").equals(placeId).count()) > 0;
}

export async function ensurePlace(input: NewPlaceInput): Promise<UserPlace> {
  const db = getDb();
  return db.transaction("rw", db.places, async () => {
    const existing = await db.places.where("entityId").equals(input.entityId).first();
    if (existing) return existing;
    const p = makePlace(input);
    await db.places.add(p);
    return p;
  });
}

export async function patchPlace(id: string, patch: Partial<Pick<UserPlace, "name" | "manualSaved" | "manualVisited" | "favorite" | "wishlist" | "notes" | "tags" | "wish">>): Promise<UserPlace> {
  const db = getDb();
  return db.transaction("rw", db.places, db.visits, db.trips, db.media, async () => {
    const cur = await db.places.get(id);
    if (!cur) throw new Error("place not found");
    const next = userPlaceSchema.parse({ ...cur, ...patch, updatedAt: Date.now() });
    const visits = await db.visits.where("placeId").equals(id).toArray();
    if (placeIsRemovable(next, visits) && !(await placeInTrip(id))) {
      await db.places.delete(id);
      return next;
    }
    await db.places.put(next);
    return next;
  });
}

type PlacePatch = Parameters<typeof patchPlace>[1];

export async function markPlace(input: NewPlaceInput, patch: PlacePatch): Promise<UserPlace> {
  const db = getDb();
  return db.transaction("rw", db.places, db.visits, db.trips, db.media, async () => {
    const place = await ensurePlace(input);
    return patchPlace(place.id, patch);
  });
}

export async function saveCustomPlace(input: NewPlaceInput): Promise<UserPlace> {
  if (input.kind !== "custom") throw new Error("expected a custom place");
  return markPlace(input, { name: input.name.trim(), manualSaved: true });
}

export async function addVisit(input: NewVisitInput): Promise<Visit> {
  const db = getDb();
  const v = makeVisit(input);
  return db.transaction("rw", db.places, db.visits, async () => {
    if (!await db.places.get(v.placeId)) throw new Error("visit references an unknown place");
    await db.visits.add(v);
    return v;
  });
}

export async function addVisitForPlace(place: NewPlaceInput, visit: Omit<NewVisitInput, "placeId">): Promise<Visit> {
  const db = getDb();
  return db.transaction("rw", db.places, db.visits, async () => {
    const saved = await ensurePlace(place);
    return addVisit({ ...visit, placeId: saved.id });
  });
}

export async function updateVisit(id: string, patch: Partial<Omit<Visit, "id" | "placeId" | "createdAt">>): Promise<Visit> {
  const db = getDb();
  return db.transaction("rw", db.visits, async () => {
    const cur = await db.visits.get(id);
    if (!cur) throw new Error("visit not found");
    const next = makeVisit({ ...cur, ...patch }, cur.createdAt, cur.id);
    next.updatedAt = Date.now();
    await db.visits.put(next);
    return next;
  });
}

/** Deleting a visit never deletes the place unless it becomes completely empty (no state at all). */
export async function deleteVisit(id: string): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.visits, db.places, db.trips, db.media, async () => {
    const v = await db.visits.get(id);
    if (!v) return;
    await db.visits.delete(id);
    await db.media.where("visitId").equals(id).modify({ visitId: null });
    const place = await db.places.get(v.placeId);
    if (!place) return;
    const rest = await db.visits.where("placeId").equals(place.id).toArray();
    if (placeIsRemovable(place, rest) && !(await placeInTrip(place.id))) await db.places.delete(place.id);
  });
}

export interface NewMedia { meta: Omit<MediaMeta, "thumb">; thumb: Blob; full: Blob }

type MediaLinks = Pick<MediaMeta, "placeId" | "tripId" | "visitId">;

async function checkMediaLinks(links: Partial<MediaLinks>) {
  const db = getDb();
  if ((links.placeId && !await db.places.get(links.placeId))
    || (links.tripId && !await db.trips.get(links.tripId))
    || (links.visitId && !await db.visits.get(links.visitId))) throw new Error("photo references an unknown record");
}

export async function addMedia(m: NewMedia): Promise<MediaMeta> {
  const meta = mediaSchema.parse(m.meta);
  const db = getDb();
  await db.transaction("rw", db.media, db.mediaData, db.places, db.trips, db.visits, async () => {
    await checkMediaLinks(meta);
    await db.media.add({ ...meta, thumb: m.thumb });
    await db.mediaData.add({ id: meta.id, blob: m.full });
  });
  return { ...meta, thumb: m.thumb };
}
export const loadMedia = (): Promise<MediaMeta[]> => getDb().media.orderBy("createdAt").reverse().toArray();
export async function getMediaBlob(id: string): Promise<Blob | null> { return (await getDb().mediaData.get(id))?.blob ?? null; }
export async function deleteMedia(id: string): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.media, db.mediaData, db.places, db.visits, db.trips, async () => {
    const m = await db.media.get(id);
    await db.media.delete(id);
    await db.mediaData.delete(id);
    if (m?.placeId) {
      const place = await db.places.get(m.placeId);
      const vs = await db.visits.where("placeId").equals(m.placeId).toArray();
      if (place && placeIsRemovable(place, vs) && !(await placeInTrip(place.id))) await db.places.delete(place.id);
    }
  });
}
export async function patchMedia(id: string, patch: Partial<Pick<MediaMeta, "favorite" | "placeId" | "tripId" | "visitId" | "exifLat" | "exifLng">>): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.media, db.places, db.trips, db.visits, async () => {
    await checkMediaLinks(patch);
    const n = await db.media.update(id, patch);
    if (!n) throw new Error("media not found");
  });
}

export async function createVisitFromPhoto(id: string): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.media, db.places, db.visits, async () => {
    const photo = await db.media.get(id);
    if (!photo?.placeId || photo.takenAt === null) throw new Error("photo needs a place and a date");
    if (photo.visitId && await db.visits.get(photo.visitId)) return;
    const visit = await addVisit({ placeId: photo.placeId, start: dateParts(photo.takenAt) });
    await db.media.update(id, { visitId: visit.id });
  });
}
/** Associating (or dismissing) a suggestion wipes the private EXIF coordinates from the record. */
export async function assignMediaToPlace(id: string, placeInput: NewPlaceInput): Promise<UserPlace> {
  const db = getDb();
  return db.transaction("rw", db.places, db.media, db.trips, db.visits, async () => {
    const place = await ensurePlace(placeInput);
    await patchMedia(id, { placeId: place.id, exifLat: null, exifLng: null });
    return place;
  });
}

export async function loadStampStyles() {
  const row = await getDb().settings.get(PASSPORT_STYLES_SETTING);
  const parsed = passportStylesSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : {};
}

export async function saveStampStyle(iso2: string, style: StampStyle | null) {
  if (!/^[A-Z]{2}$/.test(iso2)) throw new Error("invalid stamp country");
  const db = getDb();
  return db.transaction("rw", db.settings, async () => {
    const styles = await loadStampStyles();
    if (style) styles[iso2] = stampStyleSchema.parse(style);
    else delete styles[iso2];
    await db.settings.put({ key: PASSPORT_STYLES_SETTING, value: styles });
    return styles;
  });
}

export async function exportBackup(opts: { photos?: boolean } = {}): Promise<string> {
  const base = { app: "terralog", schema: 1, exportedAt: new Date().toISOString() };
  const db = getDb();
  if (!opts.photos) {
    const [data, passportStyles] = await db.transaction("r", db.places, db.visits, db.trips, db.settings, () => Promise.all([loadAll(), loadStampStyles()]));
    return JSON.stringify({ ...base, ...data, passportStyles }, null, 2);
  }
  const { data, passportStyles, metas, blobs } = await db.transaction("r", [db.places, db.visits, db.trips, db.media, db.mediaData, db.settings], async () => {
    const [data, passportStyles, metas] = await Promise.all([loadAll(), loadStampStyles(), db.media.toArray()]);
    const blobs = await db.mediaData.bulkGet(metas.map((m) => m.id));
    return { data, passportStyles, metas, blobs };
  });
  const placeIds = new Set(data.places.map((p) => p.id));
  const tripIds = new Set(data.trips.map((t) => t.id));
  const visitIds = new Set(data.visits.map((v) => v.id));
  const media = [];
  for (const [i, m] of metas.entries()) {
    const full = blobs[i]?.blob;
    if (!full || !m.thumb) throw new Error("missing photo data");
    const { thumb, ...meta } = m;
    // Older versions could leave stale photo associations after an edit or delete.
    if (meta.placeId && !placeIds.has(meta.placeId)) meta.placeId = null;
    if (meta.tripId && !tripIds.has(meta.tripId)) meta.tripId = null;
    if (meta.visitId && !visitIds.has(meta.visitId)) meta.visitId = null;
    media.push({ meta, thumb: await blobToDataUrl(thumb), full: await blobToDataUrl(full) });
  }
  return JSON.stringify({ ...base, ...data, passportStyles, media }, null, 2);
}

const backupMediaSchema = z.object({
  meta: mediaSchema,
  thumb: z.string().refine(isImageDataUrl, "thumb is not an image"),
  full: z.string().refine(isImageDataUrl, "full is not an image"),
});
const backupSchema = z.object({
  app: z.literal("terralog"),
  schema: z.literal(1),
  places: z.array(userPlaceSchema),
  visits: z.array(visitSchema),
  trips: z.array(tripSchema).default([]),
  passportStyles: passportStylesSchema.optional(),
  /** present only in backups made with "include photos"; absent → local photos are kept (unlinked if their place is gone) */
  media: z.array(backupMediaSchema).optional(),
});

/**
 * Restore replaces local data atomically. It validates everything first (nothing is written if
 * any record is invalid) and rejects visits that reference unknown places.
 */
export type BackupErrorCode = "json" | "schema" | "orphanVisit" | "orphanTrip" | "orphanMedia" | "duplicates";
/** Carries a machine-readable code so the UI can show a localized message. */
export class BackupError extends Error {
  constructor(public code: BackupErrorCode, detail = "") { super(`${code}${detail ? `: ${detail}` : ""}`); this.name = "BackupError"; }
}

export async function restoreBackup(json: string): Promise<{ places: number; visits: number; trips: number; photos: number }> {
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { throw new BackupError("json"); }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) throw new BackupError("schema", parsed.error.issues[0]?.message);
  const { places, visits, trips, media, passportStyles } = parsed.data;
  const ids = new Set(places.map((p) => p.id));
  if (visits.some((v) => !ids.has(v.placeId))) throw new BackupError("orphanVisit");
  if (trips.some((t) => t.stops.some((st) => !ids.has(st.placeId)))) throw new BackupError("orphanTrip");
  const visitIds = new Set(visits.map((v) => v.id)), tripIds = new Set(trips.map((t) => t.id));
  if (ids.size !== places.length || visitIds.size !== visits.length || tripIds.size !== trips.length
    || new Set(places.map((p) => p.entityId)).size !== places.length) throw new BackupError("duplicates");
  if (media?.some((m) => (m.meta.placeId && !ids.has(m.meta.placeId)) || (m.meta.visitId && !visitIds.has(m.meta.visitId)) || (m.meta.tripId && !tripIds.has(m.meta.tripId)))) throw new BackupError("orphanMedia");
  if (media && new Set(media.map((m) => m.meta.id)).size !== media.length) throw new BackupError("duplicates");
  try { for (const visit of visits) assertDateOrder(visit.start, visit.end); } catch { throw new BackupError("schema"); }
  const restored = media?.map((m) => {
    try {
      return { meta: { ...m.meta, thumb: dataUrlToBlob(m.thumb) }, full: dataUrlToBlob(m.full) };
    } catch {
      throw new BackupError("schema");
    }
  });
  const db = getDb();
  await db.transaction("rw", [db.places, db.visits, db.trips, db.media, db.mediaData, db.settings], async () => {
    await db.places.clear();
    await db.visits.clear();
    await db.trips.clear();
    await db.trips.bulkAdd(trips);
    await db.places.bulkAdd(places);
    await db.visits.bulkAdd(visits);
    if (passportStyles) await db.settings.put({ key: PASSPORT_STYLES_SETTING, value: passportStyles });
    if (restored) {
      await db.media.clear();
      await db.mediaData.clear();
      await db.media.bulkAdd(restored.map((m) => m.meta));
      await db.mediaData.bulkAdd(restored.map((m) => ({ id: m.meta.id, blob: m.full })));
    } else {
      // keep local photos but never leave them pointing at records that no longer exist
      await db.media.toCollection().modify((m) => {
        if (m.placeId && !ids.has(m.placeId)) m.placeId = null;
        if (m.visitId && !visitIds.has(m.visitId)) m.visitId = null;
        if (m.tripId && !tripIds.has(m.tripId)) m.tripId = null;
      });
    }
  });
  return { places: places.length, visits: visits.length, trips: trips.length, photos: restored?.length ?? 0 };
}

/** Atomic bulk import: either every visit (and any missing place) is written, or nothing. */
export async function importVisits(items: Array<{ place: NewPlaceInput; visit: Omit<NewVisitInput, "placeId"> }>): Promise<{ places: number; visits: number }> {
  const db = getDb();
  return db.transaction("rw", db.places, db.visits, async () => {
    const seen = new Map<string, string>();
    let newPlaces = 0;
    for (const { place, visit } of items) {
      let id = seen.get(place.entityId);
      if (!id) {
        const existing = await db.places.where("entityId").equals(place.entityId).first();
        if (existing) id = existing.id;
        else { const p = makePlace(place); await db.places.add(p); id = p.id; newPlaces++; }
        seen.set(place.entityId, id);
      }
      await db.visits.add(makeVisit({ ...visit, placeId: id }));
    }
    return { places: newPlaces, visits: items.length };
  });
}
