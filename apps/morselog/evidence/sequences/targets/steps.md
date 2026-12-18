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
| 2 | [02-profile.png](02-profile.png) | The Profile card: sex, age and birth date, height, activity level, latest weight and time zone; Edit profile is disabled “Not offered in Morselog” | `—` |  |  | targets.get profile: female, age 36, 165 cm, moderately_active, 67.6 kg |
| 3 | [03-minerals.png](03-minerals.png) | Fixed Targets / Ratios views, then the Minerals tab: sodium is a professional limit | `morselog.targets.history` |  | ok (read), version 2.21 |  |
|  |  |  | `morselog.biometrics.list` |  | ok (read), version 2.21 |  |
| 4 | [04-override-needed.png](04-override-needed.png) | EDIT sodium, maximum 2,300 mg, SAVE: the App asks for an override reason | `morselog.targets.set` |  | override_reason_required, request_id ml-web-f9c37376-50c4-44ed-a94f-d69c7536d47e, nothing applied | targets.get: sodium maximum still 1,500 |
| 5 | [05-override-saved.png](05-override-saved.png) | Give the reason, SAVE TARGET: saved as an override with the reason in the history | `morselog.targets.set` | target_version tv-0010 | committed, version 2.22, request_id ml-web-af2c8137-2245-4381-ac8a-1afb82993c82 | targets.get: sodium maximum 2,300, override true |
| 6 | [06-vitamin-c.png](06-vitamin-c.png) | Vitamins tab, EDIT Vitamin C: minimum 90 mg with a reason | `morselog.targets.set` | target_version tv-0011 | committed, version 2.23, request_id ml-web-ad2cd298-43a4-46ec-ba69-a937c5571552 | targets.get: vitamin C minimum 90, set by you |
| 7 | [07-invalid-range.png](07-invalid-range.png) | Fiber minimum 50 g above a maximum of 20 g: invalid_range | `morselog.targets.set` |  | invalid_range, request_id ml-web-bc4599ed-a5e2-4cd9-98ad-dd166e60cabe, nothing applied |  |
| 8 | [08-macro-split.png](08-macro-split.png) | Edit energy and macros: shares that add up to 105%: the App refuses (invalid_range), and the headline says what to fix | `morselog.targets.set` |  | invalid_range, request_id ml-web-778162b8-bf39-4815-ae12-1dc065198fb4, nothing applied |  |
| 9 | [09-energy.png](09-energy.png) | Protein back to 25%, energy 1,900 kcal, SAVE TARGETS | `morselog.targets.set` | target_version tv-0012 | committed, version 2.24, request_id ml-web-e2913dca-02ed-439d-8978-cc2c06ddb899 | targets.get: energy 1,900 kcal |
| 10 | [10-past-date.png](10-past-date.png) | Targets in effect on Oct 1, 2026: the older version | `morselog.targets.history` |  | ok (read), version 2.24 | targets.get 2026-10-01: energy 1850 kcal, version tv-0006 |
|  |  |  | `morselog.biometrics.list` |  | ok (read), version 2.24 |  |
| 11 | [11-weight.png](11-weight.png) | Add weight 67.0 kg: the latest weight and the trend update | `morselog.biometrics.add` | reading bio-000559 rev 1 | committed, version 2.25, request_id ml-web-04a4ca6e-db0e-4846-ac81-9b9f22831717 | biometrics.list: 67 kg at 08:10; targets.get profile weight 67 kg |
