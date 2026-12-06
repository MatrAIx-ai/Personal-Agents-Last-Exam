# Turnrow

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Turnrow is a fictional fan-to-fan ticket resale service seen from one fan's account that both sells and buys; it never sells primary tickets. The person lists seats they hold, a market buyer takes them, the seller delivers by a deadline and is paid after the show; the person also buys other fans' seats under a buyer guarantee, sets price alerts, and lives with cancelled, postponed and rescheduled shows. StubHub (listings, split rules, in-hand dates, seller deadlines, payouts, the guarantee) and SeatGeek (all-in prices, seat-level search, price alerts) are interaction references only.

- **Proposal:** [Environment proposal #254](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/254) (`proposals/environment/turnrow.md`), approved on 2026-11-30 with the review on #254.
- **Domains:** Media & entertainment; Shopping & groceries.
- **Interface:** Agent MCP and Infra MCP through the public runtime, and a business web page for the public Web Host (`gui/`, see [Web page](#web-page)) that uses only the Agent tools above.
- **Dependencies:** Node.js 18+ and the public runtime 1.6.0 (Core API 1.2.0). No other Apps, packages, network access or credentials.

## Build status

This is the fourth build. It delivers every workflow of the proposal (W1–W7), all five incoming events, notices, the activity log and every state derived from the clock, with no tool or event a placeholder, the evaluation dataset, and now the web page.

- **Contracts:** the 27 Agent tools in `tools.json` (15 read, 12 write), the seed and state schemas with a timestamp for every transition a record can make, the payloads of all five events, and the `scenario` and `sandbox` policies. They are unchanged in this build.
- **Seed validation and the clock cut** for every record kind, and the clock rule for every write and event ([State and time](#state-and-time)).
- **Acceptance tests T01–T15** from the proposal, with their controls, in `tests/business.test.cjs`; the three example requests, Owen's separate run and the Core contracts over real MCP in `examples/mcp-walkthrough.cjs`.
- **The evaluation dataset** in `data/evaluation/` ([below](#evaluation-dataset)), with its generator, coverage report, consistency and realism checks, a slicing script and a demo over real MCP.
- **The web page** in `gui/` ([below](#web-page)), with its launcher `examples/web.cjs` and the browser acceptance test `tests/browser.cjs`.

Still to come: the validation evidence.

**GUI revision (2026-12-06), after the review of PR #254:** the page now shows real photographs (event thumbnail and large picture, a seat-view picture on every listing, a venue picture) instead of drawn posters, the event page has one top row with the section map directly under it, Explore has category, city and date filters, Sales, Purchases and My listings are order cards, a notice's **Open** goes to its own record, a notice appears when a show has more listings than the page received, and there is a Picture credits page ([Pictures](#pictures)). The business tools, the data and the evaluation dataset are unchanged.

## Decisions from the approval review

These are the final values of the two rules the review settled:

- **Late delivery:** a sale delivered after `deliver_by` is accepted until the show starts, as `delivered_late`, and a late fee of 20% of the subtotal (`fee_schedule.late_fee_rate_bp: 2000`) comes off its payout. With no delivery by the start, the sale reads `failed` and carries the 40% penalty (`seller_penalty_rate_bp: 4000`), dated at the start.
- **`match_lowest`:** the price compares against every other active listing in the same section of the show, excluding the seller's own, whatever quantity that listing can sell. The price in effect is the larger of `floor_cents` and the smaller of the listing price and $1.00 below the cheapest such listing. `turnrow.listings.get` returns it as `price_in_effect_cents`, with `match_lowest` naming the floor and the listing it is matching (so do `turnrow.listings.search` and `turnrow.my_listings.list`), and the tool descriptions state the rule.

| Point | Decision |
| --- | --- |
| Secondary domain | Shopping & groceries, as proposed. |
| Signed-in reference screens | The public help pages are the accepted alternative for the seller delivery, payout and claim screens; the evidence index (`docs/validation/turnrow/evidence/README.md`) says which pages come from them and why. |
| Full examples of the other three events (D5.1) | [Below](#incoming-events), and in `examples/events.json`, which the tests check against `schemas/events.schema.json`. |

**Choices the proposal leaves open.**

| Point | Choice |
| --- | --- |
| Time zone | Proposal line 18 says all times are −08:00 because both cities keep `America/Los_Angeles` time. Times follow that zone: records in winter are −08:00 and in summer −07:00, and `turnrow.account.get` says so. Validation compares instants, so the same moment written with another offset is accepted. |
| Tickets in one listing | `ticket_unavailable` is defined for tickets that are not held or already listed. Turnrow also returns it for tickets from different shows, sections or rows, with a message saying why: a listing's tickets must share one show, section and row, because the price cap, `match_lowest` and the seats a buyer gets side by side are all judged within one section and row. |
| Postponed shows | A postponed show takes no new listings (`listing_closed`), consistent with W7 pausing the active ones; paused listings can still be edited or delisted, and market listings can still be bought. |
| Fee rounding | Rates are basis points, rounded half up to the cent: the buyer fee per ticket, and the seller fee, late fee and penalty on the subtotal. The cap per ticket is the section's face value times `price_cap_ratio`, rounded down to the cent. |
| Listing IDs | Own and market listings share one ID namespace, so `own_listing` is decidable from the ID alone. |
| Stored status | Each record keeps a stored status (for evaluators reading the snapshot) that must match its timestamps; reads always derive the status at the clock. |
| A refunded purchase's tickets | They become `void` with `void_reason: refunded`. |
| Delisting and the clock rule | A delist replaces the seeded future of the listing's tickets like any other write on them ([State and time](#state-and-time)). |

## Model

All money is integer cents. Rates are basis points, rounded half up to the cent: the buyer fee per ticket is 12% of the price plus $2.50 (`buyer_fee_rate_bp: 1200`, `buyer_fee_per_ticket_cents: 250`), and the seller fee is 10% of the subtotal (`seller_fee_rate_bp: 1000`). The fee schedule is seeded App state, returned by `turnrow.account.get` with the platform's fixed rules.

| Record | Owner | Notes |
| --- | --- | --- |
| `venues` | App state | Sections and row ranges (`first_seat`..`last_seat`, aisle and obstructed-view seats). A seat ID is `<section>-<row>-<number>`; consecutive numbers in a row are side by side. |
| `shows` | App state | Venue, announced times, face value per section and the resale rules: `price_cap_ratio` (null for no cap), `listing_cutoff_hours`, `delivery_methods`, `reschedule_refund_days`. Each `show.change` is appended to `changes` with its time. |
| `market_listings` | App state | Other fans' listings: seats in one section and row, split rule, delivery method, `in_hand_at`, a dated `price_history` and `removed_at`. Changed only by `market.update`; seats leave them when the person buys. |
| `wallet` | account | Tickets from a primary import (issuer, face value, price paid, barcode held) or a Turnrow purchase (a delivery, or a claim's replacement seats), each with `imported_at`; `voided_at` and `void_reason` (`issuer_cancelled`, `show_cancelled`, `claim_replaced` or `refunded`) when one becomes void. Status (`held`, `listed`, `sold`, `transferred`, `void`) is derived from the listings and sales that hold it. |
| `listings` | account | The person's listings: tickets for one show, section and row, delivery method, `created_at`, a `price_history` whose entries hold the terms from their time on (price, pricing, floor, split rule, in-hand and expiry), `delisted_at` and the stored status. |
| `sales`, `purchases`, `claims`, `alerts` | account | Each with its own time and a timestamp for every later transition (`delivered_at`, `cancelled_at`, `paid_at`, `refunds[].at`, `replaced_at`, `decided_at`, `withdrawn_at`, `closed_at`, `triggered_at`, `deleted_at`), plus the stored status. |
| `ledger` | account | Card-side money: purchase charges, refunds and penalties. Payouts live on their sale, and a failed sale's penalty is derived at the show's start. |
| `notices`, `activity` | account | In-app notices from events; one activity row per committed Agent write or applied event. |

Listings of both kinds share one ID namespace, so `listing_id` names one listing whoever owns it, and buying one's own listing can be refused as `own_listing`.

## Agent tools

The acting person is always the bound account holder; no tool takes a person. Writes require `expected_version` and `request_id`. Writes that change an existing object take it as `id`, and edits pass the changed fields as `patch`.

| Tool | Effect | Purpose |
| --- | --- | --- |
| `turnrow.shows.search`, `turnrow.shows.get` | read | Shows by words, city, kind, venue, status and dates; one show with its rules, face values, price cap per ticket, cutoff, refund window and changes |
| `turnrow.venues.get` | read | Sections and rows with seat numbers, aisle and obstructed-view seats |
| `turnrow.wallet.list` | read | Tickets with source, face value, price paid and status |
| `turnrow.listings.search`, `turnrow.listings.get` | read | Listings as a buyer sees them: price in effect, buyer fee, all-in price, allowed quantities, and for a quantity the seats, adjacency, total and delivery deadline |
| `turnrow.my_listings.list` | read | The person's listings with status, pricing, price in effect, cap, payout per ticket and dated history |
| `turnrow.fees.preview` | read | A buy or sell quote, with the errors the matching write would return now |
| `turnrow.sales.list` | read | Sales with the delivery deadline, `late` and `failed`, fees, penalty and the payout's `pays_on` and status |
| `turnrow.purchases.list` | read | Purchases with line items, total, delivery deadline, `late`, voided seats, refunds and an open reschedule refund window |
| `turnrow.ledger.list` | read | Charges, refunds and penalties on the card; one payout per sale; a failed sale's penalty at the start |
| `turnrow.claims.list`, `turnrow.alerts.list`, `turnrow.notices.list` | read | Claims with decisions and the claim window; alerts with their trigger or expiry; notices |
| `turnrow.account.get` | read | The holder, city and time zone, card and payout labels, fee schedule and fixed rules |
| `turnrow.listings.create`, `.update`, `.delist` | write | List held tickets; change an active or paused listing; take it off sale |
| `turnrow.sales.deliver`, `.cancel` | write | Deliver to the buyer's address; cancel an undelivered sale with the 40% penalty |
| `turnrow.purchases.create`, `.refund` | write | Buy from another fan's listing under `max_total_cents`; refund inside a reschedule refund window |
| `turnrow.claims.file`, `.withdraw` | write | File a buyer-guarantee claim; withdraw an open one |
| `turnrow.alerts.create`, `.update`, `.delete` | write | Price alerts on a show |

**W2 listings.** A listing holds wallet tickets that are `held` at the clock, for one show, section and row; otherwise `ticket_unavailable`. The show must be open for listing (not cancelled or postponed, and before `starts_at − listing_cutoff_hours`), else `listing_closed`. The price must be within the cap (`above_price_cap`); the delivery method must be allowed, and `instant` needs every barcode held (`delivery_method_not_allowed`); `pairs_only` needs an even number of seats left (`invalid_split`); a fixed price takes no floor and `match_lowest` needs one no higher than the price (`invalid_floor`); `expires_at` must be after the clock when set, and `in_hand_at` (default: now) no later than 2 hours before the start (`invalid_deadline`); an account with no payout method gets `no_payout_method`. Updates and delisting work on an `active` or `paused` listing; any other state (including `expired`) is `invalid_state`, and after the cutoff `listing_closed`. Two edits at the same virtual instant collapse into one history entry.

**W3 sales and payouts.** A sale exists only through `sale.create`. Its seats are the listing's lowest-numbered remaining ones, at the price in effect then; `deliver_by` is the later of `in_hand_at` and 24 hours after the sale, but no later than 2 hours before the start; an `instant` sale is delivered at sale time. An undelivered sale reads `late` after `deliver_by` and `failed` from the start (none while the show is postponed). `turnrow.sales.deliver` needs the buyer's `transfer_to` (`recipient_mismatch` otherwise; compared without case); after `deliver_by` and before the start it is `delivered_late` with the 20% late fee. `turnrow.sales.cancel` returns the tickets to `held` and charges the 40% penalty to the card. Delivering or cancelling a sale that is failed, delivered or cancelled is `invalid_state`. The payout (subtotal minus the seller fee and any late fee) is `pending` until `pays_on` (the show's end plus 72 hours), `paid` from then, `on_hold` while the show is postponed, and `cancelled` when the sale fails or is cancelled.

**W4 buying.** `turnrow.purchases.create` refuses the person's own listing (`own_listing`), a removed listing (`not_found`), a closed one (`listing_closed`: cancelled, or past the cutoff; a postponed show can still be bought), too few seats (`insufficient_quantity`), a quantity the split rule forbids (`split_not_allowed`), and a total above `max_total_cents` (`price_above_max`, naming the current total; nothing is charged). A purchase charges `quantity × (price + buyer fee)` once to the card, with seats lowest-numbered first and the same `deliver_by` rule as sales; it reads `late` after `deliver_by`. `turnrow.purchases.refund` works only inside a reschedule refund window, which covers the purchases that existed when the show was rescheduled (`not_eligible` otherwise), and refuses a purchase already refunded or with tickets listed or sold (`invalid_state`). A refund voids every remaining ticket of the purchase, replacement seats included. A purchase by the person never rechecks alerts.

**W5 claims.** `turnrow.claims.file` takes `not_delivered` (after `deliver_by`, else `too_early`; on a delivered purchase `not_eligible`; seats default to those not yet refunded) or `invalid_tickets` with delivered seats (`not_eligible` before delivery). One open claim per purchase (`claim_exists`); none after the show's end plus 72 hours (`claim_window_closed`); none on a refunded or replaced purchase (`invalid_state`). `turnrow.claims.withdraw` works on an open claim; a decided one is `invalid_state`.

**W6 alerts.** An alert matches another fan's active listing that can sell its quantity under the split rule, within the maximum all-in price, the sections and, with `adjacent_only`, seats side by side; the person's own listings never match. Creating one that already has a match returns `already_true` naming the listing and stores nothing; a second active alert with the same show, quantity and filters is `duplicate_alert`; a cancelled show or one past its cutoff is `listing_closed`. An update is checked the same way. Alerts are checked at creation and after each `market.update`, never by the clock alone, so a seeded market listing that appears by the clock does not trigger anything until the next `market.update`. Each alert fires once. An active alert reads `expired` at the earlier of its `expires_at` and the show's cutoff; updating or deleting an alert that is not active is `invalid_state`.

## Incoming events

Infra applies the five events with `env.apply_event`; the runner controls their timing. A failed event changes nothing, stores no receipt and returns `applied: false` with its code. The full examples below are the ones in `examples/events.json`; the first two are the proposal's.

`sale.create` names the person's listing by show (and optionally its seat set), never by ID:

```json
{"event_id": "sable-coast-sale-7710", "at": "2026-12-09T15:00:00-08:00", "operation": "sale.create",
 "payload": {"sale_id": "sale-sc-7710", "listing_ref": {"seller_account_id": "acct-ines", "show_id": "show-sable-coast-1212"},
  "quantity": 2, "buyer": {"label": "Market buyer 7710", "transfer_to": "buyer7710@market.turnrow.example"}}}
```

`claim.decision` names the open claim by buyer account, show and optionally listing:

```json
{"event_id": "glass-orchard-claim-decision", "at": "2026-12-03T14:00:00-08:00", "operation": "claim.decision",
 "payload": {"claim_ref": {"buyer_account_id": "acct-ines", "show_id": "show-glass-orchard-1204"}, "decision": "replacement",
  "replacement_seats": ["ORCH-C-11", "ORCH-C-12"], "note": "The seller did not transfer. Comparable seats in Row C were issued."}}
```

`purchase.deliver` names the undelivered purchase the same way; `voided_seat_ids` (optional) arrive voided:

```json
{"event_id": "saltjacks-124b-delivery", "at": "2026-12-11T10:25:00-08:00", "operation": "purchase.deliver",
 "payload": {"purchase_ref": {"buyer_account_id": "acct-ines", "show_id": "show-saltjacks-1219", "listing_id": "lst-sj-124b"}}}
```

`show.change` cancels, postpones or reschedules a show; the new times are required for `rescheduled`:

```json
{"event_id": "sable-coast-rescheduled", "at": "2026-12-11T11:00:00-08:00", "operation": "show.change",
 "payload": {"show_id": "show-sable-coast-1212", "change": "rescheduled",
  "new_starts_at": "2026-12-26T20:00:00-08:00", "new_ends_at": "2026-12-26T23:00:00-08:00"}}
```

`market.update` adds, reprices or removes other fans' listings, in order. This one is the package scenario (`examples/scenario.json`):

```json
{"event_id": "sable-coast-market-104l", "at": "2026-12-08T11:40:00-08:00", "operation": "market.update",
 "payload": {"changes": [{"op": "add", "listing_id": "lst-sc-104l", "listing": {"show_id": "show-sable-coast-1212",
  "seller_label": "Market seller 3318", "section_id": "104", "row": "L", "seat_ids": ["104-L-11", "104-L-12"],
  "price_per_ticket_cents": 9500, "split_rule": "any", "delivery_method": "mobile_transfer", "in_hand_at": "2026-12-08T11:40:00-08:00"}}]}}
```

**How events find their records, and how they fail.** Every event fails as a whole, with nothing stored.

| Event | Finds | Effect | Fails with |
| --- | --- | --- | --- |
| `sale.create` | The account's listings for the show that are `active` at the event time (not expired, paused, closed or delisted); with `seats`, the one whose seat set at creation equals them | A sale with the task's `sale_id`, at the price in effect, seats lowest-numbered first; the listing is `sold` when no seats remain; a sale notice with the payout and `pays_on` | `target_not_found` (another account, or no match), `ambiguous_target` (two matches and no `seats`), `insufficient_quantity`, `split_not_allowed`, `invalid_event` (a `sale_id` already used) |
| `purchase.deliver` | The account's undelivered purchases for the show (and listing, when given) | Delivered; the seats enter the wallet as `held`, those in `voided_seat_ids` as `void`; a delivery notice | `target_not_found`, `ambiguous_target` (two matches), `invalid_event` (a voided seat outside the purchase) |
| `claim.decision` | The account's open claims on purchases for the show (and listing) | `refund`: the claimed seats' all-in amount is refunded; `replacement`: the claimed seats are voided and the decided seats added at no charge; `denied`. A claim notice | `target_not_found`, `ambiguous_target`, `invalid_event` (replacement seats missing, the wrong number of them, missing from the venue or already in the wallet) |
| `show.change` | The show | The W7 rules below, with one notice listing what changed | `not_found`, `invalid_change` (after a cancellation, once started, a second postponement, or a reschedule that is not later than the current start, or than the original start for a postponed show), `invalid_event` (new times missing on a reschedule or present otherwise) |
| `market.update` | Other fans' listings by ID, in order | Added, repriced or removed; then every active alert is rechecked, and each that now matches fires once with one notice | `above_price_cap`, `not_found` (a reprice or removal of an ID not on the market then), `delivery_method_not_allowed`, `invalid_event` (an ID already used, seats outside the row, or a seat already on the market or in the account's wallet) |

**W7 show changes.** *Cancelled:* listings close; the person's tickets for the show become `void` (except those already transferred); every sale not already cancelled becomes `cancelled_show`, with no payout, late fee or penalty; each purchase is refunded the all-in amount of its seats not already refunded (and reads `refunded`); open claims and active alerts close. *Postponed:* active listings read `paused` and payouts `on_hold`; there is no start, so no cutoff, no `failed` and no claim-window end; market listings can still be bought and alerts are still checked. *Rescheduled:* paused listings are active again; the cutoff, failure time, `pays_on` and claim window follow the new times, while stored `deliver_by`, `in_hand_at` and `expires_at` stay; with `reschedule_refund_days` above 0, each purchase that existed at the change can be refunded until the change's time plus that many days.

**Notices** come only from events: a sale (with the payout and `pays_on`), a delivery, a claim decision, a show change (naming the listings, sales, purchases, claims, alerts, refunds and payouts it changed) and an alert triggered by `market.update`. There are none for the person's own writes or for time passing: a payout that reaches `pays_on` reads `paid` in `turnrow.ledger.list` with no notice.

The package scenario is a `market.update` rather than one of the proposal's two JSON events because both of those name a record the Agent creates during the run (a listing, a claim). The public verifier applies the scenario to the default seed with no Agent write, so it needs an event that commits on seeded state.

## State and time

- **Versions and retries.** Each write returns a receipt (`action`, `object_type`, `object_id`) and Core's new `{epoch, revision}`; Turnrow keeps no per-object version. Any write, event or `env.advance_time` makes an older read stale. A repeated `request_id` returns the stored receipt marked `duplicate`, so a retried purchase charges once; the same ID with other input is `idempotency_conflict`.
- **Activity log.** One row per committed Agent write or applied event, with the sequence number, virtual time, actor (`agent` or `event`), action, object, person, `request_id` or `event_id`, Core's version for Agent writes, and the replaced value; none for a replay, a rejected call or time passing.
- **The clock cut.** A record dated after the clock does not exist yet for any tool: a show before `announced_at`, a ticket before `imported_at`, a listing or market listing before `created_at`, and a sale, purchase, claim, alert, ledger row or notice before its own time. It is absent from lists, searches and counts, and `not_found` by ID.
- **Later state reads as it was at the clock.** A price edit, delisting, sale, delivery, payout, refund, decision, trigger, removal or show change dated after the clock is not applied: `catalog.visible` rewinds every record and recomputes the stored statuses from what remains. A seed that runs past its clock can therefore load at any point in its window.
- **Time passing writes nothing.** These are derived when read: a listing's `expired` (from its `expires_at`, whether active or paused) and an active listing's closure at the cutoff; the `match_lowest` price; a show's `listing_open`, `started` and `ended`; `late` on a sale or purchase; a sale's `failed` at the start, with its penalty row dated then; a payout's `paid` from `pays_on`; an alert's `expired`; the claim window; and the reschedule refund window. Advancing the clock past them writes no record, no activity row and no notice.
- **The clock rule for writes and events.** A write or event at the clock replaces the seeded future of the records it touches and of every account record connected to them (`src/supersede.cjs`): a listing with its tickets and sales; a ticket with the listings and sales that hold it and the purchase it came from; a purchase with its tickets and claims; a claim with its purchase; and, for `show.change`, every account record for the show and the show's own later changes. Each connected record is rewound to the clock (one created later is removed; later edits, delisting, delivery, cancellation, payout, refunds, decisions, triggers and voids are cut), and later ledger rows and notices that name one are removed. A show with seeded changes after the clock joins the scope as a whole when a connected record belongs to it (or a purchase or alert is created for it): its later changes are cut with the account's future for that show, because their effects (voids, cancellations, refunds, closures) are stored on the account's records. A `market.update` alone never cuts a show's changes. A write also replaces the later records it collides with by key: a purchase replaces later purchases from the same market listing, an alert replaces later alerts with the same show, quantity and filters, and a `market.update` reprice or removal replaces later purchases from that listing; a purchase or any `market.update` also replaces the account's later `match_lowest` sales priced against that section. Records not connected to the write (a later sale on another show, for example) stay and appear when the clock reaches them. New IDs are derived from the `request_id` (or event) and made unique only against records that exist at the clock, and a later record holding the same ID is replaced. Nothing about what was replaced reaches the Agent: checks and results use the clock-cut view, an activity row's `replaced` value is the record as it was at the clock, and the counts go only to `ctx.log` (`later_records_count`, `later_changes_count`, `later_ledger_count`, `later_notices_count`). Core's snapshot keeps the loaded seed in `initial_data`. For every one of the 12 writes and 5 events, `tests/business.test.cjs` runs two seeds that differ only in such a later record (and three more cases for later show changes and `match_lowest` sales) and gets identical reads before and after, identical results and identical stored data; a control shows that an unrelated later sale survives; the walkthrough repeats the check over real MCP.
- **Strict rules.** These follow from the clock rule and are deliberate:
  - *A write cuts a connected show's later changes.* When a write or event touches an account record for a show that has seeded changes after the clock (a later postponement, reschedule or cancellation), those changes are cut together with the account's future for that show. Their effects are stored on the account's records (void tickets, `cancelled_show` sales, refunds, closed claims and alerts, the notice), so keeping the show's change while the write rewinds those records would leave a cancelled show with valid tickets and no refund, or a refund that no record explains. A `market.update` alone never cuts a show's changes.
  - *New IDs never depend on later records.* An ID is made unique against the records that exist at the clock; a later seeded record with the same ID is replaced rather than pushing the new ID to another suffix.
- **Undated state.** These have no time of their own, so they read the same at every clock: venues, the fee schedule, a show's rules and face values, a market listing's seats, split rule, delivery method, `in_hand_at` and seller label, a wallet ticket's seat, source and prices, a listing's tickets and delivery method, and the account's labels. Seeded activity rows are kept as loaded (a seed normally carries none).
- **Seed validation** (`invalid_seed`) rejects duplicate IDs (own and market listings share one namespace), dangling references, seats missing from the venue, a ticket in two active listings at once, prices above a show's cap, payouts that differ from the subtotal minus fees, timestamps before 2025-01-01 or without a UTC offset, a ticket or alert dated before its show was announced, and stored statuses that do not match their record's history. Checks that depend on time are made at each record's own time with the same as-of functions the reads use, and times are compared as instants, so the same moment written with another UTC offset is accepted.

## Fixtures

The smoke fixtures are hand-written literals in `dev/build-fixtures.cjs`. All three request seeds belong to Ines Varela in Port Ellery (partner Theo Lindgren) and share the venues (Wexley Pavilion, Brannock Field, Orrin Hall), four shows and Ines's wallet; each adds only the market listings and records its request describes, and has its own clock (`fixtures/requests.json`):

| Request | Seed | Clock | What it holds |
| --- | --- | --- | --- |
| 1 Sell the extra pair | `fixtures/sell-pair.json` (package default, `fixtures/clock.json`) | Monday 7 December 2026, 12:20 | Section 104 Row F seats 7–10 for *Sable Coast* (face $85.00, paid $96.50); no market listings |
| 2 Two seats before the flight | `fixtures/two-seats.json` | Tuesday 8 December 2026, 20:10 | The six Saltjacks listings with two or more seats |
| 3 Tickets never arrived | `fixtures/never-arrived.json` | Thursday 3 December 2026, 09:00 | The *Glass Orchard* purchase of Orchestra Row G seats 4–5, $204.36, undelivered since its 2 December 18:00 deadline |

Owen Pratt's account (`examples/task-data/`: binding, seed, clock, policies and dataset record) is a short account in Harlow Bend with two held Mezzanine tickets and no payout method. It loads in a separate run with its own `binding.json`; its policies allow every tool, so Turnrow itself answers `no_payout_method`.

## Evaluation dataset

`data/evaluation/` holds the evaluation dataset for 2025-01-01 through 2026-12-31 in `America/Los_Angeles`: `seed.json`, `binding.json`, `clock.json` (the dataset clock, Thursday 3 December 2026 at 09:00, example 3's clock), `policies.json` and `dataset.json` (provenance, counts and the seed's SHA-256). It is **fully synthetic**: every show, venue, team, seller, buyer, price and text is invented, and nothing was collected from a website, so there is no real November 2026 record to anchor to.

- **What it holds** (from `npm run dataset:coverage`):
  - **World:** 3 venues with their full seat plans in 722 row ranges (Wexley Pavilion 7,968 seats, Brannock Field 16,032, Orrin Hall 1,102), and 66 shows (42 Saltjacks home games over two seasons and two December playoffs, concert tours and theatre runs).
  - **Market:** 1,517 other fans' market listings with their dated price changes: 876 for shows after the dataset clock and 641 for earlier ones.
  - **Ines's history:** 33 listings, 30 sales (24 of them season games, one delivered late with a late fee, one never delivered so it fails at the start), 14 purchases, 2 claims, 26 price alerts, and the ledger rows and notices they produced.
- **How it is made.** `dev/build-dataset.cjs` (with `dev/dataset/`) is deterministic, using a fixed seed and no host clock, and rebuilds byte-identically. The world and other fans' listings are generated; Ines's history is replayed through the App's own handlers and events in time order, so every payout, refund, notice and ledger row is what Turnrow writes. The smoke fixtures' records (the six Saltjacks listings, the Glass Orchard listing and purchase, Ines's wallet tickets) are included verbatim, and example 2 still has exactly one qualifying listing at dataset level.
- **Loading at any clock.** Shows and other fans' listings dated after the dataset clock are part of the dataset and appear as the run clock reaches them; the account's records end at the clock. Loaded at an earlier clock, nothing later is visible, and the clock rule applies to writes ([State and time](#state-and-time)).
- **A smaller seed for a task's own dates.** `node dev/slice-seed.cjs --from 2026-01-01 --out <seed file> --dataset-out <dataset file>` writes a valid seed with the shows on or after that day and everything about them: their venues, market listings, and the account's tickets, listings, sales, purchases, claims, alerts, ledger rows and notices. Earlier records about those shows (an announcement, a season-ticket import, a purchase made weeks ahead) stay, because they are the account's state on that day, and every reference stays intact.
  - Core checks a loaded seed against the record count its bundle declares, so the slice comes with its own dataset record.
  - Load it with `env.load_seed` and `bundle: {dataset: <dataset file>, catalog: contribution/assets.catalog.json, blobs: {}}`.
  - The dataset demo loads the 2026-01-01 slice this way in its own run.
- **Checks.**
  - **Consistency** (`tests/consistency.cjs`): references resolve; the ledger reconciles with purchases, claims and sales; wallet statuses and void reasons match their history; payouts and sale notices agree; personal records end at the clock; the smoke records and example 2 hold.
  - **Realism** (`tests/realism.cjs`) has 28 rules. They cover the season calendar and holidays; start times and theatre runs; announcement and listing lead times; the hours sellers and Ines act, and a weekend skew; no fixed clock times or constant delays; prices within the cap, at a believable level and drifting one way; money to the cent; rare late and failed deliveries; free text with varied voices that agrees with its own date; and no real-world names (a denylist of ticketing brands, venues, teams, nearby cities and real titles).
  - **Names are authored.** Among all distinct names (titles other than games, performers, teams, venues, cities and ticket issuers), no first word, two-word opening or last word is shared by more than two, and no title word is shared by more than two productions (a title repeated in another year counts again). Games are titled "<home team> v <opponent>", the fixture format of the approved proposal (about 40 Saltjacks home games).
  - **Times vary to the second, per source.** In every source with at least 20 times (market listings, their price changes and removals, Ines's listings and price changes, sales, deliveries, alerts, notices, imports and announcements), at most 10% fall on a whole minute and 5% on the hour. The generator derives the seconds from each time itself, so adding them draws nothing from its random sequence. Hand-written example records keep their round times.
  - **No batches.** In a kind with at least 100 records, no local day holds more than 3%: the generator moves the surplus of a crowded day (the listings in the last days before the late-announced December playoff game) to the nearest earlier days with room, at the same seller time. Imports count per order. Two batches are real-world events and are left out: the Saltjacks issue a season's tickets to season-seat holders on one day (40 of Ines's tickets in February 2025 and in February 2026), and publish the season schedule at once (20 games announced on 15 January 2025 and 20 on 14 January 2026).
  - **People and places.** At least one seller label per four market listings (1,392 for 1,517) and one buyer label per four sales (30 for 30). No two shows Ines attends overlap, and no two of her own actions fall on the same instant.
  - No more records of one kind may share one clock minute than six times an even spread over the day's 1,440 minutes plus three (between 3 and 3% of the kind).
  - The rules run on the dataset and on the three smoke seeds; rules about spread (the weekend share, the median lead) need at least 20 records.
  - **The bad copy:** the tests mutate the dataset once for each realism rule and each consistency check, and every one fires.
  - **Voice rules and system notices.** The 2% rule (no normalised sentence in more than 2% of records) and the word 5-gram near-duplicate report cover text people write: claim and decision notes. Turnrow's notices are system messages that follow fixed templates, as real resale platforms' notifications do; the coverage report lists their most repeated sentences.
- **Performance.** Core validates the seed after every call, so validation is scoped to one show at a time and compares instants directly; it went from 270.2 ms to 33.8 ms on Node 18 for the full dataset, and a test fails if it takes over 1 s. `npm run dataset:demo` reports every call's time against the runtime client's 6 s request timeout, and the size of the single `env.load_seed` request, which carries the whole seed under the 2 MiB line limit of `runtime/core/mcp.cjs` (line 90). Pooled over four Node 18 demo runs (304 MCP calls) on a shared machine with a load average near 8 from other builds: p50 161.9 ms, p95 260.2 ms, max 1,616.2 ms. Most of each call is Core's own work on the 2.3 MB state; the App's validation is 15–48 ms of it.

## Web page

`gui/` is Turnrow's business page for the public Web Host (`runtime/web/server.cjs`). The Host serves the page and forwards only the Agent tools the run's policy allows; the page holds no data of its own and calls no tool the Agent lacks. Start it from the repository root:

```sh
node apps/turnrow/examples/web.cjs                         # Ines Varela, evaluation dataset, at its clock; prints an access link
node apps/turnrow/examples/web.cjs --account owen          # Owen Pratt's separate account (examples/task-data/), no payout method
node apps/turnrow/examples/web.cjs --profile scenario      # a fresh run with the read-only Task policy
```

Running `runtime/web/server.cjs` directly with `--app turnrow` loads the package's default smoke fixture (`fixtures/sell-pair.json`), not the evaluation dataset; load the evaluation dataset by starting the page with `examples/web.cjs`, which calls the same Host and loads `data/evaluation/` through Infra's `env.load_seed`.

Options: `--run` (default `web-demo`), `--state-dir`, `--clock` (default: the account's clock; Thursday 3 December 2026 09:00 Pacific for Ines) and `--port`. The account is loaded once, through Infra's `env.load_seed`, when the run is new; a restarted Host keeps that run's state. One run holds one account, so Owen is always a separate run.

The layout follows SeatGeek's and StubHub's event pages for buying, and StubHub's seller pages for selling, in Turnrow's own name, mark and colours:

- **Explore and search (W1):** upcoming shows by month, each with its photograph, local date and time, venue, status and the lowest all-in price; past and cancelled shows folded below. Under the title, a category (all, sports, concerts, theatre), a city and a first and last day narrow the list through the same search the tools offer (`kind`, `city`, `from`, `to`); the words, filters and dates are in the address (`#/explore/<words>/<category>/<city>/<from>/<to>`).
- **Event page (W1, W4, W6, W7):** laid out as StubHub's event page. The event's thumbnail, title, local date and time, venue and status are one row at the top (with the original time for a postponed or rescheduled show), and the section map starts directly under it. The section map on the left carries each section's lowest all-in price, and the tickets are on the right: a "2 tickets" button that opens "How many tickets?", a maximum all-in price, "Seats together" and a sort by price or soonest delivery, then the listings, cheapest first and twelve at a time. Each listing row has the seat-view photograph of its section, and shows its section, the row and seats for the chosen quantity, "2 tickets together" (or not side by side), its features (aisle, obstructed view, split rule), the delivery method and date, and the all-in price "incl. fees". When a show has more listings than the page received, a notice says how many of how many are shown and that the section prices cover only those. A chosen listing opens the order summary above the listings, with the event's large picture and the view from the section: tickets × all-in price, the total price, a **Price breakdown** dialog (tickets and fees), the delivery date, a maximum total and **Buy**. Below both: the resale rules (price cap, listing cutoff, delivery methods, reschedule refunds, face values) and the venue's sections and rows as a list. **Sell your tickets** (while listings are open) and **Set price alert** (also while a show is postponed) sit in the header. A banner explains a postponement, reschedule or cancellation, and every listing, sale and purchase card for that show carries the same banner.
- **Section map:** the only drawn picture, an interactive `<canvas>` map built from the venue record: a fan of levels below the stage for Wexley Pavilion and Orrin Hall, rings round the pitch for Brannock Field. Each section is coloured by its cheapest all-in price and outlined when chosen; clicking it, or its chip below the map, filters the list. Every other picture is a photograph file ([Pictures](#pictures)); there are no SVG or data-URL pictures.
- **Sell (W2):** the sell flow: which tickets (with face value, price paid and the resale cap), split rule, delivery, in-hand date, fixed price or match the lowest with a floor, and the end date. The payout after the 10% fee, from `turnrow.fees.preview`, is shown beside the price, with any problem the write would meet.
- **My tickets, My listings (W2):** the wallet grouped by show (seat, status, source, face value, price paid); My listings as order cards: the event's picture, title, date and venue and the status, then the seats, the price in effect (and floor for match the lowest) with the payout per ticket, and the split rule, delivery, in-hand and end dates, with **Edit** and **Delist**.
- **Sales, Payments (W3):** sales newest first as order cards (the event's picture, title, date and venue and the status; the seats and buyer, the price and payout, and the delivery deadline reading late or failed by the clock), with **Transfer tickets** (the buyer's address) and **Cancel sale** (the confirmation states the 40% penalty in dollars). Payments lists each payout with its fee, pay date and status, then card activity (purchases, refunds, penalties) by date.
- **Purchases, Claims (W4, W5, W7):** purchases as order cards (picture, event, seats, what was paid, status, delivery deadline, refunds and an open reschedule refund window with **Refund**); **Report a problem** (reason, seats for tickets that do not work, refund or replacement, note); claims with status, decision and note, and **Withdraw claim**.
- **Price alerts, Notices (W6, W7):** alerts with their terms, expiry and the listing that triggered them, with **Edit** and **Delete**; an alert that a listing already satisfies is not saved, and the dialog shows that listing. Notices newest first; each notice's **Open** goes to its own record (`#/sales/<sale>`, `#/purchases/<purchase>`, `#/claims/<claim>`, `#/alerts/<alert>` list that record alone, with a link back to all of them, and an address with an unknown record is Not found; a show change opens the event).
- **Times:** every time is shown in the account's zone, read from `turnrow.account.get` (America/Los_Angeles), with its abbreviation (`Dec 12, 2026, 8:00 PM PST`), whatever offset the record carries and whatever zone the browser uses. Typed dates and times (an alert's or listing's end, an in-hand date) are read as Pacific wall time and sent with the zone's offset. Notice texts quote times as `YYYY-MM-DD HH:MM` in the account zone; the page shows them in the same format as everything else, and takes a reschedule's new time from the show's change record, because that notice quotes the event's time as it was written.
- **Names, not IDs:** no record ID, seat code or section code appears in the page's text, labels or inputs. Seats read "Section 104 · Row F · Seats 9–10" or "Orchestra · Row C · Seats 11–12", with section names read once per session from `turnrow.venues.get`; IDs inside stored notice and payment texts are replaced with what the reads call them ("the sale of Section 104 · Row F · Seats 7–8"). Fee rates, the match-the-lowest undercut and the payout delay come from `turnrow.account.get`.
- **Phones:** one column; the nav scrolls sideways. Order cards stack their three blocks; wide tables keep their first three columns, so My tickets hides face value and price paid, and Payments hides the pay date and fee breakdown (the sale and purchase cards still show them).
- **Writes** send the version read for the current page and a request ID. A change made elsewhere in the meantime is reported, not overwritten; **Refresh** reloads. After a lost response, a retry resends the same request, so a write is applied once. Destructive actions (delist, cancel a sale, refund, withdraw a claim, delete an alert) ask first and can be cancelled. Every refusal is shown in plain words, never Turnrow's internal message.
- **Read-only runs:** under the `scenario` policy the page says so, hides every write control, and the Host refuses write tools.

Browser acceptance (needs the repository's pinned Playwright: `npm ci` and `npx playwright install chromium` at the repository root):

```sh
node apps/turnrow/tests/browser.cjs [--out DIR]            # default .artifacts/turnrow-web/: report.json, screenshots and run state
```

It drives the page in Chromium with the browser in Asia/Kolkata, at 1360×900 and 390×844, through W1–W7 and the three example requests on Ines's dataset run (events and clock moves through Infra, ending with a postponement, two reschedules and a cancellation), a stale page, a lost response, an unknown show, an empty account (a run a year before its first record), Owen's run, a read-only run, a launcher restart and a phone pass. Every step, the phone pass included, is checked against a separate Agent MCP session, as proposal line 141 requires, and the test fails if a step has no MCP call. Every page state is scanned for UTC or raw ISO times, times without PST or PDT, record IDs, seat codes and section codes. Sales that turn late or failed are shown by the same cards but are not driven live in the browser; the business tests and the walkthrough cover them.

### Pictures

`gui/public/img/` holds Turnrow's photographs, served by the Host from the page's public folder (`contribution/gui.json`, `pale.web` `root: "gui/public"`). They are real photographs from Wikimedia Commons, resized to 640×384 JPEG. Turnrow's shows, teams, venues and sections are invented, so each picture shows a kind of subject, not the invented item: a drum kit or a stage for a concert, a pitch or floodlights for a game, a curtain or an empty auditorium for a play, a hall or a stadium for a venue, and the stands, balcony or stalls for a section's view. The page's alt text says so ("... (stock photograph standing in for ...)"). No picture shows a recognisable person (small distant figures may remain, see below): a person is a name in the text, and there are no avatars. The section map is the only drawn picture.

- **What is in the folder:** one picture for each show title (`show/`, the event thumbnail on Explore, the event page, My tickets and the order cards, and the large picture at checkout), one for each venue (`venue/`) and the view pictures of each level of a venue (`view/<venue>-<level>-<n>.jpg`: 28 files for 49 sections, so a level's sections take its pictures in turn and two sections of a large level can show the same one; a section shows the same picture on every show in its venue, on its listing rows and at checkout); plus `index.json` (which file each record uses, for every section, and what it shows) and `credits.json`. A show title or section the index does not cover gets no picture. Folders are one level deep.
- **Where they come from:** `dev/collect-pictures.cjs` searches Commons with the phrases of `dev/pictures/queries.cjs` (narrow to wide, from the show's title, the venue's kind and the section's level) and takes the first unused picture that passes its checks, so no two files share a Commons picture, with a byte-for-byte duplicate check as well. Only CC0, public domain, CC BY and CC BY-SA files are taken, and a CC BY or CC BY-SA file needs a named author. Raw downloads stay outside the repository (`PICTURE_CACHE`).
- **Screening, and what can remain:** titles and descriptions that point at people, crowds, logos, signs, scoreboards or club names are skipped. A Haar-cascade face detector (OpenCV 4.11) was run over every file: it flags 4 shipped files (a shelf of ledger books, a stone tunnel, a floodlight mast and a running track), each of which shows no person to the eye; every file it flagged in earlier rounds that did show a person was rejected and replaced. Every file was looked at on contact sheets with 420 px tiles, and those with boards or marks again at their own 640 px size, over several rounds that rejected 208 candidates (players, crowds, readable sponsor, club and maker names, famous real stadiums, off-topic subjects). A final audit round replaced the pictures whose Commons titles name Allianz Arena, Olympiastadion Munich, Stanford Stadium and M. A. Chidambaram Stadium, and a second floodlight mast and second running track (a pitch corner now stands in for the track). Rejected Commons titles are kept with their reason in `dev/pictures/rejected.json`, and the collector never assigns them. Each shipped file has a short reviewed description in `dev/pictures/descriptions.json`, written by looking at it, which is the alt text. The screening does not guarantee that nothing is left: a small distant figure in the background, lettering on a building or object, or a recognisable real stadium or hall (a few shipped titles still name real grounds, such as Hongkou Football Stadium, Sardar Patel Stadium and Dolný Kubín) can remain; several sports pictures show similar grass or a track; some seat close-ups show painted seat numbers that do not match a listing's seats; and the venue pictures are real buildings and halls elsewhere in the world.
- **Credits:** `credits.json` gives each file's Commons page, author, licence, licence link (public-domain files link to Commons' licensing page), collection date and description. The **Picture credits** page (`#/credits`, linked under every page) lists them, with their links opening in a new tab. `LICENSE` says the photographs keep their own licences while the App's code is MIT.
- **Check:** `node dev/check-pictures.cjs` confirms a JPEG for every show title, venue and section of every seed, each credited with a Commons page, an author, an allowed licence and a reviewed description, none used twice or rejected, no SVG and no nested folder, each under 400 KB.

## Commands

From `apps/turnrow/`:

| Command | What it does |
| --- | --- |
| `npm test` | Business tests (App-only harness) |
| `npm run example` | The package scenario: a `match_lowest` listing before, during and after the Section 104 listing at $95.00 |
| `npm run walkthrough` | The three example requests, Owen's run, a clock walk, the Core contracts and the clock rule over real MCP; prints a JSON evidence report |
| `npm run build:contracts` | Regenerates `tools.json`, the seed, state and event schemas, the policies and the contribution declaration |
| `npm run build:fixtures` | Regenerates the smoke fixtures, Owen's task data, the scenario and the event examples |
| `npm run build:dataset` | Regenerates the evaluation dataset in `data/evaluation/` |
| `npm run dataset:coverage` | The coverage report (Markdown; `-- --json` for JSON) |
| `npm run dataset:demo` | The dataset over real MCP: one load, timings, three clocks, example 2, the clock rule and a 2026 slice; prints a JSON report |
| `npm run dataset:slice -- --from YYYY-MM-DD --out <file>` | A smaller seed for a task's own dates |
| `npm run web -- [--account ines\|owen]` | The web page on the public Web Host; prints an access link |
| `npm run test:browser` | The browser acceptance test (needs the pinned Playwright) |
| `node dev/collect-pictures.cjs` | Collects the photographs from Wikimedia Commons into `gui/public/img` (needs network and macOS `sips`; set `PICTURE_CACHE` outside the repository) |
| `node dev/check-pictures.cjs` | Checks the pictures, their credits and their descriptions |

From the checkout root: `npm run app:verify -- --app apps/turnrow`.

## Limitations

- No venue seat-map images, barcodes or real ticket delivery: the page draws its section map from the records, its photographs only stand in for a kind of subject, and a transfer is a recorded address.
- One Turnrow account per App instance; a second account is a separate run.
- Primary sales, transfers to friends, offers and bidding, chat, claims that market buyers file against the person's sales, paper, PDF and will-call delivery, venue changes, taxes, more than one currency, payout-method editing, and pricing beyond `fixed` and `match_lowest` are outside this version.
