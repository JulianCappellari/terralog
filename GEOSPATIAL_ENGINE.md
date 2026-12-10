# GEOSPATIAL ENGINE

## Rendering
MapLibre GL (WebGL), 2D mercator or 3D globe (`setProjection`). Base style is **self-contained**: Natural Earth 50m country polygons bundled in `public/data/countries.geojson` (no key, works offline, no labels). Optional MapTiler styles when `NEXT_PUBLIC_MAPTILER_KEY` is set (code path present, **unverified**).
Layers: `ocean`, `countries-fill` (choropleth via feature-state on `promoteId: iso2`), `countries-line`, `ref-cities`, `heat`, `my-places`, `selected`, trip layers. Overlays are re-added on every `style.load` (theme switch). The MapLibre worker is served from `/vendor/maplibre` (copied by `prebuild`).

## Data pipeline (`pnpm geodata`)
`scripts/build-geodata.ts` → countries (mledoze, ODbL), polygons (world-atlas 50m), cities (all-the-cities/GeoNames CC BY 4.0, pop ≥100k, capitals, first-order admin seats ≥30k = 5,292). **Antimeridian repair** (`domain/geo/antimeridian.ts`): rings that bridged ±180° (Russia, Fiji) are unwrapped and clipped at ±180°, otherwise they render as world-spanning bands; pole-hugging Antarctica is left intact. Covered by a test that fails if any non-Antarctica ring jumps >180°.

## Algorithms (`domain/geo`, `domain/trips`)
Haversine distance; great-circle interpolation (slerp) with antimeridian splitting for routes; `pathAt` for playback along legs; nearest-neighbour + 2-opt for stop ordering (heuristic, first stop fixed); nearest/most-populous city for photo suggestions. Routes are **estimates** (always labelled), never real tracks.

## Search (`domain/search`)
Fuse.js over countries and cities with a weighted rank (text score, log population, capital/country boosts, user history, exact match). Coordinates accepted as `41.38, 2.17`, `41,38 2,17`, `34.6°S 58.4°W` (O/W = west). Diacritics and case ignored.

## Limits
No place labels on the offline base map (names appear on hover/click); no admin-region names (needs GeoNames admin1 file); no real routing/transport times.
