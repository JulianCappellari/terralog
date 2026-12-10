# Project state

Updated 2026-12-10 ART by Codex using the working tree based on `c0082a4`.

| Surface | Status | Evidence |
| --- | --- | --- |
| 2D map and globe, search, detail layouts and custom pins | DONE | Map and workspace sources, Edge browser tests, mobile and tablet captures |
| Visits, journal, places, wishlist, trips, expenses, photos, passport and statistics | DONE | Feature modules, Vitest and Edge browser suites |
| CSV exchange, GeoJSON/GPX/KML export and JSON backup/restore | DONE | `src/domain/exchange`, `src/application/repository.ts`, unit and E2E |
| PWA offline shell | DONE | `public/sw.js`, first-load preparation, offline use and cache repair in WebKit and Edge |
| Cross-device sync and accounts | PLANNED | Optional future backend described in DATABASE.md |
| Vercel deployment, MapTiler key path, physical mobile devices and Firefox | NOT_RUN | Local Edge and production WebKit with iPhone 15 emulation are verified |

See the [T-012 session](sessions/2026-12/20261210-T-012.md) and [T-011 session](sessions/2026-12/20261210-T-011.md) for exact checks and limitations.
