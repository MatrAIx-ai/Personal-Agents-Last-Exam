# Search: specialty, place and plan; the list and the map from one result; language, Saturday, sort and paging

Workflow `search`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-home.webp](01-home.webp) | Open the home page | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.locations.list` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.specialties.list` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.plans.list` | `{"metro":"la"}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"primary-care-doctors","sort":"rating","metro":"la"}` | 53 results, page 1 of 6: prv-z601686, prv-z860566, prv-z492234, prv-z601676, prv-z780936, prv-z601708, prv-z601672, prv-z601687, prv-z601671, prv-z462768 | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"family-physicians","sort":"rating","metro":"la"}` | 42 results, page 1 of 5: prv-z601686, prv-z601676, prv-z780936, prv-z601708, prv-z601672, prv-z601687, prv-z601671, prv-z462768, prv-z601695, prv-1023293016 | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"internists","sort":"rating","metro":"la"}` | 86 results, page 1 of 9: prv-z860566, prv-z492234, prv-1003173949, prv-1003914227, prv-1023293016, prv-1023707973, prv-1033150933, prv-1043770225, prv-1083645550, prv-1083652283 | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"dentists","sort":"soonest","zip":"90034"}` | 15 results, page 1 of 2: prv-1124543574, prv-1477380228, prv-1528155819, prv-1821250796, prv-1700181880, prv-1780545533, prv-1396964086, prv-1164988846, prv-1851210322, prv-1760906465 | ok (read), version 3.0 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"past","status":"completed"}` | 62 appointments (past) | ok (read), version 3.0 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"upcoming"}` | 5 appointments (upcoming) | ok (read), version 3.0 |  |
|  |  |  | `visitwise.care_team.get` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.hospitals.list` | `{}` |  | ok (read), version 3.0 |  |
| 2 | [02-suggest.webp](02-suggest.webp) | Type “Pediatric”: specialties, conditions and names are suggested | `—` |  |  |  |  |
| 3 | [03-plan-picker.webp](03-plan-picker.webp) | Pick Pediatrician, type ZIP 90034, open Insurance: the plans on file and every carrier | `—` |  |  |  |  |
| 4 | [04-results.webp](04-results.webp) | Find care: 10 in-network pediatricians for Mia’s plan; the numbered pins are the rows | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","plan_id":"aetna-ppo","patient_id":"pat-003","date_from":"2026-12-19","date_to":"2026-12-31"}` | 10 results, page 1 of 1: prv-1235219031, prv-1689201543, prv-z740118, prv-1285635102, prv-1083973036, prv-1891314563, prv-1942358916, prv-1548449622, prv-z12637, prv-1437680378 | ok (read), version 3.0 |  |
| 5 | [05-language.webp](05-language.webp) | More filters, Languages spoken: Farsi: 1 provider | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","plan_id":"aetna-ppo","patient_id":"pat-003","language":"Farsi","date_from":"2026-12-19","date_to":"2026-12-31"}` | 1 results, page 1 of 1: prv-z12637 | ok (read), version 3.0 |  |
| 6 | [06-saturday.webp](06-saturday.webp) | Date & time: 2026-12-26, Only this day: 1 provider | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","plan_id":"aetna-ppo","patient_id":"pat-003","language":"Farsi","date_from":"2026-12-26","date_to":"2026-12-26"}` | 1 results, page 1 of 1: prv-z12637 | ok (read), version 3.0 |  |
| 7 | [07-sorted.webp](07-sorted.webp) | Sort: Distance: 1.6, 1.8, 2.6, 2.7, 3.9, 4, 4.4, 4.7, 7.3, 7.4 miles | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","sort":"distance","date_from":"2026-12-19","date_to":"2026-12-31"}` | 15 results, page 1 of 2: prv-1689201543, prv-z740118, prv-1235219031, prv-z340286, prv-1992387443, prv-1285635102, prv-z12637, prv-1437680378, prv-1043359284, prv-1548449622 | ok (read), version 3.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 8 | [08-page-2.webp](08-page-2.webp) | Next page: page 2 of 43 | `visitwise.household.get` | `{}` |  | ok (read), version 3.0 |  |
|  |  |  | `visitwise.search` | `{"zip":"90034","date_from":"2026-12-19","date_to":"2026-12-31","page":2}` | 429 results, page 2 of 43: prv-1225072481, prv-1366405276, prv-1629209085, prv-1881636496, prv-1033268941, prv-1053032045, prv-1053836932, prv-1073261806, prv-1083354179, prv-1083957989 | ok (read), version 3.0 |  |
