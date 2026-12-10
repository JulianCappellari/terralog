# TERRALOG project context

- Memory schema: 2.0
- Updated 2026-12-10 ART by Codex. Branch `master`, baseline `c0082a4`. Publication target for T-011 and T-012 is `origin/master`. Use Git status and log to verify the checked-out and published revisions.
- Personal, local-first world atlas. Next 16.5.1, React 19, Tailwind 4, MapLibre 6, Dexie, Zustand, next-intl. Commands are in [README](../README.md) and [package.json](../package.json).
- The domain calculates geography, visits, trips and derived statistics. The [repository](../src/application/repository.ts) is responsible for transactional data operations and [the store](../src/store/atlas.ts) provides the client interface.
- Main workspaces include map/search, place detail, journal, places/wishlist, trips/expenses, photos, passport, statistics and settings. Data is stored in IndexedDB. The service worker caches the application and local reference data.
- Historical counts use completed visits and residences. Manual country marks and explicitly saved custom pins are independent of visits. The optional custom-pin flag is additive and needs no database migration.
- Data operations support CSV visit import/export, GeoJSON export, GPX/KML trip export and JSON backup/restore with optional photographs. The map, layouts, offline shell and local data are usable without a server account. MapTiler with a real key and cloud sync are outside the verified local scope.
- Latest work and validation in [T-012 session](sessions/2026-12/20261210-T-012.md) and [T-011 session](sessions/2026-12/20261210-T-011.md) and [handoff](handoffs/LATEST_HANDOFF.md). See [DATABASE](../DATABASE.md), [DESIGN_SYSTEM](../DESIGN_SYSTEM.md) and [ARCHITECTURE](../ARCHITECTURE.md).
