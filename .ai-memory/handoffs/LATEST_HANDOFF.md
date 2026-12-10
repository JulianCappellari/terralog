# Latest handoff

- Updated 2026-12-10 ART by Codex. [T-017](../sessions/2026-12/20261210-T-017.md) adjusts the iPhone Home Screen layout and updates dense saved markers. Baseline `2f2eb33` delivered T-014 and T-015 in [T-016](../sessions/2026-12/20261210-T-016.md).
- The installed app opts out of the translucent iOS status bar, aligns bottom navigation to the visible viewport after resume and preserves the keyboard behavior. The worker revalidates online pages and updates on foreground or reconnection. Dense markers retain pin shapes and touch selection while rendering in MapLibre.
- Place, trips and passport panels scroll natively on touch. The keyboard focus handler repositions fields when focus or viewport size changes. [MapView](../../src/features/map/MapView.tsx) caps touch rendering density, restores pins, and supports **Mi ubicación**. **Registrar hoy** prefills a visit date.
- [PassportPanel](../../src/features/passport/PassportPanel.tsx) edits the style of each country's stamp. IndexedDB and optional backup styles preserve customization. SVG export includes the saved designs.
- New compass-pin brand and installed-app assets. SEO exposes `/acerca`, structured data, sharing metadata, robots and sitemap. Set `NEXT_PUBLIC_SITE_URL` for a custom production origin. Vercel's production hostname is the fallback.
- PASS: 112 Vitest, 38 Edge, 3 Edge production, 4 WebKit with iPhone 15 profile, build, lint, typecheck and diff check. NOT_RUN: installed viewport on physical iPhone. Map filters in [T-014](../sessions/2026-12/20261210-T-014.md).
