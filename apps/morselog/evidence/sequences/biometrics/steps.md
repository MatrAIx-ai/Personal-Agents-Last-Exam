# Biometrics: the Add Biometric picker and form

Workflow `biometrics`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-picker.png](01-picker.png) | BIOMETRIC: the picker, with a search box, Recently used and All measures, Custom measure disabled “Not offered in Morselog”, and the measures with their latest readings | `morselog.biometrics.list` |  | ok (read), version 2.12 | biometrics.list 2026-08-19..2026-11-18: latest weight 67.6 kg, blood_pressure 131/78 mmHg, pulse 70, glucose 94 mg/dL, fasting |
| 2 | [02-search.png](02-search.png) | Type “pres”: only Blood Pressure is left | `—` |  |  |  |
| 3 | [03-all-measures.png](03-all-measures.png) | All measures tab: Weight, Blood Pressure and Blood Glucose | `—` |  |  |  |
| 4 | [04-weight-form.png](04-weight-form.png) | Choose Weight: the form, with its recent readings; type 67.4 kg at 7:30 AM | `—` |  |  |  |
| 5 | [05-back.png](05-back.png) | Back: the picker again, on All measures | `—` |  |  |  |
| 6 | [06-weight-added.png](06-weight-added.png) | Choose Weight again, 67.4 kg at 7:30 AM, ADD TO DIARY: the reading shows under Biometrics | `morselog.biometrics.add` | reading bio-000556 rev 1 | committed, version 2.13, request_id ml-web-a2b8cdb9-a178-4a73-852c-71dd399c7331 | biometrics.list: bio-000556 67.4 kg 07:30 |
| 7 | [07-bp-added.png](07-bp-added.png) | BIOMETRIC, search “bp”, Enter: Blood Pressure; 132/84 mmHg, pulse 64, ADD TO DIARY: the reading is stored | `morselog.biometrics.add` | reading bio-000557 rev 1 | committed, version 2.14, request_id ml-web-f949a510-5091-4ee2-a1a4-7fdac5b35396 | biometrics.list: bio-000557 blood_pressure 132/84 mmHg pulse 64 |
| 8 | [08-glucose-added.png](08-glucose-added.png) | BIOMETRIC, All measures, Blood Glucose: 96 mg/dL fasting, ADD TO DIARY | `morselog.biometrics.add` | reading bio-000558 rev 1 | committed, version 2.15, request_id ml-web-9dca237d-71cd-4720-acc9-a0e5899a5570 | biometrics.list: glucose 96 fasting |
| 9 | [09-implausible.png](09-implausible.png) | Open ?add=biometric&kind=blood_pressure directly (the form; a reload keeps it); systolic 400, diastolic 84: the App refuses with implausible_value | `morselog.biometrics.add` |  | implausible_value, request_id ml-web-0e2cc29e-f51e-4813-96e8-0dc11a1e34b9, nothing applied | biometrics.list: unchanged, 4 readings that day |
| 10 | [10-weight-edited.png](10-weight-edited.png) | Click the weight row: the form opens directly; change to 67.2, SAVE | `morselog.biometrics.update` | reading bio-000556 rev 2 | committed, version 2.16, request_id ml-web-fb2fd6e3-8f90-4871-8fb1-c1296c1f83ba | biometrics.list: bio-000556 67.2 kg, rev 2 |
| 11 | [11-weight-deleted.png](11-weight-deleted.png) | DELETE and confirm | `morselog.biometrics.delete` | reading bio-000556 rev 2 | committed, version 2.17, request_id ml-web-f2a535c8-3591-474e-905e-95b0be94144c | biometrics.list: bio-000556 gone |
