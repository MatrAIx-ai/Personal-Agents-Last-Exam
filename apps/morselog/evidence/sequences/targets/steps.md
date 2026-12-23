# Targets and profile

Workflow `targets`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-open.png](01-open.png) | Rail: More, Targets | `morselog.targets.overview` |  | ok (read), version 2.0 | targets.get: energy 1850 kcal, version tv-0008 |
| 2 | [02-profile.png](02-profile.png) | The Profile card: name, sex, birth date, height, activity level, life stage and time zone, all editable | `—` |  |  | profile.get: female, 1990-04-12, 165 cm, moderately_active |
| 3 | [03-minerals.png](03-minerals.png) | Fixed Targets / Ratios views, then the Minerals tab: sodium is a professional limit | `—` |  |  |  |
| 4 | [04-override-needed.png](04-override-needed.png) | EDIT sodium, maximum 2,300 mg, SAVE: the App asks for an override reason | `morselog.targets.set` |  | override_reason_required, request_id ml-web-7cc13bad-58ae-4a7d-b901-d439afff43f9, nothing applied | targets.get: sodium maximum still 1,500 |
| 5 | [05-override-saved.png](05-override-saved.png) | Give the reason, SAVE TARGET: saved as an override with the reason in the history | `morselog.targets.set` | target_version tv-0011 | committed, version 2.1, request_id ml-web-e743b535-0f28-4083-9265-d24dc065250e | targets.get: sodium maximum 2,300, override true |
| 6 | [06-vitamin-c.png](06-vitamin-c.png) | Vitamins tab, EDIT Vitamin C: minimum 90 mg with a reason | `morselog.targets.set` | target_version tv-0012 | committed, version 2.2, request_id ml-web-67ca964f-31ed-4d73-a54e-5bc834898016 | targets.get: vitamin C minimum 90, set by you |
| 7 | [07-invalid-range.png](07-invalid-range.png) | Fiber minimum 50 g above a maximum of 20 g: invalid_range | `morselog.targets.set` |  | invalid_range, request_id ml-web-101c1c0d-5a44-4972-98ed-1c5a1295bc95, nothing applied |  |
| 8 | [08-macro-split.png](08-macro-split.png) | Ratios that add up to 105%, SAVE RATIOS: the App refuses (invalid_range), and the message says what to fix | `morselog.targets.set` |  | invalid_range, request_id ml-web-2e61475b-f479-47da-9780-eec0ba8fb728, nothing applied |  |
| 9 | [09-energy.png](09-energy.png) | CHANGE ENERGY TARGET to 1,900 kcal and save | `morselog.targets.set` | target_version tv-0013 | committed, version 2.3, request_id ml-web-73f73a4d-965b-4958-8b4b-54ba6dbe8526 | targets.get: energy 1,900 kcal |
| 10 | [10-past-date.png](10-past-date.png) | Targets in effect on Oct 1, 2026: the older version | `morselog.targets.overview` | date 2026-10-01 | ok (read), version 2.3 | targets.get 2026-10-01: energy 1950 kcal, version tv-0006 |
| 11 | [11-weight.png](11-weight.png) | Add weight 67.0 kg: the latest weight and the trend update | `morselog.biometrics.add` | reading bio-000816 rev 1 | committed, version 2.4, request_id ml-web-a9f11029-7b13-4bd9-81cd-4f02f57e7e0b | biometrics.list: 67 kg at 08:10; targets.get profile weight 67 kg |
