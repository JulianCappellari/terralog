# Prompt Log

| Prompt ID | Date/time | Agent | Task ID | Safe request | Acceptance criteria | Outcome | Session |
|---|---|---|---|---|---|---|---|
| P-20261210-001 | 2026-12-10 | Claude Code | T-001 | Build TERRALOG (Spanish master prompt): phased personal world atlas PWA, local-first, deterministic algorithms, premium UI, full docs/tests | Phase 0 docs; Phase 1 core atlas working & verified; no fake data/buttons | PARTIAL | sessions n/a |

P-20261210-AUDIT: User asked for an exhaustive audit, fixes, improvements and to finish the app ready for Vercel. Acceptance: verified, deployable, honest about limits.

| P-20261210-002 | 2026-12-10 ART | Codex | T-011 | Exhaustive audit, fixes and improvements, new functionality, and overhaul of mobile UX/UI | Working mobile flows, meaningful features, verified corrections and tests | DONE | [T-011](../sessions/2026-12/20261210-T-011.md) |

| P-20261210-003 | 2026-12-10 ART | Codex | T-012 | Verify mobile Safari keyboard, map sheet and offline use, fix defects and add useful features | WebKit evidence, honest iOS limits, mobile regressions verified, new functionality tested | PARTIAL (physical iOS pending) | [T-012](../sessions/2026-12/20261210-T-012.md) |

| P-20261210-004 | 2026-12-10 ART | Codex | T-013 | Commit and push the verified T-011 and T-012 workspace changes | Publish to the existing origin/master upstream and verify using Git | Publication requested | [Handoff](../handoffs/LATEST_HANDOFF.md) |

| P-20261210-005 | 2026-12-10 ART | Codex | T-014 | Add individually selectable world-map status filters with good mobile usability | Show visited, planned, wishlist and other relevant states individually or combined, and clear filters on a phone | DONE | [T-014](../sessions/2026-12/20261210-T-014.md) |

| P-20261210-006 | 2026-12-10 ART | Codex | T-015 | Improve mobile scrolling and movement, restore map location pins, design an app logo, improve SEO, personalize passport stamps, and add useful features | Touch flows and pins work, passport styles persist/export, branded metadata and assets verify | DONE | [T-015](../sessions/2026-12/20261210-T-015.md) |

| P-20261210-007 | 2026-12-10 ART | Codex | T-016 | Push all verified local TERRALOG changes so they can be tried in Safari on an iPhone | Commit the current release scope, push it to the existing upstream, verify the remote revision, and check hosting availability if possible | Publication requested | [T-016](../sessions/2026-12/20261210-T-016.md) |

| P-20261210-008 | 2026-12-10 ART | Codex | T-017 | Fix the iPhone Home Screen version of the app after comparing it with Safari | Installed layout uses reachable viewport and safe areas, saved map locations retain pins, and the browser and installed app revalidate the same deployed UI | DONE locally, physical iPhone pending | [T-017](../sessions/2026-12/20261210-T-017.md) |

| P-20261210-009 | 2026-12-10 ART | Codex | T-018 | Review the full atlas UX/UI and implement fixes; Safari screenshot shows overlapping trip dates and an overcrowded trip screen | Audit main surfaces, prioritize mobile fixes, validate dates and interactions in WebKit and preserve existing behavior | DONE, physical iPhone pending | [T-018](../sessions/2026-12/20261210-T-018.md) |
