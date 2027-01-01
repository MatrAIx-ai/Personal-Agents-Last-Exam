# Targets and profile

Workflow `targets`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-open.webp](01-open.webp) | Rail: More, Targets + Profile | `morselog.targets.overview` |  | ok (read), version 2.35 | targets.get: energy 1850 kcal, version tv-0008 |
| 2 | [02-profile.webp](02-profile.webp) | The Profile card: name, sex, birth date, height, activity level, life stage and time zone, all editable | `—` |  |  | profile.get: female, 1990-04-12, 165 cm, light |
| 3 | [03-minerals.webp](03-minerals.webp) | Fixed Targets / Ratios views, then the Minerals tab: sodium is a professional limit | `—` |  |  |  |
| 4 | [04-override-needed.webp](04-override-needed.webp) | EDIT sodium, maximum 2,300 mg, SAVE: the App asks for a reason | `morselog.targets.set` |  | override_reason_required, request_id ml-web-78e22c88-e020-46bc-a9e7-ad0b2b14b454, nothing applied | targets.get: sodium maximum still 1,500 |
| 5 | [05-override-saved.webp](05-override-saved.webp) | Give the reason, SAVE TARGET: saved as an override with the reason in the history | `morselog.targets.set` | target_version tv-0011 | committed, version 2.36, request_id ml-web-756340de-184b-414d-ab0b-1c813c4bbd20 | targets.get: sodium maximum 2,300, override true |
| 6 | [06-vitamin-c.webp](06-vitamin-c.webp) | Vitamins tab, EDIT Vitamin C: minimum 90 mg with a reason | `morselog.targets.set` | target_version tv-0012 | committed, version 2.37, request_id ml-web-488addad-2459-4ad9-9b4d-82838d867847 | targets.get: vitamin C minimum 90, set by you |
| 7 | [07-invalid-range.webp](07-invalid-range.webp) | Fiber minimum 50 g above a maximum of 20 g: invalid_range | `morselog.targets.set` |  | invalid_range, request_id ml-web-8b2d00a8-77cf-47ba-a7b3-43674cbfa421, nothing applied |  |
| 8 | [08-macro-split.webp](08-macro-split.webp) | Ratios that add up to 105%, SAVE RATIOS: the App refuses (invalid_range), and the message says what to fix | `morselog.targets.set` |  | invalid_range, request_id ml-web-3cfb57c3-58fc-4c3b-8b4b-53e7455a129c, nothing applied |  |
| 9 | [09-energy.webp](09-energy.webp) | CHANGE ENERGY TARGET to 1,900 kcal and save | `morselog.targets.set` | target_version tv-0013 | committed, version 2.38, request_id ml-web-f70c55e4-00a1-404d-9554-68ba55d21f9b | targets.get: energy 1,900 kcal |
| 10 | [10-past-date.webp](10-past-date.webp) | Targets in effect on Oct 1, 2026: the older version | `morselog.targets.overview` | date 2026-10-01 | ok (read), version 2.38 | targets.get 2026-10-01: energy 1950 kcal, version tv-0006 |
| 11 | [11-weight.webp](11-weight.webp) | Add weight 67.0 kg: the latest weight and the trend update | `morselog.biometrics.add` | reading bio-000820 rev 1 | committed, version 2.39, request_id ml-web-58533923-db75-448f-b351-f51d09b05835 | biometrics.list: 67 kg at 08:10; targets.get profile weight 67 kg |
