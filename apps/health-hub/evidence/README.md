# Health Hub Delivery Evidence Index

This document records the GUI reference comparisons, ordered workflow sequences, dataset coverage counts, and verification commands for `apps/health-hub` (`1.0.0`, Core API `1.2.0`, Runtime `1.6.0`).

## Environment & Reproduction

- **Web Host Command:** `npm run web -- --app health-hub --registry apps/health-hub/registry.json`
- **Verification Command:** `npm run app:verify -- --app apps/health-hub`
- **Dataset Count Command:** `node apps/health-hub/scripts/count_records.cjs`
- **Clock Baseline:** `2026-01-01T08:00:00Z` (`fixtures/clock.json`)
- **Viewport:** Desktop `1440×900`

To refresh the ordered workflow screenshots, start the Web Host with a seeded profile and pass its printed access URL to `node apps/health-hub/scripts/capture_evidence.cjs ACCESS_URL`. The script follows the visible UI flows at `1440×900` and writes the PNGs into `01_biometrics` through `04_routines`.

## Reference Provenance & Reviewed Alternative

- **Why an alternative web reference is used (`docs/submission-evidence.md:11`):** The approved proposal names **Apple Health** (`apple.com/health`) and **Whoop / Oura** companion platforms. Apple Health and Apple Fitness are native iOS/watchOS apps with no web dashboard, and Whoop / Oura dashboards are mobile-only behind paid subscriptions.
- **Reviewed Web Alternative — [Runalyze](https://runalyze.com/):** Free web platform tracking **HRV, resting heart rate, sleep, recovery/training load, body weight, workouts, and goals** in a dark-slate/deep-teal (`#012e38` / `#1a1f24`) layout with a `56px` top bar, left icon rail, and `360px` right health-calculations rail. Live session `.mhtml` captures (captured `2026-12-16`, zero personal PII) are stored in [`00_reference/`](00_reference/), covering the Dashboard, Health (`Health`, `Sleep`, `HRV`, `Recovery`, `Weight`, `Health Analysis`), Activities (`Activities`, `Add Activity`, `Search Activity`, `History`), and Goals (`Goals`, `Add Goal`, `Added Goal`, `Trend`, `Progression`, `Plots`).
- **Routines (`N/A`):** Runalyze does not expose an equivalent draft/active/archived routine-template builder on the free web tier, so Routine Templates remain `N/A` for layout scoring.

---

## Delivery Evidence Index

**Layout Measurement:** [layout 0.54 -> pass](layout/report/index.html) ([layout/README.md](layout/README.md))

| Workflow / Requirement | Scope | Reference Captures | Implemented Sequence (`1440×900`) | Layout | Business & MCP Tests | Dataset / Source Mapping | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1. Biometrics, Recovery & `no_data` Gaps** | Required | [Runalyze Dashboard](00_reference/Dasboard%20-%20Runalyze.mhtml), [Runalyze Health](00_reference/Health%20-%20RUNALYZE.mhtml) ([Recovery](00_reference/Recovery%20-%20RUNALYZE.mhtml), [Health Analysis](00_reference/Health%20Analysis%20-%20RUNALYZE.mhtml)) | [`01_overview.png`](01_biometrics/01_overview.png) → [`02_health.png`](01_biometrics/02_health.png) → [`03_gap.png`](01_biometrics/03_gap.png) → [`04_invalid.png`](01_biometrics/04_invalid.png) → [`05_trends.png`](01_biometrics/05_trends.png) (metrics, table and separate plots on one Health page) | `0.49` (`overview`), `0.48` (`health`) | `tests/business.test.cjs`, `test/gui-browser.test.cjs` | `fixtures/seed.json` (`2025-01-01..2025-12-31`, 2 `no_data` gaps) | **Passed** |
| **2. Activity Search & Lifecycle (`planned` → `completed` / `skipped` / `cancelled`)** | Required | [Runalyze Activities](00_reference/Activities%20-%20RUNALYZE.mhtml) ([Activity Add](00_reference/Activity%20Add%20-%20RUNALYZE.mhtml), [Activity Search](00_reference/Activity%20Search%20-%20RUNALYZE.mhtml), [History](00_reference/History%20-%20RUNALYZE.mhtml)) | [`01_initial.png`](02_workouts/01_initial.png) → [`06_actions_menu.png`](02_workouts/06_actions_menu.png) → [`02_form.png`](02_workouts/02_form.png) → [`03_planned.png`](02_workouts/03_planned.png) → [`04_completed.png`](02_workouts/04_completed.png) → [`05_cancelled.png`](02_workouts/05_cancelled.png) (search and metrics combined; row menu and detail retain view, edit, status and delete actions) | `0.49` (`workouts`; populated rows vs. empty reference table) | `tests/business.test.cjs`, `test/gui-browser.test.cjs` | 222 workouts (varied days/times/types + 2 seeded `planned`) | **Passed** |
| **3. Goals & Habits (`active` → `achieved` / `abandoned` + `stale_version`)** | Required | [Runalyze Goals](00_reference/Goals%20-%20RUNALYZE.mhtml) ([Goal Add](00_reference/Goal%20Add-%20RUNALYZE.mhtml), [Goal Added](00_reference/Goal%20Added%20-%20RUNALYZE.mhtml)) | [`01_initial.png`](03_goals/01_initial.png) → [`06_actions_menu.png`](03_goals/06_actions_menu.png) → [`02_invalid.png`](03_goals/02_invalid.png) → [`03_planned.png`](03_goals/03_planned.png) → [`04_archived.png`](03_goals/04_archived.png) → [`05_stale_version.png`](03_goals/05_stale_version.png) | `0.71` (`goals`) | `tests/business.test.cjs` | Seeded `goal_elena_01` + UI create/achieve/stale conflict | **Passed** |
| **4. Routine Templates (`draft` → `active` → `archived`)** | Required | `N/A` (no free web routine-template builder in Runalyze/Whoop/Oura) | [`01_initial.png`](04_routines/01_initial.png) → [`05_add_dialog.png`](04_routines/05_add_dialog.png) → [`02_drafted.png`](04_routines/02_drafted.png) → [`06_actions_menu.png`](04_routines/06_actions_menu.png) → [`03_activated.png`](04_routines/03_activated.png) → [`04_archived.png`](04_routines/04_archived.png) | `N/A` | `tests/business.test.cjs` | Seeded `rtn_morning_run` + UI draft/activate/archive | **Passed** |

---

## Reproducible Dataset Count (`scripts/count_records.cjs`, Time Zone: `UTC`)

All fixtures are 100% deterministically generated synthetic records (`provenance: "synthetic"`). Synthetic generation is used so the standalone package runs offline with zero external wearable APIs or personal health PII while preserving physiological bounds and explicit `no_data` gaps.

### File Summary & SHA-256 Hashes

| Fixture | SHA-256 | Provenance | Total Records | Global Distinct Dates | Daily Summaries (`no_data`) | Workouts (`planned`) | Goals | Routines |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `fixtures/seed.json` (`person_endurance_01`) | `b7f9006ba7e466b33d3ac19be1d2a5780ded67d8cb6ae63dfac953cf10ac0a2d` | `synthetic` | 589 | 367 | 365 (2) | 222 (2) | 1 | 1 |
| `person_endurance_01.json` | `b7f9006ba7e466b33d3ac19be1d2a5780ded67d8cb6ae63dfac953cf10ac0a2d` | `synthetic` | 589 | 367 | 365 (2) | 222 (2) | 1 | 1 |
| `person_shiftworker_02.json` | — (run `count_records.cjs`) | `synthetic` | 551 | 366 | 365 (2) | 184 (1) | 1 | 1 |
| `person_deskworker_03.json` | — (run `count_records.cjs`) | `synthetic` | 543 | 366 | 365 (1) | 176 (1) | 1 | 1 |
| `person_rehab_04.json` | — (run `count_records.cjs`) | `synthetic` | 551 | 366 | 365 (3) | 184 (1) | 1 | 1 |
| `person_strength_05.json` | — (run `count_records.cjs`) | `synthetic` | 598 | 366 | 365 (1) | 231 (1) | 1 | 1 |

### Monthly Distribution (`fixtures/seed.json`, `UTC`)

Run `node apps/health-hub/scripts/count_records.cjs` for the exact per-month breakdown across `2025-01`..`2025-12` (365 daily summaries, 2 `no_data` gaps in `2025-10`, 220 historical workouts) plus `2026-01` (2 seeded `planned` workouts).

## Remaining Work

- Human review of data realism, provenance, and `N/A` reference justifications for mobile/subscription-gated Whoop/Oura/Apple Health dashboards.
- Cross-App task integration validation (e.g., Task #117 and Task #52) in the full multi-app assembly.
