# Tablewise progress on the December 27 review

[Reviewer’s scope change](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40#issuecomment-8132512394) · [Revised proposal](../../../../proposals/environment/tablewise-group-dining.md) · [Run locally](../../../../apps/tablewise/README.md) · [Function inventory](../../../../apps/tablewise/VALIDATION.md) · [Data coverage](../../../../apps/tablewise/evidence/data/record-kinds.md)

This is a progress update on `a874734`. The [collection question](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40#issuecomment-8177511084) is still open. All diner actions below ran against an isolated PALE account. No real reservation, message or payment went out.

## Try the December 8 search

From this revision's repository root, start a fresh local run and open the access link printed by the Host.

```sh
node runtime/web/server.cjs --app tablewise --registry apps/tablewise/registry.json --run tablewise-december --port 8791
```

1. On the [guest home page](frames/home.png), select Los Angeles, December 8, 2026, 7 pm and two people. The first page follows the 50 restaurants in the [full search capture](../reference/opentable-search.jpg). There are 234 selectable times across those rows. Javier’s DTLA has five choices. Budonoki has four, with a gap at 7 pm.
2. Choose **With photos** in Filters to see the [local galleries](frames/photo-results.png). Open [Bestia](frames/gallery.png) to see each photo’s source and license. Choose **Bonus Points** separately to find times worth 2,000 points after attendance.
3. Clear the filters. At Javier’s DTLA, choose 8 pm and sign in as the local diner. You can enter the occasion and request directly on the [review page](frames/booking-review.png). Confirm, reload, change the time to 7:30 pm and cancel. The browser test reads the reservation back through a second MCP client after each change.

![Tablewise search with the five Javier’s DTLA times and the gap at Budonoki](frames/search-desktop.png)

| Flow | Screens from this build |
| --- | --- |
| Phone search | [Home](frames/home-phone.png) · [List](frames/results-mobile.png) · [Map](frames/search-mobile.png) |
| Restaurant and event | [Restaurant](frames/listing.png) · [Private dining inquiry](frames/inquiry-entry.png) · [Prepaid experience](frames/prepaid-mobile.png) |
| Reservation | [Confirmed](frames/confirmed.png) · [Receipt](frames/receipt.png) · [Change](frames/change.png) · [Cancel](frames/cancel.png) · [Cancelled](frames/cancelled-mobile.png) |
| Synthetic diner | [Profile](frames/profile.png) · [Saved places](frames/saved-mobile.png) · [Past reservations](frames/past-mobile.png) · [Alert](frames/notification-mobile.png) |
| After a meal | [Write a review](frames/review-editor.png) · [Published review](frames/reviews.png) · [Points](frames/rewards.png) |
| Account and gifts | [Payment methods](frames/payment-methods.png) · [Gift preview](frames/gift-review-mobile.png) · [Issued gift](frames/gift-issued-mobile.png) |
| Existing task integrations | [Service change](frames/menu-change.png) · [Protected alternative](frames/brunch.png) · [Room agreement](frames/conservatory.png) · [Verified contact](frames/contact.png) |

## What changed and what is still missing

1. **Diner flow.** The guest plan, participant replies, quiet spaces, room attendance and overlapping bookings are gone. [Task #371 and #140](../../../../apps/tablewise/README.md#task-integrations-for-371-and-140) still exercise protected alternatives, dietary notes, private settlement and contact verification. Tasks that used the removed room visits need a different workflow.
2. **Site coverage.** Search, venue details, prepayment, alerts and account pages are available locally. The [layout comparison](../../../../apps/tablewise/evidence/layout/README.md) measures four archived public states. Search scores 0.62, restaurant details 0.76, booking review 0.97 and inquiry 0.66. Missing diner tags and live concierge functions are explained in the UI. Full control parity remains unverified.
3. **Published records.** Both seeds include 236 LA restaurants. Of those, 55 have an address and restaurant link, 23 have priced menus and 24 have coordinates. The other 181 listings have only partial information. The evaluation seed includes 13 review summaries across six restaurants. Only one evening for two has observed times. The [three-city sample](../../../../apps/tablewise/evidence/metro-sample/README.md) gives aggregate percentages and supplies no bookable times. We still need broader coverage, more reviews, and exact times for four and eight. [Source and selection notes](../../../../apps/tablewise/PROVENANCE.md).
4. **Images.** [Fourteen individually credited Commons photos](../../../../apps/tablewise/scripts/PHOTOS.md) show seven matching branches. Original OpenTable galleries remain unavailable for redistribution. Listings without authorized images show address or text information.
5. **Signed-in comparison.** The screenshots above show Tablewise. Paired signed-in OpenTable references and the side-by-side account walkthrough remain open.

## Reproduction and checks

The run used the files exported from the Git index, Node 22.22.0, PALE 1.6.0, Playwright 1.56.1 and Chrome 159.0.8154.113. The [commands](../../../../apps/tablewise/VALIDATION.md#reproduce) use fresh local state. The browser report and both runtime verifiers record the same app SHA-256.

| Check | Result and evidence |
| --- | --- |
| Package and business behavior | [71 tests passed](business.tap) |
| Runtime verifier | [44 with registration](verify.json) · [44 without registration](upstream.json). The second runtime differs only by omission of `runtime/registrations/tablewise.json`. |
| Browser | [Search and booking](browser.json) · [Account readback](diner.json) · [Availability, stale edits, quotes and downloads](audit.json) · [Task scenarios](../../../../apps/tablewise/tests/browser-dining.cjs) |
| Delivery and reset | [Mail and Messages](connected.json). The same notice reached Mail once in each epoch. Receipt bytes matched the original. |
| History | [Full evaluation window](history.json) · [June 15 cutoff](june-report.json). All 236 listings remain visible at the earlier clock, marked `filled`. Later reviews are excluded. |
| Data evidence | **[Stock check failed](../../../../apps/tablewise/evidence/data/real-data-report.md)**. The [digest audit](../../../../apps/tablewise/evidence/data/verified-digests.json) verifies all 18 phone-pattern hits inside SHA-256 values. Thin filter groups and the limited observation window remain open. |
