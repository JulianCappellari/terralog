import { beforeEach, describe, expect, it } from "vitest";
import { TerralogDB, __setDbForTests, getDb } from "@/infrastructure/db";
import { addVisit, addVisitForPlace, deleteVisit, ensurePlace, loadAll, patchPlace, updateVisit, exportBackup } from "./repository";

const bcn = { entityId: "geonames:3128760", kind: "city" as const, name: "Barcelona", countryIso2: "ES", lat: 41.38, lng: 2.17 };

beforeEach(async () => {
  const db = new TerralogDB(`t-${crypto.randomUUID()}`);
  __setDbForTests(db);
  await db.open();
});

describe("repository", () => {
  it("backs up and restores per-country stamp edits and keeps them when importing a legacy backup", async () => {
    const { saveStampStyle, loadStampStyles, restoreBackup } = await import("./repository");
    const customized = { ink: "brick", shape: "octagon", motif: "pin", caption: "Costa" } as const;
    await saveStampStyle("ES", customized);
    const saved = await exportBackup();
    await saveStampStyle("ES", null);
    await restoreBackup(saved);
    expect(await loadStampStyles()).toEqual({ ES: customized });
    await restoreBackup(JSON.stringify({ app: "terralog", schema: 1, places: [], visits: [] }));
    expect(await loadStampStyles()).toEqual({ ES: customized });
  });
  it("ensurePlace is idempotent per canonical entity", async () => {
    const [a, b] = await Promise.all([ensurePlace(bcn), ensurePlace(bcn)]);
    expect(a.id).toBe(b.id);
    expect((await loadAll()).places).toHaveLength(1);
  });
  it("deleting one of several visits keeps the place; deleting the last removes an empty place", async () => {
    const p = await ensurePlace(bcn);
    const v1 = await addVisit({ placeId: p.id });
    const v2 = await addVisit({ placeId: p.id });
    await deleteVisit(v1.id);
    expect((await loadAll()).places).toHaveLength(1);
    await deleteVisit(v2.id);
    expect((await loadAll()).places).toHaveLength(0);
  });
  it("a favorite place survives losing its last visit", async () => {
    const p = await ensurePlace(bcn);
    await patchPlace(p.id, { favorite: true });
    const v = await addVisit({ placeId: p.id });
    await deleteVisit(v.id);
    expect((await loadAll()).places).toHaveLength(1);
  });
  it("persists across reopen and updates validate", async () => {
    const p = await ensurePlace(bcn);
    const v = await addVisit({ placeId: p.id, start: { year: 2020, month: 3 } });
    await expect(updateVisit(v.id, { end: { year: 2019 } })).rejects.toThrow();
    const u = await updateVisit(v.id, { rating: 5 });
    expect(u.rating).toBe(5);
    const db = getDb();
    db.close();
    await db.open();
    expect((await loadAll()).visits[0].rating).toBe(5);
  });
  it("exports a backup", async () => {
    await ensurePlace(bcn);
    const j = JSON.parse(await exportBackup());
    expect(j.app).toBe("terralog");
    expect(j.places).toHaveLength(1);
  });
  it("leaves no orphan place when its first visit is invalid", async () => {
    await expect(addVisitForPlace(bcn, { start: { year: 2021 }, end: { year: 2020 } })).rejects.toThrow();
    expect(await loadAll()).toEqual({ places: [], visits: [], trips: [] });
    await expect(addVisit({ placeId: crypto.randomUUID() })).rejects.toThrow("unknown place");
    await addVisitForPlace(bcn, { start: { year: 2021 } });
    expect((await loadAll()).visits).toHaveLength(1);
  });
  it("keeps an explicitly saved custom place after removing its last visit", async () => {
    const { saveCustomPlace } = await import("./repository");
    const place = await saveCustomPlace({ ...bcn, kind: "custom", entityId: "custom:lookout", name: " Mirador " });
    const visit = await addVisit({ placeId: place.id });
    await deleteVisit(visit.id);
    expect((await loadAll()).places).toMatchObject([{ id: place.id, name: "Mirador", manualSaved: true }]);
  });
});

describe("restore", () => {
  it("round-trips a backup and rejects invalid ones without touching data", async () => {
    const { restoreBackup } = await import("./repository");
    const p = await ensurePlace(bcn);
    await addVisit({ placeId: p.id });
    const json = await exportBackup();
    const db = getDb();
    await db.places.clear(); await db.visits.clear();
    expect(await restoreBackup(json)).toEqual({ places: 1, visits: 1, trips: 0, photos: 0 });
    await expect(restoreBackup("{nope")).rejects.toThrow();
    await expect(restoreBackup(JSON.stringify({ app: "terralog", schema: 1, places: [], visits: [{}] }))).rejects.toThrow();
    expect((await loadAll()).places).toHaveLength(1);
  });
});

describe("trips", () => {
  it("serializes immediate edits so a status change does not undo a rename", async () => {
    const { saveTrip, updateTrip } = await import("./repository");
    const { makeTrip } = await import("@/domain/trips/trips");
    const trip = await saveTrip(makeTrip("Spain"));
    await Promise.all([
      updateTrip(trip.id, (current) => ({ ...current, name: "Catalonia" })),
      updateTrip(trip.id, (current) => ({ ...current, status: "finished" })),
    ]);
    expect((await loadAll()).trips).toMatchObject([{ id: trip.id, name: "Catalonia", status: "finished" }]);
  });
  it("saves, rejects unknown places, keeps places used by trips, round-trips in backup", async () => {
    const { saveTrip, restoreBackup } = await import("./repository");
    const { makeTrip, makeStop } = await import("@/domain/trips/trips");
    const p = await ensurePlace(bcn);
    const t = makeTrip("Spain"); t.stops = [makeStop(p.id)];
    await saveTrip(t);
    const bad = makeTrip("Bad"); bad.stops = [makeStop(crypto.randomUUID())];
    await expect(saveTrip(bad)).rejects.toThrow();
    const v = await addVisit({ placeId: p.id });
    await deleteVisit(v.id);
    expect((await loadAll()).places).toHaveLength(1); // still referenced by the trip
    const json = await exportBackup();
    await getDb().trips.clear();
    expect((await restoreBackup(json)).trips).toBe(1);
  });
});

describe("media", () => {
  const meta = () => ({ id: crypto.randomUUID(), placeId: null, tripId: null, visitId: null, name: "a.jpg", mime: "image/jpeg", width: 10, height: 10, size: 3, takenAt: null, favorite: false, exifLat: 41.4, exifLng: 2.17, createdAt: Date.now() });
  it("stores, assigns (wiping private EXIF), keeps place while referenced, cleans up on delete", async () => {
    const { addMedia, assignMediaToPlace, deleteMedia, loadMedia, getMediaBlob } = await import("./repository");
    const m = await addMedia({ meta: meta(), thumb: new Blob(["t"]), full: new Blob(["abc"]) });
    expect(await getMediaBlob(m.id)).not.toBeNull(); // jsdom+fake-indexeddb do not preserve Blob internals; real Blob I/O is covered by E2E
    const p = await assignMediaToPlace(m.id, bcn);
    const [stored] = await loadMedia();
    expect(stored.placeId).toBe(p.id);
    expect(stored.exifLat).toBeNull();
    expect(stored.exifLng).toBeNull();
    const v = await addVisit({ placeId: p.id });
    await deleteVisit(v.id);
    expect((await loadMedia())).toHaveLength(1);
    expect((await loadAll()).places).toHaveLength(1); // kept: a photo references it
    await deleteMedia(m.id);
    expect(await getMediaBlob(m.id)).toBeNull();
    expect((await loadAll()).places).toHaveLength(0);
  });
  it("restoring a backup without photos keeps local photos but unlinks ones whose place no longer exists", async () => {
    const { addMedia, assignMediaToPlace, loadMedia, restoreBackup } = await import("./repository");
    const m = await addMedia({ meta: meta(), thumb: new Blob(["t"]), full: new Blob(["abc"]) });
    await assignMediaToPlace(m.id, bcn);
    const emptyBackup = JSON.stringify({ app: "terralog", schema: 1, places: [], visits: [], trips: [] });
    await restoreBackup(emptyBackup);
    const [stored] = await loadMedia();
    expect(stored.id).toBe(m.id); // photo survives
    expect(stored.placeId).toBeNull(); // but no longer points at a deleted place
  });
  it("backup rejects media linked to unknown records and non-image payloads", async () => {
    const { restoreBackup, BackupError } = await import("./repository");
    const base = { app: "terralog", schema: 1, places: [], visits: [], trips: [] };
    const png = "data:image/png;base64,iVBORw0KGgo=";
    const orphan = { ...meta(), placeId: crypto.randomUUID() };
    await expect(restoreBackup(JSON.stringify({ ...base, media: [{ meta: orphan, thumb: png, full: png }] }))).rejects.toMatchObject({ code: "orphanMedia" });
    await expect(restoreBackup(JSON.stringify({ ...base, media: [{ meta: meta(), thumb: "data:text/html;base64,PHNjcmlwdD4=", full: png }] }))).rejects.toBeInstanceOf(BackupError);
  });
  it("rejects invalid metadata", async () => {
    const { addMedia } = await import("./repository");
    await expect(addMedia({ meta: { ...meta(), exifLat: 123 }, thumb: new Blob(), full: new Blob() })).rejects.toThrow();
  });
  it("keeps photos and clears links when their visit or trip is deleted", async () => {
    const { addMedia, deleteTrip, loadMedia, saveTrip } = await import("./repository");
    const { makeTrip } = await import("@/domain/trips/trips");
    const p = await ensurePlace(bcn);
    const v = await addVisit({ placeId: p.id });
    const t = await saveTrip(makeTrip("Spain"));
    const photo = await addMedia({ meta: { ...meta(), placeId: p.id, visitId: v.id, tripId: t.id }, thumb: new Blob(), full: new Blob() });
    await Promise.all([deleteVisit(v.id), deleteTrip(t.id)]);
    expect(await loadMedia()).toMatchObject([{ id: photo.id, placeId: p.id, visitId: null, tripId: null }]);
  });
  it("creates just one visit when a photo is submitted twice", async () => {
    const { addMedia, createVisitFromPhoto, loadMedia } = await import("./repository");
    const place = await ensurePlace(bcn);
    const photo = await addMedia({ meta: { ...meta(), placeId: place.id, takenAt: new Date(2021, 3, 15, 12).getTime() }, thumb: new Blob(), full: new Blob() });
    await Promise.all([createVisitFromPhoto(photo.id), createVisitFromPhoto(photo.id)]);
    const { visits } = await loadAll();
    expect(visits).toMatchObject([{ placeId: place.id, start: { year: 2021, month: 4, day: 15 } }]);
    expect((await loadMedia())[0].visitId).toBe(visits[0].id);
  });
});
