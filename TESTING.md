# Testing

- `pnpm test` — Vitest (jsdom + fake-indexeddb): geodesy, rules engine, search, repository/persistence/backup (98 tests).
- `pnpm e2e` — Playwright on system **Microsoft Edge** (Chromium), 31 tests (incl. CSV explicit coordinates, phone bottom sheet, city pins, trip from visits, flag fill, axe contrast both themes, CSV import, expenses, photo backup, onboarding, lightbox focus trap, map hover, coordinate search): trips (stops, estimated distance, playback, persistence) and passport, plus visit → derived country/stats, persistence across reload,
  deleting visits recomputes, future visit excluded from history, manual country, backup export, language/theme, axe (serious/critical, colour-contrast rule disabled), mobile nav.

**Not run**: Firefox and WebKit (need browser downloads), real iOS, real iOS/Android devices.
- `pnpm e2e:prod`: production-build suite (headers/CSP, PWA offline), 3 tests PASS (headers/CSP, PWA offline, SEO endpoints + antimeridian-clean geodata).
