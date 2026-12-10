# Active task

- Task ID: T-012. Status: PARTIAL. Prompt P-20261210-003. Updated 2026-12-10 ART by Codex.
- Implementation and available browser checks complete. `master` baseline c0082a4 before T-011 and T-012. The publication target is `origin/master`.
- Delivered visual viewport handling and keyboard dismissal, adaptive place sheet in iPhone landscape, offline readiness/repair in Settings, and connection indicator.
- PASS: 3 WebKit production tests with iPhone 15 profile, 34 Edge dev, 3 Edge production, typecheck, lint, 107 Vitest. Tests and traces captured under `test-results/iphone/`.
- Pending hardware verification: native iOS keyboard, Safari tab and installed app behavior on an iPhone. No device is connected to this Windows environment.
- Next when a device is available: perform the [physical iPhone check](../TESTING.md#physical-iphone-check). [Session](sessions/2026-12/20261210-T-012.md).
