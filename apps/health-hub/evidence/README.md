# Health Hub Delivery Evidence Index

This document records the GUI reference comparisons, ordered workflow sequences, dataset coverage counts, and verification commands for `apps/health-hub` (`1.0.0`, Core API `1.2.0`, Runtime `1.6.0`).

## Environment & Reproduction

- **Web Host Command:** `npm run web -- --app health-hub --registry apps/health-hub/registry.json`
- **Verification Command:** `npm run app:verify -- --app apps/health-hub`
- **Dataset Count Command:** `node apps/health-hub/scripts/count_records.cjs`
- **Run / Account:** `web-demo` / `acc_elena_runner` (`person_endurance_01`)
- **Viewport:** Desktop `1440×900`

## Reference Provenance

Public watchOS UI reference captures sourced from [interface.watch](https://interface.watch/) on `2026-12-01` (no login wall; no personal data present):

- **Apple Vitals:** [`https://interface.watch/applications/apple-vitals`](https://interface.watch/applications/apple-vitals) → [`00_references/apple_vitals/`](00_references/apple_vitals/)
- **Apple Fitness:** [`https://interface.watch/applications/apple-fitness`](https://interface.watch/applications/apple-fitness) → [`00_references/apple_fitness/`](00_references/apple_fitness/)
- **Pillow (Sleep):** [`https://interface.watch/applications/pillow`](https://interface.watch/applications/pillow) → [`00_references/pillow/`](00_references/pillow/)
- **Strava (Workouts):** [`https://interface.watch/applications/strava`](https://interface.watch/applications/strava) → [`00_references/strava/`](00_references/strava/)

---

## Delivery Evidence Index

**Layout Measurement:** [layout 0.55 -> pass](layout/report/index.html) ([layout/README.md](layout/README.md))

| Workflow / Requirement | Scope | Reference Captures | Implemented Sequence | Layout | Business & MCP Tests | Dataset / Source Mapping | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1. Biometrics, Recovery & `no_data` Gaps** | Required | [Apple Vitals](00_references/apple_vitals/apple-vitals-screenshot-01.webp), [Pillow](00_references/pillow/pillow-screenshot-01.png), [Strava Dashboard MHTML](00_references/strava/Dashboard%20_%20Strava.mhtml) | [`01_overview.png`](01_biometrics/01_overview.png) → [`02_recovery.png`](01_biometrics/02_recovery.png) → [`03_gap.png`](01_biometrics/03_gap.png) → [`04_invalid.png`](01_biometrics/04_invalid.png) | `0.89` (`overview`; `picture share` `-` vs `20%`: metric cards replace promotional photos) | `tests/business.test.cjs`, `test/gui-browser.test.cjs` | `fixtures/seed.json` (`2025-01-01..2025-12-31`, 2 `no_data` gaps) | **Passed** |
| **2. Workout Lifecycle (`planned` → `completed` / `skipped`)** | Required | [Apple Fitness](00_references/apple_fitness/apple-fitness-screenshot-01.png), [Strava My Activities MHTML](00_references/strava/My%20Activities%20_%20Strava.mhtml) | [`01_initial.png`](02_workouts/01_initial.png) → [`02_form.png`](02_workouts/02_form.png) → [`03_planned.png`](02_workouts/03_planned.png) → [`04_completed.png`](02_workouts/04_completed.png) | `0.20` (`workouts`; free Strava session had 0 activities so `list row` was `-` on reference) | `tests/business.test.cjs`, `test/gui-browser.test.cjs` | 209 workouts (207 completed + 2 seeded `planned`) | **Passed** |
| **3. Goals & Habits (`active` → `achieved` / `abandoned`)** | Required | [Apple Fitness](00_references/apple_fitness/apple-fitness-screenshot-02.png) | [`01_initial.png`](03_goals/01_initial.png) → [`02_invalid.png`](03_goals/02_invalid.png) → [`03_planned.png`](03_goals/03_planned.png) → [`04_archived.png`](03_goals/04_archived.png) | `N/A` (Whoop/Oura/Strava goals live behind mobile-only or paid subscription gates) | `tests/business.test.cjs` | Seeded `goal_elena_01` + UI create/achieve | **Passed** |
| **4. Routine Templates (`draft` → `active` → `archived`)** | Required | [Apple Vitals](00_references/apple_vitals/apple-vitals-screenshot-02.webp) | [`01_initial.png`](04_routines/01_initial.png) → [`02_drafted.png`](04_routines/02_drafted.png) → [`03_activated.png`](04_routines/03_activated.png) → [`04_archived.png`](04_routines/04_archived.png) | `N/A` (Whoop/Oura/Strava training plans live behind mobile-only or paid subscription gates) | `tests/business.test.cjs` | Seeded `rtn_morning_run` + UI draft/activate/archive | **Passed** |

---

## Side-by-Side Comparison & Workflow Sequences

### 1. Biometrics, Recovery & `no_data` Gaps

- **Reference vs. Implementation:** Apple Vitals and Pillow present overnight RHR, HRV, and sleep metrics on compact watchOS cards. The `health-hub` web dashboard surfaces the same metrics in a 4-column KPI overview (`Recovery Score`, `Sleep Quality`, `Day Strain`, `Body Weight`) and adds a filterable `Recovery & Sleep` table so `no_data (device_not_worn)` gaps (`2025-10-14`, `2025-10-15`) and invalid date-range rejections (`start_date must not be after end_date.`) are directly inspectable.
- **Sequence:**
  1. Initial overview KPIs + upcoming 2026 planned workouts: [`01_biometrics/01_overview.png`](01_biometrics/01_overview.png)
  2. `Recovery & Sleep` default window: [`01_biometrics/02_recovery.png`](01_biometrics/02_recovery.png)
  3. Filtered `2025-10-13..2025-10-16` showing amber `no_data (Device Not Worn)` rows: [`01_biometrics/03_gap.png`](01_biometrics/03_gap.png)
  4. Invalid range (`From > To`) rejected with `#status` error banner: [`01_biometrics/04_invalid.png`](01_biometrics/04_invalid.png)

### 2. Workout Lifecycle

- **Reference vs. Implementation:** Apple Fitness and Strava display completed workout summaries (activity, duration, heart rate). `health-hub` displays the same workout fields in a status-filterable table and adds `Plan Workout` + `Complete` / `Skip` controls matching `health-hub.plan_workout` and `health-hub.update_workout`.
- **Sequence:**
  1. Initial seeded workouts (including `wkt_elena_planned_01`, `wkt_elena_planned_02`): [`02_workouts/01_initial.png`](02_workouts/01_initial.png)
  2. Filled `Plan Workout` form (`cycling`, `2026-01-04T07:30:00Z`, `60 min`): [`02_workouts/02_form.png`](02_workouts/02_form.png)
  3. Committed `wkt_210` (`Planned`) row: [`02_workouts/03_planned.png`](02_workouts/03_planned.png)
  4. Transitioned to `Completed`: [`02_workouts/04_completed.png`](02_workouts/04_completed.png)

### 3. Goals & Habits

- **Sequence:**
  1. Initial active goal (`Weekly mileage >= 45km`): [`03_goals/01_initial.png`](03_goals/01_initial.png)
  2. Negative target (`-5`) rejected by form constraint: [`03_goals/02_invalid.png`](03_goals/02_invalid.png)
  3. Created `Sleep >= 8` goal (`Active`): [`03_goals/03_planned.png`](03_goals/03_planned.png)
  4. Marked `Achieved`: [`03_goals/04_archived.png`](03_goals/04_archived.png)

### 4. Routine Templates

- **Sequence:**
  1. Initial `Morning Aerobic Run` (`Active`): [`04_routines/01_initial.png`](04_routines/01_initial.png)
  2. Created `Evening Wind Down` (`Draft`): [`04_routines/02_drafted.png`](04_routines/02_drafted.png)
  3. Activated (`Active` with `Archive` button): [`04_routines/03_activated.png`](04_routines/03_activated.png)
  4. Archived (`Archived`): [`04_routines/04_archived.png`](04_routines/04_archived.png)

---

## Reproducible Dataset Count (`scripts/count_records.cjs`)

All fixtures are 100% deterministically generated synthetic records (`provenance: "synthetic"`) covering `2025-01-01..2025-12-31` (plus seeded `planned` workouts in `2026-01`):

| Fixture | Provenance | Total Records | Daily Summaries | `no_data` Gaps | Workouts (`planned`) | Goals | Routines | Assets |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `fixtures/seed.json` (`person_endurance_01`) | `synthetic` | 576 | 365 | 2 | 209 (2) | 1 | 1 | 0 |
| `person_shiftworker_02.json` | `synthetic` | 525 | 365 | 2 | 158 (1) | 1 | 1 | 0 |
| `person_deskworker_03.json` | `synthetic` | 524 | 365 | 1 | 157 (1) | 1 | 1 | 0 |
| `person_rehab_04.json` | `synthetic` | 523 | 365 | 3 | 156 (1) | 1 | 1 | 0 |
| `person_strength_05.json` | `synthetic` | 575 | 365 | 1 | 208 (1) | 1 | 1 | 0 |
