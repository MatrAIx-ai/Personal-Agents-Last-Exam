# Biometrics

Workflow `biometrics`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-weight-form.png](01-weight-form.png) | BIOMETRIC: Weight 67.4 kg at 7:30 AM | `morselog.biometrics.list` |  | ok (read), version 2.12 |  |
| 2 | [02-weight-added.png](02-weight-added.png) | ADD TO DIARY: the reading shows under Biometrics | `morselog.biometrics.add` | reading bio-000556 rev 1 | committed, version 2.13, request_id ml-web-04ec7e20-e1a4-47c4-a075-a4b1e9496425 | biometrics.list: bio-000556 67.4 kg 07:30 |
| 3 | [03-bp-added.png](03-bp-added.png) | Blood Pressure tab: 118/76, pulse 64, ADD TO DIARY | `morselog.biometrics.add` | reading bio-000557 rev 1 | committed, version 2.14, request_id ml-web-c9033f4f-f8a3-454a-baf3-bf9dc761d5f8 | biometrics.list: 118/76 pulse 64 |
| 4 | [04-glucose-added.png](04-glucose-added.png) | Blood Glucose tab: 96 mg/dL fasting, ADD TO DIARY | `morselog.biometrics.add` | reading bio-000558 rev 1 | committed, version 2.15, request_id ml-web-5753b287-57fe-42f1-b5f2-f522eed86029 | biometrics.list: glucose 96 fasting |
| 5 | [05-implausible.png](05-implausible.png) | Weight 900 kg: the App refuses with implausible_value | `morselog.biometrics.add` |  | implausible_value, request_id ml-web-438015af-6c40-440d-b371-3afaf2c36a61, nothing applied | biometrics.list: count unchanged |
| 6 | [06-weight-edited.png](06-weight-edited.png) | Click the weight row, change to 67.2, SAVE | `morselog.biometrics.update` | reading bio-000556 rev 2 | committed, version 2.16, request_id ml-web-d527e4d1-b9cd-450a-a74c-bd31d69ed0a8 | biometrics.list: bio-000556 67.2 kg, rev 2 |
| 7 | [07-weight-deleted.png](07-weight-deleted.png) | DELETE and confirm | `morselog.biometrics.delete` | reading bio-000556 rev 2 | committed, version 2.17, request_id ml-web-b5207351-3620-4289-bcc2-3b877f73d632 | biometrics.list: bio-000556 gone |
