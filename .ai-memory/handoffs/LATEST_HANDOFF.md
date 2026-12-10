# Latest handoff — 2026-12-10 (Claude Code / Sonnet 5.5)
State: app feature-complete except Phase 4 (Supabase; needs owner's project/keys). Audit pass T-010 done and verified (tsc, eslint, 91 unit, 26 dev E2E, 3 prod E2E, pnpm build, Lighthouse).
Uncommitted: everything after commit 187a314 (origin/master). Commit/push only when the user asks.
Deploy: import repo in Vercel (vercel.json present; optional NEXT_PUBLIC_MAPTILER_KEY). See DEPLOY.md. Vercel install with pnpm 12 via corepack is unverified.
Not verified: Firefox/WebKit/real devices, MapTiler path, actual Vercel deploy.
Stop servers on 3100/3200 before Playwright (reuseExistingServer).
