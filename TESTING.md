# Testing

- `pnpm test` — Vitest (jsdom + fake-indexeddb): geodesy, rules engine, search, repository/persistence/backup (83 tests).
- `pnpm e2e` — Playwright on system **Microsoft Edge** (Chromium), 17 tests (incl. axe contrast, CSV import, expenses): trips (stops, estimated distance, playback, persistence) and passport, plus visit → derived country/stats, persistence across reload,
  deleting visits recomputes, future visit excluded from history, manual country, backup export, language/theme, axe (serious/critical, colour-contrast rule disabled), mobile nav.

**Not run**: Firefox and WebKit (need browser downloads), real iOS, Lighthouse/Web Vitals, axe colour-contrast audit.
- `pnpm e2e:prod`: production-build suite (headers/CSP, PWA offline), 2 tests PASS.
