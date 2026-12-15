# Turnrow

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Turnrow is a fan-to-fan ticket resale service seen from one fan's account that both sells and buys; it never sells primary tickets. Its venues and shows are real: the Olympiastadion Berlin, the Waldbühne and the Volksoper Wien, with every event the sources list there in 2025–2026 and those already announced for 2027; the fan's account, other fans' listings and the prices are synthetic ([Real data](#real-data)). The person lists seats they hold, a market buyer takes them, the seller delivers by a deadline and is paid after the show; the person also buys other fans' seats under a buyer guarantee, sets price alerts, and lives with cancelled, postponed and rescheduled shows. StubHub (listings, split rules, in-hand dates, seller deadlines, payouts, the guarantee) and SeatGeek (all-in prices, seat-level search, price alerts) are interaction references only.

- **Proposal:** [Environment proposal #254](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/254) (`proposals/environment/turnrow.md`), approved on 2026-11-30 with the review on #254.
- **Domains:** Media & entertainment; Shopping & groceries.
- **Interface:** Agent MCP and Infra MCP through the public runtime, and a business web page for the public Web Host (`gui/`, see [Web page](#web-page)) that uses only the Agent tools above.
- **Dependencies:** Node.js 18+ and the public runtime 1.6.0 (Core API 1.2.0). No other Apps, packages, network access or credentials.

## Build status

This is the fourth build. It delivers every workflow of the proposal (W1–W7), all five incoming events, notices, the activity log and every state derived from the clock, with no tool or event a placeholder, the evaluation dataset, and now the web page.

- **Contracts:** the 27 Agent tools in `tools.json` (15 read, 12 write), the seed and state schemas with a timestamp for every transition a record can make, the payloads of all five events, and the `scenario` and `sandbox` policies. One additive change in this build: `turnrow.shows.search` takes an optional `offset` and returns `next_offset`, so a client can read every show ([Changes against the proposal](#changes-against-the-proposal)).
- **Seed validation and the clock cut** for every record kind, and the clock rule for every write and event ([State and time](#state-and-time)).
- **Acceptance tests T01–T15** from the proposal, with their controls, in `tests/business.test.cjs`; the three example requests, Owen's separate run and the Core contracts over real MCP in `examples/mcp-walkthrough.cjs`.
- **The evaluation dataset** in `data/evaluation/` ([below](#evaluation-dataset)), with its generator, coverage report, consistency and realism checks, a slicing script and a demo over real MCP.
- **The web page** in `gui/` ([below](#web-page)), with its launcher `examples/web.cjs` and the browser acceptance test `tests/browser.cjs`.

Still to come: the validation evidence.

**GUI revision (2026-12-06), after the review of PR #254:** the page now shows real photographs (event thumbnail and large picture, a seat-view picture on every listing, a venue picture) instead of drawn posters, the event page has one top row with the section map directly under it, Explore has category, city and date filters, Sales, Purchases and My listings are order cards, a notice's **Open** goes to its own record, a notice appears when a show has more listings than the page received, and there is a Picture credits page ([Pictures](#pictures)). The business tools, the data and the evaluation dataset are unchanged.

**Real-data revision (2026-12-14), after the review of 2026-12-09:** the venues and events are real and amounts are in euros ([Real data](#real-data)). The event page's seating plan is the venue's own chart from Wikimedia Commons, with its sections listed under it instead of a drawn map. The photographs show the performers, the events and the venues ([Pictures](#pictures)). The 12-09 should-fixes are in: the tab title is "Turnrow"; sellers are shown by a first name and an initial; the Sell form says which part is missing; an empty result names the price cap; and listing rows and order-card buttons have accessible names. No page says that its content is invented or that a picture stands in for something else.

**Busy-Host revision (2026-12-15):** the page rides out a busy Host. When another MCP client holds Core's lock, reads and the tool list are asked again with backoff and jitter, a write is sent once and keeps its request ID, and when the Host stays busy the page says "Turnrow is busy right now" with **Try again**, never the Host's or Core's words ([Web page](#web-page)). The browser test plants those answers, and accepts a refused call only when it is one of them. `dev/import-real-events.cjs` and `dev/collect-pictures.cjs` now need `TURNROW_RAW` and `PICTURE_CACHE` set (no default folder). The layout README explains why StubHub's saved event page has a blank map pane, and that no new capture was made.

## Decisions from the approval review

These are the final values of the two rules the review settled:

- **Late delivery:** a sale delivered after `deliver_by` is accepted until the show starts, as `delivered_late`, and a late fee of 20% of the subtotal (`fee_schedule.late_fee_rate_bp: 2000`) comes off its payout. With no delivery by the start, the sale reads `failed` and carries the 40% penalty (`seller_penalty_rate_bp: 4000`), dated at the start.
- **`match_lowest`:** the price compares against every other active listing in the same section of the show, excluding the seller's own, whatever quantity that listing can sell. The price in effect is the larger of `floor_cents` and the smaller of the listing price and €1.00 below the cheapest such listing. `turnrow.listings.get` returns it as `price_in_effect_cents`, with `match_lowest` naming the floor and the listing it is matching (so do `turnrow.listings.search` and `turnrow.my_listings.list`), and the tool descriptions state the rule.

| Point | Decision |
| --- | --- |
| Secondary domain | Shopping & groceries, as proposed. |
| Signed-in reference screens | The public help pages are the accepted alternative for the seller delivery, payout and claim screens; the evidence index (`docs/validation/turnrow/evidence/README.md`) says which pages come from them and why. |
| Full examples of the other three events (D5.1) | [Below](#incoming-events), and in `examples/events.json`, which the tests check against `schemas/events.schema.json`. |

**Choices the proposal leaves open.**

| Point | Choice |
| --- | --- |
| Time zone and currency | The proposal (line 18) put both of its cities on `America/Los_Angeles`. The venues are now real, in Berlin and Vienna, so times follow `Europe/Berlin` (Vienna keeps the same clock): +01:00 in winter and +02:00 in summer, and `turnrow.account.get` says so. Validation compares instants, so the same instant written with another offset is the same time. Amounts are euro cents, shown with €. |
| Tickets in one listing | `ticket_unavailable` is defined for tickets that are not held or already listed. Turnrow also returns it for tickets from different shows, sections or rows, with a message saying why: a listing's tickets must share one show, section and row, because the price cap, `match_lowest` and the seats a buyer gets side by side are all judged within one section and row. |
| Postponed shows | A postponed show takes no new listings (`listing_closed`), consistent with W7 pausing the active ones; paused listings can still be edited or delisted, and market listings can still be bought. |
| Fee rounding | Rates are basis points, rounded half up to the cent: the buyer fee per ticket, and the seller fee, late fee and penalty on the subtotal. The cap per ticket is the section's face value times `price_cap_ratio`, rounded down to the cent. |
| Listing IDs | Own and market listings share one ID namespace, so `own_listing` is decidable from the ID alone. |
| Stored status | Each record keeps a stored status (for evaluators reading the snapshot) that must match its timestamps; reads always derive the status at the clock. |
| A refunded purchase's tickets | They become `void` with `void_reason: refunded`. |
| Delisting and the clock rule | A delist replaces the seeded future of the listing's tickets like any other write on them ([State and time](#state-and-time)). |

## Changes against the proposal

The review of 2026-12-09 asked for real data. The proposal's venues, teams and shows were placeholders; they are now real, and the examples run on real shows. The workflows, rules and numbers of the examples are unchanged.

| Proposal | Now | Note |
| --- | --- | --- |
| Cities Port Ellery and Harlow Bend, `America/Los_Angeles` | Berlin and Vienna, `Europe/Berlin` (Vienna keeps the same clock) | Every time keeps its local wall-clock time; offsets are +01:00 in winter and +02:00 in summer. |
| US dollars | Euros: € on every page and in the tools' messages, and "EUR" stated at checkout and in the price breakdown, as StubHub states its currency there | Every amount keeps its value in cents (the proposal's $102.00 cap is now €102.00). |
| Brannock Field, the Saltjacks' home games | Olympiastadion Berlin, Hertha BSC's 2. Bundesliga home games (DFL schedule) | Ines's season seats are Oberring Block 25 Row 10 seats 5–6. |
| Wexley Pavilion concerts | Waldbühne Berlin concerts (May to September), and the Olympiastadion's concerts | |
| Orrin Hall theatre | Volksoper Wien (opera, operetta, musical, ballet) | |
| Example 1: *Sable Coast*, Wexley Pavilion, Sat 12 December 20:00, Section 104 Row F seats 7–10 | *Hänsel und Gretel*, Volksoper Wien, Sat 12 December 2026 19:00 (main house), Parkett rechts Row 6 seats 7–10 (`show-haensel-und-gretel-1212`) | Waldbühne has no events in December. The 120% cap, the 24-hour cutoff and `mobile_transfer` stay; the payout is due Tuesday 15 December at 21:30, three days after the 21:30 end. |
| Example 2: the Saltjacks game on Sat 19 December 15:00; the flight on the 17th; Section 124 Row B, delivery by 15 December 12:00 | Hertha BSC v SV Darmstadt 98, Sat 12 December 2026 13:00 (`show-hertha-darmstadt-1212`); the flight on the 11th at 7:10; Block O Row 2 seats 14–15, delivery by 10 December 12:00 | Hertha's next home game after 12 December is in January 2027, outside the window. The six listings keep their prices and roles. |
| Example 3: *The Glass Orchard*, Orrin Hall, Fri 4 December 19:30, Orchestra Row G seats 4–5 | *Chicago*, Volksoper Wien, Fri 4 December 2026 19:00 (`show-chicago-1204`), Parkett links Row 7 seats 4–5; the replacement is Row 3 seats 11–12 | No cap, as before. |
| Owen's *Winter Program*, Mezzanine Row B seats 7–8 | *Ronja Räubertochter*, Volksoper Wien, Fri 18 December 2026 18:00 (`show-ronja-raeubertochter-1218`), Balkon links Row 3 seats 7–8 | |
| Other fans as "Market seller 4170" | A first name and an initial ("Anna L.") | Sellers and buyers are synthetic. |
| Synthetic show changes (a postponed concert, a game moved for a storm, a cancelled play) | None in the evaluation dataset | A postponement or cancellation of a real event would have to be real; the sources list none. The example events still postpone, reschedule and cancel the fixtures' shows. |
| Ines's own records: 338 in the submitted dataset (152 wallet tickets, 16 ledger rows, 65 notices) | 335 (154 wallet tickets, 15 ledger rows, 61 notices; listings, sales, purchases, claims and alerts unchanged) | The real events have no synthetic show changes, so their refund row and four notices went (338 − 5 = 333). Two box-office seats were then added for Ronja Räubertochter on 18 December 2026 (Balkon links Row 4, seats 14–15, imported 9 November), the show the browser test sells from in W2, as the submitted dataset had two seats for its 18 December show (333 + 2 = 335). |
| Seat-map images out of scope | Real seating charts from Wikimedia Commons | See [Real data](#real-data). The drawn `<canvas>` map is gone. |
| Show IDs from the placeholder titles (`show-sable-coast-1212`) | IDs from the real title and the date (`show-haensel-und-gretel-1212`) | The date suffix keeps every ID unique; every pinned ID in the fixtures, examples and tests was renamed, so no placeholder name is left in tool output. |
| Only events inside the window | 37 real events already announced for 2027 (Hertha BSC's January to May home games, the DFB-Pokal final, U2, the Backstreet Boys, Lollapalooza Berlin and 21 Waldbühne concerts) | 33 are announced by the dataset clock and Explore lists them there; the coverage report counts all 37 apart, so they do not change the window's share. |
| `turnrow.shows.search` returns at most 100 shows | Optional `offset` (default 0) and a `next_offset` in the result (null after the last page) | Additive. The page reads every show page by page; a business test pages through all of them. |

## Model

All money is integer cents. Rates are basis points, rounded half up to the cent: the buyer fee per ticket is 12% of the price plus €2.50 (`buyer_fee_rate_bp: 1200`, `buyer_fee_per_ticket_cents: 250`), and the seller fee is 10% of the subtotal (`seller_fee_rate_bp: 1000`). The fee schedule is seeded App state, returned by `turnrow.account.get` with the platform's fixed rules.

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
{"event_id": "haensel-gretel-sale-7710", "at": "2026-12-09T15:00:00+01:00", "operation": "sale.create",
 "payload": {"sale_id": "sale-hg-7710", "listing_ref": {"seller_account_id": "acct-ines", "show_id": "show-haensel-und-gretel-1212"}, "quantity": 2, "buyer": {"label": "Lena M.", "transfer_to": "buyer7710@market.turnrow.example"}}}
```

`claim.decision` names the open claim by buyer account, show and optionally listing:

```json
{"event_id": "chicago-claim-decision", "at": "2026-12-03T14:00:00+01:00", "operation": "claim.decision",
 "payload": {"claim_ref": {"buyer_account_id": "acct-ines", "show_id": "show-chicago-1204"}, "decision": "replacement", "replacement_seats": ["PL-3-11", "PL-3-12"], "note": "The seller did not transfer. Comparable seats in Row 3 were issued."}}
```

`purchase.deliver` names the undelivered purchase the same way; `voided_seat_ids` (optional) arrive voided:

```json
{"event_id": "hertha-o2-delivery", "at": "2026-12-10T10:25:00+01:00", "operation": "purchase.deliver",
 "payload": {"purchase_ref": {"buyer_account_id": "acct-ines", "show_id": "show-hertha-darmstadt-1212", "listing_id": "lst-bsc-o2"}}}
```

`show.change` cancels, postpones or reschedules a show; the new times are required for `rescheduled`:

```json
{"event_id": "haensel-gretel-rescheduled", "at": "2026-12-11T11:00:00+01:00", "operation": "show.change",
 "payload": {"show_id": "show-haensel-und-gretel-1212", "change": "rescheduled", "new_starts_at": "2026-12-26T19:00:00+01:00", "new_ends_at": "2026-12-26T21:30:00+01:00"}}
```

`market.update` adds, reprices or removes other fans' listings, in order. This one is the package scenario (`examples/scenario.json`):

```json
{"event_id": "haensel-gretel-market-pr12", "at": "2026-12-08T11:40:00+01:00", "operation": "market.update",
 "payload": {"changes": [{"op": "add", "listing_id": "lst-hg-pr12", "listing": {"show_id": "show-haensel-und-gretel-1212", "seller_label": "Lukas F.", "section_id": "PR", "row": "12", "seat_ids": ["PR-12-11", "PR-12-12"], "price_per_ticket_cents": 9500, "split_rule": "any", "delivery_method": "mobile_transfer", "in_hand_at": "2026-12-08T11:40:00+01:00"}}]}}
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

The smoke fixtures are written by `dev/build-fixtures.cjs`. Their venues, sections, show titles, dates and start times are the real ones in `data/real/`. The account, tickets, listings, prices, face values and rules are hand-written literals. All three request seeds belong to Ines Varela in Berlin (partner Theo Lindgren). They share two venues (the Olympiastadion Berlin and the Volksoper Wien, each with a subset of its sections), four shows and Ines's wallet; each adds only the market listings and records its request describes, and has its own clock (`fixtures/requests.json`):

| Request | Seed | Clock | What it holds |
| --- | --- | --- | --- |
| 1 Sell the extra pair | `fixtures/sell-pair.json` (package default, `fixtures/clock.json`) | Monday 7 December 2026, 12:20 | Parkett rechts Row 6 seats 7–10 for *Hänsel und Gretel* on 12 December (face €85.00, paid €96.50); no market listings |
| 2 Two seats before the flight | `fixtures/two-seats.json` | Tuesday 8 December 2026, 20:10 | The six listings with two or more seats for Hertha BSC v SV Darmstadt 98 on 12 December |
| 3 Tickets never arrived | `fixtures/never-arrived.json` | Thursday 3 December 2026, 09:00 | The *Chicago* purchase of Parkett links Row 7 seats 4–5, €204.36, undelivered since its 2 December 18:00 deadline |

Owen Pratt's account (`examples/task-data/`: binding, seed, clock, policies and dataset record) is a short account in Vienna with two held Balkon links tickets for *Ronja Räubertochter* and no payout method. It loads in a separate run with its own `binding.json`; its policies allow every tool, so Turnrow itself answers `no_payout_method`.

## Evaluation dataset

`data/evaluation/` holds the evaluation dataset for 2025-01-01 through 2026-12-31 in `Europe/Berlin`: `seed.json`, `binding.json`, `clock.json` (the dataset clock, Thursday 3 December 2026 at 09:00, example 3's clock), `policies.json` and `dataset.json` (every source with its licence and read date, counts and the seed's SHA-256). Its venues, sections and shows are real; the market listings and Ines's account are synthetic ([Real data](#real-data)).

- **What it holds** (from `npm run dataset:coverage`):
  - **World:** the Olympiastadion Berlin (60 blocks), the Waldbühne (11 blocks) and the Volksoper Wien (8 areas), and 703 real events. 666 are in the window: 53 at the Olympiastadion (33 Hertha BSC home games in the 2. Bundesliga, the DFB-Pokal finals, the NFL Berlin Game, ISTAF, an international and concerts), 31 Waldbühne concerts and 582 Volksoper performances in the main house. 37 are already announced for 2027: 10 Hertha BSC home games, the DFB-Pokal final, U2 (two dates), the Backstreet Boys (two dates), Lollapalooza Berlin and 21 Waldbühne concerts.
  - **Market:** 185 other fans' market listings with their dated price changes: a few for every show still ahead at the dataset clock (181 in the window and 4 for the January 2027 home games), more for the examples' shows, and eight for each past show Ines bought from directly.
  - **Ines's history:** 154 wallet tickets (her Hertha season seats and box-office tickets, among them two Balkon links seats for Ronja Räubertochter on 18 December, which the browser test offers for sale), 33 listings, 30 sales (24 of them home games she could not attend, one delivered late with a late fee, one never delivered so it fails at the start), 14 purchases, 2 claims, 26 price alerts, 15 ledger rows and 61 notices.
- **How it is made.** `dev/import-real-events.cjs` writes the real snapshot in `data/real/` from cached answers (below). `dev/build-dataset.cjs` (with `dev/dataset/`) turns it into the seed, deterministically (a fixed seed and no host clock), so it rebuilds byte-identically. Ines's history is replayed through the App's own handlers and events in time order, so every payout, refund, notice and ledger row is what Turnrow writes. The smoke fixtures' records (the six listings for the 12 December game, the Chicago listing and purchase, Ines's wallet tickets) are included verbatim, and example 2 still has exactly one qualifying listing at dataset level.
- **Loading at any clock.** Shows and other fans' listings dated after the dataset clock are part of the dataset and appear as the run clock reaches them; the account's records end at the clock. Loaded at an earlier clock, nothing later is visible, and the clock rule applies to writes ([State and time](#state-and-time)).
- **A smaller seed for a task's own dates.** `node dev/slice-seed.cjs --from 2026-01-01 --out <seed file> --dataset-out <dataset file>` writes a valid seed with the shows on or after that day and everything about them: their venues, market listings, and the account's tickets, listings, sales, purchases, claims, alerts, ledger rows and notices. Earlier records about those shows (an announcement, a season-ticket import, a purchase made weeks ahead) stay, because they are the account's state on that day, and every reference stays intact.
  - Core checks a loaded seed against the record count its bundle declares, so the slice comes with its own dataset record.
  - Load it with `env.load_seed` and `bundle: {dataset: <dataset file>, catalog: contribution/assets.catalog.json, blobs: {}}`.
  - The dataset demo loads the 2026-01-01 slice this way in its own run.
- **Checks.**
  - **Consistency** (`tests/consistency.cjs`): references resolve; the ledger reconciles with purchases, claims and sales; wallet statuses and void reasons match their history; payouts and sale notices agree; personal records end at the clock; the smoke records and example 2 hold.
  - **Realism** (`tests/realism.cjs`) has 25 rules. Every show must be a real event of `data/real/events.json` with its title, kind, performer, venue and start time, and every venue and section must match `data/real/`; the evaluation dataset must hold every real event. The other rules cover the synthetic records: show lengths and announcement leads; listing lead times; the hours sellers and Ines act, and a weekend skew; no fixed clock times or constant delays; prices within the cap, at a believable level and drifting one way; money to the cent; rare late and failed deliveries; free text with varied voices that agrees with its own date; sellers and buyers shown by a first name and an initial; no ticketing brand and no name from the package's earlier drafts in any text.
  - **Times vary to the second, per source.** In every source with at least 20 times (market listings, their price changes and removals, Ines's listings and price changes, sales, deliveries, alerts, notices, imports and announcements), at most 10% fall on a whole minute and 5% on the hour. Hand-written example records keep their round times.
  - **No batches.** In a kind with at least 100 records, no local day holds more than 3%. Imports count per order. Hertha's season seats (a season's tickets issued on one day) are a real-world batch and are left out.
  - **People and places.** At least one seller label per four market listings and one buyer label per four sales. No two shows Ines attends overlap, and no two of her own actions fall on the same instant.
  - No more records of one kind may share one clock minute than six times an even spread over the day's 1,440 minutes plus three (between 3 and 3% of the kind).
  - The rules run on the dataset and on the three smoke seeds; rules about spread (the weekend share, the median lead) need at least 20 records.
  - **The bad copy:** the tests mutate the dataset once for each realism rule and each consistency check, and every one fires.
  - **Voice rules and system notices.** The 2% rule (no normalised sentence in more than 2% of records) and the word 5-gram near-duplicate report cover text people write: claim and decision notes. Turnrow's notices are system messages that follow fixed templates, as real resale platforms' notifications do; the coverage report lists their most repeated sentences.
- **Performance.** Core validates the seed after every call, so validation is scoped to one show at a time and compares instants directly; it went from 270.2 ms to 33.8 ms on Node 18 for the full dataset, and a test fails if it takes over 1 s. `npm run dataset:demo` reports every call's time against the runtime client's 6 s request timeout, and the size of the single `env.load_seed` request, which carries the whole seed under the 2 MiB line limit of `runtime/core/mcp.cjs` (line 90). Pooled over four Node 18 demo runs (304 MCP calls) on a shared machine with a load average near 8 from other builds: p50 161.9 ms, p95 260.2 ms, max 1,616.2 ms. Most of each call is Core's own work on the 2.3 MB state; the App's validation is 15–48 ms of it.

### Real data

The reviewer's rules: real venues and events, from public sources, across 2025-01 to 2026-12; a real seating chart per venue; synthetic listings kept in proportion so that the real venues and events stay the main body of the data; the real share reported by record kind and by month, with a reason for every kind that stays synthetic. The reviewer's answer of 2026-12-14 accepted the European venues (prices in euros, the currency stated, the change of venues described here) and the Volksoper schedule read from Wayback captures (facts only, with each capture's URL and date on the records that use it).

- **Venues and charts.** The three venues are the ones whose seating charts are freely licensed on Wikimedia Commons, with section names readable on the chart (`data/real/sections.json` names file, author, licence and date):
  - Olympiastadion Berlin: `File:Olympiastadion Berlin - Stadionplan.JPG`, CC BY-SA 3.0, Auto1234, 2012. It is a photograph of the stadium plan displayed at the Olympiastadion, used under freedom of panorama (§ 59 UrhG); the Picture credits page says so. Upper ring blocks 1–41, lower ring blocks A–T.
  - Waldbühne Berlin: `File:Waldbühne Berlin.png`, CC BY-SA 2.0, OpenStreetMap contributors. Blocks A–L in three rings.
  - Volksoper Wien: `File:Sitzplan volksoper.jpg`, CC BY-SA 3.0, released by the Volksoper Wien (VRTS permission confirmed). Parkett, Balkon, Galerie and Logen, right and left, with the chart's row numbers.
- **Events.** 703 events in `data/real/events.json`, facts only (date, start time, title, teams or work), each with its source URL. A record read from an archived page carries the capture URL (`web.archive.org/web/<timestamp>id_/…`) and `captured_at`; one read live carries `read_on`. `data/real/captures.json` lists every Wayback capture the import read, by source; `data/evaluation/dataset.json` declares all nine sources with their licences and read dates and names those captures in each source's collection method (`contribution/dataset.json`, the smoke fixtures' manifest, declares the five they use and points to it). An archived schedule gives the programme as planned at capture time.
  - Hertha BSC home games: the DFL's matchday pages on bundesliga.com (2024-25 and 2025-26) and Hertha's club page there for 2026-27 (August to December recorded by hand in `dev/real-sources.cjs` and checked against the page; January to May 2027 read from the same page on 2026-12-14); openfootball (CC0) finds the home matchdays and cross-checks each date. A kick-off the DFL has not yet fixed (February to May 2027) is marked `provisional`.
  - Other Olympiastadion events: the stadium's own "Termine" list and event pages, as archived by the Internet Archive. For 12 of them, and for one Waldbühne concert, the archived page gives no start time, so a typical start (19:00 for a concert at the stadium, 19:30 at the Waldbühne, 20:45 for sports) is used and the coverage report lists them. The concerts announced for 2027 (U2 on 30 June and 1 July, the Backstreet Boys on 9 and 11 July, Lollapalooza Berlin on 17 July) come from the stadium's live events page, read once on 2026-12-14 (its robots.txt disallows nothing there; no archived capture holds them yet); their pages give no start time yet, so they carry the typical 19:00.
  - The DFB-Pokal final 2027 (29 May 2027): German Wikipedia's "DFB-Pokal 2026/27" at revision 273027069, which the stadium's own page confirms; the kick-off is not yet announced and is marked provisional.
  - Waldbühne concerts: the venue's "Programm & Tickets" page, as archived by the Internet Archive; concerts the programme already lists for 2027 are kept, with the date of the first capture that lists them.
  - Volksoper performances in the main house: the house's season pages (2024-25, 2025-26, 2026-27) and month pages (June 2025; September, November and December 2026), as archived by the Internet Archive; a performance on two pages is taken once, and season presentations are left out. volksoper.at's robots.txt (read 2026-12-14) disallows nothing, and its llms.txt welcomes automated readers; its Impressum and AGB say nothing about reusing schedule data. AGB section 10 prohibits *commercial* ticket resale without the house's permission (approved resellers must show the original price); Turnrow's users are private fans.
  - Venue facts: Wikidata (CC0), and the Waldbühne's address from its own site.
- **Kind mix.** Of the 666 events in the window, 582 are Volksoper performances (the house plays almost nightly from September to June); by kind, 557 are theatre, 69 concerts and 40 sports events. At the dataset clock (3 December 2026) the events still ahead in the window are Volksoper performances and the 12 December Hertha game; Explore also lists the 2027 games and concerts announced by then, so it shows 70 upcoming events (31 theatre, 27 concerts, 12 sports) and its first rows show the next sports events and concerts beside the opera.
- **Rules from StubHub.** Turnrow's rules match these rules of StubHub's Marketplace Global User Agreement (last updated 16 September 2026, read 2026-12-14, https://www.stubhub.com/legal?section=ua), with one difference noted below:
  - a cancelled event is removed with its listings and buyers are refunded;
  - postponed events are not refunded unless cancelled (Turnrow differs: a rescheduled show's purchases can be refunded within that show's `reschedule_refund_days`, a synthetic per-show rule);
  - under the guarantee, a buyer whose tickets do not arrive gets comparable or better replacements or a full refund including fees;
  - a seller who fails to deliver may be charged the cost of replacing the tickets.

  The agreement publishes no fee amounts ("Service Fees may vary depending on various factors"), so Turnrow's rates (12% plus €2.50 per ticket for buyers, 10% for sellers, the 20% late fee and the 40% penalty) are synthetic.

#### Real share

`npm run dataset:coverage` prints these figures. It counts each record once, on its own date, in Europe/Berlin; earlier versions counted every dated field of a record as its own row. The 37 events announced for 2027, and the 4 market listings for the January 2027 games, are reported apart under "Announced, after the window" and are left out of every figure below.

- **All records:** 748 of 1,264 records are real or mixed (59.2%). That counts the 79 sections read off the charts; the 1,700 row ranges are reported as part of their sections.
- **Dated records:** 666 of 1,182 (56.3%); 17 of 24 months are mostly real.
- **Public kinds only** (venues, sections, shows, market listings): 748 of 929 (80.5%).
- **The old top-level figure** (venues and shows against every top-level record, as `expected_counts` counts): 669 of 1,185 (56.5%).

The record kinds, with the reason for each kind that stays synthetic:

| Record kind | Public or private | Records | Provenance | Source, or why it is synthetic |
| --- | --- | ---: | --- | --- |
| venues | public | 3 | real | Wikidata (CC0); one freely licensed Commons seating chart each |
| sections | public | 79 | real | read off each venue's chart (`data/real/sections.json`) |
| row ranges (part of their section) | public | 1,700 | mixed / synthetic | Volksoper: the chart's row numbers, seat ranges approximate; Berlin venues: synthetic, because their charts show blocks only |
| shows | public | 666 (+37 announced for 2027) | mixed | title, kind, performer, venue, date and start time real; end and announcement times, face values and resale rules synthetic, because no source publishes them per event |
| market listings | public | 181 (+4 for January 2027) | synthetic | no ticket site allows its listings, prices or sellers to be reused, and none publishes past listings; kept in proportion (a few per upcoming show) |
| sellers and buyers (labels on listings and sales) | public | part of their records | synthetic | a resale site shows no seller's identity; ordinary first names and an initial ("Anna L."), never a number |
| fee schedule (not counted) | public | 1 | synthetic | StubHub publishes no fee amounts ("Service Fees may vary"); its cancellation, postponement and guarantee rules are followed as facts (above) |
| wallet, listings, sales, purchases, claims, alerts, ledger, notices | private | 335 | synthetic | Ines's own account: no public source holds a fan's tickets, sales, purchases or messages. A postponement or cancellation of a real event is not invented, so the dataset has none; the example events still postpone, reschedule and cancel the fixtures' shows |

By month (dated records). Each kind's provenance is the same in every month: the shows are mixed (real facts), the market listings and the account's own records synthetic.

| Month | Real or mixed | Synthetic | Real share | Shows: Olympiastadion (Hertha) | Waldbühne | Volksoper | Market listings | Own records |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 32 | 30 | 51.6% | 1 (1) | 0 | 31 | 3 | 27 |
| 2025-02 | 29 | 22 | 56.9% | 2 (2) | 0 | 27 | 5 | 17 |
| 2025-03 | 32 | 13 | 71.1% | 2 (2) | 0 | 30 | 2 | 11 |
| 2025-04 | 28 | 10 | 73.7% | 2 (2) | 0 | 26 | 0 | 10 |
| 2025-05 | 33 | 13 | 71.7% | 3 (2) | 1 | 29 | 0 | 13 |
| 2025-06 | 34 | 5 | 87.2% | 3 (0) | 4 | 27 | 1 | 4 |
| 2025-07 | 9 | 36 | 20% | 2 (0) | 7 | 0 | 0 | 36 |
| 2025-08 | 6 | 13 | 31.6% | 2 (2) | 4 | 0 | 2 | 11 |
| 2025-09 | 25 | 14 | 64.1% | 1 (1) | 1 | 23 | 2 | 12 |
| 2025-10 | 32 | 20 | 61.5% | 2 (2) | 0 | 30 | 3 | 17 |
| 2025-11 | 30 | 21 | 58.8% | 3 (2) | 0 | 27 | 4 | 17 |
| 2025-12 | 34 | 11 | 75.6% | 2 (2) | 0 | 32 | 2 | 9 |
| 2026-01 | 33 | 21 | 61.1% | 1 (1) | 0 | 32 | 1 | 20 |
| 2026-02 | 28 | 17 | 62.2% | 2 (2) | 0 | 26 | 2 | 15 |
| 2026-03 | 33 | 7 | 82.5% | 2 (2) | 0 | 31 | 1 | 6 |
| 2026-04 | 28 | 16 | 63.6% | 2 (2) | 0 | 26 | 5 | 11 |
| 2026-05 | 37 | 25 | 59.7% | 4 (1) | 2 | 31 | 7 | 18 |
| 2026-06 | 38 | 6 | 86.4% | 4 (0) | 3 | 31 | 1 | 5 |
| 2026-07 | 6 | 25 | 19.4% | 4 (0) | 2 | 0 | 6 | 19 |
| 2026-08 | 8 | 18 | 30.8% | 2 (1) | 6 | 0 | 3 | 15 |
| 2026-09 | 29 | 14 | 67.4% | 1 (1) | 1 | 27 | 10 | 4 |
| 2026-10 | 34 | 38 | 47.2% | 2 (2) | 0 | 32 | 17 | 21 |
| 2026-11 | 28 | 57 | 32.9% | 3 (2) | 0 | 25 | 40 | 17 |
| 2026-12 | 40 | 64 | 38.5% | 1 (1) | 0 | 39 | 64 | 0 |

- **Months that stay mostly synthetic, and why:**
  - July and August of both years: the Volksoper is closed, and July holds the issue of Ines's Hertha season seats.
  - October to December 2026: the market listings for the shows still ahead at the clock, and Ines's records. Adding listings in proportion to the upcoming shows is what the reviewer asked for; fewer would leave the event page empty.
- **Announced, after the window:** 37 real events from 16 January to 11 September 2027 (10 Hertha BSC home games, 6 other Olympiastadion events, 21 Waldbühne concerts); 9 have a provisional kick-off and 14 a typical start time. They are in the seed so that Explore lists the coming season beside the opera. 33 of them are announced by the dataset clock and listed there. The other 4 (U2's added date, both Backstreet Boys dates and Lollapalooza Berlin 2027) were read on the stadium's page on 2026-12-14, after the clock, and carry synthetic announcement times after it, so they appear as a run's clock passes them.
- **Rebuilding.** `TURNROW_CONTACT=<url> node dev/import-real-events.cjs` fetches with the User-Agent `Turnrow-import/1.0 (+<contact>)`: at most one request every 4 seconds to the Internet Archive (with a 60-second pause after a 429), one a second to Wikimedia and one every 2 seconds elsewhere. It caches every answer in a raw folder outside the repository, given by `TURNROW_RAW` (required; the script stops with a message if it is unset; never committed). `TURNROW_RAW=<raw folder> node dev/import-real-events.cjs --offline` rebuilds `data/real/` from that folder alone, byte for byte; then `node dev/build-fixtures.cjs` and `node dev/build-dataset.cjs`.

## Web page

`gui/` is Turnrow's business page for the public Web Host (`runtime/web/server.cjs`). The Host serves the page and forwards only the Agent tools the run's policy allows; the page holds no data of its own and calls no tool the Agent lacks. Start it from the repository root:

```sh
node apps/turnrow/examples/web.cjs                         # Ines Varela, evaluation dataset, at its clock; prints an access link
node apps/turnrow/examples/web.cjs --account owen          # Owen Pratt's separate account (examples/task-data/), no payout method
node apps/turnrow/examples/web.cjs --profile scenario      # a fresh run with the read-only Task policy
```

Running `runtime/web/server.cjs` directly with `--app turnrow` loads the package's default smoke fixture (`fixtures/sell-pair.json`), not the evaluation dataset; load the evaluation dataset by starting the page with `examples/web.cjs`, which calls the same Host and loads `data/evaluation/` through Infra's `env.load_seed`.

Options: `--run` (default `web-demo`), `--state-dir`, `--clock` (default: the account's clock; Thursday 3 December 2026 09:00 Berlin time for Ines) and `--port`. The account is loaded once, through Infra's `env.load_seed`, when the run is new; a restarted Host keeps that run's state. One run holds one account, so Owen is always a separate run.

The layout follows SeatGeek's and StubHub's event pages for buying, and StubHub's seller pages for selling, in Turnrow's own name, mark and colours:

- **Explore and search (W1):** first the next four sports events, concerts and theatre performances, a row each with **See all**, as StubHub's home page opens with its categories; then every upcoming show by month, each with its photograph, local date and time, venue, status and the lowest all-in price; past and cancelled shows folded below. Under the title, a category (all, sports, concerts, theatre), a city and a first and last day narrow the list through the same search the tools offer (`kind`, `city`, `from`, `to`); the words, filters and dates are in the address (`#/explore/<words>/<category>/<city>/<from>/<to>`).
- **Event page (W1, W4, W6, W7):** laid out as StubHub's event page. The event's thumbnail, title, local date and time, venue and status are one row at the top (with the original time for a postponed or rescheduled show), and the seating plan starts directly under it. The seating plan on the left is the venue's real chart, with the sections that have tickets listed under it, level by level, each with its lowest all-in price; the tickets are on the right: a "2 tickets" button that opens "How many tickets?", a maximum all-in price, "Seats together" and a sort by price or soonest delivery, then the listings, cheapest first and twelve at a time. Each listing row has the seat-view photograph of its section, and shows its section, the row and seats for the chosen quantity, "2 tickets together" (or not side by side), its features (aisle, obstructed view, split rule), the delivery method and date, and the all-in price "incl. fees". When a show has more listings than the page received, a notice says how many of how many are shown and that the section prices cover only those. A chosen listing opens the order summary above the listings, with the event's large picture and the view from the section: tickets × all-in price, the total price ("Prices are in EUR, fees included"), a **Price breakdown** dialog (tickets, fees and the total, in EUR), the delivery date, a maximum total and **Buy**. Below both: the resale rules (price cap, listing cutoff, delivery methods, reschedule refunds, face values) and the venue's sections and rows as a list. **Sell your tickets** (while listings are open) and **Set price alert** (also while a show is postponed) sit in the header. A banner explains a postponement, reschedule or cancellation, and every listing, sale and purchase card for that show carries the same banner.
- **Seating plan:** the venue's own seating chart from Wikimedia Commons (`gui/public/img/chart/`, credited on the Picture credits page, with a caption link to it). Under it, the sections with tickets for the chosen quantity, grouped by the chart's levels (Unterring and Oberring; the Waldbühne's three rings; Parkett, Logen, Balkon and Galerie), each a button with its name and cheapest all-in price; choosing one filters the listings and **All sections** clears it. Nothing is drawn on the page: there is no `<canvas>`, SVG or data-URL picture, and the only SVG file is the page's icon.
- **Sell (W2):** the sell flow: which tickets (with face value, price paid and the resale cap), split rule, delivery, in-hand date, fixed price or match the lowest with a floor, and the end date. The payout after the 10% fee, from `turnrow.fees.preview`, is shown beside the price, with any problem the write would meet.
- **My tickets, My listings (W2):** the wallet grouped by show (seat, status, source, face value, price paid); My listings as order cards: the event's picture, title, date and venue and the status, then the seats, the price in effect (and floor for match the lowest) with the payout per ticket, and the split rule, delivery, in-hand and end dates, with **Edit** and **Delist**.
- **Sales, Payments (W3):** sales newest first as order cards (the event's picture, title, date and venue and the status; the seats and buyer, the price and payout, and the delivery deadline reading late or failed by the clock), with **Transfer tickets** (the buyer's address) and **Cancel sale** (the confirmation states the 40% penalty in euros). Payments lists each payout with its fee, pay date and status, then card activity (purchases, refunds, penalties) by date.
- **Purchases, Claims (W4, W5, W7):** purchases as order cards (picture, event, seats, what was paid, status, delivery deadline, refunds and an open reschedule refund window with **Refund**); **Report a problem** (reason, seats for tickets that do not work, refund or replacement, note); claims with status, decision and note, and **Withdraw claim**.
- **Price alerts, Notices (W6, W7):** alerts with their terms, expiry and the listing that triggered them, with **Edit** and **Delete**; an alert that a listing already satisfies is not saved, and the dialog shows that listing. Notices newest first; each notice's **Open** goes to its own record (`#/sales/<sale>`, `#/purchases/<purchase>`, `#/claims/<claim>`, `#/alerts/<alert>` list that record alone, with a link back to all of them, and an address with an unknown record is Not found; a show change opens the event).
- **Times:** every time is shown in the account's zone, read from `turnrow.account.get` (Europe/Berlin), with its abbreviation (`Dec 12, 2026, 7:00 PM CET`; CEST in summer), whatever offset the record carries and whatever zone the browser uses. Typed dates and times (an alert's or listing's end, an in-hand date) are read as Berlin wall time and sent with the zone's offset. Notice texts quote times as `YYYY-MM-DD HH:MM` in the account zone; the page shows them in the same format as everything else, and takes a reschedule's new time from the show's change record, because that notice quotes the event's time as it was written.
- **Names, not IDs:** no record ID, seat code or section code appears in the page's text, labels or inputs. Seats read "Parkett rechts · Row 6 · Seats 9–10" or "Block O · Row 2 · Seats 14–15", with section names read once per session from `turnrow.venues.get`; IDs inside stored notice and payment texts are replaced with what the reads call them ("the sale of Parkett rechts · Row 6 · Seats 7–8"). Fee rates, the match-the-lowest undercut and the payout delay come from `turnrow.account.get`.
- **Phones:** one column; the nav scrolls sideways. Order cards stack their three blocks; wide tables keep their first three columns, so My tickets hides face value and price paid, and Payments hides the pay date and fee breakdown (the sale and purchase cards still show them).
- **Writes** send the version read for the current page and a request ID. A change made elsewhere in the meantime is reported, not overwritten; **Refresh** reloads. After a lost response, a retry resends the same request, so a write is applied once. Destructive actions (delist, cancel a sale, refund, withdraw a claim, delete an alert) ask first and can be cancelled. Every refusal is shown in plain words, never Turnrow's internal message.
- **A busy Host.** While another MCP client (an assistant reading back to back) holds Core's file lock, Core stops waiting after 2.5 s and the Host answers for it: 400 with Core's `{"code":-32001,"message":"App is locked; …"}` or "MCP request timed out", 400 "Tool discovery failed" on `/api/tools`, or 403 "Business operation not permitted" for a tool the page discovered. None of these ran the tool. The page asks a read, and the tool list, again after about 0.4, 0.9, 1.8 and 3.5 s, each up to a quarter longer at random (6.6 to 8.3 s in all); if the Host is still busy, the page shows "Turnrow is busy right now" with **Try again**, never the Host's or Core's words. A write is sent once, as before: a busy answer keeps its request ID (a timed-out write may have been applied), says Turnrow is busy, and trying again resends the same request, so it cannot be applied twice. A 403 for a tool the page did not discover, and 403 "Invalid request token", are never asked again. The page has no background check (it never redraws by itself; a stale write is refused instead), so there is no background warning.
- **Read-only runs:** under the `scenario` policy the page says so, hides every write control, and the Host refuses write tools.

Browser acceptance (needs the repository's pinned Playwright: `npm ci` and `npx playwright install chromium` at the repository root):

```sh
node apps/turnrow/tests/browser.cjs [--out DIR]            # default .artifacts/turnrow-web/: report.json, screenshots and run state
TURNROW_BROWSER_CHANNEL=chrome TURNROW_TEST_PORT_BASE=8900 node apps/turnrow/tests/browser.cjs   # the installed Google Chrome; Web Hosts on ports 8900-8909
```

It drives the page in Chromium (or the installed Google Chrome) with the browser in Asia/Kolkata, at 1360×900 and 390×844, through W1–W7 and the three example requests on Ines's dataset run (events and clock moves through Infra, ending with a postponement, two reschedules and a cancellation), a stale page, a lost response, a busy Host (planted 400 and 403 answers: four refusals then an answer, the tool-list 400, a run of five that ends in Core's lock answer and shows the busy page, and a write sent once and resent with its request ID), an unknown show, an empty account (a run a year before its first record), Owen's run, a read-only run, a launcher restart and a phone pass. Every step, the phone pass included, is checked against a separate Agent MCP session, as proposal line 141 requires, and the test fails if a step has no MCP call. Every page state is scanned for UTC or raw ISO times, times without CET or CEST, record IDs, seat codes and section codes (the Picture credits page's Commons file titles, which are photographers' file names, are left out). The Picture credits link is checked at 390×844, 800×900 and 1360×900: on screen, inside the page width, and opening the credits page. Every refused call the page receives must be planted by a step, provoked by the read-only step, or a busy answer the page asked again with success; any other fails the run, and the browser's console line for each accepted one is marked expected. Sales that turn late or failed are shown by the same cards but are not driven live in the browser; the business tests and the walkthrough cover them.

### Pictures

`gui/public/img/` holds Turnrow's pictures, served by the Host from the page's public folder (`contribution/gui.json`, `pale.web` `root: "gui/public"`). Every picture is a real file from Wikimedia Commons, resized, with its source, author and licence recorded; nothing on the page is drawn. They are web page files, not Agent assets.

- **What a picture shows.** Each file was chosen by looking at the candidates on contact sheets (2026-12-14), from the venues' own Commons categories and their event subcategories, and from each performer's Wikidata image (P18) or Commons category. `dev/pictures/choices.cjs` names the file for every slot.
  - **Event pictures** (`show/<performer>.jpg`, 640×384): the event's thumbnail on Explore, the event page, My tickets and the order cards, and its large picture at checkout. There is one per performer or team, the same on every date: the performer on stage or at an event (Herbert Grönemeyer in Berlin, Foo Fighters at Lollapalooza Berlin, Roland Kaiser's concert at the Waldbühne, Helene Fischer at the Velodrom), or the event at its venue. Hertha BSC's games show Hertha playing at the Olympiastadion; the cup final its 2024 opening ceremony; other stadium events the stadium itself. Five Waldbühne events whose performer has no free photograph without a personality-rights tag (a series, a programme, the Berliner Philharmoniker's season finale, Clueso) show the Waldbühne during a concert. A Volksoper production has no free photograph, so its picture is the house, by genre: the building, its stage, its curtain, its orchestra and a tram passing it.
  - **Venue pictures** (`venue/`): the Olympiastadion and its Olympic Gate, the Waldbühne from above, the Volksoper's front.
  - **Views** (`view/<venue>-<level>-<n>.jpg`): photographs taken in the venue from its levels. There are three for each Olympiastadion ring, one for each of the Waldbühne's rings and one for each Volksoper level, 13 files for 79 sections; a level's sections take its views in turn. Each listing row and the checkout show the view of the listing's section.
  - **Seating plans** (`chart/<venue>.jpg`): the three charts above, whole, at 1,100 px wide (the Waldbühne's map at its own 848 px).
- **What is in the folder.** 77 JPEG files, 4,902,775 bytes: 58 event pictures for the 136 show titles of the delivered seeds, 3 venue pictures, 13 views and 3 seating plans, plus `index.json` (which file each show title, venue, section and venue's chart uses, with its description; a chart also with its pixel size) and `credits.json`. Licences: 52 CC BY-SA, 20 CC BY, 3 CC0 and 2 public domain; 66 different authors.
- **Alt text.** The reviewed description of what the picture shows (`dev/pictures/descriptions.json`, written by looking at it), then the record it illustrates: "Hertha BSC playing Borussia Dortmund at the Olympiastadion · Hertha BSC v SV Darmstadt 98", "The Volksoper's painted curtain from the stalls · the view from Parkett rechts".
- **What is accepted.** CC0, public domain, CC BY and CC BY-SA only, with a named author unless the file is CC0 or public domain; no NC, ND, GFDL, FAL or fair-use file. As in Kinodex, no file Commons marks with a restriction (here, personality rights), no frame of a video (a file in Commons' YouTube or Vimeo categories, or whose credit points to a video) and no studio or label publicity photograph. No Commons file is used twice. 24 files were looked at and refused, each with its reason in `dev/pictures/rejected.json`: a record label's press photograph, a studio portrait session, a political setting, a navy publicity photograph, a ticketing company's or a festival's or broadcasters' logos behind the person, an agency's promotional photograph, a licence outside the four, a former conductor instead of the orchestra, private visitors' faces close to the camera (twice), the stadium's red track from before 2004, and ten files with a personality-rights tag.
- **What it cannot promise.** An event picture shows the performer at another concert or the venue at another event, not the dated event itself; a Volksoper production is shown by its house. The Olympiastadion's plan is a photograph of the plan displayed at the stadium, used under German freedom of panorama (§ 59 UrhG); the Hertha BSC crest drawn on it is part of that plan.
- **Credits.** The **Picture credits** page (`#/credits`, linked under every page and from each seating plan's caption) lists every picture by kind (event pictures, venue pictures, seat-view pictures, seating plans) with its Commons file page, its author and its licence with a link, and the chart's note; it also names the sources of the events and venues (the DFL's match pages, the venues' own schedules as the Internet Archive saved them, German Wikipedia for the 2027 cup final, Wikidata). `LICENSE` says the pictures keep their own licences while the App's code is MIT.
- **Collection.** `node dev/collect-pictures.cjs` fetches the chosen files from Commons with the User-Agent `Turnrow-import/1.0 (+<TURNROW_CONTACT>)`, one request at a time and at most one a second, caches every answer in a folder outside the repository, given by `PICTURE_CACHE` (required; never committed), and stops if a choice fails a rule above; `PICTURE_CACHE=<cache folder> node dev/collect-pictures.cjs --offline` rebuilds `gui/public/img` from that folder alone. macOS `sips` resizes and crops (an upright picture keeps its upper part, where the face is).
- **Check.** `node dev/check-pictures.cjs` confirms the chosen picture for every show title, venue, section and chart of every seed; a 640×384 JPEG under 400 KB for every photograph, and index sizes that match each chart; a credit with a Commons page, an author without an address, an allowed licence, a collection date and the reviewed description; no refused file, no Commons file or byte-identical file used twice, no file without a record, no nested folder, no SVG besides the page's icon and no `<canvas>` in the page.

## Commands

From `apps/turnrow/`:

| Command | What it does |
| --- | --- |
| `npm test` | Business tests (App-only harness) |
| `npm run example` | The package scenario: a `match_lowest` listing before, during and after the Parkett rechts listing at €95.00 |
| `npm run walkthrough` | The three example requests, Owen's run, a clock walk, the Core contracts and the clock rule over real MCP; prints a JSON evidence report |
| `npm run build:contracts` | Regenerates `tools.json`, the seed, state and event schemas, the policies and the contribution declaration |
| `npm run build:fixtures` | Regenerates the smoke fixtures, Owen's task data, the scenario and the event examples |
| `npm run build:dataset` | Regenerates the evaluation dataset in `data/evaluation/` |
| `npm run dataset:coverage` | The coverage report (Markdown; `-- --json` for JSON) |
| `npm run dataset:demo` | The dataset over real MCP: one load, timings, three clocks, example 2, the clock rule and a 2026 slice; prints a JSON report |
| `npm run dataset:slice -- --from YYYY-MM-DD --out <file>` | A smaller seed for a task's own dates |
| `npm run web -- [--account ines\|owen]` | The web page on the public Web Host; prints an access link |
| `npm run test:browser` | The browser acceptance test (needs the pinned Playwright) |
| `PICTURE_CACHE=<cache folder> node dev/collect-pictures.cjs [--offline]` | Fetches the chosen pictures from Wikimedia Commons into `gui/public/img` (needs network unless the cache folder is filled, and macOS `sips`; the folder is outside the repository) |
| `node dev/check-pictures.cjs` | Checks the pictures, their credits and their descriptions |

From the checkout root: `npm run app:verify -- --app apps/turnrow`.

## Limitations

- No barcodes or real ticket delivery: a transfer is a recorded address. The seating plan is a picture with the sections listed under it, not a map whose blocks can be clicked.
- Listings, prices, sellers and the fan's account are synthetic ([Real data](#real-data)); an event picture shows its performer or venue, not the dated event itself.
- One Turnrow account per App instance; a second account is a separate run.
- Primary sales, transfers to friends, offers and bidding, chat, claims that market buyers file against the person's sales, paper, PDF and will-call delivery, venue changes, taxes, more than one currency, payout-method editing, and pricing beyond `fixed` and `match_lowest` are outside this version.
