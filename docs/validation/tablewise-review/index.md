> [Current Tablewise progress, screenshots and validation](progress/README.md) · [December follow-up and revised evidence](revision/README.md) · [Open the comparison gallery](revision/index.html). The original submission record follows.

# Tablewise review evidence

This revision responds to [the M1 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40#issuecomment-7264382635)
and [the GUI follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40#issuecomment-7330129280).
The base commit is `018090755cd69a57c8919bcae8cadae483ebd6af`.
The [browser report](browser.json) identifies the tested App package by SHA-256.
The approved proposal stays at `10662e1`.

[Run the app and check a reservation](usage.md) from the PR checkout.

## OpenTable comparison

The four public screen pairs had a mean layout score of **0.62** at 1280 × 720.
The table links the screenshots and shows each score. The capture metadata
records the source URLs, viewport, operator, date, and redaction state.
[Capture metadata](reference/captures.json)

| Workflow | OpenTable | Tablewise | Layout |
| --- | --- | --- | --- |
| Search for a table | [Desktop results, filters, and map](reference/opentable-search.jpg) · [Mobile list](reference/opentable-search-mobile.jpg) · [Mobile map](reference/opentable-search-mobile-map.jpg) | [Desktop results](workflow/search-desktop.png) · [Mobile results](workflow/search-mobile.png) | 0.76. Tablewise uses a neighborhood map and original restaurant pictures. |
| Inspect a restaurant | [Venue and reservation panel](reference/opentable-venue.jpg) | [Venue and reservation panel](workflow/venue-detail.png) | 0.63. Both place the reservation controls to the right of the venue details on desktop. |
| Preview a booking | [Booking form before submission](reference/opentable-booking-entry.jpg) | [Hold, exact charges, and policies](workflow/booking-review.png) | 0.55. Tablewise uses an existing diner identity and shows its deposit and fees. |
| Send a private dining inquiry | [Blank public inquiry form](reference/opentable-inquiry.jpg) | [Inquiry form](workflow/inquiry-entry.png) | 0.54 for the form opened from a venue. The ordered test below uses the Group dining route. |
| Confirmation, change, cancellation, refunds, and history | [OpenTable reservation management instructions](https://help.opentable.com/s/article/What-can-a-restaurant-help-me-with?language=en_US) | See the ordered steps below. | N/A. A genuine reservation, a confirmation email, or an authorized account is required. |
| Guest responses and dietary note audiences | — | [Dining plan](workflow/plan-guests.png) | N/A. Tablewise has a shared plan for its seeded group scenario. |

The detailed report contains the measurements for each pair. From a checkout,
open the report in a browser. [Detailed layout report](../../../apps/tablewise/evidence/layout/report/index.html)

## Ordered browser workflows

The browser sequence uses Chromium with a 1280 × 720 desktop viewport and a
390 × 844 mobile capture. The report lists the exact version, run states, and
viewport for each image.

| Workflow | Steps and result |
| --- | --- |
| Search and release | [Results](workflow/search-desktop.png) → filter by cuisine, price, and time → [no matches](workflow/search-empty.png). The audit checks that changing capacity and advancing the clock update the available times. |
| Booking | [Empty reservations](workflow/reservations-empty.png) → choose 7:00 PM → [review the $520 estimate and $100 deposit](workflow/booking-review.png) → confirm → [view the new reservation](workflow/booking-confirmed.png) → [reload](workflow/booking-reload.png). A separate Agent MCP client reads the same reservation ID, estimate, and deposit. |
| Change | [Select another sitting](workflow/change-entry.png) → [review current terms](workflow/change-review.png) → confirm → [view the changed reservation](workflow/change-confirmed.png) → [open the original receipt](workflow/amendment-receipt.png). MCP reads the new sitting on the same reservation and verifies the receipt bytes. The [conflict capture](workflow/stale-change.png) shows a stale form that preserves the original booking. |
| Cancel | [Review fee and refund](workflow/cancellation-review.png) → confirm → [view cancellation](workflow/cancellation-confirmed.png) → [reload](workflow/cancellation-reload.png). The $100 refund remains due with $0 paid. The Agent MCP result agrees. |
| Inquire | [Open the form](workflow/inquiry-entry.png) → [submit a blank request](workflow/inquiry-refusal.png) → [submit a valid request](workflow/inquiry-sent.png). The blank request writes nothing. The valid request appears as pending, separate from reservations. |
| Dining plan | [Read guest replies and the kitchen-only note](workflow/plan-guests.png) → edit the plan and save → [reload](workflow/plan-reload.png). An independent Agent MCP client reads the saved name and party size and the same participant response. |

## Evaluation data

The [coverage and MCP readback report](history.json) counts 96 reservations, 216
receipts, and 24 refund payments. It records 28 cancellations and 223 distinct
local dates. All 24 months contain each measured record type. The report
includes the time zone, source hashes, date fields, and 24 receipt readbacks.
The evaluation seed keeps the original booking terms and calculated prices.
The ordinary demo uses a shorter history and the November clock.

## Host, receipt, and Mail checks

- The App controller carries the stylesheet and photos. The [upstream browser
  run](browser-upstream.json) uses stock upstream and has no Tablewise asset
  registration. It shows current terms and the missing menu file state.
  The branch browser run opens the original menu. The
  [registration](../../../runtime/registrations/tablewise.json) still needs Infra
  review for parent access to the original files.
- New receipt timestamps use Pacific offsets. Previously saved receipts retain
  their original bytes and hashes.
- Tablewise returns stable notice events from `tablewise.notices.list`. The
  runner publishes them through the public router. The [connected
  evidence](connected.json) verifies actual Mail delivery, the receipt hash,
  and duplicate and denied delivery. The change from the proposed direct
  publish interface remains open for reviewer confirmation.

## Reproduce

```sh
node apps/tablewise/scripts/build-ui.cjs --check
node --test apps/tablewise/tests/*.test.cjs
node apps/tablewise/tests/browser.cjs
node apps/tablewise/tests/browser-audit.cjs
node apps/tablewise/scripts/report-history.cjs
node apps/tablewise/examples/run-connected.cjs
node runtime/cli.cjs verify --app apps/tablewise
```

See the [browser audit](browser-audit.json), [business and runtime
tests](business.tap), and [public verifier on upstream](public-upstream.json).
Independent reproduction and reviewer approval remain open.
