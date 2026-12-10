# CHANGELOG
## Unreleased
- CSV import/export, GeoJSON export, GPX/KML trip export, trip expenses per currency.
- Phase 5: CSP + security headers, error/404 pages, installable PWA (manifest, icons, offline service worker), full axe contrast audit in both themes (semantic colour tokens, accent contrast fixes), production E2E suite.
- Phase 3: achievements, advanced analytics, heatmap layer, explainable recommendations; fixed wishlist lost-update race.
- Phases 0–2: architecture, core atlas, trips/routes, passport, galleries, wishlist.

## Audit & hardening pass
- Fixed: country polygons crossing the antimeridian (Russia, Fiji) drew bands across the map; geodata regenerated with a tested repair step.
- Fixed: restoring a backup could leave photos pointing at removed places; now unlinked safely. Backups can optionally include photos.
- Fixed: impossible dates (Feb 30) accepted; CSV "completed" visits dated in the future are stored as planned.
- Fixed: raw/English technical errors shown to users; unhandled errors now give a localized toast; error banner for storage failures.
- Added: first-run welcome card, language detection (en/es), last-backup and storage status, persistent-storage request, map hover names, places text filter, Esc closes panels, focus-trapped lightbox, coordinate search with decimal commas and hemispheres, locale-aware number/month formatting.
- Added: Vercel config, Open Graph image, robots.txt, metadata; service-worker cache cap; docs DATABASE, DESIGN_SYSTEM, GEOSPATIAL_ENGINE.
- Perf (Lighthouse, production build, Edge): mobile 85-93, desktop 97, a11y/SEO 100, best-practices 96, LCP 0.8 s.
- Added: SVG country flags (`country-flag-icons`) in search, places list and place panel; sonar-style ping on the selected place; white-ringed pins for your places. City dataset now also includes admin seats ≥30k (e.g. Venice): 5,292 cities. `examples/` holds an importable itinerary.
- Added: visited countries are painted with their flag stretched over their shape (canvas texture per landmass, mercator and globe); toggle "Banderas en países visitados" in Layers. Planned/wishlist stay plain colour.
- Added: red-drop style pins with the city name on the map (labels appear from zoom 3.2; pins colour follows the place state); "Build from my visits" creates a chronological trip from dated visits in a date range.
- Mobile UX: bottom sheet is compact (46%) by default, expands by tap/swipe on its handle and closes by swiping down; the map frames all your places on first load and via a new "show all my places" button; places selected from the sheet stay visible above it; pins scale with zoom.
- CSV import: rows with explicit lat/lng create places missing from the bundled city list (kind city/custom); invalid or half coordinates are rejected, never guessed.
