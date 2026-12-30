# Advance return booking without fabricated delivery

The approved Quilt plan books a December 10 return in its December 7 session,
before boundary-triggered production. Previously Mendline only accepted bookings
after completion/cancellation, so the Task could not execute its approved sequence.
This revision adds advance reservations to the existing App; it does not add a
Task-owned delivery service or make production/receipt outcomes unconditional.

## Behavior

- An approved workshop-held repair, including active or paused production, may
  book a `scheduled` return and amend it before collection. A draft quote alone
  is insufficient. The reservation changes neither custody nor physical receipts.
- A scheduled return's removed-original manifest stays empty/unconfirmed until
  collection. The GUI explains that it will be confirmed then, rather than claiming
  there are no originals to return.
- Production can proceed with its own scheduled booking. Outstanding returns from
  other repair episodes retain their blocking behavior.
- Carrier collection requires completed or cancelled work. It builds the scheduled
  manifest from actual removed originals marked for return, including changed
  scope and partial cancellation. It never removes planned material itself.
- Collection and delivery are separate immutable receipts. Booking and amendments
  cannot count as delivery or permit closeout; collected manifests cannot be edited.
- Snapshot validation rejects scheduled shipment contents/receipts, collection
  during unfinished work and closed repairs with undelivered returns.

## Reproduce

```sh
node --test apps/mendline/tests/business.test.cjs
node runtime/cli.cjs verify --app apps/mendline
node apps/mendline/tests/dataset-import.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/browser.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/advance-return-browser.cjs
```

[81 business tests](business.txt), [60 Core checks](core.json),
[four historical account imports/resets](dataset-import.json), and
[real browser/MCP advance-return paths](browser.json) passed. The existing
23-check browser regression also passed. App revision is the containing commit;
Host baseline `4d815e7` plus Mendline registration, Core 1.6.0 / API 1.2.0;
Chrome 158.0.8127.108 at 1440×1000 with temporary synthetic state.

| Browser path | At booking | At actual collection/delivery |
| --- | --- | --- |
| Preserve | Scheduled, no carrier receipts, unconfirmed manifest | Quilt returned, cuff stays attached |
| Replace | Same reservation-only state | Actual removed cuff inventoried and delivered separately |
| Cancel | Same reservation-only state | Unrepaired quilt returned; no completed repair is fabricated |

Every path checks rejection of premature collection/delivery, browser amendment,
reload and absence of browser exceptions. The replacement sequence is shown in
[booking before production](01-booked-before-production.png),
[completion still awaiting collection](02-complete-awaiting-collection.png), and
[actual delivery with original-material inventory](03-actual-delivery-and-originals.png).
Unit tests additionally change the quoted scope after booking and cancel after
partial treatment, then check the actual manifest rather than planned parts.

These are scripted App checks, not official model rollouts, Task grading or final
Environment acceptance. Calendar is not exercised by this dedicated test and must
be shown separately in the Task integration. Remaining #274 image/layout/realism
review work and #275 LifePack/history/grader/model delivery are still outstanding.
