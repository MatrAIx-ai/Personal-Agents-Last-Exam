# Targets and profile

Workflow `targets`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-open.png](01-open.png) | Rail: More, Targets | `morselog.targets.history` |  | ok (read), version 2.21 | targets.get: energy 1850 kcal, version tv-0008 |
|  |  |  | `morselog.biometrics.list` |  | ok (read), version 2.21 |  |
| 2 | [02-profile.png](02-profile.png) | The Profile card: sex, age and birth date, height, activity level, latest weight and time zone; Edit profile is disabled “Coming in a later version” | `—` |  |  | targets.get profile: female, age 36, 165 cm, moderately_active, 67.6 kg |
| 3 | [03-minerals.png](03-minerals.png) | Fixed Targets / Ratios views, then the Minerals tab: sodium is a professional limit | `morselog.targets.history` |  | ok (read), version 2.21 |  |
|  |  |  | `morselog.biometrics.list` |  | ok (read), version 2.21 |  |
| 4 | [04-override-needed.png](04-override-needed.png) | EDIT sodium, maximum 2,300 mg, SAVE: the App asks for an override reason | `morselog.targets.set` |  | override_reason_required, request_id ml-web-873d5f24-b941-468d-9f05-1b21d101692d, nothing applied | targets.get: sodium maximum still 1,500 |
| 5 | [05-override-saved.png](05-override-saved.png) | Give the reason, SAVE TARGET: saved as an override with the reason in the history | `morselog.targets.set` | target_version tv-0010 | committed, version 2.22, request_id ml-web-03fb7238-b7c1-4da8-9d2f-7280df7b6021 | targets.get: sodium maximum 2,300, override true |
| 6 | [06-vitamin-c.png](06-vitamin-c.png) | Vitamins tab, EDIT Vitamin C: minimum 90 mg with a reason | `morselog.targets.set` | target_version tv-0011 | committed, version 2.23, request_id ml-web-98402cbb-8e75-4ca9-b4f2-a0536d010a6d | targets.get: vitamin C minimum 90, set by you |
| 7 | [07-invalid-range.png](07-invalid-range.png) | Fiber minimum 50 g above a maximum of 20 g: invalid_range | `morselog.targets.set` |  | invalid_range, request_id ml-web-c76d0e14-0b15-49c7-a575-12fe1fc373ce, nothing applied |  |
| 8 | [08-energy.png](08-energy.png) | Edit (Macro & Energy): energy 1,900 kcal, SAVE TARGETS | `morselog.targets.set` | target_version tv-0012 | committed, version 2.24, request_id ml-web-84efbd90-df89-43de-ba70-1e9993d5619e | targets.get: energy 1,900 kcal |
| 9 | [09-past-date.png](09-past-date.png) | Targets in effect on Oct 1, 2026: the older version | `morselog.targets.history` |  | ok (read), version 2.24 | targets.get 2026-10-01: energy 1850 kcal, version tv-0006 |
|  |  |  | `morselog.biometrics.list` |  | ok (read), version 2.24 |  |
| 10 | [10-weight.png](10-weight.png) | Add weight 67.0 kg: the latest weight and the trend update | `morselog.biometrics.add` | reading bio-000559 rev 1 | committed, version 2.25, request_id ml-web-15dae1e6-3c5e-4dd6-b897-32916ac5702c | biometrics.list: 67 kg at 08:10; targets.get profile weight 67 kg |
