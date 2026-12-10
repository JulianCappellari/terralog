# TERRALOG project context

- Memory schema: 2.0
- Updated 2026-12-10 ART by Codex. Branch `master`, T-017 baseline `2f2eb33`; upstream `origin/master`. Use Git status and log to verify the checked-out and published revisions. Production runs at `https://terralog-beta.vercel.app`.
- Personal, local-first world atlas. Next 16.5.1, React 19, Tailwind 4, MapLibre 6, Dexie, Zustand, next-intl. Commands are in [README](../README.md) and [package.json](../package.json).
- The domain calculates geography, visits, trips and derived statistics. The [repository](../src/application/repository.ts) is responsible for transactional data operations and [the store](../src/store/atlas.ts) provides the client interface.
- Main workspaces include map/search, place detail, journal, places/wishlist, trips/expenses, photos, passport, statistics and settings. Data is stored in IndexedDB. The service worker caches the application and local reference data.
- Historical counts use completed visits and residences. Manual country marks and explicitly saved custom pins are independent of visits. The optional custom-pin flag is additive and needs no database migration.
- Data operations support CSV visit import/export, GeoJSON export, GPX/KML trip export and JSON backup/restore with optional photographs. The map, layouts, offline shell and local data are usable without a server account. MapTiler with a real key and cloud sync are outside the verified local scope.
- Recent work and validation in the [latest handoff](handoffs/LATEST_HANDOFF.md). See [DATABASE](../DATABASE.md), [DESIGN_SYSTEM](../DESIGN_SYSTEM.md) and [ARCHITECTURE](../ARCHITECTURE.md).
