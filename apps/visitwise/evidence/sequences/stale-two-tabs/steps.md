# Two tabs: a stale booking and a stale save are refused, Reload and review recovers, and nothing is written twice

Workflow `stale-two-tabs`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-tab-1-form.webp](01-tab-1-form.webp) | Tab 1: hold 8:20 AM on 2026-12-22 and fill the booking page | `visitwise.slots.hold` | `{"slot_id":"slot:prv-1043446982:loc-la-0d082f5f5b:in_person:20261222T0820","patient_id":"pat-001","visit_reason_id":"back-pain"}` | hold hold-0001 on slot:prv-1043446982:loc-la-0d082f5f5b:in_person:20261222T0820 until 2026-12-19T09:10:00-08:00 | committed, version 17.1, request_id vw-web-6f22e75c-44ac-4d2d-baf1-503d64addf29 |  |
|  |  |  | 15 more reads, not listed |  |  |  |  |
| 2 | [02-tab-2-form.webp](02-tab-2-form.webp) | Tab 2: the same booking page in a second tab | `visitwise.specialties.list` | `{}` |  | ok (read), version 17.1 |  |
|  |  |  | `visitwise.plans.list` | `{"metro":"la"}` |  | ok (read), version 17.1 |  |
|  |  |  | 5 more reads, not listed |  |  |  |  |
| 3 | [03-tab-1-booked.webp](03-tab-1-booked.webp) | Tab 1: Book this visit: booked | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-001","visit_reason_id":"back-pain","intake_answers":{"q-reason-detail":"None","q-medications":"None"},"coverage_id":"cov-001"}` | appointment appt-0078 (booked), notice ntc-0215 | committed, version 17.2, request_id vw-web-575c9fba-b677-4bee-b62c-356311414bf9 |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 4 | [04-tab-2-stale.webp](04-tab-2-stale.webp) | Tab 2: Book this visit is refused (stale_version) | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-001","visit_reason_id":"back-pain","intake_answers":{"q-reason-detail":"None","q-medications":"None"},"coverage_id":"cov-001"}` | hold hold-0001 | stale_version: “The observed version is stale; read the current state before retrying.”, request_id vw-web-e63e659e-2ad6-4310-b53f-f2c65bf9142b, expected 17.1, nothing applied | appointments.list: 1 visit on slot:prv-1043446982:loc-la-0d082f5f5b:in_person:20261222T0820 |
| 5 | [05-tab-2-reloaded.webp](05-tab-2-reloaded.webp) | Tab 2: Reload and review: the page reads the slot as booked, says so and disables Book | `visitwise.household.get` | `{}` |  | ok (read), version 17.2 | still 1 visit and 1 notice |
|  |  |  | `visitwise.holds.get` | `{"hold_id":"hold-0001"}` | hold hold-0001 on slot:prv-1043446982:loc-la-0d082f5f5b:in_person:20261222T0820 (booked, appt-0078) | ok (read), version 17.2 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-1043446982"}` | provider prv-1043446982, saved false | ok (read), version 17.2 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-1043446982","patient_id":"pat-001"}` | provider prv-1043446982, saved false | ok (read), version 17.2 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-la-7416255039"}` | practice prac-la-7416255039 | ok (read), version 17.2 |  |
| 6 | [06-tab-2-save-stale.webp](06-tab-2-save-stale.webp) | Tab 1 saves the clinician; tab 2’s Save on the same profile is refused (stale_version) | `visitwise.saved.add` | `{"provider_id":"prv-1043446982"}` | provider prv-1043446982 | stale_version: “The observed version is stale; read the current state before retrying.”, request_id vw-web-ff76efe4-dd53-4ef1-973e-59e3f38c49d4, expected 17.2, nothing applied |  |
| 7 | [07-tab-2-save-reloaded.webp](07-tab-2-save-reloaded.webp) | Tab 2: Reload and review: the profile shows Saved | `visitwise.household.get` | `{}` |  | ok (read), version 17.3 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-1043446982","patient_id":"pat-001"}` | provider prv-1043446982, saved true | ok (read), version 17.3 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-1043446982","page":1,"sort":"relevant"}` | provider prv-1043446982 | ok (read), version 17.3 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-1043446982","location_id":"loc-la-0d082f5f5b","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-1043446982 2026-12-19..2027-01-01: 99 open | ok (read), version 17.3 |  |
