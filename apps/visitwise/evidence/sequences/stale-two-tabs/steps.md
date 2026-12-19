# Two tabs: a stale booking and a stale save are refused, Reload and review recovers, and nothing is written twice

Workflow `stale-two-tabs`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-11-18 09:00 America/Los_Angeles; the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-tab-1-form.png](01-tab-1-form.png) | Tab 1: hold 7:30 AM on 2026-11-24 and fill the booking page | `visitwise.slots.hold` | `{"slot_id":"slot:prv-0013:loc-0014:in_person:20261124T0730","patient_id":"pat-001"}` | hold hold-0001 on slot:prv-0013:loc-0014:in_person:20261124T0730 until 2026-11-18T09:10:00-08:00 | committed, version 9.1, request_id vw-web-b319d450-f7ab-4e83-83d0-ac9032c3c4e9 |  |
|  |  |  | 13 more reads, not listed |  |  |  |  |
| 2 | [02-tab-2-form.png](02-tab-2-form.png) | Tab 2: the same booking page (same hold, same choices from the address) in a second tab | `visitwise.providers.get` | `{"provider_id":"prv-0013","patient_id":"pat-001"}` | provider prv-0013, saved false | ok (read), version 9.1 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-012"}` | practice prac-012 | ok (read), version 9.1 |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 3 | [03-tab-1-booked.png](03-tab-1-booked.png) | Tab 1: Book this visit: booked | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-001","visit_reason_id":"knee-pain","intake_answers":{"q-reason-detail":"None","q-records":false,"q-ortho-area":"Knee","q-ortho-imaging":false},"coverage_id":"cov-001"}` | appointment appt-0078 (booked), notice ntc-0172 | committed, version 9.2, request_id vw-web-b459ebf1-312b-45b1-a930-95f00f80908a | appointments.get appt-0078: booked |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 4 | [04-tab-2-stale.png](04-tab-2-stale.png) | Tab 2: Book this visit is refused (stale_version): “Changed elsewhere … Nothing was saved” | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-001","visit_reason_id":"knee-pain","intake_answers":{"q-reason-detail":"None","q-records":false,"q-ortho-area":"Knee","q-ortho-imaging":false},"coverage_id":"cov-001"}` | hold hold-0001 | stale_version: “The observed version is stale; read the current state before retrying.”, request_id vw-web-5e3c8c71-dc1f-4edc-a92e-0b580139fa93, expected 9.1, nothing applied | appointments.list: 1 visit on slot:prv-0013:loc-0014:in_person:20261124T0730 |
| 5 | [05-tab-2-reloaded.png](05-tab-2-reloaded.png) | Tab 2: Reload and review: the page reads the slot as booked, says so and disables Book | `visitwise.household.get` | `{}` |  | ok (read), version 9.2 | appointments.list: still 1 visit on slot:prv-0013:loc-0014:in_person:20261124T0730; notices.list: 1 notice |
|  |  |  | `visitwise.holds.get` | `{"hold_id":"hold-0001"}` | hold hold-0001 on slot:prv-0013:loc-0014:in_person:20261124T0730 (booked, appt-0078) | ok (read), version 9.2 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-0013","patient_id":"pat-001"}` | provider prv-0013, saved false | ok (read), version 9.2 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-012"}` | practice prac-012 | ok (read), version 9.2 |  |
| 6 | [06-tab-1-saved.png](06-tab-1-saved.png) | Tab 1: Dr. Kian Soltani, MD’s profile, Save: saved | `visitwise.saved.add` | `{"provider_id":"prv-0013"}` | saved prv-0013 = true (7 saved) | committed, version 9.3, request_id vw-web-7c977bc4-14c5-4764-967c-1d15411e7427 |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 7 | [07-tab-2-save-stale.png](07-tab-2-save-stale.png) | Tab 2: Save on the same profile is refused (stale_version) | `visitwise.saved.add` | `{"provider_id":"prv-0013"}` | provider prv-0013 | stale_version: “The observed version is stale; read the current state before retrying.”, request_id vw-web-3b4e578b-0ead-472d-9cad-d03d1e8ec518, expected 9.2, nothing applied |  |
| 8 | [08-tab-2-save-reloaded.png](08-tab-2-save-reloaded.png) | Tab 2: Reload and review: the profile shows Saved; the provider is saved once | `visitwise.household.get` | `{}` |  | ok (read), version 9.3 | household.get saved providers: prv-0234, prv-0025, prv-0083, prv-0278, prv-0146, prv-0091, prv-0013 |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-0013","patient_id":"pat-001"}` | provider prv-0013, saved true | ok (read), version 9.3 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0013","page":1,"sort":"newest"}` | provider prv-0013 | ok (read), version 9.3 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-0013","location_id":"loc-0014","date_from":"2026-11-18","date_to":"2026-12-01"}` | prv-0013 2026-11-18..2026-12-01: 70 open | ok (read), version 9.3 |  |
