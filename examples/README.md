# Examples
`itinerario-europa-2025-2026.csv`: a real trip (Madrid, Barcelona, Amsterdam, London, Paris, Berlin, Prague, Budapest, Milan, Venice, Rome, Madrid; 13 Dec 2025 – 13 Jan 2026). Import it from Settings → Importar visitas (CSV). It is not served by the app, so it never ships to visitors.

`mi-atlas.json` (local only, git-ignored because it is personal): a full backup with the itinerary, the trip "Europa 2025-26" and Córdoba (Argentina) as current residence. Restore it from Settings → Restaurar respaldo. Warning: restoring replaces the data currently in that browser.

`mi-atlas.csv` (also git-ignored): the source of `mi-atlas.json` — itinerary, past holidays (undated, add dates later in each place), Córdoba, and the planned USA 2027 visits. CSV columns `kind,lat,lng` let you add a place that is not in the bundled city list (both coordinates required; they are never guessed).
