> [December follow-up and revised evidence](revision/README.md) · [Open the comparison gallery](revision/index.html). The original submission record follows.

# Seatline #45 review update

This index covers the review update for [PR #45](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/45). This update follows the earlier submission at `60693f1124c80b85b0fdce96e7b7ecd331113e2e`. The tested App is identified by the SHA256 in the [browser report](browser/report.json). The approved plan remains at blob `ed66e02ee01681afcadeb1b6e6efb9c0e17b4251`.

[Item-by-item reviewer checklist](review-checklist.md).

## Start the App

Use the [startup steps](../../../apps/seatline/README.md#run-the-app). Open the access URL printed by `npm run demo`. Start with **Discover → Explore Winter Sessions**. The demo uses fictional events and a fresh Maya Chen account with a $1,770.00 balance, two seeded tickets and two available recipients.

## Ticketmaster comparison

The public product captures were made by Codex in a live browser on December 9, 2026 Pacific time. The layout captures use a 1280 × 720 CSS viewport. [Source URLs, capture times and sizes](reference/captures.json).

| Original Ticketmaster state | Seatline state | What the comparison shows |
| --- | --- | --- |
| [Concert discovery](https://www.ticketmaster.com/discover/concerts) | [Discovery](browser/01-discover.png) | Both put the event heading above location, category and date filters. Seatline has two event rows, a ticket shortcut and a different search position. The layout score is 0.39. |
| [Event and unselected seat map](https://www.ticketmaster.com/thomas-rhett-las-vegas-nevada-12-10-2026/event/390064F0DD0B63D3) | [Seat map](browser/02-seat-map.png) | Both show the event header, quantity and price controls, map and a right-hand ticket panel. Seatline's map is a 40-seat venue with two visible tiers. The layout score is 0.73. |
| [Public event cancellation](https://www.ticketmaster.com/10-years-of-6lack-tour-detroit-michigan-12-09-2026/event/080064B5B54077A2) · [Capture](reference/cancelled-notice.jpg) | [Cancelled ticket](browser/undelivered-cancelled.png) · [Refund preview](browser/undelivered-refund-preview.png) | The public Ticketmaster page states the organizer cancelled the show and describes how payments are refunded. The Seatline browser run demonstrates the account's actual selected ticket, policy and payout. These are different states and have no layout score. |
| [Member sign-in](https://www.ticketmaster.com/member) · [Capture](reference/account-gate.jpg) | [Order after reload](browser/order-after-reload.png) · [Transfer](browser/transfer-confirm.png) · [Paid refund](browser/undelivered-refund-paid-after-reload.png) | A booking reservation is needed for active hold and checkout evidence. An authorized account with the corresponding order or recipient state is needed for confirmation, My Tickets, transfer and account refunds. The reference capture accessed public pages. |

The [side-by-side HTML report](../../../apps/seatline/evidence/layout/report/index.html) scores the two corresponding public states. Their mean is 0.56 on the PALE layout diagnostic. Discovery is below its 0.50 pass mark. For the protected or reservation-dependent states, the proposed substitute is the ordered Seatline run with real public MCP reads after reload, supplemented by the Ticketmaster sign-in page and cancellation notice. Reviewer agreement on the substitute is pending.

## Ordered Seatline workflows

The following frames come from the [Chromium browser run](browser/report.json). The [trace](browser/trace.json) records expected and observed outcomes, request IDs, record IDs, versions and the three caller identities. The complete script also reproduces the organizer, provider and recipient actions using public Infra MCP, which are separate from user controls.

| Workflow | Screens and actions | Observed result |
| --- | --- | --- |
| Discover and filter | [Discovery](browser/01-discover.png) → enter a search with no matches → [empty](browser/discovery-empty.png) → search for Harbor Ensemble → clear the search | The empty state appears. The matching event appears when the query changes. |
| Select seats and buy | [Map](browser/02-seat-map.png) → select B11 → limit the price to $65 → clear the limit, select E12 → [selected tiers](browser/selected-tiers.png) → hold → [preview](browser/03-checkout-preview.png) → close → [5-minute hold](browser/held-countdown.png) → reopen and confirm → [confirmation](browser/order-confirmation.png) | The held preview is reused. The preview lists both seats, $160 in tickets and $20 in fees, payment, delivery and the event policies. Core commits one $180 charge. |
| Find orders and tickets | [Grouped order after reload](browser/order-after-reload.png) → an independent Agent reads the same order → trusted delivery → [active tickets](browser/04-wallet.png) | The order persists. The App groups tickets under event and order. Trusted delivery issues passes. |
| Send, cancel, resend and return | Select A12 → [recipient](browser/transfer-recipient.png) → [review](browser/transfer-confirm.png) → [pending](browser/05-transfer-pending.png) → [cancelled](browser/transfer-cancelled.png) → resend → [accepted](browser/06-transfer-accepted.png) → [review return](browser/return-review.png) → trusted return acceptance | Cancelled invitations stay closed. Separate acceptance changes the holder and invalidates the prior pass. Returning requires the current holder's decision. |
| Request a refund | [Preview](browser/refund-preview.png) → [requested](browser/07-refund-requested.png) → [approved](browser/refund-approved.png) → [processing](browser/refund-processing.png) → [paid](browser/08-refund-paid.png) | The preview shows a $100 refund and $15 retained fee. The original balance increases at **Paid**. |
| Reschedule or cancel | Trusted date update → [rescheduled](browser/event-rescheduled.png). Buy C11 without issuing its pass → trusted cancellation → [cancelled](browser/undelivered-cancelled.png) → [refund preview](browser/undelivered-refund-preview.png) → submit → trusted payout → [paid after reload](browser/undelivered-refund-paid-after-reload.png) | The new date is visible. The cancelled ticket retains refund eligibility. The separate Agent reads the $120 paid refund and refunded order with no issued credential. Core records one payout. |
| Refuse stale or invalid checkout | Open an order → trusted price increase → attempt confirmation → [updated review](browser/09-stale-price-error.png). With a zero-balance seed, attempt to buy → [balance refusal](browser/insufficient-balance.png) → advance the virtual clock → [expired hold](browser/hold-expired.png). | A price increase shows the prior $115 total and current $135 total for a second review. Insufficient balance and expired holds create no new charge or order. |
| Check mobile | [Discovery at 390px](browser/10-mobile-discover.png) → [seat map at 390px](browser/11-mobile-seats.png) | The mobile pages fit the viewport. All 40 seat controls remain available. |

## Runtime and connected evidence

The [summary](summary.json) records the exact App and Host hashes, versions, test counts and pending items. The browser and connected environments use disposable state and the public packages.

| Check | Evidence |
| --- | --- |
| App-only business tests and example from a separately copied App folder | [TAP](standalone.tap) · [Example](standalone-example.txt) |
| Stock Web Host behavior before adding the Seatline show-parent registration | [HTTP and resource results](stock-host.json) |
| Core tests and verifier using the separately copied App and archived public PALE Runtime with the Seatline data registration | [TAP](core.tap) · [Public verification](public.json) |
| Full browser sequence with the same public Runtime and the same copied App | [Browser result](browser/report.json) · [MCP trace](browser/trace.json) |
| Public Mail and Calendar dependency workflows | [Connected result](connected/report.json) · [Trace](connected/trace.json) |
| M2 data scope | [Coverage proposal](data-plan.md) · [M1 smoke fixture audit](smoke-coverage.json) |

Full M2 coverage and the protected-reference substitute require maintainer agreement. Infrastructure review remains open for the resource registration.
