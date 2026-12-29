# Tablewise · review follow-up

[Visual walkthrough](index.html) · [Browser results](browser.json) · [Frame manifest](index.json) · [Layout and exclusions](../../../../apps/tablewise/evidence/layout/README.md) · [Layout HTML](../../../../apps/tablewise/evidence/layout/report/index.html)

Local changes over `1526ac39b35abb135c133f99dd353f9ae42a5ed4`. Evidence collected December 17 UTC (December 16 Pacific) using Node 22.22.0, Chromium 141.0.7390.37 and Playwright 1.56.1. The [verifier](public.json) identifies the tested package as `0ab8e1f200a8508561f22aff14c8ac4c0813f0eee1c2ac4ddbbce43da5c84c0b`. The base identifies the reviewed code before these changes.

## Reviewer requests and results

1. **Directory and provenance.** The approved all-synthetic venue plan has changed. [Sources and limits](../../../../apps/tablewise/PROVENANCE.md) and [selection counts](https://github.com/genglinliu/Personal-Agents-Last-Exam/blob/253b6b8ad200f98415ffa7047550804a5553399c/apps/tablewise/fixtures/collection.json) cover 188 deduplicated businesses, nine directory pages and 59 detail pages. The seed uses 48 anonymized listings alongside six scenario venues. Published bands, star and review counts, bookings and available details are distinct from synthetic names, addresses, time slots and payment terms. Seven licensed photos illustrate food and rooms. Each listing explains why its own photos are unavailable. No raw business pages or customer identities are shipped.
2. **History and cutoff.** [Full report](history.json) separates public directory observations from 96 private bookings, 216 receipts, 28 cancellations and 24 refunds over 24 months. [Four cutoff loads](cutoffs.json) include an empty start and incomplete final month. The [loader](../../../../apps/tablewise/scripts/report-history.cjs) validates the slice against the chosen clock and reads it through an independent Agent. [Dataset metadata](../../../../apps/tablewise/contribution/dataset.json) identifies both scenes.
3. **Registration.** The proposed venue registration remains subject to platform review. [Without registration](stock.tap), the one test requiring original file access skips. A separate test expects unavailability. [Browser replay without registration](stock-browser.json) still shows terms. [With registration](tests.tap) the original file opens and its parent policy is enforced.
4. **Notices.** The agreed host-side notices.list → router.publish adapter now includes the source epoch on both message types. [Real Mail readback](connected.json) shows the same notice ID in two epochs. Each reaches Mail once, retries deduplicate and the attachment bytes match.
5. **Search and booking.** See the [four comparisons and individual differences](../../../../apps/tablewise/evidence/layout/README.md). Names and photos open details. Search, filters, sorting, three released-time pills, accessible map pins and hover cards use the local data. Venue detail shows a gallery, available dishes and review data. Refresh rereads changed capacity. The booking review retains itemized charges. The private form captures date, time, flexible dates, guests, occasion and message. Two-person venues cannot accept group inquiries.
6. **Task #569.** A prepaid booking can include a separate two-person window. Changes can replace or release it. [Room tests](../../../../apps/tablewise/tests/rooms.test.cjs) exercise closure, the two-person limit, timed entry/exit, five main attendees and the $30 → $24/$20 alternatives. The final $10 difference stays pending until attendance closes and a separate payment record arrives. A duplicate adds no money. The [last browser frame](frames/linked-room.png) shows the separate interval before confirmation. Invitations and individual splits remain with the task.

## Reproduce

Start the default scene from the checkout root. Open the access URL printed by the server. Use a fresh run for the screenshots. The automated replay sets up the specific revisions or alternate histories it needs.

```sh
node runtime/web/server.cjs --app tablewise --registry apps/tablewise/registry.json --run tablewise-revision --port 8791
```

In a separate shell, use the repository's browser dependencies. The test scripts launch their own isolated Host. The connected example needs the checkout's companion Apps.

```sh
node runtime/cli.cjs verify --app apps/tablewise
cd apps/tablewise
node --test tests/*.test.cjs
node tests/browser.cjs
node tests/browser-audit.cjs
node scripts/report-history.cjs
node scripts/report-history.cjs --cutoff 2026-06-15T12:00:00-07:00 /tmp/tablewise-june.json
node examples/run-connected.cjs
```

[Business and runtime tests](tests.tap) passed 28 checks. The [candidate verifier](public.json) and [unmodified upstream verifier](main.json) each passed 44 checks on this package. The upstream copy uses Runtime 1.6.0 from 02a6c570. [Connected checks](connected.json) exercise companion Apps. [Additional browser checks](additional.json) (8) · [Verifier with Mail](public-mail.json).

## Ordered frames

| Step | Interaction | CSS viewport |
| --- | --- | --- |
| 1 | [Results and available times](frames/search-desktop.png) | 1280 × 720 |
| 2 | [Dishes, dated rating, menu and booking sidebar](frames/listing.png) | 1280 × 720 |
| 3 | [Empty results after entering an unknown venue](frames/search-empty.png) | 1280 × 720 |
| 4 | [Restaurant overview, current terms, and original menu](frames/venue-detail.png) | 1280 × 720 |
| 5 | [Before a reservation exists](frames/reservations-empty.png) | 1280 × 720 |
| 6 | [After selecting 7:00 PM, before confirmation](frames/booking-review.png) | 1280 × 720 |
| 7 | [Confirmed reservation and deposit](frames/booking-confirmed.png) | 1280 × 720 |
| 8 | [The same reservation after reload](frames/booking-reload.png) | 1280 × 720 |
| 9 | [Select a new date and time](frames/change-entry.png) | 1280 × 720 |
| 10 | [Review amended terms before confirmation](frames/change-review.png) | 1280 × 720 |
| 11 | [Updated booking on the original reservation](frames/change-confirmed.png) | 1280 × 720 |
| 12 | [Stored receipt with Pacific cutoffs](frames/amendment-receipt.png) | 1280 × 720 |
| 13 | [Accepted fee and pending refund before cancellation](frames/cancellation-review.png) | 1280 × 720 |
| 14 | [Cancelled with refund due and no refund paid](frames/cancellation-confirmed.png) | 1280 × 720 |
| 15 | [Cancelled state after reload](frames/cancellation-reload.png) | 1280 × 720 |
| 16 | [Private dining request from the venue detail before entry](frames/inquiry-entry.png) | 1280 × 720 |
| 17 | [Whitespace-only inquiry refused in the form](frames/inquiry-refusal.png) | 1280 × 720 |
| 18 | [Pending inquiry after submission](frames/inquiry-sent.png) | 1280 × 720 |
| 19 | [Pending guest and kitchen-only request](frames/plan-guests.png) | 1280 × 720 |
| 20 | [Saved plan after reload with the same guest response](frames/plan-reload.png) | 1280 × 720 |
| 21 | [Mobile search and dining results](frames/search-mobile.png) | 390 × 844 |
| 22 | [Linked 40-minute room before the main reservation](frames/linked-room.png) | 1280 × 720 |
