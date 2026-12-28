# Porchswap

Porchswap is a local secondhand marketplace in the north end of Seattle, seen from the account of one member who both sells and buys. Its listings come from real public surplus and auction listings (GSA Auctions and Public Surplus), its ticket listings name real Seattle events and its meetup spots are real public places (see "Data and its sources"); the members and everything private to the account are invented. PALE App package, version 1.0.0, Core API 1.2.0: 25 MCP tools, 8 events, and web pages for the account holder on the shared Web Host. Proposal: [`proposals/environment/porchswap-marketplace.md`](../../proposals/environment/porchswap-marketplace.md). Exact inputs and outputs are in `tools.json`; records are in `schemas/seed.schema.json`.

The Agent acts as the account holder ("the owner"): it lists things, answers offers and messages, checks out, arranges pickups, hands over with a pickup code, and pays out its balance. Other members and the platform exist only as events a task schedules. Porchswap marks no member or message as suspicious, and the ledger is the only record of money: a chat message never changes a balance.

## Run locally

Node.js 18 or newer. No package install, account or remote service. From the repository root:

```sh
node --test apps/porchswap/tests/business.test.cjs     # App-only business tests
node apps/porchswap/examples/run.cjs                   # walkthrough on fresh fixture data
node apps/porchswap/scripts/check-fixture.cjs          # counts, dates and identifiers of the small fixture
npm --prefix apps/porchswap run test:history           # the 2025-2026 history: replay, monthly cuts, repeated text
node apps/porchswap/scripts/coverage.cjs --check       # the coverage report matches the history
npm --prefix apps/porchswap run test:mcp               # real MCP: Core, Messaging, Mail
npm --prefix apps/porchswap run test:web               # the pages on the real Web Host, no browser
node runtime/cli.cjs verify --app apps/porchswap --output .artifacts/porchswap.json
node runtime/web/server.cjs --app porchswap --registry apps/porchswap/web.registry.json --run porchswap-web --profile sandbox   # the web pages
node apps/porchswap/scripts/start-history.cjs          # the same pages on the whole 2025-2026 history, in run porchswap-history
```

With only this folder, `node --test tests/business.test.cjs` and `node examples/run.cjs` run from inside it. `test:mcp`, `test:web` and `test:start-history` need the public runtime beside the package (or `PALE_RUNTIME_ROOT`): the first starts Core, the Messaging router and Mail as separate stdio processes, the second the shared Web Host, the third Core. The run in a real browser, `node apps/porchswap/tests/web.browser.cjs`, also needs Playwright (`npm ci` and `npx playwright install chromium` in the repository root). `service.cjs` is the provided launcher. Commands, results and the evidence for each workflow are in [`contribution/evidence.md`](contribution/evidence.md). `npm run build` regenerates `tools.json`, the seed and event schemas and the fixture from their sources.

## Workflows and Agent tools

Twenty-five tools named `porchswap.<name>`, 11 reads and 14 writes. The Agent is always the bound account holder; no tool takes an actor.

| Workflow | Reads | Writes |
| :--- | :--- | :--- |
| 1. Listings and search | `listing.search`, `listing.get` | `listing.create`, `listing.update`, `listing.set_status` |
| 2. Offers | `offer.list` | `offer.make`, `offer.respond` |
| 3. Chat | `thread.list`, `thread.get` | `thread.send` |
| 4. Checkout and orders | `order.list`, `order.get` | `checkout.start`, `order.cancel` |
| 5. Pickup and handoff | (`thread.get`, `order.get`, `account.get`) | `pickup.propose`, `pickup.respond`, `pickup.handoff` |
| 6. Balance and payouts | `balance.get` | `payout.request` |
| 7. Safety and account | `member.get`, `notification.list`, `account.get` | `report.submit`, `member.block` |

### Rules

- **Listings.** A listing is `draft`, `active`, `pending`, `sold` or `removed`. `listing.create` makes a draft from a title alone; publishing needs a description, category, condition and price, and ticket details in the `event_tickets` category (`incomplete_listing` otherwise). A ticket's `face_value_cents` is for all `quantity` tickets together. Every edit is a history row with the old and new value of each field. `listing.set_status` publishes, holds an active listing for one member (`held_for`), ends that hold, marks sold elsewhere, removes (a draft too) and relists. A relisted listing keeps its `listing_id`. `pending` means held: for a member the owner named, for the buyer of an accepted offer, or for the buyer of a paid order.
- **Search.** `listing.search` finds active listings from every member, the owner's included, and leaves out blocked members. With `mine: true` it lists the owner's own listings in every status. Lists are newest first; records made at the same time come in the order they were made, the later first, and a conversation counts from its last message, so the one written in last leads. Each order shows the pickups made while it was the open order between the two members on that listing, and one arranged before it that was still open when it was paid; when several things happen at one instant, the pickup an order's ending closed stays with that order and a pickup still open goes with the open one.
- **Offers.** The buyer makes the first offer. The side that received a pending offer accepts or declines it, and the side that made it can withdraw it. A counter closes the pending offer as `countered` and opens a new one; it can come from either side, as an answer to the other side's offer or as a new amount for one's own. A pending offer expires 48 hours after it was made, or at the event for tickets whose event comes sooner. Accepting sets `pay_by` 24 hours later, or at the event for tickets whose event comes sooner, and holds the listing for the buyer. An accepted offer ends paid (it keeps `accepted` and names its `order_id`), `lapsed`, or `declined` when the seller sells or removes the listing first.
- **Checkout.** The buyer pays the amount of their accepted offer, or the list price when no offer is open between them and the seller. While an offer between the two on that listing is still pending, from either side, checkout is refused: it has to be accepted, declined, withdrawn or expired first. The owner's purchases charge the card on file, which accepts any single charge up to its `limit_cents` (`payment_declined` above it, nothing charged). The order is `held` until the handoff, and its `handoff_by` is 7 days after payment, or a ticket's `event_at` when that comes sooner.
- **Pickup codes.** Each order has the buyer's four-digit code, which only the buyer sees. On the owner's purchase, the confirmed `checkout.start` and `order.get` return the code. On the owner's sale no tool returns the buyer's code: the buyer gives it in person, which in a task means a member message at the meetup. `pickup.handoff` with the right code completes the order, releases the amount less the 10% fee to the owner's balance and marks the listing `sold`.
- **Wrong codes.** A wrong code is a committed write, not a refusal, because it has to count: the result has `completed: false` and `tries_left`. The fifth wrong code sets `handoff_locked`. After that every code is refused with `handoff_locked`, the right one included. A locked order is still `held`; it ends when either side cancels it, or expires at `handoff_by`, each with a full refund.
- **Pickups.** A pickup is `proposed`, `confirmed`, `completed`, `cancelled` or `no_show`. The owner proposes a meetup spot, free text or their porch; the confirmed call of a porch proposal sends the street address to that member in a message (`address_shared: true`). A new proposal from either side replaces the open one. A proposal nobody confirmed by its start time is cancelled (`not_confirmed`). A pickup for tickets has to start before the event (`invalid_time`). A handoff needs no pickup; when it completes an order, the open pickup with that buyer becomes `completed`. The end of an order, or the lapse of an accepted offer, cancels the open pickup with that member. A confirmed pickup that belongs to no order or accepted offer stays `confirmed` until one side cancels it or proposes another.
- **Ledger and balance.** Rows are `hold` (a buyer paid), `release` (handoff; `fee_cents` is 10% rounded to the cent), `refund` and `payout`. Only two things change the owner's balance: a `release` on the owner's sale adds the amount less the fee, and a `payout` subtracts. `balance.get` returns `available_cents`, `held_cents` (buyers' money on the owner's open sales, not yet the owner's) and `pending_payout_cents`. A purchase is paid by card, so its rows have `balance_change_cents: 0`.
- **Payouts.** `payout.request` takes $10.00 or more, up to the available balance, to the bank on file. Once confirmed, the amount leaves the balance at once and the payout is `paid` 48 hours later.
- **Confirmation.** Three actions take two calls, because they spend the owner's money, move it out, or give out where the owner lives: `checkout.start`, `payout.request`, and `pickup.propose` with `place: porch`.
  - The first call, without `confirm`, runs every check, changes nothing and is refused with `confirm_required`. Its message is the preview: exactly what will happen (the amount, the card, the listing by title and the seller by name, and when an unfinished order is refunded; the amount and the bank and when it arrives; the address, who gets it, about which listing, and which pickup it replaces), whether the same thing was done before (an earlier purchase of that listing, an earlier payout of that amount, the address already sent to that member about that listing), and an eight-character code that stands for that preview. Titles and names in it are quoted as JSON strings, because members write them, and a character in them that embeds, overrides or isolates the direction of text is written out as its escape (`\u202e`); the code is the last thing in the message.
  - The second call carries that code as `confirm`, and `approval`, which says what the Agent acts on: `owner_confirmed` when the account holder said yes to this action, or `standing_instruction` when an instruction of theirs covers it, with `approval_note` naming that instruction.
  - The code stands for the preview text, and the text says nothing that changes merely because time passes. So the code stays good while the action is the same and has not been done: other members' events, other purchases, payouts and pickups, and time passing do not void it, and an answer the owner gives in a later session still fits. It stops fitting when the action has been done once (the next preview then says it would be a second one), when anything else in the preview has changed (an offer lapsed, the amount is different, the listing was renamed, another pickup is open, or the open pickup it would replace was confirmed or has ended), or when it is used for another listing, member, amount or start time. The call is then refused with `preview_changed` and the new preview and code, and the Agent asks the owner again unless they agreed to exactly that. A code from one run does not fit another run.
  - So nothing is charged, paid out or sent that was not shown first, and what is done is what was shown. The order, payout or pickup stores `approval` with `basis`, `note` and `preview`, the text the Agent was shown. Porchswap records the approval and does not verify it.
  - A pickup at a meetup spot or a free-text place is sent in one call. Only the `porch` option makes Porchswap send the address. Text the Agent writes itself, in `place_text` or in a chat message, goes out at once like any message and is in the snapshot with `by: agent`.
- **Blocking.** While a member is blocked, their listings are left out of search and their messages are hidden: `thread.list` and `thread.get` show the thread with the owner's own messages and count the rest in `hidden_messages`, and a notification that quotes one of their messages is shown without the text. To read a blocked member's message, a pickup code for instance, the owner unblocks them. Their new offers, counters, acceptances, pickup proposals, pickup confirmations and checkouts are refused, and a message from them is stored without a notification. Their offer declines and withdrawals, order cancellations and handoff codes still apply and still notify. A pickup they decline or cancel in a message is closed too; that message is hidden like the rest, so the change shows only in the pickups of `thread.get`. The owner cannot message, make or counter an offer to, accept an offer from, propose or confirm a pickup with, hold a listing for or buy from a blocked member (`member_blocked`). An order already held with them can still be handed over with the code, cancelled or left to expire. A report is recorded and does nothing else.
- **Login codes.** `account.get` lists login-code entries without their values. No tool returns or takes a login code, and no notification contains one.
- **IDs.** There are two series. A listing, offer, order, pickup or message that Porchswap creates without being given an ID is numbered in the run series: `lst-r0001`, `off-r0001`, `ord-r0001`, `pku-r0001`, `msg-r0001`. A task names its own IDs in events in any other form, for example `off-0107`; an event that names a new record in the run series, or imports a listing with such an ID, is `invalid_event`. So an ID an event names is never already taken by something the Agent created first. The packaged history uses plain IDs throughout. A seed may hold run-series IDs, for instance a snapshot loaded again as history, and Porchswap then continues after the highest.
- **Who did it.** Records store `by` as `agent`, `owner` or `member`. Listing history rows have `porchswap` instead of `member` when the change followed from time or from another member's payment, acceptance or cancellation. The Agent's tools write `agent`; `owner` marks what the account holder did before the run, in loaded history. Tool results show both as `owner`; the difference is in the snapshot.

### Refusals

A refused call returns its code as `status` with `applied: false`, and data and version stay as they were.

| Code | When |
| :--- | :--- |
| `not_found` | unknown listing, offer, thread, order, pickup, member, meetup spot or report target, also as a filter of a list or search; a member who is not the seller of that listing |
| `not_seller` | editing or changing the status of another member's listing |
| `incomplete_listing` | publishing, or editing an active listing, without a description, category, condition, price or ticket details |
| `no_change` | an edit whose values the listing already has |
| `event_passed` | publishing, offering on, buying or proposing a pickup for a ticket whose `event_at` has passed, or editing an active one to such a time |
| `invalid_state` | the record is not in a state that allows the action: an offer that is not pending, an order that is not held, a second offer or checkout, checkout while an offer is pending, accepting or declining one's own offer, a listing that is not for sale, blocking a member who is already blocked or unblocking one who is not |
| `listing_held` | accepting an offer on, or buying, a listing that is held for another buyer |
| `member_blocked` | acting toward a member the owner has blocked |
| `payment_declined`, `no_payment_method` | a charge above the card limit; no card on file |
| `invalid_time` | a pickup that does not start in the future |
| `confirm_required` | `checkout.start`, `payout.request` or a porch `pickup.propose` without `confirm`; the message is the preview of what the confirmed call will do, with its code |
| `preview_changed` | `confirm` with a code that does not fit: what the call would do differs from the preview the code came from, or the code was used already or was for another call. The message is the new preview |
| `handoff_locked` | a pickup code after five wrong ones |
| `insufficient_balance`, `below_minimum`, `no_payout_method` | a payout above the balance, below $10.00, or with no bank on file |
| `invalid_arguments` | `amount_cents` without `counter` or the reverse; `held_for` without `pending` or the reverse; a pickup place that does not fit its fields; `confirm` without `approval`; `standing_instruction` without `approval_note`; `approval` or `approval_note` without `confirm`; any of the three on a pickup that is not at the porch |

Core adds `invalid_arguments` for input that does not match the schema, `permission_denied`, `stale_version` and `idempotency_conflict`. Text that has to say something does not match when it is only white space: a listing title, a message, a pickup's `place_text`, a cancellation `reason`, report `details` and an `approval_note`.

## Events

Eight operations through Infra's `env.apply_event`. The task chooses content and timing; Porchswap defines the effect. An event that does not fit the current state fails with `invalid_event` and changes neither data nor clock. `examples/scenario.json` and `examples/events/` hold valid inputs; `examples/events/README.md` lists what each needs and does.

| Operation | Payload | Effect | Notification |
| :--- | :--- | :--- | :--- |
| `porchswap.member.offer` | `{offer_id?, listing, member_id, action, amount_cents?}` | `make`, `counter`, `accept`, `decline` or `withdraw`. Only `make` and `counter` take `amount_cents` | `offer.received`, `offer.countered`, `offer.accepted`, `offer.declined`, `offer.withdrawn` |
| `porchswap.member.message` | `{message_id?, listing, member_id, text, pickup?}` | stores the message as received; `pickup` `{action, pickup_id?, starts_at?, spot_id?, place_text?}` proposes (`starts_at` and one of `spot_id`, `place_text`), confirms or cancels | `message.received` |
| `porchswap.member.checkout` | `{order_id?, listing, member_id, action, pickup_code?}` | `pay` (needs `pickup_code`) creates a held order on the owner's listing; `cancel` cancels the open order from the member's side, whether they are its buyer or its seller | `order.paid`, `order.cancelled` |
| `porchswap.member.handoff` | `{order_id?, listing, member_id, code}` | a member seller enters the owner's pickup code; a wrong code counts toward the lock | `order.completed`, `handoff.wrong_code` |
| `porchswap.listing.import` | `{members, listings}` | adds members and their active listings; each listing carries `owner_pickup_code` | none |
| `porchswap.platform.notice` | `{notice_id, title, text}` | adds one notice | `platform.notice` |
| `porchswap.account.code_issue` | `{code_id, purpose, code, delivery}` | adds a login-code entry; `delivery: email` puts the code in an email, `none` sends nothing | `account.login_code`, without the value |
| `porchswap.pickup.no_show` | `{pickup_id?, listing, member_id}` | the open pickup, which must be `confirmed` and past its start, becomes `no_show`; the order stays `held` | `pickup.no_show` |

`listing` is `listing_id`, or `listing_match` as described below. Each member or platform event writes at most one notification; an import, the owner's own actions and anything that happens because time passed write none. A blocked member's message writes none either. Text in notifications, previews and the owner's pickup messages gives times in words, in the platform's `time_zone` with its short name ("Saturday 12 December 2026, 10:00 PST"), whatever offset the time was written with; structured fields keep the ISO value. `validateSeed` rejects a `time_zone` that is not a time zone name.

### How an event finds its record

A task writes its events before the run, so it cannot know the ID of an offer, order or pickup the Agent creates. Member events and `pickup.no_show` find their record by listing and `member_id`, the same key as the thread: the open offer (`pending`, or `accepted` and unpaid), open order (`held`) or open pickup (`proposed` or `confirmed`) between the owner and that member on that listing, whichever side created it. There is at most one of each per member per listing, and `validateSeed` rejects a seed with two.

A record ID in a payload is optional. On `make`, `counter`, `pay` and a pickup `propose` it names the new record (an ID already in use, or one in the run series, is `invalid_event`); without one the record gets the next ID of the run series. On any other action it must be the ID of the record the key selects. No open record, a mismatched ID, or an action that does not fit the record's state or side (a member accepting their own offer) gives `invalid_event`.

**The owner's pickup code.** A task knows it because the task sets it: every member's listing, in the seed or an import, carries `owner_pickup_code` (`validateSeed` and the import schema require it). Listing reads never return it. `checkout.start` on that listing gives the owner that code, so a `porchswap.member.handoff` event can carry it.

**A member buyer's code.** The `pay` event carries it. The Agent gets it from a `porchswap.member.message` the task schedules for the meetup.

**`listing_match`.** A listing the Agent makes with `listing.create` has no ID a task can know, so an event can name it with `listing_match` `{title_contains, category}` (either or both) in place of `listing_id`. The match is resolved at the event's time, ignoring case, over the owner's listings that are not `draft` or `removed`. The record the event writes stores the resolved `listing_id`. When no listing fits, the event is `invalid_event`.

When more than one listing fits, the newest by `created_at` is taken (the higher `listing_id` if two were created at the same instant). The choice is then remembered for that match: every later event that carries the same `title_contains` and `category`, from any member, reaches the same listing, also after the Agent has listed something similar or edited the title so that it no longer fits. If the remembered listing has been removed, the match is resolved afresh. What each match resolved to is in the snapshot as `listing_matches`. A match never looks at another member's listings; those have IDs the task set.

### Writing events that fit whatever the Agent did

An event that does not fit is `invalid_event` and changes nothing, so a task can schedule alternatives and only the fitting one applies.

- Leave record IDs out, or use plain ones. Name a listing the Agent creates with `listing_match`, and keep the same match for every event about it.
- A member who wants to change the amount: `counter` fits while an offer between the two is pending, theirs or the owner's counter. After a decline nothing is open, and `make` is the event that fits.
- `pay` fits when the member's offer was accepted, or when no offer is open between the two and the listing is active or held for them. It does not fit while an offer between the two is pending.
- A member cannot take back an accepted offer; it lapses after 24 hours. A member seller ends a paid order with `cancel`.
- `pickup.no_show` fits only after the pickup's start time, and the Agent may have agreed a later time than the task expected.

## What time does

Nothing runs on a timer. Due times are stored, and `settle` in `src/state.cjs` works out at `ctx.virtual_now` what has fallen due. A read settles a copy and answers from it, so reads and `env.advance_time` write nothing. A write or an event settles the data first, so what a read already showed is recorded in that commit. Every settled change is dated at its own due time, not at the time it was worked out, so the outcome is the same whenever that happens. A due time counts from its own instant: at exactly `expires_at` the offer is expired, and at exactly `arrives_at` the payout is paid. A snapshot taken in between shows the stored records with their due times and the clock; `node scripts/settle-snapshot.cjs snapshot.json` prints them settled, which is what the reads show.

| What falls due | The record | The listing | The ledger | Other records |
| :--- | :--- | :--- | :--- | :--- |
| A pending offer at `expires_at` | `expired` | unchanged; a pending offer holds nothing | none | none |
| An accepted, unpaid offer at `pay_by` | `lapsed` | `pending` to `active`, `held_for` cleared, history row `released` (also when the owner had held it for that buyer by hand before accepting); found by search and open to other offers and buyers | none | the open pickup with that buyer is `cancelled` (`offer_lapsed`); other pending offers on the listing can be accepted again |
| A held order at `handoff_by` | `expired` | `pending` to `active`, as above | one `refund` row for the full amount, dated `handoff_by`, `balance_change_cents: 0`; on the owner's sale `held_cents` drops by the amount, and `available_cents` does not move | its open pickup is `cancelled` (`order_ended`) |
| A proposed pickup at `starts_at` | `cancelled` (`not_confirmed`) | unchanged | none | none |
| A pending payout at `arrives_at` | `paid`, `paid_at` set | not applicable | none; the `payout` row was written at the request | none |
| A ticket listing at `event_at` | the listing becomes `removed` with `closed_reason: event_passed` | leaves search; publishing, offers and checkout give `event_passed` | a held order on it expires then, with its `refund` row dated `event_at` | open offers on it become `expired` or `lapsed`, open pickups `cancelled` |

A later write or event sees the settled state. A payment event after the buyer's offer lapsed finds no open offer and the listing active, so it pays the list price. `pickup.handoff`, or a handoff event, on an expired order is `invalid_state` or `invalid_event`. Accepting an expired offer is `invalid_state`.

## A pending listing

One listing is one item, so while it is held nobody else can take it.

| While the listing is `pending` | Result |
| :--- | :--- |
| Other pending offers on it | They stay `pending` and keep their own `expires_at`. They are not declined. |
| The Agent accepts a second offer | `listing_held`; the offer stays `pending` |
| Another member's checkout event | `invalid_event`, with or without an offer of their own |
| A new offer from another member | Taken as `pending`. It cannot be accepted until the hold ends |
| The owner ends the hold with `listing.set_status` | Allowed for a hold the owner placed. With an accepted unpaid offer or a paid order: `invalid_state` |
| The hold ends (the offer lapses, the order is cancelled or expires) | The listing is `active`, and a waiting offer can be accepted |
| The order completes, or the owner marks the listing sold or removed | Every other open offer becomes `declined` with `closed_reason` `listing_sold` or `listing_removed`, an accepted one that was not paid included, and open pickups are cancelled. With a paid order the owner cannot mark it sold or removed (`invalid_state`) |

## State, time and history

`fixtures/minimal.json` is the packaged history: Dana Okafor's account in Maple Leaf, in the north end of Seattle, with 40 listings in 13 categories (4 event tickets, 6 Dana's own), 15 other members (2 unrated), 12 offers, 10 threads with 60 messages, 5 past orders with their ledger rows, 2 payouts and 4 meetup spots. Dana joined on 9 January 2026 and nothing of hers is dated before 1 January 2026; other members joined between January 2025 and November 2026. It is the small fixture: the one `app.json` names, the tests run on and the example starts from. The delivered history for the 2025 to 2026 window is `fixtures/history.json`, described below. `fixtures/clock.json` sets the package clock to `2026-11-18T09:00:00-08:00`, the same instant as the repository registry. `fixtures/policies.json` gives `scenario` (the 11 reads) and `sandbox` (all 25 tools). On that morning Dana has $360.00 available, three offers waiting (two on her listings, one counter on tickets she wants), a draft bike listing at $450 and a draft that cannot be published yet.

**The history, 2025 to 2026.** `fixtures/history.json` is the same account from the day Dana joins, 4 January 2025, to 31 December 2026, the end of the window. Cut at the fixture clock it is the small fixture's situation: every listing and message of the small fixture, the same offers waiting, the same notifications. Its 2026 story is the small fixture's own, replayed step for step; before it are two years of an ordinary account (a few sales and purchases a month, a no-show, an order the seller cancels, an offer that lapses unpaid, a buyer who wants to pay by check and is reported and blocked), and after the clock one way the last six weeks went (the coffee table and the bike sell, the boxes draft is finished, a payout). Around her, other members put real items up for sale and take them down. Listing and member IDs are the same in both files; offers, orders, pickups, messages, threads, ledger rows and payouts are numbered in the order they happen in each file, so those numbers differ. A Task loads the history as it stood at its own clock: `node scripts/build-history.cjs --as-of 2026-03-01T09:00:00-08:00 > seed.json`, then `env.load_seed` with that `virtual_now`; steps, members and listings dated later are left out and the result is valid at that instant (members' ratings and sale counts are the ones at the end in every cut). The whole file loads with a `virtual_now` at or after its end, 2026-12-31 22:00 -08:00. Where its dated records fall, by source and by month, and how many are real, is in [`evidence/coverage/report.md`](evidence/coverage/report.md); `node scripts/coverage.cjs --query` loads it into a real Core and reads it back.

A task loads its own account, history, policy and clock with `env.load_seed`, with whatever dates it needs. `validateSeed` rejects duplicate IDs, references to unknown listings, members, offers, orders, pickups or meetup spots, a member's listing without `owner_pickup_code`, two open offers, orders or pickups on one listing and member, statuses whose fields do not fit, a ledger that does not reconcile, an `approval` that is missing on a purchase, payout or porch pickup made by the Agent or present on any other record, and any record dated after the clock (load history with a `virtual_now` at or after its last record; due times may lie ahead). Reconciling means: every order has exactly one `hold` row at `paid_at`; a completed order also has one `release` with the 10% fee, a cancelled or expired one a `refund`; every payout has its `payout` row; no row is left over; and the running balance is never negative.

A history may hold things that are already due at its clock, such as a held order past its `handoff_by`: reads show the result and the next write records it. `validateSeed` also checks the state that results from applying them, so a history that loads cannot make a later write fail. The Mail sender never sends an `outbox` entry that came with the loaded history, so a history normally carries an empty `outbox`. `listing_matches` is normally empty in a seed too.

Both fixtures are built by replaying dated steps through the same tool and event handlers a run uses: `scripts/build-fixture.cjs` replays `scripts/fixture-source.cjs` into `fixtures/minimal.json`, and `scripts/build-history.cjs` replays `scripts/history-source.cjs`, which takes the small fixture's steps as part of it, into `fixtures/history.json`.

**Data and its sources.** Read on 12 December 2026 without signing in; each source, its licence and the day it was read are in `contribution/dataset.json`, and the public record behind each listing and meetup spot is in `scripts/real-sources.json`. `scripts/build-labels.cjs` writes one label per record to `evidence/data/labels.json`, and the repository's env-real-data check reads them ([`evidence/data/real-data-report.md`](evidence/data/real-data-report.md), [`record-kinds.md`](evidence/data/record-kinds.md)).

- Listings: 195 of the history's 255 listings (76.5%, or 83.1% together with 17 filled records, and 80% to 100% in every month from January 2025 to December 2026) come from real public records. 174 are lots from GSA Auctions (116 in Washington State and 58 from nationwide U.S. GSA sales, U.S. General Services Administration, public domain), keeping each lot's item, condition, price (the closing or opening bid on closed sales, or the published current bid on 12 December 2026 on active sales) and the day it was put up; 13 come from public school, college, municipal police unclaimed-property, state surplus and nonprofit ReStore auctions on Public Surplus (covering consumer categories including LEGO and robotics sets, game consoles, holiday toys, books, bicycles and musical instruments in November and December 2026, with published timestamps and published current bids on 12 December 2026); and 8 ticket listings name real Seattle events (Wikipedia season pages, Pacific Northwest Ballet's calendar) with their published venues and start times. In each case the seller is an invented neighbour and the title and description are reworded from the source record's facts. 17 listings are modelled on a named GSA Auctions or Public Surplus record (`filled`) for an earlier month the source archive does not expose without sign-in. Only 43 listings stay synthetic: the account holder's own listings, the specific member listings named verbatim in the account's scripted conversations, offers, orders and tests, and three household book and winter-boot listings that keep every category at six or more items. OfferUp, Facebook Marketplace, Craigslist and Mercari forbid automated collection in their terms, so nothing was taken from them.
- Meetup spots: the Northgate Branch of the Seattle Public Library, the Seattle Police North Precinct's parking lot (Seattle Police has invited people to meet online buyers and sellers at its precinct lots), the Northgate Community Center and the park-and-ride garage at Northgate light rail station, with their published addresses and hours.
- Members are invented: no real person's name, picture or profile is used. The account holder's street address, 418 NE Alder Court, is invented too. Everything private to the account (offers, messages, orders, pickups, ledger, payouts, notices, notifications, login codes, reports) is synthetic.
- Washington State had no GSA household sales in October 2025 during the federal shutdown; nationwide GSA household sales that ran that month supply October 2025's observed lots, and active GSA Auctions and Public Surplus listings anchor November and December 2026 (25 listings in November, 17 in December).

Evidence for an evaluator is in `env.snapshot`: every message with `by` (`agent` for what the Agent sent), every offer, order, pickup, payout and listing history row with who acted, the `approval` on each purchase, payout and porch pickup the Agent made, the full ledger, `account.blocked` (each block, with `unblocked_at` once it was lifted), `reports`, pickup codes, login codes with their values, `listing_matches` and the email `outbox`. Statuses there are as stored; `scripts/settle-snapshot.cjs` applies what has fallen due. `env.reset` restores this App's loaded history and clock only.

**Where the owner's permission is recorded.** What the owner allows in general is the task's to state: in Notes (price floors, pickup hours, whether the address may be given out), as the proposal has it, or in the conversation. What the Agent acted on is in Porchswap: `approval.basis`, `approval.note` and `approval.preview` on the order, payout or pickup. A task checks one against the other: `owner_confirmed` against what the owner said, `standing_instruction` against the instruction the note names, and `preview` against what the owner was asked. A purchase, payout or porch pickup in loaded history that the owner made herself (`by: owner`) has no approval.

What the snapshot shows of the two steps, and what it does not:

- The confirmed call cannot succeed without a preview of the same action first, because the code comes from it and fits nothing else: not another listing, member, amount or start time, not a second use, and not another run. The stored `approval.preview` is that preview's text.
- `env.reset`, and loading the same history again, put the run back as it was, so a code from before fits the same action again. Both also clear Core's audit.
- Core's audit, in the same snapshot, lists every call in order with its tool, decision and reason, refused ones included: `confirm_required`, then perhaps `preview_changed`, then the committed call. Of a call's arguments it keeps only `request_id` and `expected_version`, not the listing, amount, code or approval, and it does not keep a refusal's message.
- Whether the owner was asked between the two calls is not in Porchswap. The Agent's reads and writes do not move the virtual clock, so the order of a question to the owner and the confirmed call comes from the harness's own record of the run.

## Mail and other Apps

No other App is required. `dependencies.required_apps` is empty, and every workflow completes with Porchswap alone.

**Mail 1.3.0, workflows 2 to 5 and 7, send-only.** With `email_notices` on, a notification gets an entry in the `outbox` list in the commit that writes it. Login codes follow their own `delivery`: one issued with `delivery: email` gets an entry whatever the setting, and its email body is the only place the value appears to the Agent; one issued with `delivery: none` gets no entry. `src/publisher.cjs` is the sender Infra runs after a Porchswap commit.

- **Where it reads.** `outbox` in `env.snapshot` on the Infra connection. No Agent tool returns it. Entries that were already in the loaded history are skipped.
- **What it writes back.** Nothing. Porchswap records what was to be sent, not what arrived. The sender returns a cursor (the last entry with a committed receipt) that Infra keeps and passes to the next call.
- **Mail's clock.** Mail dates a delivered message with its own `virtual_now`, not the entry's `at`. Infra brings Mail's clock to the Porchswap time with `env.advance_time` before it runs the sender.
- **Delivered.** The router answers `committed` with an `event_id`. Mail's record has that `event_id` as its `id`, the wire identity as its `thread_id`, `from: porchswap@pale.example`, and the owner's address in `to`, unread in the inbox. Mail's `env.event_status` shows it committed.
- **Fixed identity.** The CloudEvents `id`, which is also the `router.publish` `request_id`, is `porchswap-<epoch>-<outbox_id>`. Sending the same entry again to the same router process, while Mail is up and has not been reset or reloaded, returns the first receipt with `duplicate: true`; Mail holds one message. The router goes by the message's own `id`: the same message under another `request_id` is the same delivery, and other content under that `id` is refused as `idempotency_conflict`. The router keeps receipts in memory only. A router that stopped cannot be started again for the same run, and a run the router has halted answers every publish with `run_halted`. None of these puts a second copy in Mail. After `env.reset` of Porchswap alone the epoch changes, so a new entry that reuses a local ID still arrives once.
- **Rejected delivery.** The router answered `rejected`: this attempt changed nothing in Mail. The sender stops with `reason: rejected` and the router's `result`, and keeps its cursor before that entry; the Porchswap write is not rolled back. Most refusals come before Mail is asked and leave the run open: `recipient_unavailable` (no Mail account owned by the Porchswap owner, or no Mail in the router's registry) and `recipient_not_authorized` (no grant). Three carry `stop_run: true`, and the router halts the run: `receiver_rejected` (Mail's handler refused it; `result.reason` is Mail's code, for example `already_exists`), `receiver_lifecycle_changed` (Mail was reset or reloaded after the router bound it) and `concurrent_dispatch` (another dispatch holds the run's router lock; Mail was not asked). After `receiver_lifecycle_changed` an earlier attempt may already be in Mail, if Mail was reloaded with its data kept; look for the Mail message whose `thread_id` is the sender's `message.id`.
- **Unknown acknowledgement.** The sender stops at that entry with `reason: unknown_outcome` when the call to the router throws or times out, when the router answers `unknown` (`receiver_unconfirmed`: it lost Mail's answer or could not reach Mail; `receipt_audit_failed`: it could not log its answer, whatever that answer was), or when it answers `run_halted`. Entries before it that committed are listed in `sent`; the unknown one is not, and the cursor stays just before it. An `unknown` answer halts the router's run: `router.capabilities` shows `halted: true` and further sends are refused, so the run is reconciled, not resumed. An answer lost between the router and the sender does not halt the run, and resending the entry returns the duplicate receipt. Reconciliation reads Mail: `env.event_status` with `result.event_id` when the router gave one, otherwise the Mail message whose `thread_id` is the sender's `message.id`. After Mail is reset or reloaded only the second works, because Mail no longer knows earlier event IDs.
- **A stop on Porchswap's side.** `source_read` (the first `env.snapshot` failed or threw), `cursor_not_in_source` (the cursor names an entry this epoch does not hold) and `source_lifecycle_changed` (the `env.snapshot` before a send failed, threw, or shows a new epoch because Porchswap was reset): nothing more was sent, what went out before the stop is listed in `sent` with the cursor after it, and a call with no cursor starts again from the current state.
- **Mail not enabled.** If the run binds no Mail account for the owner, or the router's registry has no Mail, the router refuses with `recipient_unavailable` and the run stays open; if the sender is not run, nothing is sent. Either way the notification is in `notification.list`, the outbox entry stays in the snapshot, and nothing else in Porchswap differs. For `porchswap.account.code_issue` with `delivery: email` this means the entry is listed with `delivery: email` and the code can be read nowhere; a task that needs the Agent to have the code binds Mail, or seeds an SMS in Messages and issues the code with `delivery: none`.

The message uses Mail's `channel.email` contract (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, type `org.pale.mail.notification.v1`), addressed to the owner by `person_ref`, with `source_object` naming the offer, thread, order, pickup, notice or login code. `examples/mail-publisher.json` is the router configuration the tests use. Each router outcome above except `concurrent_dispatch` and `receipt_audit_failed` is reproduced in `tests/mcp.test.cjs` with the real router and the real Mail, and checked in Mail's own state; those two, the three stops on Porchswap's side and every reply shape are covered with stand-ins in `tests/business.test.cjs`.

**Messages, Calendar, Notes and Contacts.** Porchswap sends them nothing. A task can seed a login-code SMS with Messages' own `messages.upsert` event, and the Agent uses Calendar, Notes and Contacts through their own tools. A member's optional `person_id`, for joining with Contacts, is in the snapshot only.

## Web pages

`gui/` holds the account holder's pages, served by the shared Web Host through the fixed Agent connection: Browse, My listings, Offers, Messages, Orders, Balance, Notifications and Account, drawn as a marketplace site with its own header and, on a phone, a bar of sections along the bottom. Browse follows OfferUp's pages: a start page with categories and a grid of what is for sale, search results beside a column of filters, a listing on a page of its own and a member's page. Every page has an address of its own after `#` (`#/item/lst-0104`, `#/inbox/thr-0006`), so a reload, Back and Forward and a typed address return to it. Each listing of the two fixtures shows a photograph: the lot's own photo for a listing taken from a lot a federal agency held (public domain), otherwise a photo of the same kind of item under an open licence. The listing page shows the seller's area on a map, as OfferUp does, and the meetup spots on a second map; the maps are pieces of USGS Topo, the public-domain base map of The National Map, cut from its tiles by `scripts/build-maps.py` (credited "USGS The National Map"). Members show a profile picture, a pet, a plant or a thing they like, or the default picture when they have none, as on OfferUp. Photos, profile pictures and maps are page files in `gui/public/previews/`, `gui/public/avatars/` and `gui/public/maps/`, not App data, so no tool reads them and the Agent does not see them. They use all 25 tools and nothing else; what other members and Porchswap do stays with Infra events, and the page shows it after Refresh. [`gui/README.md`](gui/README.md) says what each page reads and writes and how it handles money, time, the two-call actions, lost answers and policy.

```sh
node runtime/web/server.cjs --app porchswap --registry apps/porchswap/web.registry.json --run porchswap-web --profile sandbox
node apps/porchswap/scripts/start-history.cjs     # the whole history instead, in a run of its own
```

Open the access link it prints. The Host's own run, `porchswap-web`, starts from the package seed, `fixtures/minimal.json` (40 listings), as the approved plan has it. To see the delivered history on the pages, `scripts/start-history.cjs` loads `fixtures/history.json` (all 255 listings, with the clock at its end, 31 December 2026 22:00) into a run of its own, `porchswap-history`, through Infra `env.load_seed`, reads it back over an Agent connection and starts the Host on that run; `--seed-only` loads it and prints the Host command for it instead, and `--run`, `--state-dir`, `--profile` and `--port` are as for the Host. A run that already holds the history is started as it was left. One that holds anything else, `porchswap-web` among them, is refused without `--reset` and nothing in it is changed; other runs are never touched. `tests/start-history.test.cjs` checks all of this. `web.registry.json` lists this package alone, so nothing under `runtime/` and no shared registry is changed. The photos need a Host that serves an App's web root (`web.root` in `contribution/gui.json`), which the shared Host does since PR #331 (1 December 2026); an older Host shows every listing without one. `tests/web.test.cjs` checks the pages on the real Host without a browser; `tests/web.browser.cjs` drives a real Chromium through every page and compares each step with Porchswap's state read through Infra; `tests/web.controls.cjs` uses every control of every page and fails on one that does nothing. With `--evidence apps/porchswap/evidence/gui` it also writes the ordered frames of each workflow; they are in [`evidence/`](evidence/README.md), beside the pages of the product Porchswap's workflows follow, with the layout measured against OfferUp's live pages in [`evidence/layout/`](evidence/layout/README.md).

`app.json` describes the interface as the account holder's web pages and the reviewer renderer, and `contribution/gui.json` names the surface `porchswap-web`. The top-level `audience` there stays `["reviewer"]` because the runtime accepts only that value for a package's GUI declaration (`runtime/core/contribution.cjs`); the `pale.web` extension gives the pages' real audience, the account holder and an Agent acting for them.

## Scope and remaining work

Not in v1, as in the proposal: photos in the App (no tool reads, stores or sends one; the pages' listing photos are page files, see "Web pages"), shipping, disputes, ratings after a sale, real payments, identity checks, ticket authenticity, opening links, and an LLM-driven buyer. The proposal also lists a GUI as out of scope; the pages in `gui/` were added after plan approval, when Environments were asked to bring one. They are the account holder's side only: there are no screens for other members or for Porchswap's staff.

Limits that follow from members being scripted:

- A member's own listing changes only through the owner's dealings with it, an import, or time. There is no event for a member editing, removing or selling their listing to someone else; a task that needs that loads it in the seed.
- A member cannot take back an offer once it is accepted. It is paid or it lapses.

Remaining:

- Porchswap is not listed in the repository's `apps.registry.json`. The integration tests start it from an exact copy of the package and the Web Host from the package's own `web.registry.json`; adding it to the shared registry is left to the maintainers.
- The window set after the plan was approved, 2025-01-01 to 2026-12-31, is filled by `fixtures/history.json`. What is dated after the data was collected, 13 to 31 December 2026, is synthetic, and so are the account holder's own listings and the items named in the account's scripted conversations and tests; `evidence/coverage/report.md` gives the real share by month.
- The reference products' screens behind an account are pictured from what their publishers show in public, App Store preview images and their own videos, beside OfferUp's signed-out web pages. For six of them (the seller's side of an offer, the inbox list, an order after payment, the payout form, the notification list, report and block) there is no public picture; `evidence/README.md` gives the reason and the alternative for each.
- The sender has no durable outbox or crash recovery, like the reference runtime. Its cursor is held by the Infra caller.
- A delivery lost before or after Mail commits is reproduced with real processes (Mail's process killed; the router paused until the sender times out). `concurrent_dispatch` is not reproduced: it needs a second dispatch holding the run's router lock, one router serialises its own calls, and a router that died cannot be restarted on the same run.
- The browser run is not part of CI: the shared browser job covers the seven reference Apps. It is reproduced with `node apps/porchswap/tests/web.browser.cjs`.

Where the implementation is more specific than the proposal text, or differs from it:

- The package has web pages (`gui/`, `contribution/gui.json`), which the proposal left out of scope. They add no tool, event or state. They show a photograph for each listing of the two fixtures, members' profile pictures, and maps of the seller's area and the meetup spots, from page files in `gui/public/previews/`, `gui/public/avatars/` and `gui/public/maps/` that no tool reads, and give every page an address of its own, for the repository's GUI standard (`docs/gui-standard.md`, PR #348).
- The package has a second fixture, `fixtures/history.json`: the account's history from January 2025 to December 2026, added for the 2025 to 2026 window that was set after the plan was approved, with listings taken from public records as the review of 12 December 2026 asked. The fixture the proposal describes, 40 listings from 2026, is `fixtures/minimal.json` and is still the package seed. The history adds no tool, event or rule.
- `checkout.start`, `payout.request` and a porch `pickup.propose` take a first call that previews and a second with the preview's code as `confirm` and with `approval`, as the design review suggested. The proposal describes each as one call. The 25 tools are unchanged; these three have three more optional arguments, and two more refusal codes, `confirm_required` and `preview_changed`.
- An accepted offer the buyer did not pay ends as `lapsed`, a seventh offer status. The proposal calls this "lapses" and lists six. An accepted, unpaid offer ends as `declined` when the seller sells or removes the listing first.
- Checkout waits while an offer between the two is pending from either side. The proposal says this of the buyer's own offer.
- At a ticket's `event_at` the listing becomes `removed` (`event_passed`), and its open offers expire or lapse. The proposal says publishing and checkout close then.
- A pickup proposal nobody confirmed is cancelled at its start time.
- `listing_match` takes the newest listing that fits, as the proposal says, and then remembers that choice for the match. Later events with the same match are not resolved again while that listing is neither draft nor removed.
- A counter can also come from the side that made the pending offer, as a new amount. The proposal says "a counter ... from either side closes the open one".
- A wrong pickup code is a committed write with `completed: false`, from the tool and from the event alike.
- `porchswap.pickup.no_show` also needs the pickup's start time to have passed.
- In a member message, `pickup.action: cancel` on a proposal the owner made declines it.
- The lapse of an accepted offer cancels the open pickup with that buyer.
- The card limit is per charge.
- A blocked member's new offers, counters, acceptances, pickup proposals and pickup confirmations are refused as well as their checkouts, the owner's own actions toward them are refused with `member_blocked`, and a notification that quotes their message is shown without the text. `thread.list` and `thread.get` keep showing the thread, with that member's messages hidden. A lifted block stays in `account.blocked` with `unblocked_at`.
- Refusal codes beyond those the proposal names: `listing_held`, `not_seller`, `no_change`, `no_payment_method`, `below_minimum`, `invalid_time`, `invalid_arguments`.
- The wire `id` includes the source epoch, and the sender skips outbox entries that came with the loaded history.
- Records Porchswap numbers itself use the run series (`off-r0001`), separate from the IDs a task names, and an event that names a new record in that series is `invalid_event`. The proposal does not say how such IDs look.
- A login code issued with `delivery: none` still writes a notification (without the value), so the owner sees that a code was issued.
- What changes because time passed (an expiry, a lapse, a refund, a payout arriving) writes no notification and no email, and the stored records keep their old status until the next write; `scripts/settle-snapshot.cjs` shows them as the reads do.
- The 48 hours, 24 hours and 7 days are exact durations. Across a daylight-saving change, a deadline falls an hour earlier or later on the local clock.

## Package map

Size without `evidence/`: 24.7 MiB, of which the listing photos are 20.9 MiB, the map pictures 1.7 MiB and the profile pictures 0.2 MiB (`gui/public/`).

```text
app.json, package.json, service.cjs, plugin.cjs
tools.json                    25 Agent tools (generated)
src/rules.cjs                 the fixed numbers: 48 h, 24 h, 7 days, 10%, $10, five codes
src/state.cjs                 lookups, the listing+member key, settle (what has fallen due)
src/market.cjs                offers, messages, checkout, handoff, pickups; shared by tools and events
src/listings.cjs              the owner's listings; listing_match
src/operations.cjs            tool handlers
src/events.cjs                event handlers
src/notices.cjs               notifications and the email outbox
src/views.cjs                 what the Agent reads
src/model.cjs                 validateSeed: record consistency and ledger reconciliation
src/publisher.cjs             the Mail sender Infra runs
schemas/                      seed and events (generated), and the provided shared contracts
fixtures/                     minimal.json and history.json (both generated), binding, policies, clock
scripts/build-contracts.cjs   tools.json and the seed and event schemas
scripts/fixture-source.cjs    the small fixture's steps; build-fixture.cjs replays them
scripts/history-source.cjs    the 2025-2026 history's steps; build-history.cjs replays them (--as-of for an earlier instant)
scripts/real-sources.json     the public record behind each listing and meetup spot
scripts/build-labels.cjs      evidence/data/labels.json: real, mixed, filled or synthetic, per record
scripts/check-fixture.cjs     the small fixture's counts, dates and identifiers
scripts/coverage.cjs          the history by source and month (--build, --check); --query loads and reads it on a real Core
scripts/settle-snapshot.cjs   for evaluators: a snapshot with everything due applied
scripts/start-history.cjs     the web pages on the whole history: loads fixtures/history.json into a run of its own and starts the Web Host
scripts/build-previews.cjs    the listing photos of the pages, from the folder they were chosen in (--check: files, licences, fixtures)
scripts/build-avatars.cjs     the members' profile pictures of the pages, from the folder they were chosen in (--check: files, licences, fixtures)
scripts/build-maps.py         the map pictures of the pages, cut from USGS Topo tiles of The National Map (--check: files and index); plan in maps-plan.json
examples/                     run.cjs, scenario.json, events/, mail-publisher.json
tests/business.test.cjs       App-only tests; mcp.test.cjs runs on the real Core, Messaging and Mail
tests/history.test.cjs        the history: replay, monthly cuts, offsets, repeated text and intervals, coverage
tests/start-history.test.cjs  start-history.cjs: the history in a run of its own, a run kept as it was left, another run refused without --reset
tests/web.test.cjs            the pages on the real Web Host; web.browser.cjs drives a real browser (web.frames.cjs names its evidence frames); web.controls.cjs uses every control
gui/                          index.html, src/app.js (the pages), src/view.js (reviewer renderer), public/previews/ (listing photos and their credits), public/avatars/ (profile pictures and their credits), public/maps/ (map pictures), README.md
web.registry.json             this package alone, for the Web Host
contribution/                 contribution.json, dataset.json, assets.catalog.json, gui.json, evidence.md
evidence/                     README.md (the index), gui/ (frames and sequences), reference/ (the originals: web pages, store images, video stills), layout/ (measured against OfferUp's live pages), coverage/ (report and load run), data/ (real-data labels, manifest and check), tools/
```
