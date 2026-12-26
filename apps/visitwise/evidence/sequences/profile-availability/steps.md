# Provider profile: the sheet over the results, locations, plans, reviews, availability by location and week

Workflow `profile-availability`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-sheet.png](01-sheet.png) | Click Dr. Parisa Khorsandi, MD in the results: the profile opens as a sheet over the dimmed results | `visitwise.household.get` | `{}` |  | ok (read), version 4.0 | providers.get prv-z12637: 2 location(s), 1 accepted-plan record(s), 342 reviews |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-z12637","patient_id":"pat-001"}` | provider prv-z12637, saved true | ok (read), version 4.0 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-z12637","location_id":"loc-bhagifhdgi","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z12637 2026-12-19..2027-01-01: 50 open | ok (read), version 4.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z12637","page":1,"sort":"newest"}` | provider prv-z12637 | ok (read), version 4.0 |  |
| 2 | [02-locations-plans.png](02-locations-plans.png) | Scroll to Plans accepted and Practice locations: the carriers with each plan’s dates, the map and every address | No App call |  |  |  | locations loc-bhagifhdgi, loc-pengkokilc; plans aetna-ppo null.. |
| 3 | [03-reviews.png](03-reviews.png) | Scroll to Patient reviews: the summary (overall, bedside manner, wait time) and the dated reviews (a rating-only review shows its stars, date and author) | No App call |  |  |  | reviews.list: 50 reviews (0 rating-only on page 1), summary count 342, overall 4.72 |
| 4 | [04-reviews-sorted.png](04-reviews-sorted.png) | Sort reviews: Highest rated: ratings 5, 5, 5, 5, 5 | `visitwise.reviews.list` | `{"provider_id":"prv-z12637","page":1,"sort":"highest"}` | provider prv-z12637 | ok (read), version 4.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z12637","page":1,"sort":"newest"}` | provider prv-z12637 | ok (read), version 4.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 5 | [05-availability.png](05-availability.png) | The booking card: two weeks of day cells for 2222 Santa Monica Blvd, each with its count of open times | No App call |  |  |  | providers.availability loc-bhagifhdgi 2026-12-19..2027-01-01 open per day: 0 0 0 3 0 0 0 9 0 0 20 0 18 0 |
| 6 | [06-other-location.png](06-other-location.png) | Open the location chooser and pick 6742 Winnetka Ave: the grid shows that office | `visitwise.reviews.list` | `{"provider_id":"prv-z12637","page":1,"sort":"highest"}` | provider prv-z12637 | ok (read), version 4.0 | providers.availability loc-pengkokilc open per day: 0 0 2 0 0 0 0 0 0 15 0 0 0 0 |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z12637","page":1,"sort":"newest"}` | provider prv-z12637 | ok (read), version 4.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 7 | [07-next-weeks.png](07-next-weeks.png) | Later dates: the next two weeks, from 2027-01-02 | `visitwise.reviews.list` | `{"provider_id":"prv-z12637","page":1,"sort":"highest"}` | provider prv-z12637 | ok (read), version 4.0 | providers.availability 2027-01-02..2027-01-15 open per day: 0 0 24 0 0 0 24 0 0 23 0 0 0 17 |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z12637","page":1,"sort":"newest"}` | provider prv-z12637 | ok (read), version 4.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 8 | [08-day-times.png](08-day-times.png) | Pick 2027-01-04: its 24 open times | `visitwise.reviews.list` | `{"provider_id":"prv-z12637","page":1,"sort":"highest"}` | provider prv-z12637 | ok (read), version 4.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z12637","page":1,"sort":"newest"}` | provider prv-z12637 | ok (read), version 4.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 9 | [09-back.png](09-back.png) | Earlier dates, then Back to results: the same search | `visitwise.household.get` | `{}` |  | ok (read), version 4.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-31"}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 4.0 |  |
|  |  |  | 5 more reads, not listed |  |  |  |  |
| 10 | [10-hold-made.png](10-hold-made.png) | Hold 10:30 AM on 2026-12-21 for Mia from the profile: the booking page opens, and the time is held until 9:10 AM (simulated time) | `visitwise.slots.hold` | `{"slot_id":"slot:prv-z12637:loc-pengkokilc:in_person:20261221T1030","patient_id":"pat-003"}` | hold hold-0001 on slot:prv-z12637:loc-pengkokilc:in_person:20261221T1030 until 2026-12-19T09:10:00-08:00 | committed, version 4.1, request_id vw-web-621dcd91-f0f7-4c64-81ab-9f889b3885bf | holds.get hold-0001: active, expires_at 2026-12-19T09:10:00-08:00; providers.availability: slot:prv-z12637:loc-pengkokilc:in_person:20261221T1030 reads held |
|  |  |  | 11 more reads, not listed |  |  |  |  |
| 11 | [11-hold-not-offered.png](11-hold-not-offered.png) | Back to the profile: 2026-12-21 reads “Mon Dec 21: 1 open slot”, and 10:30 AM is not offered while it is held | `visitwise.providers.availability` | `{"provider_id":"prv-z12637","location_id":"loc-pengkokilc","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z12637 2026-12-19..2027-01-01: 16 open | ok (read), version 4.1 | providers.availability 2026-12-21: slot:prv-z12637:loc-pengkokilc:in_person:20261221T1030 reads held |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z12637","page":1,"sort":"newest"}` | provider prv-z12637 | ok (read), version 4.1 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 12 |  | Infra advances the virtual clock 12 minutes, past the hold’s end at 9:10 AM | `env.advance_time` | `{"virtual_now":"2026-12-19T09:12:00-08:00"}` | clock 2026-12-19T09:00:00-08:00 → 2026-12-19T09:12:00-08:00 | committed, version 4.2 | holds.get hold-0001: expired; providers.availability: slot:prv-z12637:loc-pengkokilc:in_person:20261221T1030 reads open |
| 13 | [12-open-again.png](12-open-again.png) | Reload 12 minutes after the hold was made: 2026-12-21 reads “Mon Dec 21: 2 open slots”, and 10:30 AM is offered again | `visitwise.providers.availability` | `{"provider_id":"prv-z12637","location_id":"loc-pengkokilc","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z12637 2026-12-19..2027-01-01: 17 open | ok (read), version 4.2 | holds.get hold-0001: expired; providers.availability 2026-12-21: slot:prv-z12637:loc-pengkokilc:in_person:20261221T1030 reads open |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z12637","page":1,"sort":"newest"}` | provider prv-z12637 | ok (read), version 4.2 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
