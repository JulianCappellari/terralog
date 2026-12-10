# PERFORMANCE

## Measured (Lighthouse 13, production build served locally, system Edge headless, software WebGL)
Measured 2026-12-10 against `next start` on localhost. Local numbers: not a substitute for field data (no CDN, no real network). Software rendering (SwiftShader) inflates map/JS cost.

| Profile | Performance | Accessibility | Best practices | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| Desktop (1 run) | 100 | 100 | 96 | 100 | 0.2 s | 0.2 s | 0 ms | 0 |
| Mobile (3 runs, default throttling) | 88 / 90 / 92 | 100 | 96 | 100 | 0.8 s | 0.8 s | 330–480 ms | 0 |

- Mobile weak point: Total Blocking Time (≈330–480 ms) and Time to Interactive (≈6.7 s under 4× CPU throttling). Dominant cost is MapLibre (largest chunk ≈292 KB, needed for the map). Lighthouse reports ≈270–310 KiB unused JS on first load.
- Lazy-loading of the non-default panels (stats, places, settings, trips, passport, gallery) was added; the effect on mobile TBT is within run-to-run noise (baseline single run 89 / 440 ms vs median 90 / 390 ms), so no improvement is claimed.
- Best-practices 96: Lighthouse flags `valid-source-maps` and a CSP inspector issue (`unsafe-inline`, required by Next's bootstrap; nonces would be the fix).
- Reproduce: build, `pnpm start --port 3200`, launch Edge with `--headless=new --remote-debugging-port=9333 --user-data-dir=<dir outside the repo>` and run `npx lighthouse http://localhost:3200 --port=9333`. Keep Edge profiles and reports outside Tailwind's scan path (`lighthouse-reports/` is git-ignored): a profile inside the repo crashed the Tailwind loader.

## Design
- Heavy data is lazy: `cities.json` (5,292 cities) is fetched on demand and cached by the service worker; MapLibre worker is served from `/vendor`.
- Derived stats are computed in `useMemo`; map sources updated with `setData` only when inputs change.
- PWA: hashed assets cache-first, reference data stale-while-revalidate, navigations network-first with offline shell (verified offline in E2E).

## Not measured
Real-device performance, field Web Vitals, bundle-size budget in CI, globe-mode frame rate.

## Mobile workspace refresh

On 2026-12-10, one Lighthouse 13.7 mobile run scored 88 for performance, 100 for accessibility, 96 for best practices and 100 for SEO. LCP was 0.8 s, TBT 440 ms and CLS 0. The local production build ran on Edge with software WebGL. The single run is within the previous mobile range and describes lab conditions.
