# Biometrics: the Add Biometric picker and form

Workflow `biometrics`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-picker.png](01-picker.png) | BIOMETRIC: the picker, with a search box, Recently used and All measures, CUSTOM MEASURE, and the measures with their latest readings | `morselog.measures.list` | date 2026-11-18 | ok (read), version 2.0 | biometrics.list 2026-08-19..2026-11-18: latest weight 67.6, cm-0003 1.5, blood_pressure 131/78 mmHg, waist 80.5, sleep 5.9, cm-0001 100, body_fat 30.4, glucose 94, steps 4,760, stress 8, mood 8, resting_heart_rate 66, hba1c 5.5, cholesterol_total 204, ldl_cholesterol 126, hdl_cholesterol 58, triglycerides 101, creatinine 0.8, vitamin_d_25oh 33 |
| 2 | [02-search.png](02-search.png) | Type “pres”: only Blood Pressure is left | `—` |  |  |  |
| 3 | [03-all-measures.png](03-all-measures.png) | All measures tab: the 42 kinds of measure in their groups | `—` |  |  |  |
| 4 | [04-weight-form.png](04-weight-form.png) | Choose Weight: the form, with its recent readings; type 67.4 kg at 7:30 AM | `morselog.biometrics.list` |  | ok (read), version 2.0 |  |
| 5 | [05-back.png](05-back.png) | Back: the picker again, on All measures | `—` |  |  |  |
| 6 | [06-weight-added.png](06-weight-added.png) | Choose Weight again, 67.4 kg at 7:30 AM, ADD TO DIARY: the reading shows under Biometrics | `morselog.biometrics.add` | reading bio-000816 rev 1 | committed, version 2.1, request_id ml-web-aa670581-f88b-4ea7-a26a-043d41f94517 | biometrics.list: bio-000816 67.4 kg 07:30 |
| 7 | [07-bp-added.png](07-bp-added.png) | BIOMETRIC, search “bp”, Enter: Blood Pressure; 132/84 mmHg, pulse 64, ADD TO DIARY: the reading is stored | `morselog.biometrics.add` | reading bio-000817 rev 1 | committed, version 2.2, request_id ml-web-281e98f7-1b47-4764-ae62-815d53df740d | biometrics.list: bio-000817 blood_pressure 132/84 mmHg pulse 64 |
| 8 | [08-glucose-added.png](08-glucose-added.png) | BIOMETRIC, All measures, Blood Glucose: 96 mg/dL fasting, ADD TO DIARY | `morselog.biometrics.add` | reading bio-000818 rev 1 | committed, version 2.3, request_id ml-web-e0b45b7d-4501-4d29-9a15-f210108fb3d0 | biometrics.list: glucose 96 fasting |
| 9 | [09-implausible.png](09-implausible.png) | Open ?add=biometric&kind=blood_pressure directly (the form; a reload keeps it); systolic 400, diastolic 84: the App refuses with implausible_value | `morselog.biometrics.add` |  | implausible_value, request_id ml-web-f7fa999d-b6a2-417c-b9ae-7120ac8d5482, nothing applied | biometrics.list: unchanged, 4 readings that day |
| 10 | [10-weight-edited.png](10-weight-edited.png) | Click the weight row: the form opens directly; change to 67.2, SAVE | `morselog.biometrics.update` | reading bio-000816 rev 2 | committed, version 2.4, request_id ml-web-02de7b10-5438-4501-95c9-49754f959200 | biometrics.list: bio-000816 67.2 kg, rev 2 |
| 11 | [11-weight-deleted.png](11-weight-deleted.png) | DELETE and confirm | `morselog.biometrics.delete` | reading bio-000816 rev 2 | committed, version 2.5, request_id ml-web-ccafc48e-43a9-498c-a31b-b8c9d2beffe0 | biometrics.list: bio-000816 gone |
