# Phone width: every page at 390 × 844

Workflow `phone-width`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 390×844.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

Each page is a direct visit in a 390 × 844 window. The check (`evidence/layout/page-width.js`, through `tests/browser/support/width.cjs`) measures how wide the page is laid out, the texts that run past the window and the texts a box cuts off at its edge; a box that scrolls sideways on its own (a carousel, a chip row) is left out. A control whose box passes the window, outside such a box, is out of reach. The screenshots show the first screen of each page.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-home.png](01-home.png) | Home (/): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.search` | `{"specialty_id":"pediatricians","sort":"soonest","zip":"90034"}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 16.1 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"upcoming"}` | 2 appointments (upcoming) | ok (read), version 16.1 |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 2 | [02-results.png](02-results.png) | Results (/search?specialty=pediatricians&zip=90034): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.household.get` | `{}` |  | ok (read), version 16.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-31"}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 16.1 |  |
| 3 | [03-results-plan.png](03-results-plan.png) | Results for the account holder’s plan (/search?zip=90034&plan=aetna-ppo&patient=pat-001): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.household.get` | `{}` |  | ok (read), version 16.1 |  |
|  |  |  | `visitwise.search` | `{"zip":"90034","plan_id":"aetna-ppo","patient_id":"pat-001","date_from":"2026-12-19","date_to":"2026-12-31"}` | 3 results, page 1 of 1: prv-z740118, prv-z823413, prv-z12637 | ok (read), version 16.1 |  |
| 4 | [04-profile.png](04-profile.png) | Provider profile (/doctor/prv-z740118): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.reviews.list` | `{"provider_id":"prv-z740118","page":1,"sort":"newest"}` | provider prv-z740118 | ok (read), version 16.1 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-z740118","location_id":"loc-ghdkiabpml","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z740118 2026-12-19..2027-01-01: 55 open | ok (read), version 16.1 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 5 | [05-profile-office.png](05-profile-office.png) | Provider profile from a result row, with its office (/doctor/prv-z740118?loc=loc-ghdkiabpml): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.providers.availability` | `{"provider_id":"prv-z740118","location_id":"loc-ghdkiabpml","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z740118 2026-12-19..2027-01-01: 55 open | ok (read), version 16.1 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z740118","page":1,"sort":"newest"}` | provider prv-z740118 | ok (read), version 16.1 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 6 | [06-specialties.png](06-specialties.png) | Specialties, A to Z (/specialties): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.household.get` | `{}` |  | ok (read), version 16.1 |  |
| 7 | [07-specialty.png](07-specialty.png) | Specialty page (/specialties/pediatricians): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.specialties.get` | `{"specialty_id":"pediatricians"}` | specialty pediatricians | ok (read), version 16.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-25","include_later":true}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 16.1 |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 8 | [08-booking.png](08-booking.png) | Booking page, on an active hold (/book/hold-0001?reason=abdominal-pain&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.providers.get` | `{"provider_id":"prv-z740118","patient_id":"pat-001"}` | provider prv-z740118, saved true | ok (read), version 16.1 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-daniel-maghen-md"}` | practice prac-daniel-maghen-md | ok (read), version 16.1 |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 9 | [09-appointments.png](09-appointments.png) | Appointments, upcoming (/appointments): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.household.get` | `{}` |  | ok (read), version 16.1 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"upcoming"}` | 2 appointments (upcoming) | ok (read), version 16.1 |  |
| 10 | [10-appointments-past.png](10-appointments-past.png) | Appointments, past (/appointments?tab=past): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.household.get` | `{}` |  | ok (read), version 16.1 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"past"}` | 27 appointments (past) | ok (read), version 16.1 |  |
| 11 | [11-saved.png](11-saved.png) | Saved clinicians (/appointments?tab=saved): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.household.get` | `{}` |  | ok (read), version 16.1 |  |
| 12 | [12-appointment.png](12-appointment.png) | A visit, with its history (/appointments/appt-0026): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.notices.list` | `{"appointment_id":"appt-0026"}` | 2 notices: ntc-0056, ntc-0054 | ok (read), version 16.1 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-coral-clinics"}` | practice prac-coral-clinics | ok (read), version 16.1 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 13 | [13-not-found.png](13-not-found.png) | Not found (/no-such-page): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.household.get` | `{}` |  | ok (read), version 16.1 |  |
| 14 | [14-unknown-clinician.png](14-unknown-clinician.png) | Unknown clinician (/doctor/prv-does-not-exist): laid out 390 px wide; 0 texts past the window, 0 cut off, 0 controls out of reach | `visitwise.providers.get` | `{"provider_id":"prv-does-not-exist","patient_id":"pat-001"}` | provider prv-does-not-exist | not_found: “No provider has the id prv-does-not-exist.”, nothing applied |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-does-not-exist","page":1,"sort":"newest"}` | provider prv-does-not-exist | not_found: “No provider has the id prv-does-not-exist.”, nothing applied |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 15 | [15-menu-site.png](15-menu-site.png) | The site header’s Menu button, opened: Home, Specialties, A to Z, Search near home, Video visits, Upcoming visits, Past visits, Saved clinicians | No App call |  |  |  |  |
| 16 | [16-menu-app.png](16-menu-app.png) | The app header’s Menu button, opened: Home, Specialties, A to Z, Search near home, Video visits, Upcoming visits, Past visits, Saved clinicians | No App call |  |  |  |  |
