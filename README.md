# TERRALOG — Personal World Atlas

Local-first atlas of the places you know. Search a city or country, log independent visits (with partial dates),
see derived stats and a choropleth map (2D or 3D globe). Data lives in IndexedDB on your device.

## Run

```powershell
pnpm install
pnpm geodata   # optional: regenerates the bundled reference data (already committed in src/data + public/data)
pnpm dev       # http://localhost:3000
pnpm lint; pnpm typecheck; pnpm test; pnpm build
```

Requires Node 20+ and pnpm. No API keys are needed. `NEXT_PUBLIC_MAPTILER_KEY` (see `.env.example`) optionally
switches the base map to MapTiler styles (**code path not yet verified with a real key**).

## Status (Phase 1 – Core Atlas, partial)
Implemented and verified: layout (desktop sidebar + side panel, mobile bottom nav + sheet), 2D map and 3D globe,
country polygons coloured by derived state, reference cities (pop ≥ 100k + capitals), fuzzy accent-insensitive search
(+ coordinates), places/visits CRUD with partial dates, rules engine, stats + configurable country criterion,
accessible list view, ES/EN, dark/light, JSON backup/restore, camera restoration.

Not yet built (see [ROADMAP.md](ROADMAP.md)): trips/routes/timeline, galleries (EXIF), passport, wishlist
recommendations, achievements, import (CSV/GeoJSON/KML/GPX), Supabase sync, PWA, Playwright E2E, shadcn/ui adoption.

Docs: [ARCHITECTURE](ARCHITECTURE.md) · [DATA_SOURCES](DATA_SOURCES.md) · [ALGORITHMS](ALGORITHMS.md) · [TESTING](TESTING.md) · [ADRs](docs/adr).
