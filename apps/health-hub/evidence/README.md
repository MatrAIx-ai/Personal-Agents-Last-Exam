# Health Hub Delivery Evidence Index

This document records the GUI reference comparisons, ordered workflow sequences, real/synthetic data provenance, dataset coverage counts, and verification commands for `apps/health-hub` (`1.0.0`, Core API `1.2.0`, Runtime `1.6.0`).

## Environment & Reproduction

- **Web Host Command:** `npm run web -- --app health-hub --registry apps/health-hub/registry.json`
- **Verification Command:** `npm run app:verify -- --app apps/health-hub`
- **Dataset Count Command:** `node apps/health-hub/scripts/count_records.cjs`
- **Real Data Check Command:** `python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/health-hub --html apps/health-hub/evidence/data/real-data-report.html > apps/health-hub/evidence/data/real-data-report.md`
- **Clock Baseline:** `2026-01-01T08:00:00Z` (`fixtures/clock.json`)
- **Viewport / Browser / Host:** Desktop `1440×900`, Playwright `chromium-headless-shell` (`160.0.8195.19`), PALE Runtime `1.6.0` (0 console/CSP errors)

## Reference Provenance & Reviewed Alternative

- **Why an alternative web reference is used (`docs/submission-evidence.md:11`):** The approved proposal names **Apple Health** (`apple.com/health`) and **Whoop / Oura** companion platforms. Apple Health and Apple Fitness are native iOS/watchOS apps with no web dashboard, and Whoop / Oura dashboards are mobile-only behind paid subscriptions.
- **Reviewed Web Alternative — [Runalyze](https://runalyze.com/):** Free web platform tracking **HRV, resting heart rate, sleep, recovery/training load, body weight, workouts, and goals** in a dark-slate/deep-teal (`#012e38` / `#1a1f24`) layout with a `56px` top bar, foldable left icon rail, `360px` right health-calculations rail, and 5-column footer. Raw `.mhtml` captures are kept locally outside the repository (`../health-hub-local-captures/mhtml/`) per `docs/gui-standard.md:23`; rendered reference screenshots are in [`layout/shots-ref/`](layout/shots-ref/). The registration used for those captures is an invented test account with no personal health PII.
- **Routines (`N/A`):** Runalyze does not expose an equivalent draft/active/archived routine-template builder on the free web tier, so Routine Templates remain `N/A` for layout scoring.

---

## Delivery Evidence Index

- **Layout Measurement:** [layout 0.63 -> pass](layout/report/index.html) ([layout/README.md](layout/README.md))
- **Real & Synthetic Data Report:** [real-data-report.html](data/real-data-report.html) | [real-data-report.md](data/real-data-report.md) (`PASS`)

| Workflow / Requirement | Scope | Reference Captures | Implemented Sequence (`1440×900`) | Layout | Business & MCP Tests | Dataset / Source Mapping | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1. Biometrics, Recovery & `no_data` Gaps** | Required | [Runalyze Dashboard](layout/shots-ref/overview.jpg), [Runalyze Recovery](layout/shots-ref/health.jpg) | [`01_overview.png`](01_biometrics/01_overview.png) → [`02_health.png`](01_biometrics/02_health.png) → [`03_gap_filtered.png`](01_biometrics/03_gap_filtered.png) → [`04_trends.png`](01_biometrics/04_trends.png) → [`05_invalid_range.png`](01_biometrics/05_invalid_range.png) | `0.77` (`overview`), `0.61` (`health`) | `tests/business.test.cjs`, `test/gui-browser.test.cjs` | `fixtures/seed.json` (`2025-01-01..2025-12-31`, 2 `no_data` gaps) | **Passed** |
| **2. Activity Search & Lifecycle (`planned` → `completed` / `skipped` / `cancelled`)** | Required | [Runalyze Activities](layout/shots-ref/workouts.jpg), [Activity View](layout/shots-ref/activity-detail.jpg) | [`01_initial_list.png`](02_workouts/01_initial_list.png) → [`02_plan_modal.png`](02_workouts/02_plan_modal.png) → [`03_after_plan.png`](02_workouts/03_after_plan.png) → [`04_log_completed.png`](02_workouts/04_log_completed.png) → [`05_activity_detail.png`](02_workouts/05_activity_detail.png) → [`06_after_edit.png`](02_workouts/06_after_edit.png) → [`07_cancelled_or_deleted.png`](02_workouts/07_cancelled_or_deleted.png) | `0.49` (`workouts`), `0.35` (`activity-detail`) | `tests/business.test.cjs`, `test/gui-browser.test.cjs` | 238 workouts (varied titles, paces, ascent/descent, + 2 seeded `planned`) | **Passed** |
| **3. Goals & Habits (`active` → `achieved` / `abandoned` + `invalid_target`)** | Required | [Runalyze Goals](layout/shots-ref/goals.jpg), [Goal View](layout/shots-ref/goal-detail.jpg) | [`01_initial_list.png`](03_goals/01_initial_list.png) → [`02_create_modal.png`](03_goals/02_create_modal.png) → [`03_after_create.png`](03_goals/03_after_create.png) → [`04_goal_detail.png`](03_goals/04_goal_detail.png) → [`05_goal_achieved.png`](03_goals/05_goal_achieved.png) → [`06_invalid_target.png`](03_goals/06_invalid_target.png) | `0.70` (`goals`), `0.85` (`goal-detail`) | `tests/business.test.cjs` | Seeded `goal_elena_01` + UI create/achieve/invalid validation | **Passed** |
| **4. Routine Templates (`draft` → `active` → `archived`) & Search Nav** | Required | `N/A` (no free web routine-template builder in Runalyze/Whoop/Oura) | [`01_initial_list.png`](04_routines/01_initial_list.png) → [`02_create_draft.png`](04_routines/02_create_draft.png) → [`03_draft_created.png`](04_routines/03_draft_created.png) → [`04_block_added.png`](04_routines/04_block_added.png) → [`05_activated.png`](04_routines/05_activated.png) → [`06_search_nav_verified.png`](04_routines/06_search_nav_verified.png) | `N/A` | `tests/business.test.cjs` | Seeded `rtn_morning_run` + UI draft/activate/search nav | **Passed** |

---

## Reproducible Dataset Count (`scripts/count_records.cjs`, Time Zone: `UTC`)

Private personal records (`daily_summaries`, `workouts`, `goals`, `routine_templates`) are deterministically generated synthetic records (`synthetic`), while public reference catalogues (`catalog_sports`: 6, `catalog_devices`: 64, `catalog_race_presets`: 15) are real records collected from Runalyze (`evidence/data/real-data-report.md`).

### File Summary & SHA-256 Hashes

| Fixture | SHA-256 | Provenance | Total Records | Global Distinct Dates | Daily Summaries (`no_data`) | Workouts (`planned`) | Goals | Routines |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `fixtures/seed.json` (`person_endurance_01`) | `2b78df5925555145f75136f9d61eccdc84c72763b7b72338fcba63db7bb701f1` | `synthetic` + public `real` catalog | 605 | 367 | 365 (2) | 238 (2) | 1 | 1 |
| `person_endurance_01.json` | `2b78df5925555145f75136f9d61eccdc84c72763b7b72338fcba63db7bb701f1` | `synthetic` + public `real` catalog | 605 | 367 | 365 (2) | 238 (2) | 1 | 1 |
| `person_shiftworker_02.json` | `f06643986d0932e48faceb3c41d11af98d86fdad365fbd835e8497b437f773ba` | `synthetic` + public `real` catalog | 512 | 366 | 365 (2) | 145 (1) | 1 | 1 |
| `person_deskworker_03.json` | `67154e205a3554727d492c5299e7864edc96fc86dd57cb993455a60cfd398070` | `synthetic` + public `real` catalog | 555 | 366 | 365 (1) | 188 (1) | 1 | 1 |
| `person_rehab_04.json` | `c75530ba9d1cccb3bfffbd0d0d01a0ce43b4e061af9499f5552aec4c2ce86fff` | `synthetic` + public `real` catalog | 525 | 366 | 365 (3) | 158 (1) | 1 | 1 |
| `person_strength_05.json` | `19e7d584975991bd43c6b14edd43ec9c174ff24ad0590ba4ed1dd96a7a6c02ec` | `synthetic` + public `real` catalog | 609 | 366 | 365 (1) | 242 (1) | 1 | 1 |

### Monthly Distribution (`fixtures/seed.json`, `UTC`)

| Month | Daily Summaries | `no_data` Gaps | Workouts |
| --- | ---: | ---: | ---: |
| `2025-01` | 31 | 0 | 21 |
| `2025-02` | 28 | 0 | 14 |
| `2025-03` | 31 | 0 | 21 |
| `2025-04` | 30 | 0 | 19 |
| `2025-05` | 31 | 0 | 17 |
| `2025-06` | 30 | 0 | 23 |
| `2025-07` | 31 | 0 | 25 |
| `2025-08` | 31 | 0 | 22 |
| `2025-09` | 30 | 0 | 15 |
| `2025-10` | 31 | 2 | 20 |
| `2025-11` | 30 | 0 | 18 |
| `2025-12` | 31 | 0 | 21 |
| `2026-01` (planned) | 0 | 0 | 2 |

## Remaining Work

- Cross-App task integration validation (e.g., Task #117 and Task #52) in the full multi-app assembly.
- Weather auto-load integration when paired with a weather App (UI Load/Remove entry point preserved).
