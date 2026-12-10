# Active task

- T-017 / P-20261210-008 · Codex · DONE · 2026-12-10 ART.
- Baseline `2f2eb33`, verified on `origin/master` and in Vercel production during T-016.
- Fix the bottom strip, differing app version, and round markers reported when running from the iPhone Home Screen. Preserve Safari browser layout, offline data, and GPU rendering for dense pins.
- Evidence: Safari tab screenshot has the previous app logo and no filters, while the installed app shows the new release. The installed app's bottom gap resembles WebKit bug 313800 for black-translucent status bars.
- Verified 112 Vitest, 38 Edge, 3 Edge production, 4 WebKit iPhone-profile, lint, typecheck, build, and diff checks. Physical iPhone confirmation is pending. See the [T-017 session](sessions/2026-12/20261210-T-017.md).
