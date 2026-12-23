# Personal Health & Life Hub (`health-hub`)

Simulated personal health, recovery, and fitness platform running on PALE Runtime 1.6.0 / Core API 1.2.0. The web GUI follows [Runalyze](https://runalyze.com/) as the reviewed free web reference alternative (since Apple Health is iOS/watchOS-only and Whoop/Oura dashboards are mobile-only behind paid subscriptions) and exposes 14 MCP tools (the 13 proposed tools plus `health-hub.delete_workout`).

## Capabilities

- **Biometrics & Recovery (`health-hub.get_daily_summary`, `health-hub.list_metrics`):** Daily sleep architecture, resting heart rate, HRV, day strain, steps, and body weight with explicit `no_data` (`device_not_worn`) gap representation.
- **Workouts (`health-hub.list_workouts`, `health-hub.plan_workout`, `health-hub.log_workout`, `health-hub.update_workout`, `health-hub.delete_workout`):** Plan and log sessions, edit recorded workout details, transition planned sessions (`planned` -> `completed` / `skipped` / `cancelled`), and delete an activity at the user's request.
- **Goals (`health-hub.list_goals`, `health-hub.create_goal`, `health-hub.update_goal`):** Wellness and habit targets with measured progress from available daily metrics and completed activities (`active` -> `achieved` / `missed` / `abandoned`), including lazy deadline status derivation at read time.
- **Routine Templates (`health-hub.list_routine_templates`, `health-hub.create_routine_template`, `health-hub.update_routine_template`):** Reusable routine templates (`draft` -> `active` -> `archived`) with internal block overlap detection.
- **Notifications & Events (`health-hub.list_notifications`, `health-hub.ingest_daily_sync`):** Notifications persisted strictly during writes and incoming daily sync events.

## Clock & Seed Timeline

- **Historical data:** `2025-01-01` through `2025-12-31` (365 daily summaries per persona, with explicit `no_data` `device_not_worn` gaps).
- **Task clock (`fixtures/clock.json`):** Built for `virtual_now: "2026-01-01T08:00:00Z"`, so seeded `planned` workouts (`2026-01-01`–`2026-01-03`) and `active` goals (`due_date` in `2026-01`–`2026-03`) are upcoming at run start. Running against a later clock (such as `2026-11-18`) causes those 2026-01 goals to derive as `missed` and places the planned sessions in the past.

## Verification

```bash
npm run app:verify -- --app apps/health-hub
npm run web -- --app health-hub --registry apps/health-hub/registry.json
node apps/health-hub/scripts/count_records.cjs
```

## Evidence

See [evidence/README.md](evidence/README.md) for reference comparisons, ordered GUI workflow screenshots, and dataset coverage counts, [evidence/layout/report/index.html](evidence/layout/report/index.html) for the GUI layout comparison, and [evidence/data/real-data-report.html](evidence/data/real-data-report.html) for the real/synthetic data provenance report.
