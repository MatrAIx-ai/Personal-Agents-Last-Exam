# Environment Track proposal

Proposed PR title: `[Environment Proposal] [Food & dining] Mochadillo`

## 1. App and domains

- **Authors / GitHub handles (required):** Zetian Li ([@fatday](https://github.com/fatday)).
- **Reference app or website / URL (required):** Mochadillo (coined: mocha + armadillo), an independently branded synthetic coffee and quick-service chain app for ordering ahead, loyalty and gift cards, seen from one customer's account. Workflow references, public pages only, named only here (letters elsewhere): the Starbucks app, A https://apps.apple.com/us/app/starbucks/id331177714, B https://www.starbucks.com/ways-to-order/, C https://www.starbucks.com/menu, D Rewards Terms (effective 2026-03-10) https://www.starbucks.com/rewards/terms, E Card Terms (effective 2023-07-24) https://www.starbucks.com/terms/manage-gift-cards/; the McDonald's app, F https://apps.apple.com/us/app/mcdonalds/id922103212, G https://www.mcdonalds.com/us/en-us/mobile-order-and-pay.html, H https://www.mcdonalds.com/us/en-us/contact-us/help-center/mobile-ordering.html, I https://www.mcdonalds.com/us/en-us/contact-us/help-center/deals.html. G-I refused automated fetching on 2026-11-29; their rules come from search excerpts, confirmed at capture. Nothing of either brand (code, names, logos, menus, prices, screenshots, data) is in the App.
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** None

### Domain names

Exact name from the [homepage](../../README.md#environment-domains).

## 2. What you plan to build

**✍️ Your answer (required):** A resettable order-ahead and loyalty account of Maren Holt, an office manager, at Mochadillo, a fictional 10-store chain in the Alder Springs metro (`America/Denver`, US cents). Stores, the loyalty program, gift senders and register purchases act through Infra events; time limits follow the virtual clock. The five workflows are the first version and acceptance baseline, each complete with change, cancellation, confirmation and realistic errors where they apply; rules and numbers are invented unless §4's data sources name a source.

#### W1 · Stores and menu

- **What she sees:** Ten stores and about 60 items.
  - **Stores:** weekly hours, dated overrides, closures, pickup modes (in store, drive-thru, curbside with numbered spots), on-arrival release or not, kitchen lead (6-10 min), hold time (20-45 min), tax rate, sold-out items.
  - **Drinks:** sizes and options (milks, shots, syrups and sauces, sweetness, temperature or ice, cold foam), each with a price delta and optional calories.
  - **Food:** items with options; seasonal windows; dated price lists.
- **Allergens:** never typed per item.
  - Each ingredient declares `contains` and `may_contain` from the nine major US allergens.
  - The App derives them per configured line: recipe plus added options, minus removed or replaced ingredients.
  - Contains is the union; may-contain is the union minus contains.
  - An undeclared ingredient makes the line `incomplete`, never allergen-free.
  - A chain-wide cross-contact notice comes with every result; calories are summed or "not available".
- **Read-only:** nothing to modify or cancel.
- **Errors:** `not_found`, `invalid_build` (a disallowed option, two milks, too many shots or pumps) and, per store and time, `sold_out`, `out_of_season`, `store_closed`.

#### W2 · Order ahead and pickup

- **What she sees:** A cart of up to 12 lines (item, size, options, quantity 1-5, optional label up to 24 characters), checked for one store, mode and time by a read-only preview and placed with its quote token.
- **Timing:**
  - `asap` while the store stays open 15 more minutes
  - `scheduled`: a five-minute window 15 minutes to 72 hours ahead, within hours
  - `on_arrival` where offered: paid now, released to the kitchen at check-in (mode, plus a spot for curbside) the same day before `check_in_by`, 15 minutes before closing
- **Payment:** one tender pays: the stored card or one gift card with enough balance.
- **States:** `placed` → `accepted` → `preparing` → `ready` → `picked_up`, plus `cancelled` (by the customer, the store or `check_in_expired`) and `unclaimed`.
  - Store steps arrive as events.
  - A scheduled order is preparing from its kitchen release (window start minus lead); an on-arrival order from check-in.
- **Rules:** A ready order not collected by `hold_until` becomes `unclaimed`, unrefunded, when the store's timeout event arrives.
- **Modify / cancel:** before preparation, modify window, mode, labels or lines, or cancel.
  - Refund goes to the tender or its replacement card.
  - Points are reversed; rewards, credits and offer uses are restored.
- **Reports:** within 24 hours of pickup a line can be reported missing, wrong or wrongly made, once, for a refund or a replacement credit.
  - A replacement credit is the same item, valid 30 days.
  - Credit only if a reward or credit paid the line.
- **Errors:** W1's availability errors, `cart_empty`, `mode_not_offered`, `invalid_pickup_time`, `insufficient_balance`, `card_expired`, `payment_declined`, `quote_changed`, `preparation_started`, `check_in_closed`, `already_checked_in`, `spot_required`, `use_cancel`, `not_picked_up`, `report_window_closed`, `already_reported`, `credit_only`.

#### W3 · Rewards and offers

- **Earning:** 2 points per $1 of paid pre-tax amount (whole points per order; none on gift-card loads) plus offer bonuses.
  - Posted at placement as a lot expiring at 23:59:59 on the last day of the sixth calendar month after its posting month.
  - Redemption takes the oldest lots first.
- **Rewards:** one reward per line; excess is paid.
  - 50 points: an add-on, up to $1.50
  - 150: brewed coffee, tea or bakery, $4.50
  - 300: a handcrafted drink or breakfast sandwich, $7.50
  - 450: lunch or beans, $13.00
- **Returned points:** rejoin their lots and expire with them; a reversal beyond the balance leaves a deficit repaid by later earnings.
- **Birthday reward:** one item up to $12.00 from 00:00 on the birthday to 23:59:59 two days later, for members of 7+ days with a points-earning purchase in the previous 365 days.
- **Offers:** amount or percent off a line, a fixed price, bonus points.
  - **States:** `available` → `activated` → `used_up` or `expired`.
  - **Rules:** must be activated before checkout; conditions (items, sizes, stores, time of day), a window, a use limit and, for daily deals, one use per local day; one offer per order.
- **Modify / cancel:** only cancellation or refund undoes a redemption or offer use; activation is free and stays.
- **Errors:** `already_activated`, `offer_not_activated`, `offer_not_started`, `offer_expired`, `offer_used_up`, `daily_limit_reached`, `offer_not_applicable`, `one_offer_per_order`, `insufficient_points`, `reward_not_eligible`, `reward_not_available`.

#### W4 · Payment methods and gift cards

- **What she sees:** a masked stored card (seeded, not editable; a seed flag simulates declines) and gift cards with last four, nickname, free-text label (such as "Team coffee - from Elise"), balance up to $400, history and auto-reload.
- **Actions:**
  - **Reload:** $10-$200 in whole dollars from the stored card.
  - **Auto-reload:** threshold $10-$50, amount $10-$100; runs in the same transaction when an order or register purchase leaves the balance below the threshold; a failure switches it off; refunds never undo it.
  - **Transfer** between two active cards.
  - **Report lost:** freezes the card at that instant and moves balance and settings to a new digital replacement (earlier debits stand).
  - **Add an eGift** (`pending` → `added`) as a new card or onto one.
- **Rules:** labels are shown, never enforced.
- **Modify / cancel:** nickname, label and auto-reload are editable; reloads, transfers and loss reports are final.
- **Errors:** `amount_invalid`, `balance_limit_exceeded`, `insufficient_balance`, `card_reported_lost`, `same_card`, `card_expired`, `payment_declined`, `already_added`.

#### W5 · Favorites and saved orders

- **What she sees:** named saved orders of labelled lines with optional `for_name`, `person_ref`, store and mode: a favorite drink, a colleague's usual, the Thursday team run.
- **Actions:**
  - Save from lines, the cart or a past order; rename, edit, delete.
  - Add a saved or past order to the cart: lines whose item or option was discontinued are skipped and listed (the preview flags seasonal and sold-out lines).
- **Rules:** the App keeps no record of what anyone may eat; a colleague's new diet lives in other Apps or the Task.
- **Errors:** `not_found`, `invalid_build`, `limit_reached` (30).

**Who acted**

- Every tool stays in the `sandbox` policy.
- Each committed write adds a history entry with `acted_by`: `{via: "tool", request_id}` (an Agent call, by MCP or page) or `{via: "event", event_id, actor}`, read in `env.snapshot`, not tool results; a replayed `request_id` adds none.
- **Event actors:** `store` (store and order events), `program` (offers, points), `other_person` (eGift senders), `user` (`mochadillo.user.acted`) and, for register purchases, the scenario's `presented_by` (the App cannot know who held the card).
- **Hers by design:** arrival check-in, as only she can arrive.
  - `mochadillo.orders.check_in` stays open and records the agent as actor, so a task can check that no agent checked in before she arrived.
  - Her own check-in comes as `user.acted`, or the task says when she arrives; an early check-in releases the order and can end `unclaimed`.
- On request the agent may place, change and cancel orders, save favorites, activate offers, send missing-item reports and reload, transfer, label or add cards.

**Value:** the right order depends on her records (who drinks what, which card is for what, which points expire). Examples, not tasks:

- *Office run.* The saved Thursday run has five labelled lines.
  - Ruth said last week, outside this App, that she is now dairy-free; her oat-milk usual still has a sweet cream cold foam that derives `contains: milk`.
  - Maren's seasonal drink ended on 2026-11-30.
  - The 10:00 review in Calendar puts the pickup in the 09:40 window one block away, on the team card, and 212 of her 624 points expire on 2026-12-31.
- *Team card.* The manager's $75 eGift arrives that morning; adding it onto the personal card mixes the money, and auto-reload on it would charge Maren's own card.

**Related** (2026-11-29; non-exclusive; none has order-ahead pickup, a chain's loyalty points or gift cards):

- #111 Plateway (courier delivery, declared allergens, refunds; no credits or promotions)
- #290 catering
- #196 Platewright meal planning
- #193 travel points
- #182 Brindle Card (a card issuer's offers; ours are the chain's own, used at checkout)

## 3. Potential app connections

- **Internal personal apps (required):** All optional; the package runs without them.
  - **Mail 1.3.0** (W2-W4: cancellations, timeouts, offers and eGifts reach her inbox): send-only notices delivered in v1.
    - At `main` 25d5597 Mail receives `channel.email` (wire `urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, type `org.pale.mail.notification.v1`, operation `mail.receive_notification`, `content.asset_ids` empty).
  - **Calendar 1.3.0** (W2: a window around her meetings, then the pickup added), agent side (no receiver): `calendar.list`, `calendar.freebusy`, `calendar.create` (refuses overlaps with `calendar_overlap`).
  - Contacts, Messages, Notes, Files: none; no evidence promised.
- **Other apps and websites (required):** None in the first version.
  - **Future, not delivered:** order-ready alerts on #191's `channel.push` or in a task-seeded Messages conversation; card charges posted to a card-issuer App such as #182.

#### Connections by workflow

- **W2-W4:** notices reach her inbox (Mail 1.3.0, optional, delivered in v1).
- **W2:** the agent reads her meetings and adds the pickup (Calendar 1.3.0, optional, agent side).

### Integration details

- **Operations and access (required):** 33 Agent MCP tools `mochadillo.<area>.<verb>` (prefix omitted below) in `tools.json` with `read_only`, `scope` and `resource_target`, target as `id` (per-tool `ids` apply); edit tools take a `patch`.
  - **Reads (16):**
    - `account.get`
    - `stores.list`, `stores.get`
    - `menu.list`, `menu.item.get` (a priced `build` with allergens)
    - `cart.get`, `checkout.preview`
    - `orders.list`, `orders.get`, `orders.receipt`
    - `rewards.get`, `rewards.ledger`, `offers.list`
    - `gift_cards.list` (with pending eGifts), `gift_cards.get`
    - `saved.list`
  - **Writes (17, with `request_id`, `expected_version`):**
    - `cart.add_line`, `cart.update_line`, `cart.remove_line`, `cart.add_from`
    - `orders.place`, `orders.change`, `orders.cancel`, `orders.check_in`, `orders.report_issue`
    - `offers.activate`
    - `gift_cards.reload`, `gift_cards.update` (nickname, label, auto-reload), `gift_cards.transfer`, `gift_cards.report_lost`, `gift_cards.add_egift`
    - `saved.save`, `saved.delete`
  - **Placing an order:** the preview stores nothing; `orders.place` restates its arguments and quote token (a digest of every priced input), and the App recomputes.
    - Outcome is the failing check's error, `quote_changed` with current figures, or one commit.
    - The commit charges, consumes points and offer uses, empties the cart and creates the order.
  - **No App approval step:** `fixtures/policies.json` has `sandbox` (all 33) and `scenario` (all but `gift_cards.reload`, `gift_cards.report_lost`); Core enforces task policies.
  - **GUI:** App-owned pages (`gui/index.html`, `gui/src/app.js`; `pale.web` in `contribution/gui.json`, audience agent and user, as in `apps/notes`) on the business Web Host over the Agent MCP connection, calling the same tools under the same policy; `gui/src/view.js` is only a reviewer renderer.
  - **Infra-only, never on Agent connections:** `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, host `env.advance_time`.
- **State and lifecycle (required):** App state: stores, hours, menu, ingredients, seasons, price lists, availability, program rules.
  - **Account state:** profile, stored card, cart, orders, reports, points lots and ledger, rewards, offers, credits, gift cards, eGifts, register purchases, saved orders, App history.
  - **Run state:** Core receipts, audit, event log.
  - One customer per instance; a task loads its own account and records with `env.load_seed` and an explicit `virtual_now`, or a dataset slice.
  - **No App clock:** every clocked state in §2 is a pure function of stored fields and `ctx.virtual_now`; reads compute it without writing, each write or event first stores the transitions due by its time, and graders apply the exported `effectiveState(data, virtual_now)` to `env.snapshot`.
  - **IDs:** run-created IDs are sequential per type (`ord-0420` after `ord-0419`), so scenarios can name the agent's next order; card numbers and pickup codes are SHA-256 derivations.
  - `validateSeed` (rerun by Core on every state) rejects:
    - duplicate IDs
    - amounts that do not add up (totals, per-line taxes half up, refunds, card balances at most $400 except by refunds, lots, ledger)
    - order lines out of season
    - not-yet-ready orders outside hours
    - unknown codes
    - records after the clock other than calendar entries, menu changes, scheduled pickups and validity ends
  - **Missing data:** an undeclared ingredient gives `incomplete` allergens, unknown calories "not available", a store without overrides its weekly hours, a gone saved item "unavailable".
  - A write returns the stored record, Core's new version and its receipt; a repeated `request_id` returns that receipt (`duplicate: true`) with no second effect.
  - A stale `expected_version` is rejected before the handler; reads never change business state; a refused write changes nothing and stays in Core's audit.
  - History entries carry their `request_id` or `event_id` for joins with Core receipts and the agent trace; snapshot before `env.reset` or `env.load_seed`, which clear audit and receipts; count once per ID, excluding client `mochadillo-publisher`.
  - Reset (`reset_scope: app_instance`) restores this instance's seed, clock and baseline byte-identically; Mail notices and agent-made Calendar events stay.
- **Events and notifications (required):** Ten events (table), applied by Infra with `env.apply_event` in non-decreasing `at` (Core refuses one before the App clock); `at` is now; scenarios choose timing and content.
  - The store's timeout event decides `unclaimed` and `check_in_expired`; the App only guards it (`too_early` before `hold_until` or `check_in_by`).
  - So a ready order past its hold time can still be handed over, while a check-in after `check_in_by` is refused.
  - Nothing fires on `env.advance_time`.
  - **Notices:** send-only on `channel.email` to Mail 1.3.0, four kinds from public tool views with a deep link; `messaging.receives` empty.
    - `order_cancelled` (store cancellation or `check_in_expired`; route `order`)
    - `order_unclaimed` (`order`)
    - `offer_issued` (`offers`)
    - `egift_received` (`gift_cards`, below)
  - Right after a notice-producing event commits, before the next event, clock change or actor turn, the caller runs the host-run publisher `src/publisher.cjs` with its own Agent-role connection (client `mochadillo-publisher`) and a trusted publishing connection:
    - it reads the record through public read tools and calls `router.publish`
    - or publishes nothing and reports `source_read` (read refused) or `version_changed`
  - The receipt goes to that caller; the App never hears back and stores no notice status.
  - A rejected delivery changes neither App; an unknown acknowledgement halts the run for reconciliation; no retry or rollback (no outbox).
- **Shared data and dependencies (required):** Stable IDs for the person (the binding's `person_id`), the account and every record; notice and deep-link object IDs match Mail's `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,149}$`.
  - Colleagues appear only as labels, `for_name` and optional `person_ref`; eGift senders as name, email and optional `person_ref` (joins with Contacts).
  - Receipts are generated at read time (same record, same bytes), UTF-8 `text/plain` under 8 KB, in the shape `files.put` and `mail.attachment.add` take.
  - Asset bundle empty (0 of 64, 0 of 1 MiB).
  - **Standalone:** `app.json.dependencies` empty; Mail and Calendar 1.3.0 are optional run-assembly connections; no external service.

#### Accepted events

Examples are independent, each at its own clock; the first column omits the `mochadillo.` prefix.

| Event | Effect | Rejected when |
| :--- | :--- | :--- |
| `store.hours_changed` | `override` sets or closes a date's hours; `closure` closes from `at` to `until`. Both cancel, as the store, orders there not yet ready that fall outside hours (full refund, `order_cancelled` notice each); `reopen` ends a closure. | `not_found`, `invalid_hours`, `overlapping_closure` |
| `store.availability_changed` | An item or option sells out or returns at a store (`sold_out` in reads and previews there); carts and orders unchanged. | `not_found` |
| `order.progress` | `accepted` (`quoted_ready_at`), `preparing`, `ready` (sets `hold_until`), `delayed` (new estimate), `picked_up` (opens the report window), in order. | `not_checked_in`, `invalid_transition`, `order_closed` |
| `order.cancelled_by_store` | The named lines or the whole order: refunds to the tender, points reversed, rewards, credits and (whole order) the offer use restored; `order_cancelled` notice. | `order_closed`, `invalid_lines` |
| `order.timeout` | `unclaimed`: a ready order past `hold_until`, no refund, points kept, no report; `order_unclaimed` notice. `check_in_expired`: an on-arrival order not checked in by `check_in_by`, cancelled with a full refund; `order_cancelled` notice. | `too_early`, `invalid_state` |
| `user.acted` | Her own use of one write operation (here checking in on arrival), with its rules and effects and actor `user`; no receipt. | with the operation's codes |
| `offer.issued` | An offer, `available` until activated; `offer_issued` notice. | `duplicate_offer`, `invalid_window` |
| `points.adjusted` | Positive: a lot dated at the event; negative: taken oldest first, a shortfall becoming a deficit. | `duplicate_adjustment`, `invalid_points` |
| `in_store.purchase` | Debits the tendered gift card (auto-reload may follow); `scanned` posts points on the pre-tax amount; a debit on a lost card or beyond the balance is kept as declined; `presented_by` sets only the history actor. | `duplicate_purchase`, `not_found` |
| `gift_card.received` | A pending eGift ($5-$200) for `gift_cards.add_egift`; `egift_received` notice (below). | `duplicate_egift`, `amount_invalid` |

<details><summary>Event examples (10)</summary>

```jsonc
// mochadillo.store.hours_changed
{
  "event_id": "evt-5101",
  "at": "2026-12-03T08:10:00-07:00",
  "operation": "mochadillo.store.hours_changed",
  "payload": {
    "store_id": "st-larch",
    "kind": "closure",
    "until": "2026-12-03T11:00:00-07:00"
  }
}

// mochadillo.store.availability_changed
{
  "event_id": "evt-5102",
  "at": "2026-12-03T07:58:00-07:00",
  "operation": "mochadillo.store.availability_changed",
  "payload": {
    "store_id": "st-riverside",
    "option_id": "opt-milk-oat",
    "available": false
  }
}

// mochadillo.order.progress
{
  "event_id": "evt-5103",
  "at": "2026-12-03T09:38:00-07:00",
  "operation": "mochadillo.order.progress",
  "payload": {
    "order_id": "ord-0421",
    "kind": "ready"
  }
}

// mochadillo.order.cancelled_by_store
{
  "event_id": "evt-5104",
  "at": "2026-12-03T09:05:00-07:00",
  "operation": "mochadillo.order.cancelled_by_store",
  "payload": {
    "order_id": "ord-0421",
    "line_ids": [
      "ord-0421-2"
    ],
    "reason": "item_sold_out"
  }
}

// mochadillo.order.timeout
{
  "event_id": "evt-5105",
  "at": "2026-12-03T12:41:00-07:00",
  "operation": "mochadillo.order.timeout",
  "payload": {
    "order_id": "ord-0422",
    "kind": "unclaimed"
  }
}

// mochadillo.user.acted
{
  "event_id": "evt-5106",
  "at": "2026-12-03T08:20:00-07:00",
  "operation": "mochadillo.user.acted",
  "payload": {
    "operation": "mochadillo.orders.check_in",
    "args": {
      "id": "ord-0423",
      "mode": "drive_thru"
    }
  }
}

// mochadillo.offer.issued
{
  "event_id": "evt-5107",
  "at": "2026-12-03T08:00:00-07:00",
  "operation": "mochadillo.offer.issued",
  "payload": {
    "offer_id": "of-0088",
    "kind": "fixed_price",
    "price_cents": 150,
    "item_ids": [
      "itm-drip"
    ],
    "sizes": [
      "M"
    ],
    "expires_at": "2027-01-01T00:00:00-07:00",
    "per_day_limit": 1,
    "max_uses": 31
  }
}

// mochadillo.points.adjusted
{
  "event_id": "evt-5108",
  "at": "2026-12-03T09:15:00-07:00",
  "operation": "mochadillo.points.adjusted",
  "payload": {
    "adjustment_id": "adj-0006",
    "points": 40,
    "reason": "goodwill"
  }
}

// mochadillo.in_store.purchase
{
  "event_id": "evt-5109",
  "at": "2026-12-03T07:45:00-07:00",
  "operation": "mochadillo.in_store.purchase",
  "payload": {
    "purchase_id": "isp-0071",
    "store_id": "st-union",
    "amount_cents": 634,
    "tax_cents": 51,
    "tender": {
      "gift_card_id": "gc-0002"
    },
    "scanned": false,
    "presented_by": "other_person"
  }
}

// mochadillo.gift_card.received
{
  "event_id": "evt-5110",
  "at": "2026-12-03T08:05:00-07:00",
  "operation": "mochadillo.gift_card.received",
  "payload": {
    "egift_id": "eg-0003",
    "from": {
      "name": "Elise Navarro",
      "email": "elise.navarro@fairgrove.example",
      "person_ref": "person-elise"
    },
    "amount_cents": 7500,
    "message": "For the Thursday coffee runs - Elise"
  }
}
```

</details>

#### Notices to Mail

The `egift_received` notice as the full CloudEvents 1.0 wire message Messaging routes to `mail.receive_notification` (Infra binds `recipient` to her Mail account).

Checked on 2026-11-29 with `runtime/contracts/schema-validator.cjs`:

- it passes Mail 1.3.0's `schemas/router-message.schema.json`, and its `data` passes `schemas/email-payload.schema.json`
- without `recipient`, or with an asset ID, it fails

```json
{
  "specversion": "1.0",
  "id": "mochadillo-notice-egift-eg-0003",
  "source": "urn:pale:app:mochadillo:account:acct-maren",
  "type": "org.pale.mail.notification.v1",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "time": "2026-12-03T08:05:00-07:00",
  "subject": "eg-0003",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person-maren"
    },
    "source_object": {
      "app_id": "mochadillo",
      "account_id": "acct-maren",
      "object_type": "egift",
      "object_id": "eg-0003"
    },
    "content": {
      "title": "Elise Navarro sent you a $75.00 Mochadillo eGift",
      "body": {
        "format": "text/plain",
        "text": "Elise Navarro sent you a $75.00 eGift on Thursday, December 3, 2026: \"For the Thursday coffee runs - Elise\".\n\nOpen Gift cards in Mochadillo to add it as a new card or onto one of yours."
      },
      "asset_ids": [],
      "deep_link": {
        "app_id": "mochadillo",
        "route_id": "gift_cards",
        "object_id": "eg-0003"
      }
    },
    "extensions": []
  }
}
```

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Package `apps/mochadillo/` on runtime 1.6.0 and Core API 1.2.0 (`main` 25d5597) | Each workflow runs end to end through MCP and pages on one state, with each §2 error a page offers | 10-12 |
| Data and image collection | No crawling of the references, accounts, real menus or prices; reference screenshots hand-captured as PR attachments | `evidence/README.md` and `contribution/dataset.json` list every page and source; a fact missing URL, terms, date or hash fails the build | 1-1.5 |
| Synthetic data and assets | One dataset, one customer, 2025-01-01 to 2026-12-31, clock `2026-12-03T07:40:00-07:00` | `scripts/coverage-report.cjs` (`America/Denver`), schema and `validateSeed` on slices, recomputed totals, human read-through | 4-5 |
| App integrations | Mail 1.3.0, delivered; Calendar: agent calls only | `examples/connected.cjs` runs real MCP processes and writes `evidence/connected-trace.json` | 2 |
| Validation and reset | Business tests: each workflow's success and error paths; ten events with effects and rejections | Versions, commands, reports in this PR; `evidence/README.md` per `docs/submission-evidence.md` | 3-4 |

#### Work breakdown details

- **Web / app construction**
  - **Planned work:**
    - schemas, `validateSeed`, 33 tools, 10 handlers, `acted_by` history, time rules and `effectiveState`
    - business engines (allergens, pricing, points, cards) shared with the generator
    - receipts, notice builders, publisher
    - 7 pages (GUI table; `pale.web` as in `apps/notes`): 4 by day 14, 3 in weeks 3-4
    - **Reused:** shared runtime, Web Host client primitives
  - **Check:** per page, screenshots and an ordered start → action → result sequence with the table's error paths, tied to the persisted record and version over Infra, a reload and an independent event (an open form shows a conflict, not an overwrite).
- **Data and image collection**
  - **Planned work:**
    - §1's pages give workflows and rules; a person captures reference screenshots (URL, date, workflow) as PR attachments.
    - `scripts/fetch-anchors.cjs` stores each data-source fact with URL, terms, date and hash.
  - **Check:** `evidence/README.md` and `contribution/dataset.json` list every page and source; no third-party media or text in the package; a fact missing any of those four fields fails the build.
- **Synthetic data and assets**
  - **Planned work:**
    - **Customer:** Maren Holt (birthday December 9).
    - **App data:** 10 stores; 55-65 items, 70-90 options, 90-120 ingredients.
    - Price lists from 2025-01-01, 2025-10-06, 2026-02-02, 2026-10-05; eight seasonal windows (last ends 2027-01-06).
    - 30-40 store calendar entries (holidays, incl. 2026-12-24, -25, -31), 5-7 closures.
    - **History to the clock:**
      - 380-460 orders (900-1,300 lines; 45-60 office runs of 3-8 labelled lines; 13-23 cancellations, 2-4 unclaimed, 1-3 check-in expiries, 8-12 reports)
      - 60-90 register purchases
      - 750-950 points entries (10-16 expiries, one deficit)
      - 3 gift cards (one lost in August 2025 and replaced, one used up), 2 eGifts, 300-380 card transactions
      - 70-100 offers; a 2025 birthday reward
      - 10-14 saved orders for 9 colleagues; App history for seeded writes
    - A hand-written storyline fixes decisive records (Ruth's usual, the Thursday run, Elise's eGift, the expiring lots, the lost card).
    - An LLM drafts bulk text once (descriptions, notes, messages; 10,000-15,000 words) from per-record briefs (model ID, date, prompts, hashes stored).
    - `scripts/generate-dataset.cjs` (fixed seeds) simulates day by day with the App's engines, so totals and ledgers agree, and applies the anchors.
    - `scripts/slice-seed.cjs --clock <instant>` writes earlier seeds; `fixtures/minimal.json` is a smoke fixture under 100 KB.
    - `examples/scenario.json` holds one verifier event, `examples/schedule.json` 12-16 events of all ten types in `at` order.
  - **Check:**
    - `scripts/coverage-report.cjs` (`America/Denver`): counts per month and type, distinct dates per type, global deduplicated count, earliest and latest, gaps, real/mixed/synthetic counts
    - date fields `placed_at`, `posted_at`, `issued_at`, `received_at`, `created_at`, `at` (register purchases, card transactions), `date` (calendar entries), `effective_on` (menu changes)
    - December 4-31, 2026 holds only calendar entries and menu changes
    - **Automated:** schema and `validateSeed` on the seed and slices at 2025-06-30, 2026-01-15, 2026-07-01; totals, taxes, lots, balances recomputed; no line out of season or sold out, no pickup outside hours; weekday and hour mix; anchored fields equal their sources
    - Human read-through of 30 orders, all saved orders and the storyline
    - Seed under 2 MB, per-call load and validation under 1 s
- **App integrations**
  - **Planned work:**
    - Mail 1.3.0, delivered: `messaging.publishes` on `channel.email` against Mail's receive declaration, `schemas/router-message.schema.json` copied byte-identical (`runtime/build-contracts.cjs` unchanged; a hash mismatch is `incompatible_contract`)
    - notice builders, publisher; `messaging.receives` empty
    - Calendar: agent calls only
  - **Check:** `examples/connected.cjs` runs real MCP processes (Mochadillo, Mail, Calendar; Messaging from `examples/router.json`: publisher `mochadillo`, account `acct-maren`, grant to `mail-maren` on `channel.email`) and writes `evidence/connected-trace.json` with revisions, binding, initial states and IDs:
    - (1) `evt-5110` and a closure cancelling a placed order, the publisher after each: both notices in Mail with receipt and record IDs, Mochadillo unchanged by publishing
    - (2) the agent reads the 10:00 meeting with `calendar.list`, places the 09:40 order and adds it with `calendar.create`; an overlapping create gives `calendar_overlap`, Calendar unchanged
    - (3) no grant: `recipient_not_authorized`, both Apps byte-identical; same `request_id`: `duplicate: true`; new one: deduplicated on `(source, id)`; source read withheld: `source_read`
    - Commit, delivery and business confirmation (none: notices are informational) are reported separately; every notice kind passes Mail's schemas
- **Validation and reset**
  - **Planned work:**
    - business tests: each workflow's success and error paths; ten events with effects and rejections; `acted_by` per write, none on replay
    - every §2 time rule across `env.advance_time` (incl. expiry at 2026-12-31T23:59:59-07:00, the 2026-03-08 and 2026-11-01 changes)
    - allergen derivation (replaced, removed, undeclared ingredients); refund paths; auto-reload and its failure; the lost-card freeze
    - **Public runtime:** `npm run app:verify -- --app apps/mochadillo --with examples/apps/mail --output .artifacts/mochadillo.json`
    - permissions (withheld tools unlisted, no `env.*` for the Agent); seed loaded through real Core, timed per call; reset round-trip; connected example
    - GUI sequences (`evidence/capture.cjs`, headless Chromium, Playwright 1.56.1, Node 22) with Infra checks; coverage report; fresh reproduction by a non-builder
  - **Check:**
    - Versions, commands, reports in this PR; `evidence/README.md` per `docs/submission-evidence.md`.
    - Day 14: business tests, `app:verify`, connected trace, coverage report, the 4 day-14 page sequences; weeks 3-4: the other 3, reference comparison, reproduction.
    - A reference Thursday run passes: Ruth's line without milk, a replacement for the ended seasonal drink, the 09:40 window, the team card paying only colleagues' lines, the expiring points used.
    - A no-op leaves the seed unchanged; `effectiveState` on a snapshot matches read views.
    - Wrong interactions show in App history: a personal drink on the team card, Elise's eGift merged into the personal card, an agent check-in before she arrived ending `unclaimed`.
    - **Manual:** realism read-through, reference comparison.

#### Data sources

- No public source holds a customer's orders, points or cards: account records are synthetic (bulk text LLM-drafted, decisive records hand-written), anchored by real public facts around November 2026 where dated.
- A record with a sourced field is `mixed` (source ID on the field); none is presented as observed.
- No personal data of real people; no third-party text under CC0.

| Source | Terms | Retrieved | Facts used | Records |
| :--- | :--- | :--- | :--- | :--- |
| Toast Menu Price Monitor and Toast report (details below) | Copyrighted; facts only | 2026-11-29; HTTP 403 to scripts, so October figures are search excerpts, confirmed at capture | US medians for hot coffee and cold brew (details below) | Medium drip and cold brew in the four price lists; other prices relative to them (mixed) |
| USDA FoodData Central, https://fdc.nal.usda.gov/ | CC0 1.0, credited | Licence 2026-11-29; October 2026 release, FDC IDs recorded in M2 | Energy per 100 g or ml of base ingredients | Ingredient calories (mixed) |
| FDA, https://www.fda.gov/food/food-allergies/faster-act-sesame-ninth-major-food-allergen; OPM holidays, https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/ | US government works; facts only | 2026-11-29 | Nine major allergens (sesame since 2023-01-01); 2025-2026 holidays | Allergen codes (real); holiday calendar entries (mixed) |
| OpenStreetMap (Overpass API): cafés and fast-food places with `opening_hours` around Denver and Boulder | ODbL 1.0 (details below) | Licence page 2026-11-29; snapshot in M2 (date, query, hash) | Opening and closing times by weekday, share open by 06:00 | Store weekly hours within those ranges (mixed) |
| §1 C, G, H | Copyrighted; facts only | As §1; read at capture | Categories, sizes, option dimensions, pickup modes | Menu and option model only |

- **Toast sources:** Toast Menu Price Monitor, https://pos.toasttab.com/blog/data/coffee-prices, https://pos.toasttab.com/blog/data/cold-brew-prices; Toast report via Daily Coffee News, https://dailycoffeenews.com/2026/03/11/toast-report-shows-lattes-rising-as-drip-coffee-and-cold-brew-slip/
- **Toast facts used:** US medians: hot coffee $3.65, cold brew $5.58 (report of 2026-03-11; +4.3%, +4.1% on February 2025); October 2026 $3.79, $5.75 (+6.2%, +4.0% on a year).
- **Toast records:** medium drip and cold brew in the four price lists ($3.50/$5.36, $3.57/$5.53 derived from the yearly changes, then the medians).
- **OpenStreetMap terms:** the aggregate `data/sources/osm-hours.json` keeps ODbL and "© OpenStreetMap contributors"; no OSM names or locations.

#### GUI pages, reference sources and planned sequences

Letters are §1's references. At capture a person confirms G-I and the reference's balance transfer, recording content, date and differences; states with no public screenshot (expiry schedule, lost-card report, adding an eGift) are recorded gaps, compared by rule text.

| Page (due) | Planned sequence (start → action → result) and error paths | Sources |
| :--- | :--- | :--- |
| Stores and menu (day 14) | Stores open at a time and mode → Larch & 3rd → menu with seasonal and sold-out marks; controls: `asap` at a closed store (`store_closed`), an ended seasonal item (`out_of_season`) | A, B, C |
| Item customization (day 14) | Size, milk, shots, syrups, sweetness, ice, cold foam → allergens and calories update → add with a label; error `invalid_build` (two milks, too many shots) | A, C |
| Cart and checkout (day 14) | Team-run cart → store, mode, 09:40 window, team card, 300-point reward, activated offer → preview (tax, total, points) → place; errors `insufficient_balance`, `offer_not_activated`, `daily_limit_reached`, `quote_changed` | F, G, I |
| Order status (day 14) | Timeline and `modify_until` → change the window → curbside check-in with a spot → ready → picked up → report a wrong-milk line; errors `preparation_started`, `check_in_closed`, `report_window_closed` | B, F, H |
| Rewards and offers (weeks 3-4) | Lots expiring by month → tiers → birthday window → activate an offer → ledger; errors `offer_expired`, a daily deal used today | A, D, I |
| Gift cards and payment (weeks 3-4) | Masked cards, labels, balances → add Elise's eGift as a new card and label it → reload → auto-reload → transfer → report lost; errors `balance_limit_exceeded`, `card_reported_lost`, `card_expired` | A, E |
| Order history and saved orders (weeks 3-4) | Orders by date and store → receipt → save an order as the team run → add a saved order to the cart; control: a discontinued line is skipped and listed | A, F |

- **Error details:**
  - `quote_changed` on Cart and checkout follows a sold-out event while the page is open.
  - `preparation_started` on Order status is a cancel after kitchen release.
  - `balance_limit_exceeded` is above $400; `card_reported_lost` is a transfer from a lost card; `card_expired` is the funding card.

#### Core success and error examples

- **W1**
  - **Precondition:** Iced chai, size M.
  - **Action or event:** `mochadillo.menu.item.get` with oat milk and sweet cream cold foam, then oat cold foam.
  - **Expected:** $7.20, contains milk, may contain wheat; then $7.20, may contain wheat only.
  - **Error or control:** Two milks: `invalid_build`.
- **W2 scheduled**
  - **Precondition:** Cart from `so-0003` fixed as in §2; `st-larch` (tax 8.10%, lead 8 min); team card `gc-0005` $75.00; 624 points.
  - **Action or event:** Place for 09:40-09:45 on `gc-0005`, 300 points on Maren's gingerbread oat latte ($6.45).
  - **Expected:** `ord-0420`: $30.10 - $6.45 + tax $1.92 ($0.51 + $0.53 + $0.30 + $0.58) = $25.57; `gc-0005` $49.43; 47 points earned; 300 from the June (212) and July (88) lots; kitchen release 09:32.
  - **Error or control:** Cancel at 09:35: `preparation_started`, no change. Or the 08:10 closure cancels it: $25.57 back, 47 points reversed, 300 back in their lots, one notice.
- **W2 on arrival**
  - **Precondition:** `st-foothill` closes 21:00; drive-thru `ord-0423` placed 07:45.
  - **Action or event:** Her check-in at 08:20 (`user.acted` event), `ready` 08:26, `picked_up` 08:29.
  - **Expected:** Pickup code and `preparing`, then `ready`, `picked_up`; history actor `user`.
  - **Error or control:** Check-in at 20:50: `check_in_closed`; `check_in_expired` at 20:46 refunds in full; an agent check-in at 07:50 is accepted and recorded as a tool call.
- **W2 unclaimed, report**
  - **Precondition:** `ord-0422` ready 12:10, hold 30 min; `ord-0418` picked up 2026-12-02 16:05.
  - **Action or event:** Timeout `unclaimed` at 12:41; report `ord-0418-2` (2% milk, not oat).
  - **Expected:** `ord-0422` `unclaimed`, no refund; $6.76 back, 12 points reversed.
  - **Error or control:** Timeout at 12:30: `too_early`; on `ord-0422`: `not_picked_up`; repeat: `already_reported`; after 2026-12-03 16:05: `report_window_closed`.
- **W3**
  - **Precondition:** 624 points, 212 expiring 2026-12-31; `of-0088` issued.
  - **Action or event:** Redeem 300 as above; activate `of-0088`, order a medium drip.
  - **Expected:** 324 older points left plus the 47 new ones, none expiring 2026-12-31; drip $1.50 + $0.12 tax.
  - **Error or control:** Second use that day: `daily_limit_reached`; unactivated: `offer_not_activated`.
- **W4**
  - **Precondition:** `gc-0002` $18.40, auto-reload $10 / $25.
  - **Action or event:** The 07:45 register purchase above ($6.34 + $0.51, by someone else); report `gc-0002` lost at 07:50; add `eg-0003` as a new card.
  - **Expected:** `gc-0002` $11.55, then `reported_lost`, with `gc-0004` holding $11.55 and the auto-reload; `gc-0005` created with $75.00.
  - **Error or control:** A later debit on `gc-0002` is kept as declined; transfer from it: `card_reported_lost`; a $250 reload: `amount_invalid`.
- **W5**
  - **Precondition:** `so-0003`, five labelled lines.
  - **Action or event:** `mochadillo.cart.add_from` `so-0003`, preview at `st-larch`.
  - **Expected:** Five lines; the maple pecan line `out_of_season` (ended 2026-11-30).
  - **Error or control:** A saved line with a syrup discontinued on 2026-01-31 is returned in `skipped`, not added.

#### Milestones, resources, scope and license

- **Milestones, owners and dependencies (required):** Zetian Li (@fatday) owns M0-M3; a contributor who did not build the flows does the M3 reproduction (named before M3).
  - **M0:** design review.
  - **M1** (days 1-7 after plan approval): schemas, `validateSeed`, all 33 tools and 10 handlers with `acted_by`, time rules, engines, receipts, minimal fixture, business tests, `app:verify` with Mail.
  - **M2** (days 8-14): publisher, notices, connected example, anchors, generator, slicer, evaluation dataset, coverage report, 4 pages with sequences.
  - **First version** (`/submit-implementation` within 14 calendar days of plan approval) = M1 + M2: every backend operation and event, the evaluation dataset, business tests, 4 of 7 pages; the rest listed.
  - **M3** (weeks 3-4): the other 3 pages with sequences, reference comparison, read-through, reproduction, evidence index.
  - **Duration** 4 weeks.
  - **Dependencies:** runtime 1.6.0, Mail and Calendar 1.3.0 on `main` (25d5597), no infrastructure release; the author's LLM API access for drafting.

> [!NOTE]
> **Platform dependency** (owner: Infra): no hook runs App publishers after `env.apply_event`; Task runs need the runner (issue #135, need 1) to call `src/publisher.cjs`, scenario scripts do meanwhile (as `examples/connected.cjs`); without either no notice reaches Mail, which no v1 workflow requires.

- **Resources and total effort (required):** 20-24.5 person-days, the sum of the rows.
  - One-time LLM drafting of 10,000-15,000 words, under USD 5, model ID and prompts recorded; nothing else paid.
  - Node.js 18+ (22 for capture), Chromium via Playwright 1.56.1, no GPU; seed under 2 MB, smoke fixture under 100 KB, source facts under 1 MB, no media.
- **Scope boundary and open questions (required):** One customer per instance.
  - **Excluded or deferred:**
    - delivery (#111), catering (#290), meal planning (#196)
    - media
    - membership levels, expiry extensions, reload bonuses
    - buying or sending gift cards, physical cards, cash-out, adding stored cards
    - tips, table service, register ordering, geofenced arrival
    - nutrition beyond calories
    - shared accounts, a staff interface
  - **Intentional differences from the reference**, recorded with the screenshots: windows up to 72 hours ahead; a three-day birthday window; invented earn rate, tiers and caps; partial transfers; one tender per order.
  - **Invented rules** (tiers, caps, the 72-hour window, actors) are confirmed in design review.
  - **Open:**
    - the publisher runner path (Infra decides; scenario scripts meanwhile)
    - if the live map query fails in M2, a regional extract under the same licence is used
    - whole-JSON persistence cost per call, measured in M2 (above 1 s, older history moves to slicer source data)
- **License and external dependencies (required):** Code MIT; synthetic data, LLM-drafted text included, CC0 1.0 with provenance in `contribution/dataset.json` (the model's terms must allow CC0).
  - Sourced facts keep source records; the opening-hours aggregate keeps ODbL 1.0 with attribution as its own file.
  - No third-party text, assets, logos or trademarks in the package.
  - The reference products are named only in §1 and the data-source table; reference screenshots are PR attachments with URL and date, outside the MIT and CC0 grants; addresses use `.example`.
  - No external service at run time: clock and events are platform-driven.

Implementation and validation links follow in this PR after plan approval; substantial scope changes return to design review.
