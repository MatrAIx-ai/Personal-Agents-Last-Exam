# Health Hub GUI Layout Measurement (`gui-layout-compare`)

- **App / Version:** `apps/health-hub` (`1.0.0`, Core API `1.2.0`)
- **Host:** PALE Runtime `1.6.0` (`node runtime/web/server.cjs --app health-hub --registry apps/health-hub/registry.json --run web-demo --profile sandbox`)
- **Browser:** Playwright `chromium-headless-shell` (`159.0.8154.6`)
- **Viewport / Settle:** `1440×900`, `1200 ms`
- **Synthetic Run / Account:** `web-demo` / `acc_elena_runner` (`person_endurance_01`)
- **Result:** `average 0.55` over 2 page(s), pass mark `0.50` -> **pass** (`overview: 0.89`, `workouts: 0.20`)

## Measured Pairs

| Pair Name | Candidate Page | Reference Source | Capture Date | Score |
| --- | --- | --- | --- | --- |
| `overview` | `http://127.0.0.1:<port>/` (Overview tab) | `apps/health-hub/evidence/00_references/Dashboard _ Strava.mhtml` (`https://www.strava.com/dashboard`) | `2026-12-03` | `0.89` |
| `workouts` | `http://127.0.0.1:<port>/` (`--click workouts=Workouts`) | `apps/health-hub/evidence/00_references/My Activities _ Strava.mhtml` (`https://www.strava.com/athlete/training`) | `2026-12-03` | `0.20` |

## Commands

```sh
# 1. Measure reference MHTML captures
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/health-hub/evidence/layout/reference.json \
  --width 1440 --height 900 --browser chromium \
  --shots apps/health-hub/evidence/layout/shots-ref \
  "overview=file:///.../apps/health-hub/evidence/00_references/Dashboard%20_%20Strava.mhtml" \
  "workouts=file:///.../apps/health-hub/evidence/00_references/My%20Activities%20_%20Strava.mhtml"

# 2. Measure live Health Hub pages on the PALE Web Host
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/health-hub/evidence/layout/candidate.json \
  --width 1440 --height 900 --browser chromium \
  --shots apps/health-hub/evidence/layout/shots-app \
  --first "http://127.0.0.1:<port>/#access=<token>" \
  --click "workouts=Workouts" \
  "overview=http://127.0.0.1:<port>/" \
  "workouts=http://127.0.0.1:<port>/"

# 3. Compare and generate side-by-side report
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/health-hub/evidence/layout/reference.json \
  apps/health-hub/evidence/layout/candidate.json \
  --title "Health Hub vs Strava" > apps/health-hub/evidence/layout/layout-compare.txt
```

See [report/index.html](report/index.html) and [layout-compare.txt](layout-compare.txt) for full structure tables.
