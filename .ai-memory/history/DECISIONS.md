# Decisions (append-only ADRs)

No decisions recorded yet.

- T-011, 2026-12-10, accepted. Compact place and route previews share usable space with the map; long workflows use full space below 768 px. See ../DESIGN_SYSTEM.md and src/components/AppShell.tsx.
- T-011, 2026-12-10, accepted. Optional manualSaved preserves manually placed pins independently of a note, favorite or visit; the backup schema stays at 1 and IndexedDB indexes stay at version 3.

- T-012, 2026-12-10, accepted. Size text-entry workspaces to the visual viewport instead of relying on the browser-specific viewport hint. Offline readiness requires cached bootstrap, local geography, worker and lazy view assets for the current shell.
