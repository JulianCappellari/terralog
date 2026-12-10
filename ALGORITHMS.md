# Algorithms

| Algorithm | Where | Problem | Complexity | Limits / edge cases | Tests |
|---|---|---|---|---|---|
| Haversine | `domain/geo/geodesy.ts` | Great-circle distance (mean R=6371.0088 km) | O(1) | Spherical model: up to ~0.5% error vs ellipsoid; estimate, not "distance travelled" | geodesy.test |
| Great-circle slerp | same | Geodesic arcs for flights | O(steps) | Output longitudes unwrapped (continuous across ±180); identical points return 2 points | antimeridian + polar tests |
| splitAtAntimeridian | same | Cut unwrapped polylines into valid ±180 segments | O(n) | Latitude at the cut is linearly interpolated | geodesy.test |
| Rules engine (`computeStats`) | `domain/rules/stats.ts` | Derive countries/cities/visits from visits | O(P+V) | Orphan visits ignored; transit/planned/cancelled excluded | stats.test (§10 rules) |
| Search ranking | `domain/search/geoSearch.ts` | Fuzzy multilingual search | build O(n log n), query ~O(n·m) over ≈4.8k docs | `score=(1-fuse)*.7+log10(pop)/8*.2+countryBoost .1+userCountry .1+exact .15`; heuristic, not guaranteed-optimal | geoSearch.test |
| Partial-date ordering | `domain/rules/commands.ts` | Compare dates with missing month/day | O(1) | Missing month/day are treated as widest range | stats.test |

Not implemented yet: route optimisation (NN + 2-opt), recommendations, achievements.

## Phase 2 additions
| Algorithm | Where | Notes |
|---|---|---|
| Trip legs + `pathAt` | `domain/trips/trips.ts` | Legs = great-circle between consecutive stops (estimates, flagged `source:"approximate"`); `pathAt` interpolates by cumulative length, splits at the antimeridian. O(total path points). Tests incl. ±180 crossing. |
| Nearest Neighbour + 2-opt | `optimizeOrder` | Heuristic, local optimum only, first stop fixed. O(n²) per pass. Tests: permutation validity, improves a zig-zag, tiny inputs. |
| Passport derivation | `domain/passport/passport.ts` | One stamp per visited country; first year = min visit year; transit/planned/cancelled excluded; SVG text escaped. |

## Phase 3 additions
| Algorithm | Where | Notes |
|---|---|---|
| Achievements | `domain/achievements` | Declarative `{metric, threshold}` table evaluated against metrics derived from data; nothing persisted so edits/deletes recompute. Travel days: only complete start+end dates. Distance: finished trips, estimated. O(P+V+trips). |
| Analytics | `domain/analytics` | Season by start month + hemisphere (lat sign; country centroid fallback); unknown month/lat skipped and reported. Cumulative countries by first-visit year. Period comparison by year. |
| Recommendations | `domain/recommendations/recommend.ts` | Weighted multi-criteria average in [0,1] over priority(3), proximity(1), budget(2), duration(2), season(2), interests(2), novelty(1). Factors without data are `null` and excluded from the average, never treated as match/mismatch. Budgets are compared only within the same currency. Proximity uses the current residence as origin when one exists. Tie-break: priority, then name. Heuristic ranking, not an optimisation. O(n·k). |
