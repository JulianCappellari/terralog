# DESIGN SYSTEM

The world map is the primary browsing surface. Solid workspaces give lists, photos and forms a consistent background in both themes.

## Tokens (`src/app/globals.css`)
| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg` | #060b14 | #f4f7fb | page |
| `--fg` | #e6edf6 | #0b1424 | text |
| `--muted` | #8b9bb1 | #566579 | secondary text |
| `--line` | slate 20% | slate 16% | borders |
| `--panel-solid` / `--panel` / `--panel-hi` | #0b1424 / 80% / 12% | #fff / 85% / 6% | surfaces |
| `--accent` / `--on-accent` | #10b981 / #022c22 | #047857 / #fff | primary actions |
| `--ok --warn --bad --info --fav` | 400-level | 700/800-level | semantic text colours (contrast-checked per theme) |

Never hard-code Tailwind colour utilities for text/semantic colour; use the tokens so both themes keep WCAG AA contrast (verified with axe in `e2e/a11y.spec.ts`).

## Map state palette (`features/map/theme.ts`)
visited · current residence · former residence · planned · wishlist · transit · favorite — in both themes. Colour is never the only channel: legend, list view and labels repeat the state.

## Typography & shape
Geist Sans / Geist Mono (self-hosted by `next/font`). Rounded 12–24px surfaces, 1px translucent borders, restrained shadows. Icons: Lucide.

## Layout
At desktop and tablet sizes, a navigation rail and a side workspace sit beside the live map. Phones use a four-item bottom bar with visible labels, including wide, short touch viewports in landscape. Lists, settings, gallery, trip editing and the journal use the full workspace. A place opens in an expandable sheet, and trip playback can use the same split view. Short landscape viewports use the full workspace. During text entry, the mobile workspace follows the visual viewport and keeps the focused field within its scroll area.

Workspace headings, list rows, fields and filter chips share the `WorkspaceHeader` component and the `atlas-*` styles. Trips open on the saved list. Creating a trip is a separate view with visible labels, a return action and native date controls. Date ranges stack in narrow workspaces and use two columns when the containing panel has at least 28rem of usable width.

## Interaction & accessibility
Keyboard: `Ctrl/Cmd+K` search, `Esc` closes panel/lightbox, all controls reachable; lightbox traps focus and returns it. The places list is the accessible alternative to the map. Motion is subtle; `prefers-reduced-motion` honoured.

## Not used (deliberately)
shadcn/ui, Vaul and resizable panels were considered and not adopted: the current components are small, tested and dependency-free.
