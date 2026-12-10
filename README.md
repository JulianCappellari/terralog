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

## Features

- Explore the 2D map or globe, search for cities, countries and coordinates, and save custom pins.
- Log visits with partial dates, browse them in the journal, and organize saved places, favorites and wishlist destinations.
- Build trips from visits or ordered stops, preview estimated routes, and record expenses by currency.
- Browse photos, passport stamps, achievements and travel statistics. Switch between Spanish and English, light and dark themes.
- Import visits from CSV, export data to CSV or GeoJSON and routes to GPX or KML, and back up or restore the atlas with optional photos.
- Prepare the atlas for offline use from Settings and check the status there before disconnecting. The bundled map, search and local records are available after preparation. Sync across devices requires a separate backend implementation.

Docs: [ARCHITECTURE](ARCHITECTURE.md) · [DATA_SOURCES](DATA_SOURCES.md) · [ALGORITHMS](ALGORITHMS.md) · [TESTING](TESTING.md) · [ADRs](docs/adr).
