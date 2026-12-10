# ADR 0002 — Self-contained base map, optional MapTiler
Status: accepted. Natural Earth polygons form the default style (no key, no tile licensing). MapTiler styles are enabled only when `NEXT_PUBLIC_MAPTILER_KEY` is set. Trade-off: no text labels offline (needs a glyph server). MapLibre 6 worker is served from `/public/vendor` (ADR note: Turbopack does not rewrite the worker URL).
