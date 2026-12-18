# Search: specialty, ZIP and plan; the list and the map from one result; language, Saturday, sort and paging

Workflow `search`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-11-18 09:00 America/Los_Angeles; the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-home.png](01-home.png) | Open the home page: the search bar (care, ZIP, insurance), plan tiles, clinician rows and popular specialties | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.specialties.list` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.plans.list` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"family-medicine","sort":"rating","zip":"90034"}` | 16 results, page 1 of 2: prv-0105, prv-0003, prv-0142, prv-0038, prv-0119, prv-0172, prv-0035, prv-0135, prv-0151, prv-0265 | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","sort":"soonest","zip":"90034"}` | 44 results, page 1 of 5: prv-0269, prv-0010, prv-0115, prv-0127, prv-0137, prv-0150, prv-0034, prv-0053, prv-0112, prv-0207 | ok (read), version 3.0 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"upcoming"}` | 5 appointments (upcoming) | ok (read), version 3.0 |  |
| 2 | [02-suggest.png](02-suggest.png) | Type “Pediatric” in the care field: matching specialties are suggested (from specialties.list) | No App call |  |  |  |  |
| 3 | [03-plan-picker.png](03-plan-picker.png) | Pick Pediatrician, type ZIP 90034, open Insurance: the plan picker shows the plans on file and every carrier | No App call |  |  |  |  |
| 4 | [04-results.png](04-results.png) | Search: 28 in-network pediatricians for Mia’s plan near 90034; the numbered map pins are the list rows in the same order | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 | search (Agent): 28 results, 1=prv-0010, 2=prv-0115, 3=prv-0127, 4=prv-0150, 5=prv-0034, 6=prv-0053, 7=prv-0009, 8=prv-0063, 9=prv-0275, 10=prv-0030 |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","plan_id":"harborline-epo","patient_id":"pat-003","date_from":"2026-11-18","date_to":"2026-11-30"}` | 28 results, page 1 of 3: prv-0010, prv-0115, prv-0127, prv-0150, prv-0034, prv-0053, prv-0009, prv-0063, prv-0275, prv-0030 | ok (read), version 3.0 |  |
| 5 | [05-mandarin.png](05-mandarin.png) | More filters, Language: Mandarin, Show results: 4 providers, every one speaks Mandarin | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 | languages: prv-0034 English/Mandarin; prv-0030 English/Mandarin; prv-0100 English/Mandarin/Cantonese; prv-0234 English/Mandarin |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","plan_id":"harborline-epo","patient_id":"pat-003","language":"Mandarin","date_from":"2026-11-18","date_to":"2026-11-30"}` | 4 results, page 1 of 1: prv-0034, prv-0030, prv-0100, prv-0234 | ok (read), version 3.0 |  |
| 6 | [06-saturday.png](06-saturday.png) | Dates: first day 2026-11-21, Only this day, Apply: 3 Mandarin-speaking pediatricians with a Saturday opening | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 | providers.availability 2026-11-21: prv-0100 11 open; prv-0034 6 open; prv-0234 3 open |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","plan_id":"harborline-epo","patient_id":"pat-003","language":"Mandarin","date_from":"2026-11-21","date_to":"2026-11-21"}` | 3 results, page 1 of 1: prv-0100, prv-0034, prv-0234 | ok (read), version 3.0 |  |
| 7 | [07-sorted.png](07-sorted.png) | Dates: From today, then Sort: Closest first: distances 3, 3.7, 3.8, 3.9 mi | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","plan_id":"harborline-epo","patient_id":"pat-003","language":"Mandarin","sort":"distance","date_from":"2026-11-18","date_to":"2026-11-30"}` | 4 results, page 1 of 1: prv-0034, prv-0030, prv-0100, prv-0234 | ok (read), version 3.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 8 | [08-broader.png](08-broader.png) | More filters, Clear: 28 providers in 3 page(s) | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","plan_id":"harborline-epo","patient_id":"pat-003","sort":"distance","date_from":"2026-11-18","date_to":"2026-11-30"}` | 28 results, page 1 of 3: prv-0009, prv-0010, prv-0019, prv-0034, prv-0050, prv-0053, prv-0077, prv-0115, prv-0127, prv-0130 | ok (read), version 3.0 |  |
| 9 | [09-page-2.png](09-page-2.png) | Next page: page 2 of 3, 10 rows, pins 11, 12, 13, 14, 15, 16, 17, 18, 19, 20 | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 | search page 2 (Agent): prv-0232, prv-0258, prv-0262, prv-0277, prv-0061, prv-0092, prv-0126, prv-0218, prv-0275, prv-0030 |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","plan_id":"harborline-epo","patient_id":"pat-003","sort":"distance","date_from":"2026-11-18","date_to":"2026-11-30","page":2}` | 28 results, page 2 of 3: prv-0232, prv-0258, prv-0262, prv-0277, prv-0061, prv-0092, prv-0126, prv-0218, prv-0275, prv-0030 | ok (read), version 3.0 |  |
