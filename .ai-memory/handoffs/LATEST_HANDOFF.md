# Latest handoff

- Updated 2026-12-10 ART by Codex. T-014 and T-015 are complete and included in the T-016 publication requested by P-20261210-007. See the [release record](../sessions/2026-12/20261210-T-016.md) for scope and verify the current revision against `origin/master`.
- Place, trips and passport panels scroll natively on touch. The keyboard focus handler repositions fields when focus or viewport size changes. [MapView](../../src/features/map/MapView.tsx) caps touch rendering density, restores pins, and supports **Mi ubicación**. **Registrar hoy** prefills a visit date.
- [PassportPanel](../../src/features/passport/PassportPanel.tsx) edits the style of each country's stamp. IndexedDB and optional backup styles preserve customization. SVG export includes the saved designs.
- New compass-pin brand and installed-app assets. SEO exposes `/acerca`, structured data, sharing metadata, robots and sitemap. Set `NEXT_PUBLIC_SITE_URL` for a custom production origin. Vercel's production hostname is the fallback.
- PASS: 112 Vitest, 37 Edge E2E, 3 Edge production, 3 WebKit with iPhone 15 profile, build, lint, typecheck and diff check. [T-015 session](../sessions/2026-12/20261210-T-015.md).
- NOT_RUN: physical iPhone/Safari and public indexing. Mobile/offline history in [T-012](../sessions/2026-12/20261210-T-012.md). Map filters in [T-014](../sessions/2026-12/20261210-T-014.md).
