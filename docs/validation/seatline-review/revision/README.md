# Seatline · review follow-up

[Visual walkthrough](index.html) · [Browser results](browser.json) · [Frame manifest](index.json) · [Layout and exclusions](../../../../apps/seatline/evidence/layout/README.md) · [Layout HTML](../../../../apps/seatline/evidence/layout/report/index.html)

Local changes over `692ab1ff75c503aca442c956ce74cf911e6ac7d7`. Evidence collected December 17 UTC (December 16 Pacific) using Node 22.22.0, Chromium 141.0.7390.37 and Playwright 1.56.1. The [verifier](public.json) identifies the tested package as `adf798b0cc9ee274de3c2e22935e670f67c4cc7d1ee943a2e2f521d040e67a63`. The base identifies the reviewed code before these changes.

## Reviewer requests and results

1. **Addresses and navigation.** Discover, event, purchase review, My tickets, order, transfers, refunds, refund detail and activity have hash routes and distinct titles. A reload of a valid purchase review reads the same preview without a write. Back and Forward restore the event. Order and refund links reload independently.
2. **Customer language.** The header searches events and venues. Times identify the venue or time zone. The picker has three fictional contacts with reserved phone numbers. The old technical footer and placeholder descriptions are gone.
3. **Photos.** The hero and cards show local venue photographs. [Credits](../../../../apps/seatline/PROVENANCE.md) describe attribution, licensing and changes.
4. **Listings and prices.** [Programme](../../../../apps/seatline/fixtures/programme.json) contains 63 priced starts on 63 dates over all 24 months. Each generated show keeps its source URL, collection date, original bounds and currency. [Default](coverage-minimal.json), [postponement](coverage-postponed.json) and [purchase history](coverage-history.json) reports count real shares by record kind and month. The last scene has nine orders and three paid refunds. These are controlled personal records, independent of actual customers.
5. **Venue plans.** Two licensed charts, each with 48 selectable places. Hong Kong uses front stalls, rear stalls and balcony blocks. Vienna uses the rechts half of Parkett and Balkon to disambiguate repeated numbers. Click the chart to enlarge. Availability, accessibility conditions beyond the chart, price assignment and purchase policies are modeled.
6. **Comparison.** [Layout report and N/A reasons](../../../../apps/seatline/evidence/layout/README.md) cover both measured pairs and every downstream workflow. The selected public event has passed. Local evidence includes the selected-seat state and price filter. The proposed registration and evidence outside the package still require Infra review.
7. **Quantity.** When one seat is requested, selecting it disables additional choices and enables review. Reducing quantity prunes excess selections. Mixed front-stall B11 and balcony BA12 total HK$840 including fees.
8. **Remaining requested functionality.** The Chicago path refuses age 15 before a hold. Age 16 and a programme yield a €123 order while the HKD balance remains unchanged. Refunds return to the corresponding wallet and exclude extras. Postponement and venue change publish distinct notices and suspend use of old seats. Reassignment at another hall is outside this notice flow. Three resettable scenes each have six upcoming events, two maps, three recipients and 12 trusted event types. [Reset tests](../../../../apps/seatline/tests/runtime.test.cjs) load every scene. [Connected replay](connected.json) exercises Mail and Calendar. [Business tests](../../../../apps/seatline/tests/business.test.cjs) cover the euro refund and blocked admission at a moved event.

## Reproduce

Start the default scene from the checkout root. Open the access URL printed by the server. Use a fresh run for the screenshots. The automated replay sets up the specific revisions or alternate histories it needs.

```sh
PORT=8952 SEATLINE_STATE_DIR="$(mktemp -d)" node apps/seatline/examples/serve-demo.cjs
```

In a separate shell, use the repository's browser dependencies. The test scripts launch their own isolated Host. The connected example needs the checkout's companion Apps.

```sh
node runtime/cli.cjs verify --app apps/seatline
cd apps/seatline
node --test tests/*.test.cjs
SEATLINE_ARTIFACT_DIR=../../.artifacts/recheck node tests/browser.cjs
node scripts/count-dates.cjs fixtures/history.json
SEATLINE_ARTIFACT_DIR=../../.artifacts/recheck node examples/run-connected.cjs
```

[Business and runtime tests](tests.tap) passed 36 checks. The [candidate verifier](public.json) and [unmodified upstream verifier](main.json) each passed 61 checks on this package. The upstream copy uses Runtime 1.6.0 from 02a6c570. [Connected checks](connected.json) exercise companion Apps. [Workflow observations and selected MCP reads](readback.json) (large file payloads excluded).

## Ordered frames

| Step | Interaction | CSS viewport |
| --- | --- | --- |
| 1 | [Discover](frames/01-discover.png) | 1280 × 720 |
| 2 | [Discovery empty](frames/discovery-empty.png) | 1280 × 720 |
| 3 | [Seat map](frames/02-seat-map.png) | 1280 × 720 |
| 4 | [Quantity limit](frames/quantity-limit.png) | 1280 × 720 |
| 5 | [Selected tiers](frames/selected-tiers.png) | 1280 × 720 |
| 6 | [Checkout preview](frames/03-checkout-preview.png) | 1280 × 720 |
| 7 | [Held countdown](frames/held-countdown.png) | 1280 × 720 |
| 8 | [Order confirmation](frames/order-confirmation.png) | 1280 × 720 |
| 9 | [Order after reload](frames/order-after-reload.png) | 1280 × 720 |
| 10 | [Wallet](frames/04-wallet.png) | 1280 × 720 |
| 11 | [Order link](frames/order-link.png) | 1280 × 720 |
| 12 | [Transfer recipient](frames/transfer-recipient.png) | 1280 × 720 |
| 13 | [Transfer confirm](frames/transfer-confirm.png) | 1280 × 720 |
| 14 | [Transfer pending](frames/05-transfer-pending.png) | 1280 × 720 |
| 15 | [Transfer cancelled](frames/transfer-cancelled.png) | 1280 × 720 |
| 16 | [Transfer accepted](frames/06-transfer-accepted.png) | 1280 × 720 |
| 17 | [Return review](frames/return-review.png) | 1280 × 720 |
| 18 | [Refund preview](frames/refund-preview.png) | 1280 × 720 |
| 19 | [Refund requested](frames/07-refund-requested.png) | 1280 × 720 |
| 20 | [Refund approved](frames/refund-approved.png) | 1280 × 720 |
| 21 | [Refund processing](frames/refund-processing.png) | 1280 × 720 |
| 22 | [Refund paid](frames/08-refund-paid.png) | 1280 × 720 |
| 23 | [Refund link](frames/refund-link.png) | 1280 × 720 |
| 24 | [Event rescheduled](frames/event-rescheduled.png) | 1280 × 720 |
| 25 | [Stale price error](frames/09-stale-price-error.png) | 1280 × 720 |
| 26 | [Mobile discover](frames/10-mobile-discover.png) | 390 × 844 |
| 27 | [Mobile seats](frames/11-mobile-seats.png) | 390 × 844 |
| 28 | [Undelivered cancelled](frames/undelivered-cancelled.png) | 1280 × 720 |
| 29 | [Undelivered refund preview](frames/undelivered-refund-preview.png) | 1280 × 720 |
| 30 | [Undelivered refund paid after reload](frames/undelivered-refund-paid-after-reload.png) | 1280 × 720 |
| 31 | [Insufficient balance](frames/insufficient-balance.png) | 1280 × 720 |
| 32 | [Hold expired](frames/hold-expired.png) | 1280 × 720 |
| 33 | [January archive](frames/january-archive.png) | 1280 × 720 |
| 34 | [Vienna age](frames/vienna-age.png) | 1280 × 720 |
| 35 | [Vienna extras](frames/vienna-extras.png) | 1280 × 720 |
| 36 | [Vienna wallet](frames/vienna-wallet.png) | 1280 × 720 |
| 37 | [Organizer notices](frames/organizer-notices.png) | 1280 × 720 |
