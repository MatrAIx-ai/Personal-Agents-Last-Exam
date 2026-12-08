# Environment Track proposal

**PR title:** `[Environment Proposal] [Shopping & groceries + Home & utilities] Life Depot (home-improvement store)`

## 1. App and domains

- **Authors / GitHub handles (required):** Ann (@gemiai)
- **Reference app or website / URL (required):** The Home Depot, https://www.homedepot.com/ (workflow and layout reference only). The App is an original, fictional store named **Life Depot**. It uses no Home Depot logo, colors, product photos, copy or catalog data; "depot" appears only as a common word for a store.
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** Home & utilities

## 2. What you plan to build

**✍️ Your answer (required):** Life Depot is a large home-improvement retailer with several physical stores and an online catalog. It has six workflows:

1. **Search and compare products.** Browse by department and search with filters for price, brand, rating, dimensions and specs. Product pages show structured specs, compatibility fields such as hinge overlay, bore size, bulb base, filter size and thread size, "fits with" relations, and synthetic reviews and Q&A.
2. **Check store availability.** Each store has its own stock count, aisle and bay location, opening hours and pickup cut-off time. The user has a home store. Each item is in stock, limited, out of stock, online only or backordered.
3. **Cart and checkout.** Each cart line has its own fulfillment method: store pickup with a ready time, shipping to home, or scheduled delivery in a time window for bulky items. Checkout gives a priced preview with tax, delivery fees and promotions, then places the order. Payment uses a stored synthetic card token, and no real payment runs.
4. **Manage orders.** Orders move through placed → ready for pickup / shipped → picked up / delivered. Before fulfillment, the user can change items, the fulfillment method or the alternate pickup person, or cancel the order. Unclaimed pickups are cancelled and refunded after a hold period.
5. **Returns and exchanges.** Return a line item within its return window, with a reason, a refund method and a drop-off store. Returns are checked against the purchase record, including in-store receipts.
6. **Tool and truck rental.** Search rental equipment by store and time window, then reserve, extend, return or cancel it. Rentals have deposits and late fees.

The user also has **project lists** for saved items with quantities, and a **purchase history** that covers online and in-store receipts.

**Why it is useful for personal-agent tasks:** the right purchase often depends on personal history. Examples include the exact part bought two years ago, the door size measured in a note, which store is on the way to work, who can collect a pickup, a spending limit, and return windows that are about to close. The reference store's workflows give natural ways for plans to change mid-task: stock runs out, a delivery window moves, an item is backordered, a rental unit becomes unavailable. It also pairs with existing Home & utilities work. For example, a cabinet-repair task can include buying the matching replacement hinge.

## 3. Potential app connections

- **Internal personal apps (required):**
  - **Mail**, optional delivered connection (`examples/apps/mail` v1.3.0). The store sends order confirmations, ready-for-pickup notices, delay and backorder notices, and return receipts on `channel.email` / `org.pale.mail.notification.v1`, per [contribution.json](../../examples/apps/mail/contribution/contribution.json) and the [Email payload schema](../../examples/apps/mail/schemas/email-payload.schema.json).
  - **Messages**, optional delivered connection (`apps/messages` v1.0.0). Short pickup-ready and delivery-window texts go on `channel.chat` / `org.pale.messages.chat.v1`.
  - **Calendar**, an Agent read and write only (`examples/apps/calendar` v1.3.0). Calendar has no messaging receiver, so the store never creates calendar events. The Agent may call `calendar.create` itself for a pickup or delivery window.
  - **Contacts, Notes, Files, Tasks**: separate Agent reads only, such as an alternate pickup person or measurements in a note. The store does not depend on them.
- **Other apps and websites (required):** Home Repair Slots ([#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5)) and LookBoard ([#240](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/240)) are related but not dependencies. Tasks can combine them in one run, such as buying the part that a booked repair needs. This store does not book installation services, which avoids overlapping with #5.

### Integration details

- **Operations and access (required):**
  - **Agent MCP tools:**
    - **Catalog and stores:** `store.search`, `store.product.get`, `store.availability`, `store.stores.list`, `store.stores.get`
    - **Cart and checkout:** `store.cart.get`, `store.cart.add`, `store.cart.update`, `store.cart.remove`, `store.checkout.preview`, `store.checkout.place`
    - **Orders:** `store.orders.list`, `store.orders.get`, `store.orders.modify`, `store.orders.cancel`, `store.orders.set_pickup_person`
    - **Returns:** `store.returns.eligibility`, `store.returns.start`, `store.returns.get`
    - **Rentals:** `store.rentals.search`, `store.rentals.reserve`, `store.rentals.extend`, `store.rentals.cancel`
    - **Lists and account:** `store.lists.*`, `store.account.get`, `store.purchases.list`
  - **Infra (management only):** Core's `env.load_seed` for catalog, stores, accounts and history, `env.apply_event` for scenario events, plus reset, snapshot and `env.advance_time`. None of these are exposed to the Agent.
  - **GUI:** a user-facing web storefront covering the six workflows, for computer-use tasks and reviewer comparison.
- **State and lifecycle (required):**
  - **Shared and per-account data:** the catalog and stores are shared seed data. Carts, orders, returns, rentals, lists and purchase history belong to each account.
  - **Seed, reset and snapshot:** each run starts from the seed. Reset restores the seed exactly, and snapshots include the audit log.
  - **Duplicate protection:** `checkout.place`, `orders.cancel`, `returns.start` and `rentals.reserve` take an idempotency key. A retried call with the same key returns the first result and does not create a second order.
  - **Stale data:** writes check the record's version, so a stale cart or order is rejected with `conflict` instead of being silently overwritten.
  - **Stock:** placing an order reserves stock at the chosen store. If stock is insufficient, the whole order is rejected and no stock changes.
  - **Time:** all times come from `ctx.virtual_now` and carry explicit offsets. Each store has a declared time zone.
- **Events and notifications (required):**
  - **Accepted events:** `stock_changed`, `price_changed` (sale starts and ends), `order_ready`, `shipment_delayed`, `delivery_window_changed`, `item_backordered`, `rental_unit_unavailable` and `return_inspected`.
  - **Time-based effects:** a pickup hold expires after the store's hold period and the order is cancelled and refunded. Overdue rentals accrue late fees.
  - **Notifications:** each event can send a notification to Mail or Messages, when the run binds a recipient. Example: `order_ready` for order `O-1042` at store `S-03` sends an email to the account address with the order ID, pickup window and store address.
- **Shared data and dependencies (required):**
  - **Shared references:** people are referenced by run-bound person and account IDs. Pickup persons are free-text names plus an optional contact reference.
  - **Assets:** product images are PNG/WebP files under `assets/` with provenance in the asset catalog.
  - **Runs on its own:** the package runs alone on the shared runtime. Mail and Messages are optional and pinned only in the integration demonstrations.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Business logic and MCP tools for the six workflows. Storefront pages: home, search results, product, store picker, cart, checkout, order list and detail, returns, rentals and lists. The GUI follows the reference site's layout patterns with original branding, compared using the repo's GUI layout tool. Reference screenshots are taken by hand from the public site, with dates recorded. | Business tests for every tool, including error paths: out of stock, past return window, stale version, duplicate place, cancel after pickup. GUI screenshots and ordered start/action/result sequences for each workflow, each tied to real browser steps and the persisted state. | 5–7 |
| Data and image collection | The reference site is not crawled. Department structure, spec fields and typical price ranges are recorded by hand from public pages in November 2026, with URL and date. Product images are generated or taken from CC0 sources. | A source log with URLs, dates and licenses for every image. Checks for broken or missing media. | 1–2 |
| Synthetic data and assets | About 2,000 SKUs in about 12 departments, 4 stores in 2 time zones, and about 40 rental units. 3 evaluation households, each with orders, returns, rentals and in-store receipts from 2025-01-01 to 2026-12-31. Real November 2026 anchors (price ranges and spec conventions) are marked as real. All other records are marked synthetic. Generation uses a fixed-seed script. | A monthly coverage table per household with gaps reported, and provenance per record. Consistency checks: every order line references an existing SKU and store, and every return references a purchase. Small smoke fixtures stay separate from the delivery dataset. | 3–4 |
| App integrations | Mail and Messages notifications through Messaging, both delivered as optional connections. Calendar, Contacts and Notes are Agent reads only, not App-to-App links. | Real-dependency demonstrations for Mail and Messages: the receiver's record and receipt after `order_ready`, plus a rejected or unbound recipient case showing store state is unchanged. | 1.5–2 |
| Validation and reset | Local business tests, `npm run app:verify` on the public runtime, GUI browser checks, history loading, and reset-to-seed equality checks. | An evidence index linking exact versions, commands, reports, GUI sequences, dependency results and date counts. | 2–3 |

- **Milestones, owners and dependencies (required):** Ann (@gemiai) owns all workstreams.
  1. Data model, seed schema and business tools (days 1–5).
  2. Synthetic dataset and assets (days 4–8).
  3. Storefront GUI (days 6–11).
  4. Mail and Messages integration (days 10–12).
  5. Validation and evidence (days 12–14).

  This targets the 14-day Environment v1 deadline. There are no blocking dependencies: Mail v1.3.0 and Messages v1.0.0 already exist.
- **Resources and total effort (required):** 12.5–18 person-days. Image generation is estimated at under USD 30. Storage is under 200 MB of assets. Everything runs on a laptop and no paid services are needed at run time.
- **Scope boundary and open questions (required):**
  - **Excluded from v1:** installation and repair services (see #5), pro and bulk pricing, store credit cards, gift cards, real payments, live chat, and in-store navigation beyond aisle and bay.
  - **Open question: November 2026 anchor.** Is a manually recorded November 2026 anchor without crawling acceptable as the real-data anchor? I will follow the reviewer's decision.
  - **Open question: tax.** Should tax be modeled per store (planned) or as one flat rate?
- **License and external dependencies (required):**
  - **License:** code under the repository license. Synthetic data and generated images are released with the repo. CC0 images are credited in the asset catalog.
  - **External services:** none at run time.
