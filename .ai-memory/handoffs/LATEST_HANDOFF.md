# Latest handoff — 2026-12-10 (Claude Code / Sonnet 5.5)
Done: scaffold + Phase 0 docs/ADRs; domain/rules/geodesy/search; Dexie persistence + backup/restore; map (2D/globe), search, place panel + visit form, stats, places list, settings, ES/EN, dark/light, mobile shell.
Verified: `pnpm lint`, `pnpm typecheck`, `pnpm test` (37), `pnpm build`; manual browser checks (see ACTIVE_TASK).
Not done / unverified: see ROADMAP; no git commit made (repo has create-next-app initial commit only, working tree dirty).
Resume: read README/ARCHITECTURE, run `pnpm dev`, continue Phase 2 starting with trips + `greatCircle` route layer (geodesy already tested).
Update 2026-12-10: added Playwright E2E (pnpm e2e, 7 PASS on Edge). Admin regions deferred (no admin1 names offline).
Update T-002: trips (DB v2), routes layer, playback, NN+2-opt, passport SVG export; backup includes trips. See ACTIVE_TASK.
Update T-003: galleries (Dexie v3, Exifr, canvas re-encode strips EXIF, suggestions confirm-only, lightbox). Photos excluded from JSON backup.
Update T-004: wishlist module done; Phase 2 closed.
Update T-005: Phase 3 complete (see ALGORITHMS.md). No commit made.
Update T-006: Phase 5 complete; see SECURITY.md, PERFORMANCE.md. No commit.
Update T-007: import/export + expenses done; no commit.
