# Clinicians’ photos on the results, the specialty page and the profile

Workflow `photos`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-results.png](01-results.png) | Results: 3 of 3 rows show the photo their listing published | `visitwise.plans.list` | `{}` |  | ok (read), version 23.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-31"}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 23.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 2 | [02-specialty.png](02-specialty.png) | Specialty page: 3 of 3 rows show the published photo | `visitwise.specialties.get` | `{"specialty_id":"pediatricians"}` | specialty pediatricians | ok (read), version 23.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-25","include_later":true}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 23.0 |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 3 | [03-profile.png](03-profile.png) | Dr. Daniel Maghen, MD’s profile shows the published photo | `visitwise.reviews.list` | `{"provider_id":"prv-z740118","page":1,"sort":"newest"}` | provider prv-z740118 | ok (read), version 23.0 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-z740118","location_id":"loc-ghdkiabpml","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z740118 2026-12-19..2027-01-01: 56 open | ok (read), version 23.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 4 |  | GET each photo: HTTP 200, an image, the recorded bytes and sha256 (3 photos); unknown and escaping paths refused | `—` |  |  |  |  |
| 5 | [04-no-photo-results.png](04-no-photo-results.png) | Results (the smoke fixture): all 7 rows without a published photo show the plain outline | `visitwise.household.get` | `{}` |  | ok (read), version 2.0 |  |
|  |  |  | `visitwise.search` | `{"zip":"90034","date_from":"2026-12-19","date_to":"2026-12-31"}` | 7 results, page 1 of 1: prv-004, prv-002, prv-003, prv-005, prv-007, prv-006, prv-001 | ok (read), version 2.0 |  |
| 6 | [05-no-photo-profile.png](05-no-photo-profile.png) | Dr. Priya Raman’s profile (the smoke fixture) shows the plain outline | `visitwise.reviews.list` | `{"provider_id":"prv-004","page":1,"sort":"newest"}` | provider prv-004 | ok (read), version 2.0 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-004","location_id":"loc-001","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-004 2026-12-19..2027-01-01: 49 open | ok (read), version 2.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |

Every clinician of this seed has a published photo, so the no-photo outline is shown on the smoke fixture (`fixtures/minimal.json`), loaded on its own Host.
