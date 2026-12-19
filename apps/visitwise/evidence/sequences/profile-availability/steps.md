# Provider profile: the sheet over the results, locations, plans, reviews, availability by location and week

Workflow `profile-availability`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-11-18 09:00 America/Los_Angeles; the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-sheet.png](01-sheet.png) | Click Dr. Wesley Brennan, MD in the results: the profile opens as a sheet over the dimmed results | `visitwise.household.get` | `{}` |  | ok (read), version 4.0 | providers.get prv-0201: 2 location(s), 5 accepted-plan record(s), 93 reviews |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-0201","patient_id":"pat-001"}` | provider prv-0201, saved false | ok (read), version 4.0 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-0201","location_id":"loc-0233","date_from":"2026-11-18","date_to":"2026-12-01"}` | prv-0201 2026-11-18..2026-12-01: 84 open | ok (read), version 4.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0201","page":1,"sort":"newest"}` | provider prv-0201 | ok (read), version 4.0 |  |
| 2 | [02-locations-plans.png](02-locations-plans.png) | Scroll to Plans accepted and Practice locations: the carriers with each plan’s dates, the map and every address | No App call |  |  |  | locations loc-0233, loc-0234; plans cobaltcare-hmo-gold 2023-06-21.., cobaltcare-ppo-silver 2025-05-01.., copperleaf-ppo 2024-11-01.., harborline-hmo-select 2024-01-01.., larkspur-ppo-1500 2023-10-01.. |
| 3 | [03-reviews.png](03-reviews.png) | Scroll to Patient reviews: the summary (overall, bedside manner, wait time) and the dated reviews (a rating-only review shows its stars, date and author) | No App call |  |  |  | reviews.list: 11 reviews (0 rating-only on page 1), summary count 93, overall 4.8 |
| 4 | [04-reviews-sorted.png](04-reviews-sorted.png) | Sort reviews: Highest rated: ratings 5, 5, 5, 5, 5 | `visitwise.reviews.list` | `{"provider_id":"prv-0201","page":1,"sort":"highest"}` | provider prv-0201 | ok (read), version 4.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0201","page":1,"sort":"newest"}` | provider prv-0201 | ok (read), version 4.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 5 | [05-availability.png](05-availability.png) | The booking card: two weeks of day cells for 434 Westwood Plaza, each with its count of open times | No App call |  |  |  | providers.availability loc-0233 2026-11-18..2026-12-01 open per day: 8 10 0 0 0 9 11 13 0 0 0 0 14 19 |
| 6 | [06-other-location.png](06-other-location.png) | Open the location chooser and pick 10983 Le Conte Avenue: the grid shows that office | `visitwise.reviews.list` | `{"provider_id":"prv-0201","page":1,"sort":"highest"}` | provider prv-0201 | ok (read), version 4.0 | providers.availability loc-0234 open per day: 0 0 8 0 0 0 0 0 0 0 0 0 0 0 |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0201","page":1,"sort":"newest"}` | provider prv-0201 | ok (read), version 4.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 7 | [07-next-weeks.png](07-next-weeks.png) | Later dates: the next two weeks, from 2026-12-02 | `visitwise.reviews.list` | `{"provider_id":"prv-0201","page":1,"sort":"highest"}` | provider prv-0201 | ok (read), version 4.0 | providers.availability 2026-12-02..2026-12-15 open per day: 0 0 16 0 0 0 0 0 0 20 0 0 0 0 |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0201","page":1,"sort":"newest"}` | provider prv-0201 | ok (read), version 4.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 8 | [08-day-times.png](08-day-times.png) | Pick 2026-12-04: its 16 open times | `visitwise.reviews.list` | `{"provider_id":"prv-0201","page":1,"sort":"highest"}` | provider prv-0201 | ok (read), version 4.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0201","page":1,"sort":"newest"}` | provider prv-0201 | ok (read), version 4.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 9 | [09-back.png](09-back.png) | Earlier dates, then Back to results: the same search | `visitwise.household.get` | `{}` |  | ok (read), version 4.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","date_from":"2026-11-18","date_to":"2026-11-30"}` | 46 results, page 1 of 5: prv-0071, prv-0201, prv-0011, prv-0069, prv-0126, prv-0127, prv-0132, prv-0213, prv-0218, prv-0222 | ok (read), version 4.0 |  |
|  |  |  | 5 more reads, not listed |  |  |  |  |
| 10 | [10-hold-made.png](10-hold-made.png) | Hold 9:40 AM on 2026-11-20 for Mia from the profile: the booking page opens, and the time is held until 9:10 AM (simulated time) | `visitwise.slots.hold` | `{"slot_id":"slot:prv-0201:loc-0234:in_person:20261120T0940","patient_id":"pat-003"}` | hold hold-0001 on slot:prv-0201:loc-0234:in_person:20261120T0940 until 2026-11-18T09:10:00-08:00 | committed, version 4.1, request_id vw-web-4dceadf3-768d-4582-bd36-828da220c18e | holds.get hold-0001: active, expires_at 2026-11-18T09:10:00-08:00; providers.availability: slot:prv-0201:loc-0234:in_person:20261120T0940 reads held |
|  |  |  | 11 more reads, not listed |  |  |  |  |
| 11 | [11-hold-not-offered.png](11-hold-not-offered.png) | Back to the profile: 2026-11-20 reads “Fri Nov 20: 7 open slots”, and 9:40 AM is not offered while it is held | `visitwise.providers.availability` | `{"provider_id":"prv-0201","location_id":"loc-0234","date_from":"2026-11-18","date_to":"2026-12-01"}` | prv-0201 2026-11-18..2026-12-01: 7 open | ok (read), version 4.1 | providers.availability 2026-11-20: slot:prv-0201:loc-0234:in_person:20261120T0940 reads held |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0201","page":1,"sort":"newest"}` | provider prv-0201 | ok (read), version 4.1 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 12 |  | Infra advances the virtual clock 12 minutes, past the hold’s end at 9:10 AM | `env.advance_time` | `{"virtual_now":"2026-11-18T09:12:00-08:00"}` | clock 2026-11-18T09:00:00-08:00 → 2026-11-18T09:12:00-08:00 | committed, version 4.2 | holds.get hold-0001: expired; providers.availability: slot:prv-0201:loc-0234:in_person:20261120T0940 reads open |
| 13 | [12-open-again.png](12-open-again.png) | Reload 12 minutes after the hold was made: 2026-11-20 reads “Fri Nov 20: 8 open slots”, and 9:40 AM is offered again | `visitwise.providers.availability` | `{"provider_id":"prv-0201","location_id":"loc-0234","date_from":"2026-11-18","date_to":"2026-12-01"}` | prv-0201 2026-11-18..2026-12-01: 8 open | ok (read), version 4.2 | holds.get hold-0001: expired; providers.availability 2026-11-20: slot:prv-0201:loc-0234:in_person:20261120T0940 reads open |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0201","page":1,"sort":"newest"}` | provider prv-0201 | ok (read), version 4.2 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
