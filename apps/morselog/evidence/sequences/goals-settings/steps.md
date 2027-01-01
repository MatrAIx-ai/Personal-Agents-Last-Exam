# Weight goal, profile, macro schedule and display settings

Workflow `goals-settings`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-goal-form.webp](01-goal-form.webp) | Targets, goal weight 65 kg at 0.2 kg a week: the energy it needs is worked out | `—` |  |  |  |
| 2 | [02-goal-saved.webp](02-goal-saved.webp) | SAVE GOAL: a new target version with that energy | `morselog.goals.set` | goal wg-0003 | committed, version 2.15, request_id ml-web-b6d6565f-b8ae-475e-916c-7348c33af402 | targets.get: 1658 kcal; goals.get: 65 kg |
| 3 | [03-profile.webp](03-profile.webp) | Profile: activity level Very active, SAVE PROFILE | `morselog.profile.update` |  | committed, version 2.16, request_id ml-web-ecb0d003-bfc1-4d31-9348-51a61a86e94c | profile.get: very |
| 4 | [04-schedule.webp](04-schedule.webp) | Rail: More, Macro Scheduler: Saturdays use “Lower carb day”; the next two weeks follow | `morselog.macros.set_schedule` |  | committed, version 2.17, request_id ml-web-4c9851cf-ffc6-479b-8863-12750c855496 |  |
| 5 | [05-day-target.webp](05-day-target.webp) | TARGETS FOR THIS DAY on the diary: “Strength day” for today only | `morselog.macros.set_day` | day 2026-11-18 | committed, version 2.18, request_id ml-web-a18c3f92-3405-4aee-a323-9dc64bac43ef | diary.get targets.plan: Strength day, this day |
| 6 | [06-display.webp](06-display.webp) | Rail: More, Display Settings: Snacks renamed to Treats | `morselog.settings.update` |  | committed, version 2.19, request_id ml-web-0d27a78c-7434-4e34-b984-da4095ce6754 |  |
| 7 | [07-display-diary.webp](07-display-diary.webp) | The diary uses the new name | `—` |  |  |  |
