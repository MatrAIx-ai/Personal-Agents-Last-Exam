# Targets and profile

Workflow `targets`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Each step is a real
click or keystroke in Chromium; the MCP column is the Agent MCP tool the GUI called through `/api/call`, and the readback
column is what a separate MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-open.png](01-open.png) | Rail: More, Targets + Profile | `morselog.targets.history` |  | ok (read), version 2.21 | targets.get: energy 1850 kcal, version tv-0008 |
|  |  |  | `morselog.biometrics.list` |  | ok (read), version 2.21 |  |
| 2 | [02-profile.png](02-profile.png) | The Profile card: sex, age and birth date, height, activity level, latest weight and time zone; Edit profile is disabled “Coming in a later version” | `—` |  |  | targets.get profile: female, age 36, 165 cm, moderately_active, 67.6 kg |
| 3 | [03-minerals.png](03-minerals.png) | Fixed Targets / Ratios views, then the Minerals tab: sodium is a professional limit | `morselog.targets.history` |  | ok (read), version 2.21 |  |
|  |  |  | `morselog.biometrics.list` |  | ok (read), version 2.21 |  |
| 4 | [04-override-needed.png](04-override-needed.png) | EDIT sodium, maximum 2,300 mg, SAVE: the App asks for an override reason | `morselog.targets.set` |  | override_reason_required, request_id ml-web-5dc3e3dd-62c2-4c6e-9b5e-8b91e8e513a4, nothing applied | targets.get: sodium maximum still 1,500 |
| 5 | [05-override-saved.png](05-override-saved.png) | Give the reason, SAVE TARGET: saved as an override with the reason in the history | `morselog.targets.set` | target_version tv-0010 | committed, version 2.22, request_id ml-web-7b476e74-c931-4538-b38b-524499d0c35f | targets.get: sodium maximum 2,300, override true |
| 6 | [06-vitamin-c.png](06-vitamin-c.png) | Vitamins tab, EDIT Vitamin C: minimum 90 mg with a reason | `morselog.targets.set` | target_version tv-0011 | committed, version 2.23, request_id ml-web-5e8e349c-85d2-4967-bc60-7dfff3a7e0e2 | targets.get: vitamin C minimum 90, set by you |
| 7 | [07-invalid-range.png](07-invalid-range.png) | Fiber minimum 50 g above a maximum of 20 g: invalid_range | `morselog.targets.set` |  | invalid_range, request_id ml-web-e02f7cfc-4b0e-4d16-95ab-27ad4b2c2869, nothing applied |  |
| 8 | [08-energy.png](08-energy.png) | Edit (Macro & Energy): energy 1,900 kcal, SAVE TARGETS | `morselog.targets.set` | target_version tv-0012 | committed, version 2.24, request_id ml-web-4939066a-43a9-41a0-92fb-e7755f89d145 | targets.get: energy 1,900 kcal |
| 9 | [09-past-date.png](09-past-date.png) | Targets in effect on Oct 1, 2026: the older version | `morselog.targets.history` |  | ok (read), version 2.24 | targets.get 2026-10-01: energy 1850 kcal, version tv-0006 |
|  |  |  | `morselog.biometrics.list` |  | ok (read), version 2.24 |  |
| 10 | [10-weight.png](10-weight.png) | Add weight 67.0 kg: the latest weight and the trend update | `morselog.biometrics.add` | reading bio-000559 rev 1 | committed, version 2.25, request_id ml-web-fd694c5b-7222-4a6d-ada6-ab3999121835 | biometrics.list: 67 kg at 08:10; targets.get profile weight 67 kg |
