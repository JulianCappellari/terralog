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
On a custom production domain, set `NEXT_PUBLIC_SITE_URL` to the public origin for canonical links, the sitemap, and sharing cards. On Vercel, the production hostname is used by default.

## Features

- Explore the 2D map or globe, filter places by visited, planned, wishlist and other statuses, search for locations, and save custom pins. Use **Mi ubicación** to center on your current location.
- Log a visit for today or enter a partial date, browse visits in the journal, and organize saved places, favorites and wishlist destinations.
- Build trips from visits or ordered stops, preview estimated routes, and record expenses by currency.
- Browse photos, achievements and travel statistics. Customize each country’s passport stamp and export your passport as SVG. Switch between Spanish and English, light and dark themes.
- Import visits from CSV, export data to CSV or GeoJSON and routes to GPX or KML, and back up or restore the atlas with optional photos.
- Prepare the atlas for offline use from Settings and check the status there before disconnecting. The bundled map, search and local records are available after preparation. Sync across devices requires a separate backend implementation.

Docs: [ARCHITECTURE](ARCHITECTURE.md) · [DATA_SOURCES](DATA_SOURCES.md) · [ALGORITHMS](ALGORITHMS.md) · [TESTING](TESTING.md) · [ADRs](docs/adr).
