# Weight goal, profile, macro schedule and display settings

Workflow `goals-settings`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-goal-form.png](01-goal-form.png) | Targets, goal weight 65 kg at 0.2 kg a week: the energy it needs is worked out | `—` |  |  |  |
| 2 | [02-goal-saved.png](02-goal-saved.png) | SAVE GOAL: a new target version with that energy | `morselog.goals.set` | goal wg-0003 | committed, version 2.4, request_id ml-web-c4d91f9a-986a-4009-8d5f-03e88333283f | targets.get: 1658 kcal; goals.get: 65 kg |
| 3 | [03-profile.png](03-profile.png) | Profile: activity level Active, SAVE PROFILE | `morselog.profile.update` |  | committed, version 2.5, request_id ml-web-985139a9-a4d3-44e5-81b5-e8e98880b74f | profile.get: active |
| 4 | [04-schedule.png](04-schedule.png) | Rail: More, Macro Schedule: Saturdays use “Lower carb day”; the next two weeks follow | `morselog.macros.set_schedule` |  | committed, version 2.6, request_id ml-web-cb2a4ab8-37bc-40a8-a162-ace4ee381b61 |  |
| 5 | [05-day-target.png](05-day-target.png) | TARGETS FOR THIS DAY on the diary: “Strength day” for today only | `morselog.macros.set_day` | day 2026-11-18 | committed, version 2.7, request_id ml-web-37f4205c-9c24-4973-ab01-c47f1fa03932 | diary.get targets.plan: Strength day, this day |
| 6 | [06-display.png](06-display.png) | Rail: More, Display Settings: Snacks renamed to Treats | `morselog.settings.update` |  | committed, version 2.8, request_id ml-web-686013bb-fc57-4e69-af54-aa1ce19a19c1 |  |
| 7 | [07-display-diary.png](07-display-diary.png) | The diary uses the new name | `—` |  |  |  |
