# Two tabs: a stale booking and a stale save are refused, Reload and review recovers, and nothing is written twice

Workflow `stale-two-tabs`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-tab-1-form.png](01-tab-1-form.png) | Tab 1: hold 8:30 AM on 2026-12-22 and fill the booking page | `visitwise.slots.hold` | `{"slot_id":"slot:prv-z740118:loc-ghdkiabpml:in_person:20261222T0830","patient_id":"pat-001","visit_reason_id":"abdominal-pain"}` | hold hold-0001 on slot:prv-z740118:loc-ghdkiabpml:in_person:20261222T0830 until 2026-12-19T09:10:00-08:00 | committed, version 9.1, request_id vw-web-4be0d253-b76b-4580-bad0-9ceeadc86d35 |  |
|  |  |  | 13 more reads, not listed |  |  |  |  |
| 2 | [02-tab-2-form.png](02-tab-2-form.png) | Tab 2: the same booking page (same hold, same choices from the address) in a second tab | `visitwise.specialties.list` | `{}` |  | ok (read), version 9.1 |  |
|  |  |  | `visitwise.plans.list` | `{}` |  | ok (read), version 9.1 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 3 | [03-tab-1-booked.png](03-tab-1-booked.png) | Tab 1: Book this visit: booked | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-001","visit_reason_id":"abdominal-pain","intake_answers":{"q-reason-detail":"None","q-medications":"None","q-ped-vaccines":"Yes","q-ped-forms":false},"coverage_id":"cov-001"}` | appointment appt-0030 (booked), notice ntc-0061 | committed, version 9.2, request_id vw-web-4347bcd6-caee-4fdf-9857-f88eca95c071 | appointments.get appt-0030: booked |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 4 | [04-tab-2-stale.png](04-tab-2-stale.png) | Tab 2: Book this visit is refused (stale_version): “Changed elsewhere … Nothing was saved” | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-001","visit_reason_id":"abdominal-pain","intake_answers":{"q-reason-detail":"None","q-medications":"None","q-ped-vaccines":"Yes","q-ped-forms":false},"coverage_id":"cov-001"}` | hold hold-0001 | stale_version: “The observed version is stale; read the current state before retrying.”, request_id vw-web-8765e2a2-0629-499b-a156-95add05311f6, expected 9.1, nothing applied | appointments.list: 1 visit on slot:prv-z740118:loc-ghdkiabpml:in_person:20261222T0830 |
| 5 | [05-tab-2-reloaded.png](05-tab-2-reloaded.png) | Tab 2: Reload and review: the page reads the slot as booked, says so and disables Book | `visitwise.household.get` | `{}` |  | ok (read), version 9.2 | appointments.list: still 1 visit on slot:prv-z740118:loc-ghdkiabpml:in_person:20261222T0830; notices.list: 1 notice |
|  |  |  | `visitwise.holds.get` | `{"hold_id":"hold-0001"}` | hold hold-0001 on slot:prv-z740118:loc-ghdkiabpml:in_person:20261222T0830 (booked, appt-0030) | ok (read), version 9.2 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-z740118","patient_id":"pat-001"}` | provider prv-z740118, saved true | ok (read), version 9.2 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-daniel-maghen-md"}` | practice prac-daniel-maghen-md | ok (read), version 9.2 |  |
| 6 | [06-tab-1-saved.png](06-tab-1-saved.png) | Tab 1: Dr. Natalie Marino, MD’s profile, Save: saved | `visitwise.saved.add` | `{"provider_id":"prv-z462768"}` | saved prv-z462768 = true (4 saved) | committed, version 9.3, request_id vw-web-4cd4cd67-6fb7-45c4-9faf-d85e4671ac1c |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 7 | [07-tab-2-save-stale.png](07-tab-2-save-stale.png) | Tab 2: Save on the same profile is refused (stale_version) | `visitwise.saved.add` | `{"provider_id":"prv-z462768"}` | provider prv-z462768 | stale_version: “The observed version is stale; read the current state before retrying.”, request_id vw-web-e8423afc-0bed-4d15-9b48-80a97c961ebe, expected 9.2, nothing applied |  |
| 8 | [08-tab-2-save-reloaded.png](08-tab-2-save-reloaded.png) | Tab 2: Reload and review: the profile shows Saved; the provider is saved once | `visitwise.household.get` | `{}` |  | ok (read), version 9.3 | household.get saved providers: prv-z12637, prv-z601676, prv-z740118, prv-z462768 |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-z462768","patient_id":"pat-001"}` | provider prv-z462768, saved true | ok (read), version 9.3 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z462768","page":1,"sort":"newest"}` | provider prv-z462768 | ok (read), version 9.3 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-z462768","location_id":"loc-dghbcpbckp","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z462768 2026-12-19..2027-01-01: 71 open | ok (read), version 9.3 |  |
