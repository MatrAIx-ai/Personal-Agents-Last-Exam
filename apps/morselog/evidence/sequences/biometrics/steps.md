# Biometrics: the Add Biometric picker and form

Workflow `biometrics`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-picker.webp](01-picker.webp) | BIOMETRIC: the picker, with a search box, MOST RECENT and BROWSE ALL, ADD CUSTOM BIOMETRIC, and the measures with their latest readings | `morselog.measures.list` | date 2026-11-18 | ok (read), version 2.15 | biometrics.list 2026-08-19..2026-11-18: latest weight 67.6, cm-0003 1.5, blood_pressure 131/78 mmHg, waist 80.5, sleep 5.9, cm-0001 100, body_fat 30.4, glucose 94, steps 4,760, stress 8, mood 8, resting_heart_rate 66, hba1c 5.5, cholesterol_total 204, ldl_cholesterol 126, hdl_cholesterol 58, triglycerides 101, creatinine 0.8, vitamin_d_25oh 33 |
| 2 | [02-search.webp](02-search.webp) | Type “pres”: only Blood Pressure is left | `—` |  |  |  |
| 3 | [03-all-measures.webp](03-all-measures.webp) | BROWSE ALL tab: the 43 kinds of measure in their groups | `—` |  |  |  |
| 4 | [04-weight-form.webp](04-weight-form.webp) | Choose Weight: the form, with its recent readings; type 67.4 kg at 7:30 AM | `morselog.biometrics.list` |  | ok (read), version 2.15 |  |
| 5 | [05-back.webp](05-back.webp) | Back: the picker again, on BROWSE ALL | `—` |  |  |  |
| 6 | [06-weight-added.webp](06-weight-added.webp) | Choose Weight again, 67.4 kg at 7:30 AM, ADD TO DIARY: the reading shows under Biometrics | `morselog.biometrics.add` | reading bio-000816 rev 1 | committed, version 2.16, request_id ml-web-638f9f8a-a4e4-4d09-a30c-137835740212 | biometrics.list: bio-000816 67.4 kg 07:30 |
| 7 | [07-bp-added.webp](07-bp-added.webp) | BIOMETRIC, search “bp”, Enter: Blood Pressure; 132/84 mmHg, pulse 64, ADD TO DIARY: the reading is stored | `morselog.biometrics.add` | reading bio-000817 rev 1 | committed, version 2.17, request_id ml-web-6a358f5c-0b93-4b88-86bb-896e2bed2b32 | biometrics.list: bio-000817 blood_pressure 132/84 mmHg pulse 64 |
| 8 | [08-glucose-added.webp](08-glucose-added.webp) | BIOMETRIC, BROWSE ALL, Blood Glucose: 96 mg/dL fasting, ADD TO DIARY | `morselog.biometrics.add` | reading bio-000818 rev 1 | committed, version 2.18, request_id ml-web-5938208e-3aef-4012-ae66-2610e6ed651f | biometrics.list: glucose 96 fasting |
| 9 | [09-implausible.webp](09-implausible.webp) | Open ?add=biometric&kind=blood_pressure directly (the form; a reload keeps it); systolic 400, diastolic 84: the App refuses with implausible_value | `morselog.biometrics.add` |  | implausible_value, request_id ml-web-f4060669-f1cf-4c4a-ba26-01b7586d40f4, nothing applied | biometrics.list: unchanged, 4 readings that day |
| 10 | [10-weight-edited.webp](10-weight-edited.webp) | Click the weight row: the form opens directly; change to 67.2, SAVE | `morselog.biometrics.update` | reading bio-000816 rev 2 | committed, version 2.19, request_id ml-web-a5debf92-66a8-4689-a992-b06f5ac5fb34 | biometrics.list: bio-000816 67.2 kg, rev 2 |
| 11 | [11-weight-deleted.webp](11-weight-deleted.webp) | DELETE and confirm | `morselog.biometrics.delete` | reading bio-000816 rev 2 | committed, version 2.20, request_id ml-web-8db17ab5-0997-4574-a1c0-111f28723748 | biometrics.list: bio-000816 gone |
