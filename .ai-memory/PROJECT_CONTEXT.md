# TERRALOG — project context (index)
- Product: local-first personal world atlas (Next 16.5 App Router, React 19, TS strict, Tailwind 4, MapLibre 6, Dexie, Zustand, next-intl, Vitest). pnpm 12. [VERIFIED package.json]
- Layers: domain (pure) → application/repository → infrastructure/db → store → features. See ARCHITECTURE.md [VERIFIED].
- Rules (§10) implemented in `src/domain/rules/stats.ts` + tests [VERIFIED 37 tests].
- Data: `pnpm geodata` builds src/data/countries.json, public/data/{countries.geojson,cities.json}. MapLibre worker copied to public/vendor by predev/prebuild.
- Gotchas: `.maplibregl-map` forces position:relative (use h-full w-full, not absolute); Windows has no flag emoji (ISO badge used); create-next-app rejects uppercase dir names (scaffolded in subfolder).
- Not built: trips, routes, galleries, passport, wishlist engine, achievements, imports, Supabase, PWA, E2E, shadcn.
- Docs: README, ARCHITECTURE, DATA_SOURCES, ALGORITHMS, TESTING, ROADMAP, docs/adr.
