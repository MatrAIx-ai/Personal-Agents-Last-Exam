# Health Hub GUI Layout Measurement (`gui-layout-compare`)

- **App / Version:** `apps/health-hub` (`1.0.0`, Core API `1.2.0`)
- **Host:** PALE Runtime `1.6.0` (`node runtime/web/server.cjs --app health-hub --registry apps/health-hub/registry.json`)
- **Browser:** Playwright `chromium-headless-shell` (`160.0.8195.19`)
- **Viewport / Settle:** `1440×900`, `1000 ms`
- **Reference Alternative:** [Runalyze](https://runalyze.com/) (raw `.mhtml` captures are kept locally outside the repository at `../health-hub-local-captures/mhtml/`, per `skills/env/skills/gui-layout-compare/SKILL.md:154-158` and `docs/gui-standard.md:23`; used as the reviewed web alternative because Apple Health is iOS/watchOS-only and Whoop/Oura dashboards are mobile-only behind paid subscriptions).
- **Result:** `average 0.63` over 6 page(s), pass mark `0.50` -> **pass** (`overview: 0.77`, `health: 0.61`, `workouts: 0.49`, `goals: 0.70`, `activity-detail: 0.35`, `goal-detail: 0.85`).

## Measured Pairs

| Pair Name | Candidate Page | Reference Source (local MHTML) | Capture Date | Score |
| --- | --- | --- | --- | --- |
| `overview` | `http://127.0.0.1:<port>/#/overview` | `Dasboard - Runalyze.mhtml` | `2026-12-16` | `0.77` |
| `health` | `http://127.0.0.1:<port>/#/health` | `Recovery - RUNALYZE.mhtml` | `2026-12-16` | `0.61` |
| `workouts` | `http://127.0.0.1:<port>/#/workouts` | `Activities - RUNALYZE.mhtml` | `2026-12-16` | `0.49` |
| `goals` | `http://127.0.0.1:<port>/#/goals` | `Goal Added - RUNALYZE.mhtml` | `2026-12-16` | `0.70` |
| `activity-detail` | `http://127.0.0.1:<port>/#/activity/wkt_person_endurance_01_2025-12-30` | `Activity View - RUNALYZE.mhtml` | `2026-12-16` | `0.35` |
| `goal-detail` | `http://127.0.0.1:<port>/#/goal/goal_elena_01` | `Goal View - RUNALYZE.mhtml` | `2026-12-16` | `0.85` |

See [report/index.html](report/index.html) (open from a local checkout) for full side-by-side screenshots and structural fact tables.
