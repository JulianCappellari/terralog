# Roadmap
- [x] Phase 0 — architecture, data pipeline, ADRs
- [x] Phase 1 — Core Atlas, covered by E2E (Edge). Not adopted by design: shadcn/ui, Vaul, resizable panels (see DESIGN_SYSTEM.md). Open: admin-region names (needs GeoNames admin1 file + approval), Firefox/WebKit E2E
- [x] Phase 2 — trips, passport, photo galleries, wishlist, GPX/KML export, CSV/GeoJSON import/export, trip expenses per currency, photo-inclusive backup
- [~] Phase 3 — DONE: declarative achievements, advanced stats (rankings, seasons by hemisphere, month calendar, cumulative countries, avg duration, transport, year comparison), heatmap layer, explainable deterministic recommendations, NN+2-opt itinerary ordering. OPEN: stats by distance (recorded vs estimated split), heatmap tuning on globe, configurable weights UI
- [ ] Phase 4 — Supabase (RLS), sync, storage: NOT started. Needs a Supabase project + keys from the owner; the plan and RLS model are in DATABASE.md. The app is complete and usable without it.
- [x] Phase 5 — CSP/headers, error pages, installable offline PWA, axe contrast both themes, prod E2E, Lighthouse measured (see PERFORMANCE.md), Vercel config (DEPLOY.md), pnpm audit clean. Open: Firefox/WebKit/real-device testing
