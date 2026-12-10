# Latest handoff

- Updated 2026-12-10 ART. Codex to any repository collaborator. Task T-012, prompt P-20261210-003. Implementation verified in WebKit emulation and Edge. Physical iOS verification remains pending.
- Git baseline before T-011 and T-012 was `c0082a4`. The user authorized committing both increments and pushing `master` to `origin`. Confirm publication in Git.
- Mobile keyboard and sheet use [the visual viewport hook](../../src/components/useMobileKeyboard.ts), [the workspace](../../src/components/AppShell.tsx) and [global styles](../../src/app/globals.css). WebKit discarded the original viewport hint and lost a pre-hydration search in baseline runs. Searches now wait for hydration. The keyboard case includes a modeled resize, pan and rotation.
- [Offline worker](../../public/sw.js) captures successful root navigation with its boot assets and tracks availability of the app views, local map and city index. [Offline control](../../src/lib/offlineAtlas.ts) exposes a status and a repair action in Settings. The offline test actively blocks an uncached request before checking the map and search.
- PASS: `pnpm typecheck`, `pnpm lint`, `pnpm test` (107), `pnpm e2e` (34), `pnpm e2e:prod` (3, including cache repair), `pnpm e2e:iphone` (3 in production WebKit with iPhone 15 profile). `git diff --check` clean. Evidence in `test-results/iphone/` and [T-012 session](../sessions/2026-12/20261210-T-012.md).
- NOT_RUN: physical iPhone/Safari, system software keyboard, installed iOS app lifecycle, Firefox, MapTiler with a real key, field metrics and live deployment. See [TESTING.md](../../TESTING.md#physical-iphone-check) for the device check.
- Prior [T-011 audit](../sessions/2026-12/20261210-T-011.md) records the broader redesign and data fixes.
