# Active task
- Status: T-007 DONE. Remaining needs user input (Supabase, downloads)
- Task ID: T-002 · Prompt: "Sí, Phase 2" · Agent: Claude Code (Sonnet 5.5) · 2026-12-10
- Verified: lint, tsc, 49 vitest, 9 Playwright (Edge), build PASS; screenshot of 4-stop trip route reviewed.
- NOT_RUN: Firefox/WebKit, Lighthouse, iOS, axe contrast.
- Next: galleries (Exifr suggestions, blob storage in IndexedDB, compression), wishlist fields, KML/GPX import, then Phase 3.
- Gotchas: Dexie transactions must list every table touched (db.trips); search dropdown close-timer race fixed.
