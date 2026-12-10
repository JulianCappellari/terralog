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
T-009: full verification PASS; fixed offline panels regression (shared LOADERS preload); committed 187a314 and pushed master to origin (JulianCappellari/terralog).
T-010: audit pass DONE (uncommitted after 187a314). Antimeridian geodata fix, backup-with-photos + orphan-photo fix, calendar validation, onboarding, error i18n (notifyError), lightbox focus trap, coordinate parsing, CSV future->planned, Vercel config/OG/robots, SW cache cap, new docs. Welcome card delayed 2.5s (was LCP regression 6.5s -> 0.8s). Verified: tsc, eslint, 91 unit, 26 dev E2E, 3 prod E2E PASS; Lighthouse mobile 85-93, desktop 97. NOT_RUN: Firefox/WebKit/real devices, real Vercel deploy. Phase 4 needs Supabase project.

| T-011 | 2026-12-10 ART | Codex | P-20261210-002 | DONE | Mobile shell, features, domain/repository, exchange, service worker, docs/tests | 107 unit, 34 browser, 3 production, build, typecheck, lint, geodata and pnpm audit PASS | [Session](../sessions/2026-12/20261210-T-011.md) |

| T-012 | 2026-12-10 ART | Codex | P-20261210-003 | PARTIAL, physical iOS pending | Mobile viewport and sheet, offline controls and service worker, WebKit coverage | 107 unit, 34 Edge, 3 Edge production, 3 WebKit iPhone, lint/typecheck/build PASS | [Session](../sessions/2026-12/20261210-T-012.md) |

| T-014 | 2026-12-10 ART | Codex | P-20261210-005 | DONE | Map status control, domain projection, store persistence, tests and docs | 110 unit, 35 Edge first pass and 4 mobile final, 3 WebKit iPhone, 3 Edge production, build/lint/typecheck PASS | [Session](../sessions/2026-12/20261210-T-014.md) |

| T-015 | 2026-12-10 ART | Codex | P-20261210-006 | DONE | Mobile gesture and panel behavior, pins and GPS, passport editor and backup, brand, SEO, tests and docs | 112 unit, 37 Edge, 3 Edge production, 3 WebKit iPhone, build/lint/typecheck PASS | [Session](../sessions/2026-12/20261210-T-015.md) |

| T-016 | 2026-12-10 ART | Codex | P-20261210-007 | Release prepared | Verified T-014 and T-015 changes plus project memory | Prior local suites passed; publication evidence is the remote Git ref | [Session](../sessions/2026-12/20261210-T-016.md) |

| T-017 | 2026-12-10 ART | Codex | P-20261210-008 | DONE, physical iPhone pending | Installed iOS viewport, update behavior, dense map pins and tests | 112 unit, 38 Edge, 3 Edge production, 4 WebKit iPhone profile; build, lint and typecheck PASS | [Session](../sessions/2026-12/20261210-T-017.md) |

| T-018 | 2026-12-10 ART | Codex | P-20261210-009 | DONE, physical iPhone pending | Trip creation and detail, shared workspaces, search, place sheet, gallery, settings and tests | 112 unit, 38 Edge, 3 Edge production, 6 WebKit iPhone profile; build, lint and typecheck PASS | [Session](../sessions/2026-12/20261210-T-018.md) |
