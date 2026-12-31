# Environment Track proposal

**PR title:** `[Environment Proposal] [Shopping & groceries + Home & utilities] Life Depot (home-improvement store)`

## 1. App and domains

- **Authors / GitHub handles (required):** Ann (@gemiai)
- **Reference app or website / URL (required):** The Home Depot, https://www.homedepot.com/ (US site; workflow and layout reference only). The App is an original, fictional store named **Life Depot** (App ID `lifedepot`). It uses no Home Depot logo, colors, product photos or copy; "depot" appears only as a common word for a store.
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** Home & utilities

## 2. What you plan to build

**✍️ Your answer (required):** Life Depot is a large home-improvement retailer with four physical stores and an online catalog. It has six workflows:

1. **Search and compare products.** Browse by department and search with filters for price, brand, rating, dimensions and specs. Product pages show structured specs, compatibility fields such as hinge overlay, bore size, bulb base, filter size and thread size, "fits with" relations, and synthetic reviews and Q&A.
2. **Check store availability.** Each store has its own stock count, aisle and bay location, opening hours and pickup cut-off time. The user has a home store. Each item is in stock, limited (1–5 left), out of stock, online only or backordered.
3. **Cart and checkout.** Each cart line has its own fulfillment method: store pickup, shipping to home, or scheduled delivery in a time window for bulky items. Checkout gives a priced preview (`preview_id`, valid for 30 minutes of virtual time) with each store's tax rate, delivery fees and promotions, then places the order from that preview. Payment uses a stored synthetic card token, and no real payment runs.
4. **Manage orders.** Order lines move through placed → ready for pickup / shipped / delivery scheduled → picked up / delivered, or → cancelled. A delivery line is scheduled when the order is placed, in the window chosen at checkout. The other steps happen outside the store's software, so scenario events make them: `order.ready`, `order.picked_up`, `shipment.shipped` and `order.delivered` (see Events). A line's return window starts when it is picked up or delivered. Before a line is ready or shipped, the user can change its quantity, fulfillment method or store, change the alternate pickup person, or cancel it. A pickup not collected within the store's hold period (5 days by default) is cancelled and refunded.
5. **Returns.** Return a line item within its department's return window (90 days by default, set per department in the seed), with a reason, a refund method and a drop-off store. Returns are checked against the purchase record, including in-store receipts. A return moves through started → received → refunded, or → rejected after inspection. Dropping the item off is physical, so the `return.received` event records it, and `return.inspected` decides the refund.
6. **Tool and truck rental.** Search rental equipment by store and time window, then reserve, extend, return or cancel it. A reservation holds a deposit. A return more than 30 minutes late is charged per started hour at the unit's rate.

The user also has **project lists** for saved items with quantities, and a **purchase history** that covers online orders and in-store receipts.

**Why it is useful for personal-agent tasks:** the right purchase often depends on personal history. Examples include the exact part bought two years ago, the door size measured in a note, which store is on the way to work, who can collect a pickup, a spending limit, and return windows that are about to close. Plans change mid-task in the same ways they do at a real store: stock runs out, a delivery window moves, an item is backordered, a rental unit becomes unavailable. Example task situations:

- Buy the hinge that matches the one in a 2025 in-store receipt, for pickup at the store on the way to work.
- Return an unopened sander before its window closes, at the store the person can reach that week.
- Reserve a floor sander for the weekend a household calendar shows free, and extend it when the job runs over.

**Core workflow examples (success and failure):**

| Workflow | Precondition | Action or event | Expected outcome | Failure or control |
| :--- | :--- | :--- | :--- | :--- |
| Search | Catalog loaded | `search` for "concealed hinge 35 mm, full overlay" | Matching SKUs with spec fields and per-store stock | No match: an empty list, no error |
| Availability | SKU has 2 on hand at store S-03 | `availability` for the SKU at S-03 | "Limited, 2 left, aisle 14 bay 6" | Unknown store: `store_not_found` |
| Checkout | Cart with one pickup line at S-03 | `checkout.preview`, then `checkout.place` with the `preview_id` | Order placed, stock at S-03 reserved, receipt with order ID and version | Stock or price changed since the preview: `quote_changed`, no order, stock unchanged. Same `request_id` again: the first result, no second order |
| Manage order | Pickup line placed, not ready | `orders.modify` to move the line to store S-01 | Line moved, stock released at S-03 and reserved at S-01 | Line already ready: `not_modifiable`. Stale `expected_version`: `conflict` |
| Returns | Line picked up 40 days ago, 90-day window | `returns.eligibility`, then `returns.start` | Return started with a drop-off store; refund after inspection | Past the window: `return_window_closed`. No matching purchase: `purchase_not_found` |
| Pickup, return and refund (order placed in the run) | The Agent placed an order with one pickup line for SKU LD-HW-04417 at S-03 | Events `order.ready` and `order.picked_up` with the order selector; `returns.start` on that line; events `return.received` at S-03 and `return.inspected` (approved) with the return selector | Line ready → picked up, with its return-by date set from the pickup date; return started → received → refunded to the return's refund method; a notification when the line is ready and when the return is received | `order.picked_up` before `order.ready`, or `return.inspected` before `return.received`: a recorded no-op with its reason (`line_not_ready`, `return_not_received`), state unchanged. No pickup within the hold period: the line expires and is refunded |
| Ship, then deliver (order placed in the run) | The Agent placed an order with one ship-to-home line | Event `shipment.shipped` with the order selector and an `eta`, later `order.delivered` | Line placed → shipped (no longer modifiable) → delivered, with its return-by date set from the delivery date; a notification for each | `order.delivered` before `shipment.shipped`: a recorded no-op (`line_not_shipped`). `orders.modify` after shipping: `not_modifiable` |
| Rental | Unit free Saturday 08:00–Sunday 08:00 | `rentals.reserve`, later `rentals.extend` by 4 hours | Reservation held with a deposit; extension extends the end time | Overlaps another reservation: `unit_unavailable`. A late return adds hourly late fees |

## 3. Potential app connections

- **Internal personal apps (required):**
  - **Mail**, optional delivered connection, send only (`examples/apps/mail` v1.3.0). The store sends order confirmations, ready-for-pickup notices, delay and backorder notices, and return receipts on `channel.email` / `org.pale.mail.notification.v1`, received by `mail.receive_notification`, per [contribution.json](../../examples/apps/mail/contribution/contribution.json) and the [Email payload schema](../../examples/apps/mail/schemas/email-payload.schema.json). Notifications are text only (`asset_ids: []`), as the schema requires.
  - **Messages**, optional delivered connection, send only (`apps/messages` v1.0.0). Short pickup-ready and delivery-window texts go on `channel.chat` / `org.pale.messages.chat.v1`, per the [chat payload schema](../../apps/messages/schemas/chat-payload.schema.json).
  - **Calendar**, an Agent read and write only (`examples/apps/calendar` v1.3.0). Calendar has no messaging receiver, so the store never creates calendar events. The Agent may call `calendar.create` itself for a pickup or delivery window.
  - **Contacts, Notes, Files, Tasks**: separate Agent reads only, such as an alternate pickup person or measurements in a note. The store does not depend on them.
- **Other apps and websites (required):**
  - **Related, not dependencies:** Home Repair Slots ([#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5)) and LookBoard ([#240](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/240)). Tasks can combine them in one run, such as buying the part that a booked repair needs. This store does not book installation services, which avoids overlapping with #5.
  - **Overlap, checked against the proposal list on 2026-12-08:** Marketly ([#311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311)) is an online marketplace with cart, checkout and returns, and REI ([#467](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/467)) is an outdoor retailer. Life Depot adds what neither models: stock counted per physical store with aisle and bay locations, store pickup with an alternate pickup person and hold expiry, bulky-item delivery windows, in-store receipts in the purchase history, part-compatibility specs, and hourly tool and truck rental. I'm happy to align shared conventions such as the preview-then-place checkout with either author.

### Integration details

- **Operations and access (required):**
  - **Agent MCP tools** (reads have no side effects; every write takes a `request_id` and the record's `expected_version`):
    - **Catalog and stores (read):** `lifedepot.search`, `lifedepot.products.get`, `lifedepot.availability`, `lifedepot.stores.list`, `lifedepot.stores.get`
    - **Cart and checkout:** `lifedepot.cart.get` (read); `lifedepot.cart.add`, `lifedepot.cart.update`, `lifedepot.cart.remove`, `lifedepot.checkout.preview`, `lifedepot.checkout.place` (write)
    - **Orders:** `lifedepot.orders.list`, `lifedepot.orders.get` (read); `lifedepot.orders.modify`, `lifedepot.orders.cancel`, `lifedepot.orders.set_pickup_person` (write)
    - **Returns:** `lifedepot.returns.eligibility`, `lifedepot.returns.get` (read); `lifedepot.returns.start` (write)
    - **Rentals:** `lifedepot.rentals.search`, `lifedepot.rentals.get` (read); `lifedepot.rentals.reserve`, `lifedepot.rentals.extend`, `lifedepot.rentals.return`, `lifedepot.rentals.cancel` (write)
    - **Lists and account:** `lifedepot.account.get`, `lifedepot.purchases.list`, `lifedepot.lists.get` (read); `lifedepot.lists.add_item`, `lifedepot.lists.remove_item` (write)
  - **Infra (management only):** Core's `env.load_seed` for catalog, stores, accounts and history, `env.apply_event` for scenario events, `env.advance_time`, `env.reset` and snapshots. None of these are exposed to the Agent.
  - **GUI:** a customer-facing web storefront covering the six workflows, served through the shared Web Host following the `apps/notes` convention (`contribution/gui.json` plus `gui/`). The pages and the MCP tools read and write the same state. There is no separate reviewer console; reviewers use the same storefront.
- **State and lifecycle (required):**
  - **App, account and run state:** the catalog, stores and rental fleet are App seed data. Carts, orders, returns, rentals, lists and purchase history belong to one account. Each run is its own App instance loaded from a seed, so runs never share state.
  - **Record schema (`lifedepot.v1`):** seed records are `store`, `product` (SKU, department, specs, per-store stock, aisle and bay, return days, photo, provenance) and `rental_unit` (hour, day and week rates, deposit, late fee per hour). Account records are `account`, `cart_line`, `order` (lines, totals, status history, return-by date), `return` (reason, refund method, drop-off store, status) and `rental` (unit, store, start, length, charges), and every write appends an `event` to the audit trail. Each record carries `version`, `updated_at` and `provenance` (real, anonymised-real, synthetic or created during the run). Every write is checked against its schema before it is stored, and a record that fails is rejected.
  - **Seed and history:** the seed schema accepts accounts with past orders, in-store receipts, returns and rentals, so a task can load a person's history. A history-selection script keeps only records dated strictly before a task's first session, so a task never preloads its own future.
  - **Reset and snapshot:** `env.reset` returns this App instance to its loaded seed (`reset_scope: app_instance`) without touching other Apps. Notifications already delivered to Mail or Messages stay there. Snapshots include Core's audit.
  - **Retries:** writes use the runtime's `request_id`. A retried call with the same `request_id` returns the first result and does not create a second order, return or reservation.
  - **Conflicts:** writes check `expected_version`, so a stale cart, order or rental is rejected with `conflict` instead of being silently overwritten.
  - **Stock:** placing an order reserves stock at the chosen store. If any line lacks stock, the whole order is rejected and no stock changes. Two orders for the last unit: the first to commit wins, and the second gets `quote_changed`.
  - **Time:** all times come from the supplied virtual time and carry explicit offsets. Each store has a declared time zone. Reads show due effects (an expired pickup hold, a late rental) without saving them, and the next write or event commits them, so a bare clock advance changes nothing until then.
- **Events and notifications (required):**
  - **How events find records:** events name only what a task author knows in advance: SKU, store, rental unit or a seeded order ID. To reach an order the Agent placed during the run, an event uses a selector, `{"account_id", "sku", "latest_open": true}`, which picks that account's most recently placed open order with that SKU. An order is open while any of its lines is not yet picked up, delivered or cancelled. A seeded order can also be named by `order_id`.
  - **Which line an order event hits:** an order event acts on the lines of the selected order that carry the SKU and can make that step: `shipment.shipped` hits ship-to-home lines that are placed, `order.picked_up` hits pickup lines that are ready, and so on. When one SKU appears on two lines of that order, both are hit if both can make the step; the optional `line_id` narrows the event to one line. Lines with another SKU are never touched.
  - **Return selector:** `{"account_id", "sku", "latest_open": true}` picks that account's most recently started return that is still open (started or received) for a line with that SKU. A seeded return can also be named by `return_id`. A return always covers one line, so the line hit is the one the return was started on. If the same SKU has two open returns, the latest started one is hit, and an equal start time goes to the higher return sequence number; the optional `line_id` picks the other.
  - **Errors and no-ops:** an event with an unknown SKU, store or unit is rejected (`invalid_event`). An event whose selector matches nothing, or whose lines cannot make the step, is recorded as a no-op with its reason, so task authors can send it whether or not the Agent acted.
  - **Accepted events and effects:**

    | Operation | Payload | Effect |
    | :--- | :--- | :--- |
    | `lifedepot.stock.changed` | `store_id`, `sku`, `on_hand` | Sets the store's count. Open previews that include the SKU become stale. Reserved stock on placed orders is kept. |
    | `lifedepot.price.changed` | `sku`, `price_cents`, optional `ends_at` | Sets the price, or a sale price until `ends_at`. Open previews become stale. |
    | `lifedepot.order.ready` | order selector, optional `line_id` | Placed pickup lines become ready, the hold period starts, and a notification is sent. |
    | `lifedepot.order.picked_up` | order selector, optional `line_id`, optional `picked_up_by` | Ready pickup lines become picked up, by the account holder or the alternate pickup person; the hold ends and the return window starts. |
    | `lifedepot.shipment.shipped` | order selector, optional `line_id`, `eta` | Placed ship-to-home lines become shipped with the expected date and can no longer be modified; notification. |
    | `lifedepot.order.delivered` | order selector, optional `line_id` | Shipped lines and scheduled delivery lines become delivered and the return window starts; notification. |
    | `lifedepot.shipment.delayed` | order selector, `new_eta` | Moves the shipped line's expected date; notification. |
    | `lifedepot.delivery_window.changed` | order selector, `window_start`, `window_end` | Moves a scheduled delivery; notification. |
    | `lifedepot.item.backordered` | order selector or `store_id` + `sku`, `expected_date` | Affected open lines become backordered and can be cancelled at no cost; notification. |
    | `lifedepot.rental_unit.unavailable` | `unit_id`, `from`, `to` | Overlapping reservations are cancelled with the deposit refunded; notification. |
    | `lifedepot.return.received` | return selector, `store_id` | A started return becomes received at that store; notification. |
    | `lifedepot.return.inspected` | return selector, `outcome`, optional `reason` | Only on a received return. Approved: refund posted to the return's refund method. Rejected: no refund, with the reason. |

    Example: `{"event_id": "ev-ready-1", "at": "2027-03-09T10:00:00-05:00", "operation": "lifedepot.order.ready", "payload": {"selector": {"account_id": "ld-acct-1", "sku": "LD-HW-04417", "latest_open": true}}}`.
  - **Time-based effects:** pickup holds expire after the store's hold period, cancelling and refunding the line. Overdue rentals accrue hourly late fees after a 30-minute grace period. Previews expire after 30 minutes. All run on the supplied virtual time.
  - **Notifications:** sent only when the run binds a recipient. Each notification has a stable ID, so a retry sends nothing new. Example Mail payload, checked on 2026-12-08 against the Mail v1.3.0 email payload schema with the repository's schema validator: `{"channel": "channel.email", "recipient": {"kind": "person_ref", "id": "person-1"}, "source_object": {"app_id": "lifedepot", "account_id": "ld-acct-1", "object_type": "order", "object_id": "LD-O-1042"}, "content": {"title": "Your order LD-O-1042 is ready for pickup", "body": {"format": "text/plain", "text": "Order LD-O-1042 is ready at Life Depot Eastgate, 1200 Harbor Rd. Pick it up by Sat, Mar 14, 9:00 PM."}, "asset_ids": []}, "extensions": []}`. The matching Messages payload (`channel.chat`, recipient `app_account_ref` in `messages`) passed the chat payload schema the same way. These are payloads, not full wire messages.
- **Shared data and dependencies (required):**
  - **Shared references:** people and accounts are referenced by the run's bound person and account IDs. A pickup person is a name plus an optional Contacts reference; the store keeps no copy of Contacts.
  - **Media:** product and store photographs are JPEG or PNG files served by the GUI as static files, one per product family, at most 800 px wide (about 15 MB in all). Notifications carry no attachments, so no App asset bundle is needed in v1, which stays within the reference profile.
  - **Runs on its own:** the package runs alone on the pinned shared runtime. Mail and Messages are optional, declared, and pinned only in the integration demonstrations. No paths outside the package and no access to another App's state.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Business logic and MCP tools for the six workflows. Storefront pages: home, department and search results, product, store finder and store page, cart, checkout, order list and detail, returns, rentals and lists. The pages follow [docs/gui-standard.md](../../docs/gui-standard.md), with Lyra (`examples/apps/lyra`) as the bar for finish: the same layout, pages and kinds of pictures as the reference site, with original branding and realistic data. | Business tests for every tool, covering each error in the Section 2 table, plus duplicate place and cancel after pickup. A [gui-layout-compare](../../skills/env/skills/gui-layout-compare/SKILL.md) report in `evidence/layout/` with paired screenshots at the same viewport and an average score of at least 0.5. Ordered start/action/result sequences for each workflow, each tied to real browser steps, the persisted state and an MCP read. A click-through check that no control is dead and the console shows no unhandled errors. | 7–9 |
| Real data collection | Real records are most of the catalog and store data. The reference site blocks automated readers, so nothing is crawled or bulk-downloaded: records are copied by hand in a browser from public pages. **Catalog:** about 300 product families (about 800 SKUs) across 12 departments, each with its department path, spec field names and values, "fits with" relations, price, pack size and return window, from the reference site's public category and product pages. **Price history:** monthly price points for the same families from 2025-01 to 2026-12, read from public archived snapshots (Internet Archive Wayback Machine) where they exist. **Open data:** ENERGY STAR certified-product data (US government, public domain) for real specs of bulbs, appliances, water heaters and air purifiers. **Stores and policies:** real store hours, pickup cut-off and hold periods, rental rate cards (4-hour, day and week rates, deposits) and return windows from the public store, rental and policy pages. **Anonymised:** brand, model and store names and addresses are replaced with invented ones. Each record keeps its source URL, capture date and method. **Photographs:** openly licensed (public domain, CC0 or CC BY, such as Wikimedia Commons), one per product family; no manufacturer or retailer images. Reference screenshots are captured from public pages only. | A source log per record (URL, capture date, method) and per photograph (author, license), with credits in the GUI. A coverage report giving the real share by record kind and month across 2025-01-01 to 2026-12-31. An anonymisation check: no real brand, model, store name or street address in the delivered data. Checks for broken, missing or repeated pictures. | 4–5 |
| Synthetic data and assets | Only what no public source covers is synthesized: the customers' own activity, per-store stock counts and aisle and bay locations, and prices in months with no archived snapshot. Three evaluation households, each with online orders, in-store receipts, returns, rentals and lists from 2025-01-01 to 2026-12-31, using the real catalog, prices of the month and store rules. 4 stores in 2 time zones and about 40 rental units. Every record is marked real or synthetic. Generation uses a fixed-seed script. | A monthly coverage table per household with gaps reported, and provenance per record. Consistency checks: every order line references an existing SKU and store at that month's price, every return references a purchase within its window, and every rental fits its unit's calendar. The strict-before history-selection script with a boundary test. Small smoke fixtures stay separate from the delivery dataset. | 2–3 |
| App integrations | Mail and Messages notifications through Messaging, delivered as optional connections. Calendar, Contacts and Notes are Agent reads or writes only, not App-to-App links. | A real-dependency demonstration for each: after `lifedepot.order.ready`, the notification read back from Mail's inbox and from the Messages conversation, with the receipt. An unbound recipient sends nothing, and a receiver rejection leaves the order unchanged: a delivery result never changes store state. | 1.5–2 |
| Validation and reset | Local business tests, `npm run app:verify` on the public runtime, GUI browser checks, history loading, event checks including no-op selectors, and reset-to-seed equality checks. | An evidence index in the format of [docs/submission-evidence.md](../../docs/submission-evidence.md), linking exact versions, commands, reports, GUI sequences, layout scores, dependency results and date counts. | 2–3 |

- **Milestones, owners and dependencies (required):** Ann (@gemiai) owns all workstreams.
  1. Data model, seed schema, business tools and events (days 1–5).
  2. Real data collection, synthetic customer history and photographs (days 3–9).
  3. Storefront GUI (days 6–12).
  4. Mail and Messages integration (days 11–13).
  5. First runnable version with validation evidence (day 14).
  6. GUI layout comparison and refinement against the reference captures (days 15–21).

  The first runnable version targets the 14-day Environment v1 window. There are no blocking dependencies: Mail v1.3.0, Messages v1.0.0 and the Web Host already exist on `main`.
- **Resources and total effort (required):** 16.5–22 person-days. No paid data, scraping service or image generation. Photographs and assets are under 50 MB. Everything runs on a laptop, and no paid services are needed at run time.
- **Scope boundary and open questions (required):**
  - **Excluded from v1:** installation and repair services (see #5), pro and bulk pricing, store credit cards, gift cards, real payments, live chat, exchanges (a return plus a new order covers them), and in-store navigation beyond aisle and bay.
  - **Tax:** a fixed rate per store, set in the seed.
  - **Open question: pages behind a purchase.** Order detail, the return flow and rental checkout on the reference site need a real purchase or account. I plan to mark them N/A in the layout comparison and compare them by hand against the reference site's public help pages, as `docs/gui-standard.md` allows. I will follow the reviewer's decision.
  - **Open question: retailer prices.** The plan copies real prices and specs by hand from the reference site and its archived snapshots, with brands and models anonymised. If the reviewer prefers, prices can come from other public sources (manufacturer list prices, ENERGY STAR data) instead.
- **License and external dependencies (required):**
  - **License:** code under the repository license. The anonymised real records (facts such as prices, specs and store rules, with their sources) and the synthetic data are released with the repo. Photographs keep their own licenses, credited in the source log and the GUI.
  - **External services:** none at run time.
