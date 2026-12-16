# Health Hub GUI Layout Measurement (`gui-layout-compare`)

- **App / Version:** `apps/health-hub` (`1.0.0`, Core API `1.2.0`)
- **Host:** PALE Runtime `1.6.0` (`node runtime/web/server.cjs --app health-hub --registry apps/health-hub/registry.json --run health-hub-icons-layout --state-dir /tmp/health-hub-icons-layout --profile sandbox --port 8796`)
- **Browser:** Playwright `chromium-headless-shell` (`160.0.8195.19`)
- **Viewport / Settle:** `1440×900`, `1600 ms`
- **Reference Alternative:** [Runalyze](https://runalyze.com/) (`.mhtml` captures from a live session in `evidence/00_reference/`, captured `2026-12-16`; used as the reviewed web alternative because Apple Health is iOS/watchOS-only and Whoop/Oura dashboards are mobile-only behind paid subscriptions).
- **Result:** `average 0.54` over 4 page(s), pass mark `0.50` -> **pass** (`overview: 0.49`, `health: 0.48`, `workouts: 0.49`, `goals: 0.71`). Activities has populated rows while the Runalyze reference table is empty; the score reflects that state difference.

## Measured Pairs

| Pair Name | Candidate Page | Reference Source | Capture Date | Score |
| --- | --- | --- | --- | --- |
| `overview` | `http://127.0.0.1:<port>/#/overview` | `00_reference/Dasboard - Runalyze.mhtml` | `2026-12-16` | `0.49` |
| `health` | `http://127.0.0.1:<port>/#/health` | `00_reference/Health - RUNALYZE.mhtml` | `2026-12-16` | `0.48` |
| `workouts` | `http://127.0.0.1:<port>/#/workouts` | `00_reference/Activities - RUNALYZE.mhtml` | `2026-12-16` | `0.49` |
| `goals` | `http://127.0.0.1:<port>/#/goals` | `00_reference/Goals - RUNALYZE.mhtml` | `2026-12-16` | `0.71` |

Note: `layout_facts.py` automatically excludes `<footer>` elements from structural scoring; `shots-ref/` contains rendered captures of all 15 `.mhtml` files from `00_reference/`.

The report was generated from the checked-in Runalyze MHTML files and a fresh synthetic sandbox run. Reproduce the reference facts with `python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/health-hub/evidence/layout/reference.json --width 1440 --height 900 --settle-ms 1600 --browser chrome --shots apps/health-hub/evidence/layout/shots-ref overview=file:///path/to/00_reference/Dasboard%20-%20Runalyze.mhtml health=file:///path/to/00_reference/Health%20-%20RUNALYZE.mhtml workouts=file:///path/to/00_reference/Activities%20-%20RUNALYZE.mhtml goals=file:///path/to/00_reference/Goals%20-%20RUNALYZE.mhtml`. Reproduce candidate facts with the same script and options, using `--first '<ACCESS_URL>' --shots apps/health-hub/evidence/layout/shots-app` and the four matching `http://127.0.0.1:<port>/#/overview`, `/health`, `/workouts`, and `/goals` page URLs. Then run `python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/health-hub/evidence/layout/reference.json apps/health-hub/evidence/layout/candidate.json --title 'Health Hub and Runalyze layout comparison' > apps/health-hub/evidence/layout/layout-compare.txt`.

See [report/index.html](report/index.html) and [layout-compare.txt](layout-compare.txt) for full structure tables.
