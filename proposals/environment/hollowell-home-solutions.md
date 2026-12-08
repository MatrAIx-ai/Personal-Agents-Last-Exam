# Environment Track proposal

**PR title:** `[Environment Proposal] [Home & utilities] Hollowell Home (home-solutions installer)`

## 1. App and domains

- **Authors / GitHub handles (required):** Ann (@gemiai)
- **Reference app or website / URL (required):** Leaf Home, https://www.leafhome.com/ (US site), with its LeafFilter pages at https://www.leaffilter.com/ (workflow and layout reference only). The App is an original, fictional installer named **Hollowell Home** (App ID `hollowell`). It uses no Leaf Home or LeafFilter name, logo, colors, photos, copy, prices or reviews.
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Money & insurance

## 2. What you plan to build

**✍️ Your answer (required):** Hollowell Home sells and installs home improvements through local offices, following the reference site's journey: a free in-home estimate, a written quote, financing, professional installation and a lifetime warranty. Version 1 has three product lines: gutter protection, water treatment and stair lifts. It has seven workflows:

1. **Explore solutions and check the service area.** Product-line pages with features, specifications, FAQs and synthetic reviews. A ZIP check finds the local office, or says the address is outside the service area.
2. **Book a free in-home estimate.** Choose a product line, the address, whether the homeowner will attend, contact details and a two-hour window from the local office's calendar. The estimate can be rescheduled or cancelled up to 2 hours before it starts.
3. **Review the quote.** After the visit, the quote lists measured line items, the list price, any promotion with its end date, and a 10% senior or military discount when the account is eligible. A quote stays valid for 365 days, as on the reference site.
4. **Sign and pay.** Accepting a quote creates a contract. The customer can cancel it at no cost within 3 business days of signing. They pay in full at installation, or apply for a 12-month special-financing plan, which is approved, declined or sent for review.
5. **Schedule installation.** Installation slots open once the cancellation period ends. The customer can reschedule them. The office may move a slot, for example because of weather. When installation is complete, the final invoice is issued and the warranty starts.
6. **Warranty.** Register the warranty, transfer it to a new owner when the home is sold, and submit a claim (clog or overflow, interior water damage, or a system fault) with a description, up to 3 photos and preferred visit windows. A claim is approved with a service visit, approved with a refund of the material price, or denied with a reason, such as storm damage, which isn't covered.
7. **Refer a neighbor.** Submit a referral. It earns the reward amount set for the referral program once the neighbor's installation is complete.

**Why it is useful for personal-agent tasks:** the right step depends on the person's home, household and records. Examples include whether the owner who must attend is the one who's free, a veteran status that unlocks a discount, a quote that expires next month, a contract still inside its cancellation window, a home sale that needs the warranty transferred, and photos of a leak already in their files. Plans change mid-task: the office moves an appointment, financing is declined, installation is delayed by weather, a claim is denied. Example task situations:

- Book the gutter estimate for a Saturday when both co-owners are home, and claim the military discount the quote left out.
- Cancel a stair-lift contract inside its 3-day window after a parent's care plan changes.
- Transfer the gutter warranty to the buyer before closing, and file a claim for an overflow with the photos from last week.

**Core workflow examples (success and failure):**

| Workflow | Precondition | Action or event | Expected outcome | Failure or control |
| :--- | :--- | :--- | :--- | :--- |
| Service area | Seeded offices with ZIP coverage | `hollowell.service_area.check` for a ZIP | The office, its phone and its time zone | ZIP not covered: `out_of_area`, nothing created |
| Estimate | Office has a free Tue 10:00–12:00 window | `estimates.book` with the product line and window | Appointment booked with an ID and version; notification sent | Window taken: `slot_unavailable`. Homeowner not attending: `owner_required`. Same `request_id` again: the first result |
| Quote | Estimate completed (event) | `quotes.get`, then `quotes.apply_discount` (military) | Discount line added; total recalculated; validity unchanged | Account not eligible: `not_eligible`. Quote past 365 days: `quote_expired` |
| Contract | Quote open | `quotes.accept`, then `contracts.cancel` 2 business days later | Contract cancelled at no cost | Cancelled after 3 business days: `cancellation_window_closed`; the contract stays |
| Financing | Contract signed | `financing.apply` for the 12-month plan; decision event | Plan approved and attached to the contract | Declined: contract unchanged, pay-in-full still available |
| Installation | Cancellation window over | `installs.book`, later the office's `install.delayed` event | Slot moved; notification sent | Booking inside the cancellation window: `too_early` |
| Warranty | Installation complete | `warranty.transfer` to the buyer with the closing date, then `claims.submit` with 2 photos | Warranty holder changed; claim submitted; decision event schedules a visit | Second transfer for the same sale: `already_transferred`. More than 3 photos or a non-image file: `invalid_attachment` |

## 3. Potential app connections

- **Internal personal apps (required):**
  - **Mail**, optional delivered connection, send only (`examples/apps/mail` v1.3.0). Appointment confirmations and changes, quotes, contract and cancellation confirmations, financing decisions, installation notices, warranty and claim decisions go on `channel.email` / `org.pale.mail.notification.v1`, received by `mail.receive_notification`, per [contribution.json](../../examples/apps/mail/contribution/contribution.json) and the [Email payload schema](../../examples/apps/mail/schemas/email-payload.schema.json). They are text only (`asset_ids: []`).
  - **Messages**, optional delivered connection, send only (`apps/messages` v1.0.0). Short appointment reminders and "crew on the way" texts go on `channel.chat` / `org.pale.messages.chat.v1`, per the [chat payload schema](../../apps/messages/schemas/chat-payload.schema.json).
  - **Calendar**, an Agent read and write only (`examples/apps/calendar` v1.3.0). Calendar has no messaging receiver, so Hollowell never creates calendar events. The Agent may call `calendar.create` itself for an estimate or installation.
  - **Files**, an Agent read only (`apps/files`). For a claim, the Agent reads photos from Files and passes their bytes to `claims.submit`. Hollowell stores them with Core's `ctx.assets`, as [docs/app-attachments.md](../../docs/app-attachments.md) describes; there is no App-to-App link.
  - **Contacts, Notes, Tasks**: separate Agent reads only, such as the buyer's name for a transfer or a note about discounts. Hollowell does not depend on them.
- **Other apps and websites (required):**
  - **Related, not dependencies:** Home Repair Slots ([#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5)) books one-off handyman jobs; Hollowell sells and installs systems after an estimate and backs them with a warranty. Hearth ([#31](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/31)) tracks a household's appliances and warranties; a task can combine the two.
  - **Overlap, checked against the proposal list on 2026-12-08:** no other proposal models an estimate-quote-contract-install-warranty installer. HarborHome ([#342](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/342)) covers a renter's maintenance requests to a landlord, a different relationship.

### Integration details

- **Operations and access (required):**
  - **Agent MCP tools** (reads have no side effects; every write takes a `request_id` and the record's `expected_version`):
    - **Explore (read):** `hollowell.products.list`, `hollowell.products.get`, `hollowell.service_area.check`, `hollowell.offices.get`
    - **Estimates:** `hollowell.estimates.slots`, `hollowell.estimates.get` (read); `hollowell.estimates.book`, `hollowell.estimates.reschedule`, `hollowell.estimates.cancel` (write)
    - **Quotes and contracts:** `hollowell.quotes.list`, `hollowell.quotes.get`, `hollowell.contracts.get` (read); `hollowell.quotes.apply_discount`, `hollowell.quotes.accept`, `hollowell.contracts.cancel` (write)
    - **Financing:** `hollowell.financing.plans` (read); `hollowell.financing.apply` (write)
    - **Installation:** `hollowell.installs.slots`, `hollowell.installs.get` (read); `hollowell.installs.book`, `hollowell.installs.reschedule` (write)
    - **Warranty and claims:** `hollowell.warranty.get`, `hollowell.claims.get` (read); `hollowell.warranty.register`, `hollowell.warranty.transfer`, `hollowell.claims.submit`, `hollowell.claims.withdraw` (write)
    - **Account and referrals:** `hollowell.account.get`, `hollowell.invoices.list`, `hollowell.referrals.list` (read); `hollowell.account.update_contact`, `hollowell.referrals.submit` (write)
  - **Infra (management only):** Core's `env.load_seed` for offices, calendars, catalog, accounts and history, `env.apply_event` for scenario events, `env.advance_time`, `env.reset` and snapshots. None of these are exposed to the Agent.
  - **GUI:** a customer-facing website: the marketing pages, product-line pages, the estimate scheduler, and a signed-in "My Home" area for appointments, quotes, contracts, installation, warranty, claims and referrals. It is served through the shared Web Host, following the `apps/notes` convention (`contribution/gui.json` plus `gui/`). The pages and MCP tools read and write the same state. There is no separate reviewer console.
- **State and lifecycle (required):**
  - **App, account and run state:** offices, service areas, calendars, products, promotions and the referral reward are App seed data. Appointments, quotes, contracts, financing, installations, invoices, warranties, claims and referrals belong to one account. Each run is its own App instance loaded from a seed.
  - **Seed and history:** the seed schema accepts accounts with past estimates, quotes, installations, warranties and claims, so a task can load a household's history. A history-selection script keeps only records dated strictly before a task's first session.
  - **Reset and snapshot:** `env.reset` returns this App instance to its loaded seed (`reset_scope: app_instance`) without touching other Apps. Notifications already delivered to Mail or Messages stay there. Snapshots include Core's audit and stored claim photos.
  - **Retries and conflicts:** a retried write with the same `request_id` returns the first result, so no second appointment, contract or claim is created. A stale `expected_version` is rejected with `conflict`. Two bookings for the last slot: the first to commit wins, and the second gets `slot_unavailable`.
  - **Time:** all times come from the supplied virtual time and carry explicit offsets. Each office has a declared time zone and business days. Due effects (an expired quote, a closed cancellation window, a lapsed promotion) are shown on reads and committed by the next write or event.
- **Events and notifications (required):**
  - **How events find records:** events name only what a task author knows in advance: an office, a product line, a seeded record ID, or a selector `{"account_id", "product_line", "latest_open": true}`, which picks that account's most recent open record of the event's kind. An unknown office or product line is rejected (`invalid_event`). An event whose selector matches nothing is recorded as a no-op with its reason, so task authors can send it whether or not the Agent acted.
  - **Accepted events and effects:**

    | Operation | Payload | Effect |
    | :--- | :--- | :--- |
    | `hollowell.estimate.completed` | appointment selector, `line_items`, optional `notes` | Appointment completed; a quote is created with list price and any running promotion, valid 365 days; notification. |
    | `hollowell.estimate.moved_by_office` | appointment selector, `new_window` | Appointment moved; notification. |
    | `hollowell.financing.decided` | contract selector, `decision` (approved, declined, review) | Plan attached, or contract left unchanged; notification. |
    | `hollowell.install.delayed` | install selector, `new_window`, `reason` | Installation moved; notification. |
    | `hollowell.install.completed` | install selector | Installation complete, final invoice issued, warranty started; notification. |
    | `hollowell.claim.decided` | claim selector, `decision` (visit, refund, denied), `visit_window` or `reason` | Visit scheduled, material refund recorded, or claim denied with the reason; notification. |
    | `hollowell.promotion.changed` | `product_line`, `percent_off`, `ends_at` | Sets the running promotion. Quotes already issued keep their terms. |
    | `hollowell.referral.qualified` | referral selector | Reward earned on the referrer's account; notification. |

    Example: `{"event_id": "ev-est-1", "at": "2027-03-09T12:30:00-05:00", "operation": "hollowell.estimate.completed", "payload": {"selector": {"account_id": "hw-acct-1", "product_line": "gutter", "latest_open": true}, "line_items": [{"item": "Gutter guard, 5-inch, white", "quantity": 142, "unit": "ft"}]}}`.
  - **Time-based effects:** quotes expire after 365 days; the cancellation window closes 3 business days after signing; promotions end at `ends_at`; estimate changes close 2 hours before the window. All run on the supplied virtual time.
  - **Notifications:** sent only when the run binds a recipient, each with a stable ID so a retry sends nothing new. Example Mail payload, checked on 2026-12-08 against the Mail v1.3.0 email payload schema with the repository's schema validator: `{"channel": "channel.email", "recipient": {"kind": "person_ref", "id": "person-1"}, "source_object": {"app_id": "hollowell", "account_id": "hw-acct-1", "object_type": "appointment", "object_id": "HW-A-2207"}, "content": {"title": "Your free gutter estimate is booked: Tue, Mar 9, 10:00 AM-12:00 PM", "body": {"format": "text/plain", "text": "Your Hollowell gutter protection estimate is booked for Tue, Mar 9, 10:00 AM-12:00 PM at 14 Linden Row. Your estimator will measure your gutters and leave a written quote, good for one year. Appointment HW-A-2207."}, "asset_ids": []}, "extensions": []}`. A matching Messages reminder (`channel.chat`, recipient `app_account_ref` in `messages`) passed the chat payload schema the same way. These are payloads, not full wire messages.
- **Shared data and dependencies (required):**
  - **Shared references:** people and accounts use the run's bound person and account IDs. A warranty transfer records the new owner's name and an optional Contacts reference; Hollowell keeps no copy of Contacts.
  - **Media:** claim photos are JPEG or PNG, at most 3 per claim, stored through `ctx.assets` within the reference profile (at most 64 assets and 1 MiB per bundle). Website photographs are static GUI files, at most 1,200 px wide (about 10 MB in all).
  - **Runs on its own:** the package runs alone on the pinned shared runtime. Mail and Messages are optional, declared, and pinned only in the integration demonstrations. No paths outside the package and no access to another App's state.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Business logic and MCP tools for the seven workflows, and the website: home, product-line pages, pricing and purchase process, warranty, referral, the estimate scheduler, and the "My Home" pages. The pages follow [docs/gui-standard.md](../../docs/gui-standard.md), with Lyra (`examples/apps/lyra`) as the bar for finish: the reference site's layout (header with phone number and product navigation, photo hero, product cards, ratings, FAQ, referral banner, footer), original branding and realistic data. | Business tests for every tool, covering each error in the Section 2 table, plus retry, stale version and time-window boundaries. A [gui-layout-compare](../../skills/env/skills/gui-layout-compare/SKILL.md) report in `evidence/layout/` with paired screenshots at the same viewport and an average score of at least 0.5. Ordered start/action/result sequences for each workflow, tied to real browser steps, the persisted state and an MCP read. A click-through check that no control is dead and the console shows no unhandled errors. | 7–9 |
| Data and image collection | The reference sites are not crawled. Product lines, page structure, the warranty terms, the 365-day quote, the 10% senior and military discount and the 12-month financing offer are recorded by hand from public pages, with URL and date (first read 2026-12-08). Photographs come from openly licensed sources (public domain, CC0 or CC BY, such as Wikimedia Commons); no Leaf Home images. | A source log with URL, date, author and license for every photograph, and credits on the website. Checks for broken, missing or repeated pictures. | 2 |
| Synthetic data and assets | 6 offices in 3 time zones with ZIP coverage and estimator and crew calendars; about 40 products and options across the three lines. Three evaluation households with estimates, quotes, contracts, installations, warranties, claims and referrals from 2025-01-01 to 2026-12-31, plus office calendars across the same window. Real anchors from the reference site are marked as real; all other records are marked synthetic. Generation uses a fixed-seed script. | A monthly coverage table per household and per office with gaps reported, and provenance per record. Consistency checks: every quote follows an estimate, every installation a contract past its window, every claim a warranty. The strict-before history-selection script with a boundary test. Small smoke fixtures stay separate from the delivery dataset. | 3–4 |
| App integrations | Mail and Messages notifications through Messaging, delivered as optional connections. Files, Calendar, Contacts and Notes are Agent reads or writes only. | A real-dependency demonstration for each: after `estimates.book` and `hollowell.claim.decided`, the notification read back from Mail's inbox and from the Messages conversation, with the receipt. An unbound recipient sends nothing, and a receiver rejection leaves Hollowell's records unchanged. A claim submitted with two photos read from Files, with the stored bytes and SHA-256 matching. | 2 |
| Validation and reset | Local business tests, `npm run app:verify` on the public runtime, GUI browser checks, history loading, event checks including no-op selectors, and reset-to-seed equality checks including stored photos. | An evidence index in the format of [docs/submission-evidence.md](../../docs/submission-evidence.md), linking exact versions, commands, reports, GUI sequences, layout scores, dependency results and date counts. | 2–3 |

- **Milestones, owners and dependencies (required):** Ann (@gemiai) owns all workstreams.
  1. Data model, seed schema, business tools and events (days 1–5).
  2. Synthetic dataset and photographs (days 4–8).
  3. Website and "My Home" pages (days 6–12).
  4. Mail, Messages and Files demonstrations (days 11–13).
  5. First runnable version with validation evidence (day 14).
  6. GUI layout comparison and refinement against the reference captures (days 15–21).

  The first runnable version targets the 14-day Environment v1 window. There are no blocking dependencies: Mail v1.3.0, Messages v1.0.0, Files, Core's `ctx.assets` and the Web Host already exist on `main`.
- **Resources and total effort (required):** 16–20 person-days. No paid data or image generation. Photographs and stored assets are under 50 MB. Everything runs on a laptop, and no paid services are needed at run time.
- **Scope boundary and open questions (required):**
  - **Excluded from v1:** roofing, basement waterproofing, bath and outdoor lighting lines; real payments and credit checks (financing decisions arrive as events); live chat and phone calls; sales-rep commissions; permits and HOA approvals; claim photos sent by email.
  - **Synthetic rules:** the 3-business-day cancellation window, the 2-hour change cutoff, `owner_required` and the denial reasons are Hollowell's own rules, modeled on common US practice for in-home sales; the reference pages don't state them.
  - **Open question: the "My Home" pages.** The reference site shows no public customer portal, so these pages have no original to capture. I plan to mark them N/A in the layout comparison and base them on the reference site's warranty-submission, registration and referral pages, as `docs/gui-standard.md` allows. I will follow the reviewer's decision.
- **License and external dependencies (required):**
  - **License:** code under the repository license. Synthetic data is released with the repo. Photographs keep their own licenses, credited in the source log and on the website.
  - **External services:** none at run time.
