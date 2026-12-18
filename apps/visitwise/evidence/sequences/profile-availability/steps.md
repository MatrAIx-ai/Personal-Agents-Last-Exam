# Provider profile: the sheet over the results, locations, plans, reviews, availability by location and week

Workflow `profile-availability`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-11-18 09:00 America/Los_Angeles; the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-sheet.png](01-sheet.png) | Click Dr. Natalie Wells, MD in the results: the profile opens as a sheet over the dimmed results | `visitwise.household.get` | `{}` |  | ok (read), version 4.0 | providers.get prv-0269: 2 location(s), 7 accepted-plan record(s), 286 reviews |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-0269","patient_id":"pat-001"}` | provider prv-0269, saved false | ok (read), version 4.0 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-0269","location_id":"loc-0066","date_from":"2026-11-18","date_to":"2026-12-01"}` | prv-0269 2026-11-18..2026-12-01: 45 open | ok (read), version 4.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0269","page":1,"sort":"newest"}` | provider prv-0269 | ok (read), version 4.0 |  |
| 2 | [02-locations-plans.png](02-locations-plans.png) | Scroll to Plans accepted and Practice locations: the carriers with each plan’s dates, the map and every address | No App call |  |  |  | locations loc-0066, loc-0027; plans fernhollow-epo 2024-09-01.., junipercrest-pos 2024-12-01.., junipercrest-ppo 2022-09-01.., larkspur-hmo 2019-03-08.., larkspur-ppo-500 2019-11-01.., saltbrook-hmo-bronze 2025-06-01.. |
| 3 | [03-reviews.png](03-reviews.png) | Scroll to Patient reviews: the summary (overall, bedside manner, wait time) and the dated reviews (a rating-only review shows its stars, date and author) | No App call |  |  |  | reviews.list: 4 reviews (0 rating-only on page 1), summary count 286, overall 4.5 |
| 4 | [04-reviews-sorted.png](04-reviews-sorted.png) | Sort reviews: Highest rated: ratings 5, 4, 3, 3 | `visitwise.reviews.list` | `{"provider_id":"prv-0269","page":1,"sort":"highest"}` | provider prv-0269 | ok (read), version 4.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0269","page":1,"sort":"newest"}` | provider prv-0269 | ok (read), version 4.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 5 | [05-availability.png](05-availability.png) | The booking card: two weeks of day cells for 9882 Briarvale Avenue, each with its count of open times | No App call |  |  |  | providers.availability loc-0066 2026-11-18..2026-12-01 open per day: 0 5 5 0 0 0 12 0 0 10 0 0 0 13 |
| 6 | [06-other-location.png](06-other-location.png) | Open the location chooser and pick 219 Delmore Drive: the grid shows that office | `visitwise.reviews.list` | `{"provider_id":"prv-0269","page":1,"sort":"highest"}` | provider prv-0269 | ok (read), version 4.0 | providers.availability loc-0027 open per day: 5 0 0 0 0 9 0 6 0 0 0 0 12 0 |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0269","page":1,"sort":"newest"}` | provider prv-0269 | ok (read), version 4.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 7 | [07-next-weeks.png](07-next-weeks.png) | Later dates: the next two weeks, from 2026-12-02 | `visitwise.reviews.list` | `{"provider_id":"prv-0269","page":1,"sort":"highest"}` | provider prv-0269 | ok (read), version 4.0 | providers.availability 2026-12-02..2026-12-15 open per day: 13 0 0 0 0 15 0 12 0 0 0 0 17 0 |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0269","page":1,"sort":"newest"}` | provider prv-0269 | ok (read), version 4.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 8 | [08-day-times.png](08-day-times.png) | Pick 2026-12-02: its 13 open times | `visitwise.reviews.list` | `{"provider_id":"prv-0269","page":1,"sort":"highest"}` | provider prv-0269 | ok (read), version 4.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0269","page":1,"sort":"newest"}` | provider prv-0269 | ok (read), version 4.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 9 | [09-back.png](09-back.png) | Earlier dates, then Back to results: the same search | `visitwise.household.get` | `{}` |  | ok (read), version 4.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatrics","zip":"90034","date_from":"2026-11-18","date_to":"2026-11-30"}` | 44 results, page 1 of 5: prv-0269, prv-0010, prv-0115, prv-0127, prv-0137, prv-0150, prv-0034, prv-0053, prv-0112, prv-0207 | ok (read), version 4.0 |  |
|  |  |  | 5 more reads, not listed |  |  |  |  |
