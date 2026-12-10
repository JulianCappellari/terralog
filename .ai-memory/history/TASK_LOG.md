# Task Log

| Task ID | Date | Agent | Prompt IDs | Status | Changed paths | Validation | Session |
|---|---|---|---|---|---|---|---|
- T-001 (2026-12-10) PARTIAL: Phase 0 + most of Phase 1. Changed: whole repo (new). Tests: vitest 37 PASS, lint/tsc/build PASS, E2E NOT_RUN.
- T-002 PARTIAL: Phase 2 trips+passport. Tests: 49 unit, 9 E2E PASS.
T-003: galleries done (55 unit, 10 E2E PASS). Next: wishlist fields, GPX/KML, Phase 3.
T-004: wishlist (UserPlace.wish optional, no Dexie bump; budgets per currency; view inside Lugares > Quiero ir). 60 unit + 11 E2E PASS. Phase 2 closed. Next: Phase 3 (recommendations, achievements, heatmaps, advanced stats).
T-005: Phase 3 done: achievements, analytics, heatmap, recommendations. 72 unit + 13 E2E PASS. Next: Phase 4 (Supabase, auth, RLS, sync) needs user credentials/project; or Phase 5 polish (PWA, perf, a11y contrast, Firefox/WebKit).
Fix T-005: WishEditor lost-update race (blur→blur) fixed with local authoritative copy + serial queue; found by full E2E run.
T-006: Phase 5 done (CSP, PWA, contrast). 72 unit, 15 E2E, 2 prod E2E PASS. Lighthouse NOT_RUN. Next: Phase 4 (needs Supabase project) or Lighthouse w/ approval.
Deploy target: Vercel (DEPLOY.md added; .env.example un-ignored).
T-007: import/export (CSV/GeoJSON/GPX/KML) + trip expenses. 83 unit, 17 E2E, 2 prod E2E, build PASS. Remaining: Phase 4 (needs Supabase), photo backup, admin regions (needs download approval), Lighthouse, shadcn/Vaul.
T-008: Lighthouse measured (desktop 100; mobile median 90, TBT ~390ms). Lazy panels added. lighthouse added as devDependency. Incident: Edge profile inside repo crashed Tailwind loader (4GB alloc) -> gitignored, profiles outside repo.
