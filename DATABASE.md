# DATABASE

TERRALOG is local-first: the only database today is **IndexedDB via Dexie** in the user's browser (`src/infrastructure/db.ts`, database name `terralog`). There is no server database yet (see "Phase 4").

## Schema (additive versions; never edit a shipped version)
| Version | Tables (indexes) |
|---|---|
| 1 | `places` (`id, &entityId, kind, countryIso2, updatedAt`), `visits` (`id, placeId, status, updatedAt`), `settings` (`key`) |
| 2 | `trips` (`id, status, updatedAt`) |
| 3 | `media` (`id, placeId, tripId, visitId, takenAt, createdAt, favorite`), `mediaData` (`id`, holds the full-size Blob) |

All records are validated with Zod (`src/domain/types.ts`, `trips.ts`, `media.ts`) before being written.

## Entities
- **UserPlace** — canonical `entityId` (`country:<ISO2>`, `geonames:<id>`, `custom:<uuid>`), unique. Created lazily the first time the user acts on a place. Flags: `manualVisited`, `favorite`, `wishlist`, tags, notes, optional `wish` (priority, planning stage, budget + ISO currency, duration, season months, interests).
- **Visit** — `placeId`, `kind` (visit/residence/transit/planned), `status` (completed/planned/cancelled), partial dates (`{year, month?, day?}`, validated against the real calendar incl. leap years), rating 1–5, notes. Only `completed` visits of kind visit/residence count as history.
- **Trip** — ordered stops (`placeId`, transport, optional dates), status, `expenses[]` (amount, ISO currency, category). Routes between stops are *estimated* (great-circle), never stored.
- **Media** — metadata + 360px thumbnail (in `media`), full image (in `mediaData`). EXIF is stripped on import; a GPS-derived suggestion (`exifLat/Lng`) is private and wiped on confirm/dismiss.
- **Settings** — key/value: locale, theme, units, criterion, layers, camera, recents, `lastBackupAt`, `welcomeDismissed`.

## Derived, never stored
Countries, continents, cities, capitals, visit counts, achievements, analytics, recommendations and the map colouring are recomputed from places + visits (`domain/rules/stats.ts`), so editing or deleting a visit can never leave stale totals.

## Integrity rules (enforced in `application/repository.ts`)
- Every transaction lists every table it touches.
- Deleting a visit never deletes a place that still has user state (manual mark, favorite, wishlist, notes), photos or a trip stop.
- `saveTrip` rejects stops pointing at unknown places.
- Backup restore is atomic: validated first (schema, no orphan visits/trips/media, no duplicate entities), then replaces everything in one transaction. Without photos in the file, local photos are kept but unlinked from places that no longer exist.
- CSV import is atomic (`importVisits`).

## Backup format (`schema: 1`)
`{ app: "terralog", schema: 1, exportedAt, places, visits, trips, media? }`. `media` (optional, "include photos") carries `{ meta, thumb, full }` with images as `data:image/(jpeg|png|webp|gif);base64,…`; anything else is rejected.

## Phase 4 (not implemented)
Sync with Supabase would need: a project + keys from the owner, Postgres tables mirroring the entities above (`user_id uuid references auth.users` on each), **Row Level Security** policies `using (user_id = auth.uid())` for select/insert/update/delete, a private Storage bucket with per-user path policies for photos, and a conflict strategy (last-writer-wins per record via `updatedAt`, tombstones for deletions). None of this exists in code; the app works fully without it.
