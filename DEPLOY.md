# DEPLOY (Vercel)

TERRALOG is fully static/client-side (no server code, no API routes), so Vercel needs no special configuration.

1. Import the repo in Vercel. Framework: Next.js (auto). Package manager is taken from `packageManager` (pnpm). Build: `pnpm build` (its `prebuild` copies the MapLibre worker into `public/vendor`, which is git-ignored on purpose).
2. Reference data (`public/data/*`) is committed; `pnpm geodata` is only needed to regenerate it.
3. Optional env var: `NEXT_PUBLIC_MAPTILER_KEY` (Production/Preview). It is public by design: **restrict it by allowed domain in MapTiler** (your `*.vercel.app` and custom domain). Without it the app uses the bundled offline base map. The MapTiler path is UNVERIFIED.
4. Headers (CSP, nosniff, etc.) and `sw.js` cache rules come from `next.config.ts` and work on Vercel as-is. If you add another external origin (e.g. Supabase in Phase 4) add it to `connect-src`.
5. After deploy, check: `/manifest.webmanifest`, install prompt, DevTools → Application → Service Workers, and the browser console for CSP violations. Bump `VERSION` in `public/sw.js` when you change cached reference data.
6. Data lives per browser/origin (IndexedDB): changing the domain means a fresh, empty atlas — use Settings → export/import JSON to move it. Photos are not in the backup.
