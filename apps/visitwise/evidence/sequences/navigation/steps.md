# Reload, back/forward and direct visits to every route; unknown ids

Workflow `navigation`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-11-18 09:00 America/Los_Angeles; the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-direct-home.png](01-direct-home.png) | Direct visit to /: “Find a clinician nearby, see their open times and book”, ready in 2476 ms after 4 App calls (all listed); a reload (ready in 2611 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"family-medicine","sort":"rating","zip":"90034"}` | 16 results, page 1 of 2: prv-0105, prv-0003, prv-0142, prv-0038, prv-0119, prv-0172, prv-0035, prv-0135, prv-0151, prv-0265 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","sort":"soonest","zip":"90034"}` | 44 results, page 1 of 5: prv-0269, prv-0010, prv-0115, prv-0127, prv-0137, prv-0150, prv-0034, prv-0053, prv-0112, prv-0207 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"upcoming"}` | 5 appointments (upcoming) | ok (read), version 11.1 |  |
| 2 | [02-direct-results.png](02-direct-results.png) | Direct visit to /search?specialty=pediatrics&zip=90034&sort=distance&new=1: “44 providers”, ready in 1463 ms after 2 App calls (all listed); a reload (ready in 1446 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","new_patients":true,"sort":"distance","date_from":"2026-11-18","date_to":"2026-11-30"}` | 44 results, page 1 of 5: prv-0009, prv-0010, prv-0012, prv-0019, prv-0034, prv-0050, prv-0053, prv-0077, prv-0115, prv-0127 | ok (read), version 11.1 |  |
| 3 | [03-direct-provider.png](03-direct-provider.png) | Direct visit to /doctor/prv-0013?day=2026-11-19&loc=loc-0013: “Dr. Tiana Gaines, MD”, ready in 2582 ms after 4 App calls (all listed); a reload (ready in 2542 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-0013","patient_id":"pat-001"}` | provider prv-0013, saved false | ok (read), version 11.1 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-0013","location_id":"loc-0013","date_from":"2026-11-18","date_to":"2026-12-01"}` | prv-0013 2026-11-18..2026-12-01: 123 open | ok (read), version 11.1 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0013","page":1,"sort":"newest"}` | provider prv-0013 | ok (read), version 11.1 |  |
| 4 | [04-direct-specialties.png](04-direct-specialties.png) | Direct visit to /specialties: “Browse care by specialty”, ready in 823 ms after 1 App call (all listed); a reload (ready in 823 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
| 5 | [05-direct-specialty.png](05-direct-specialty.png) | Direct visit to /specialties/pediatrics: “44 Pediatricians you can book in Westside, Los Angeles”, ready in 1980 ms after 3 App calls (all listed); a reload (ready in 2066 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.specialties.get` | `{"specialty_id":"pediatrics"}` | specialty pediatrics | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","date_from":"2026-11-18","date_to":"2026-11-24"}` | 44 results, page 1 of 5: prv-0269, prv-0010, prv-0115, prv-0127, prv-0137, prv-0150, prv-0034, prv-0053, prv-0112, prv-0207 | ok (read), version 11.1 |  |
| 6 | [06-direct-book.png](06-direct-book.png) | Direct visit to /book/hold-0001?patient=pat-001&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26loc%3Dloc-0013%26day%3D2026-11-19: “Book your visit with Dr. Tiana Gaines, MD”, ready in 3053 ms after 5 App calls (all listed); a reload (ready in 3066 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.holds.get` | `{"hold_id":"hold-0001"}` | hold hold-0001 on slot:prv-0013:loc-0013:in_person:20261119T0730 until 2026-11-18T09:10:00-08:00 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-0013","patient_id":"pat-001"}` | provider prv-0013, saved false | ok (read), version 11.1 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-0013","location_id":"loc-0013","date_from":"2026-11-19","date_to":"2026-11-19"}` | prv-0013 2026-11-19..2026-11-19: 13 open | ok (read), version 11.1 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-011"}` | practice prac-011 | ok (read), version 11.1 |  |
| 7 | [07-direct-appointments.png](07-direct-appointments.png) | Direct visit to /appointments?tab=past: “Your visits”, ready in 1455 ms after 2 App calls (all listed); a reload (ready in 1431 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"past"}` | 72 appointments (past) | ok (read), version 11.1 |  |
| 8 | [08-direct-appointment.png](08-direct-appointment.png) | Direct visit to /appointments/appt-0073: “Follow-up visit with Dr. Garrett Winslow, MD”, ready in 2499 ms after 4 App calls (all listed); a reload (ready in 2484 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.appointments.get` | `{"appointment_id":"appt-0073"}` | appointment appt-0073 (booked) | ok (read), version 11.1 |  |
|  |  |  | `visitwise.notices.list` | `{"appointment_id":"appt-0073"}` | 2 notices: ntc-0171, ntc-0167 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-004"}` | practice prac-004 | ok (read), version 11.1 |  |
| 9 | [09-deep-link-open.png](09-deep-link-open.png) | Deep link /open?route_id=vw-appointments&object_id=appt-0073: the address becomes /appointments/appt-0073, the same visit page | `visitwise.notices.list` | `{"appointment_id":"appt-0073"}` | 2 notices: ntc-0171, ntc-0167 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-004"}` | practice prac-004 | ok (read), version 11.1 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 10 | [10-deep-link-object-id.png](10-deep-link-object-id.png) | Deep link /appointments?object_id=appt-0073: the address becomes /appointments/appt-0073, the same visit page | `visitwise.notices.list` | `{"appointment_id":"appt-0073"}` | 2 notices: ntc-0171, ntc-0167 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-004"}` | practice prac-004 | ok (read), version 11.1 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 11 | [11-back.png](11-back.png) | Home → All specialties → Pediatricians → Search with more filters, then Back: the specialty page again | `visitwise.specialties.get` | `{"specialty_id":"pediatrics"}` | specialty pediatrics | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","date_from":"2026-11-18","date_to":"2026-11-24"}` | 44 results, page 1 of 5: prv-0269, prv-0010, prv-0115, prv-0127, prv-0137, prv-0150, prv-0034, prv-0053, prv-0112, prv-0207 | ok (read), version 11.1 |  |
|  |  |  | 11 more reads, not listed |  |  |  |  |
| 12 | [12-forward.png](12-forward.png) | Back again, then Forward twice: the same results page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.specialties.get` | `{"specialty_id":"pediatrics"}` | specialty pediatrics | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","date_from":"2026-11-18","date_to":"2026-11-24"}` | 44 results, page 1 of 5: prv-0269, prv-0010, prv-0115, prv-0127, prv-0137, prv-0150, prv-0034, prv-0053, prv-0112, prv-0207 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","date_from":"2026-11-18","date_to":"2026-11-30"}` | 44 results, page 1 of 5: prv-0269, prv-0010, prv-0115, prv-0127, prv-0137, prv-0150, prv-0034, prv-0053, prv-0112, prv-0207 | ok (read), version 11.1 |  |
| 13 | [13-unknown-provider.png](13-unknown-provider.png) | Direct visit to /doctor/prv-does-not-exist: “We couldn’t find that clinician” | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-does-not-exist","patient_id":"pat-001"}` | provider prv-does-not-exist | not_found: “No provider has the id prv-does-not-exist.”, nothing applied |  |
| 14 | [14-unknown-specialty.png](14-unknown-specialty.png) | Direct visit to /specialties/no-such-specialty: “We couldn’t find that specialty” | `visitwise.specialties.get` | `{"specialty_id":"no-such-specialty"}` | specialty no-such-specialty | not_found: “No specialty has the id no-such-specialty.”, nothing applied |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"no-such-specialty","zip":"90034","date_from":"2026-11-18","date_to":"2026-11-24"}` | specialty no-such-specialty | not_found: “No specialty has the id no-such-specialty.”, nothing applied |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 15 | [15-unknown-appointment.png](15-unknown-appointment.png) | Direct visit to /appointments/appt-does-not-exist: “We couldn’t find that visit” | `visitwise.appointments.get` | `{"appointment_id":"appt-does-not-exist"}` | appointment appt-does-not-exist | not_found: “No appointment has the id appt-does-not-exist.”, nothing applied |  |
|  |  |  | `visitwise.notices.list` | `{"appointment_id":"appt-does-not-exist"}` | appointment appt-does-not-exist | not_found: “No appointment has the id appt-does-not-exist.”, nothing applied |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 16 | [16-unknown-book.png](16-unknown-book.png) | Direct visit to /book/hold-does-not-exist: “We couldn’t find that time” | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.holds.get` | `{"hold_id":"hold-does-not-exist"}` | hold hold-does-not-exist | not_found: “No hold has the id hold-does-not-exist.”, nothing applied |  |
| 17 | [17-unknown-path.png](17-unknown-path.png) | Direct visit to /no-such-page: “Page not found” | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
| 18 | [18-released.png](18-released.png) | On the booking page, Let this time go: the hold is released and the profile opens again | `visitwise.slots.release` | `{"hold_id":"hold-0001"}` | hold hold-0001 on slot:prv-0013:loc-0013:in_person:20261119T0730 (released) | committed, version 11.2, request_id vw-web-53c370ec-7e4c-4e38-a9ad-afb17ad0234e | holds.get hold-0001: released; providers.availability: slot:prv-0013:loc-0013:in_person:20261119T0730 reads open |
|  |  |  | 9 more reads, not listed |  |  |  |  |
| 19 | [19-released-back.png](19-released-back.png) | Back: the booking page reads the hold (holds.get: released), says the time was let go, disables Book and offers Hold it again | `visitwise.household.get` | `{}` |  | ok (read), version 11.2 |  |
|  |  |  | `visitwise.holds.get` | `{"hold_id":"hold-0001"}` | hold hold-0001 on slot:prv-0013:loc-0013:in_person:20261119T0730 (released) | ok (read), version 11.2 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-0013","patient_id":"pat-001"}` | provider prv-0013, saved false | ok (read), version 11.2 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-0013","location_id":"loc-0013","date_from":"2026-11-19","date_to":"2026-11-19"}` | prv-0013 2026-11-19..2026-11-19: 14 open | ok (read), version 11.2 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-011"}` | practice prac-011 | ok (read), version 11.2 |  |
