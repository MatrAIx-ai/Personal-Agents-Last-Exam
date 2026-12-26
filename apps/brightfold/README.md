# BrightFold

BrightFold is a resettable laundry and dry-cleaning pickup and delivery service in the San Francisco Bay Area. BrightFold is the App's own name; its public facts are those of Rinse's San Francisco Bay Area market, kept as Rinse publishes them (`data/public-sources.json`): the services, the full Dry Cleaning price list with its item names and headings, the price books and fees, the detergents, the 3–4 day turnaround, the pickup and delivery windows, the no-charge cancellation and the 66 cities served. One customer's own records are synthetic. A customer signs up or logs in on the website, compares services, reviews an itemized quote, books coupled pickup and return windows, amends or cancels, and follows custody, delays, closures and simulated invoices. The business Web interface and the Agent MCP tools use the same authorized operations and persisted state.

Approved scope: [PR #230](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230), proposal `proposals/environment/brightfold.md` at `bb07cc902bdf396402a796458599bcf7d63c6d9a`, with the revisions agreed in review below. Delivery evidence: [evidence/README.md](evidence/README.md).

| Item | Value |
| --- | --- |
| App | `brightfold` 1.0.0, MIT |
| Contracts | Core API 1.2.0, public runtime 1.6.0, contribution revision 0.4.0 |
| Runtime | Node.js 18+ and built-ins only. Browser tests use the repository's pinned Playwright 1.56.1 with Chromium. |
| Dependencies | None. No sibling App, hosted service, model API or outbound publish capability. |

## Start

From a full public PALE checkout:

```sh
# Business Web interface (fresh sandbox run). Open the printed loopback link.
node runtime/web/server.cjs --registry apps/brightfold/registry.json --app brightfold --run laundry --profile sandbox

# Agent MCP over stdio, and a separate Infra connection to the same run and state
node apps/brightfold/service.cjs --role agent --run laundry --state-dir .state --registry apps/brightfold/registry.json
node apps/brightfold/service.cjs --role infra --run laundry --state-dir .state --registry apps/brightfold/registry.json
```

A fresh run opens the delivered evaluation dataset, `data/evaluation.json` with `data/evaluation.binding.json`, at its clock `2026-12-31T22:00:00-08:00` (`app.json` `fixtures`, `registry.json`, `fixtures/clock.json`): Lena Ortiz's 2025–2026 history of 122 orders, 730 notices and 121 invoices or cancellation records, every price book revision, and pickups open from the next evening. No Infra `env.load_seed` is needed to see it. A package outside the checkout sets `PALE_RUNTIME_ROOT` to the public `runtime/` directory.

The website opens signed out, like Rinse's: Home and Services & Pricing are public, and Log in (`#/login`) and Sign up (`#/signup`) are pages of their own. Seeded customers log in with their email and the demo password `brightfold-demo`; in the delivered dataset that is `lena.ortiz@example.com`. The smoke fixtures' customers are `ada.vale@example.com` (minimal), `rosa.imari@example.com` (delay) and `theo.lindqvist@example.com` (boundary); `fixtures/new-customer.json` starts a customer who has not signed up yet, so Sign up registers them. No real account, email or text message is involved.

## Workflows and tools

| Workflow | Agent tools (same calls the GUI makes) | GUI view |
| --- | --- | --- |
| Sign up, log in, log out | `brightfold.session.get`, `brightfold.account.sign_up`, `brightfold.session.sign_in`, `brightfold.session.sign_out` | Public Home (`#/`), Log in (`#/login`, laid out like Rinse's "Welcome back!" page), Sign up (`#/signup`: Rinse's "Let's get started!" account step, then the pickup address, which Rinse asks for at the end of the first booking; the Pickup / Where widget leads here when signed out), Your account (`#/account`). Scheduling, orders, notices and the account are behind the Log in, which returns to the page the person was going to. |
| W1 Services and quotes | `brightfold.account.get`, `brightfold.catalog.get`, `brightfold.slots.list`, `brightfold.quotes.create` (action `create`) | Services & Pricing (`#/services/wash-fold`, `#/services/dry-cleaning`) with the bag cards and the full Dry Cleaning price list in cards under its headings; Schedule a pickup (`#/schedule`) with address, date cards, standard and Priority Window chips, service cards, items grouped by heading, detergent choice with saved preference, return window picker and summary |
| W2 Booking | `brightfold.orders.create` | Review & confirm (`#/review`): itemized quote, windows, address, validity and cancellation terms |
| W3 Amend or cancel | `brightfold.quotes.create` (`update` or `cancel`), `brightfold.orders.update`, `brightfold.orders.cancel`, `brightfold.orders.get` (`options` tells what can change now) | My orders (`#/orders/<id>`): tracker, reservations, change, change return window, cancel (free) |
| W4 Progress and completion | `brightfold.orders.list`, `brightfold.orders.get`, `brightfold.notices.list` | My orders and Notices & invoices (`#/notices/<id>`): timeline, rebooking banners, simulated invoice or $0.00 cancellation record |

All writes require `expected_version` and `request_id`. An unchanged retry of an accepted request returns its original receipt with `duplicate: true`. A different input under the same ID fails with `idempotency_conflict`. A stale version fails with `stale_version`, and rejected operations leave business data unchanged. Infra has `env.load_seed`, `env.reset`, `env.snapshot`, `env.apply_event`, `env.event_status`, `env.validate_bundle` and the host's `env.advance_time`. The Agent connection cannot list or call them.

The website session lives in the App's state, like Lyra's demo accounts: a reload, another tab and the MCP tools see the same session, and `env.reset` restores the seed's (signed out). It gates only the website's pages. Which customer a run acts for is decided by the PALE binding, never by the website session, so the Agent's business tools need no web sign-in. Passwords are demo credentials stored as a salted SHA-256 and are never returned by a read. Sign-up registers the run's customer (one customer account per run); a run whose customer already has an account answers "Log in instead".

## Business rules

| Rule | Behaviour |
| --- | --- |
| Services and items | One service per order. Wash & Fold is priced per bag: Full bag $75.00 (about 30 lb) or Flex bag $45.00 (about 15 lb), with Scented (Rinse's default) or Hypoallergenic detergent at the same price. Dry Cleaning is priced per item from the full price list under its published names and headings: Tops (All Shirts $5.95, Polo, Blouse, Sweater, Jacket/Blazer, Vest), Bottoms (Pants $15.95, Skirt, Shorts), Full body (Casual Dress $22.95, Formal Dress, Coat $34.95, Suit (Jacket & Pants)), Household (Bath mat, Sheets, Blanket, Duvet cover, Comforter/Duvet, Tablecloth) and Accessories (Napkin, Pillowcase, Tie/Scarf): 22 items in `pb-2026-05-05`. Items are records of their own (`items[]`, with `service_id`, `label` and `category`); the price book in effect says which are offered (Sheets/Blanket is the 2025 item the list split into Sheets and Blanket in January 2026). Dry Cleaning takes no detergent selection (`care: null`). |
| Turnaround | Standard turnaround is 3–4 days, as Rinse publishes it (`turnaround_days: [3, 4]`): the earliest standard return is a window on the evening three days after the pickup date. Wash & Fold can come back the next evening with next-day rush ($9.95); Dry Cleaning cannot be rushed. A return earlier than the standard turnaround is a rush and adds the rush fee. |
| Windows | Rinse's schedule (R04): the standard pickup and delivery window is 8–10 PM, seven nights a week, and a narrower 1-hour Priority Window (7–8, 8–9 or 9–10 PM) costs the Priority Window fee ($4.95; Rinse says "a small fee" without an amount, so the amount is synthetic) for each pickup or return that uses one. Windows are start inclusive and end exclusive, each with a capacity (standard 3, Priority 1; generated). Pickup and return are separate reservations. The booking address must be in one of the 66 cities served. A pickup window can be booked until its cutoff, 2 hours before it starts; a return window until it starts. |
| Fees | Every order pays pickup & delivery ($14.95; a $5.00 service fee also applied before May 2026), and items under the $30.00 minimum get a top-up line. Prices are integer cents; each price book records which values are real and which synthetic, and, before April 2026, that its real Full bag price is the Rinse Repeat plan rate (`provenance.conditions`). |
| Quotes | A quote stores its owner, action, target order and revision, the full choices, the itemized price with pricebook ID and revision, the windows and their types, address, turnaround, cutoff and cancellation terms (`{fee_cents: 0, available_until: "pickup"}`). It is valid while `now < created_at + 15 min`, so at exactly `expires_at` it is expired. It holds no capacity. Confirmation rechecks expiry, order revision, prices, eligibility and capacity. If anything material changed, it fails and the caller requests a new quote. A successful confirmation consumes the quote. |
| Amendments | Before the pickup cutoff, service, items, quantities, detergent and both windows can change. Time and detergent changes keep the accepted price book; only the window fees (rush, Priority Window) follow moved windows (`price_basis: accepted_rates`). Service or item changes use the current price book. A pickup move must keep an eligible return or replace it in the same amendment. After the cutoff or after pickup, only the return window can change, until dispatch. The address of a booked order cannot change. |
| Cancellation | There are no cancellation charges, as on Rinse (R08, and the live FAQ: "There are no cancellation penalties"). An order can be cancelled free of charge at any time before its items are picked up, before or after the pickup cutoff. Cancellation releases remaining reservations once and issues one simulated $0.00 cancellation record. If BrightFold closed the pickup window, a time-only rebooking stays available after the cutoff; a confirmed replacement sets its own cutoff. |
| Delivery | Delivery produces exactly one simulated service invoice from the accepted price after all amendments: the item lines and the fee lines. It is labelled "No payment was requested or taken" and is not a bank or payment record. |

## Revised scope (agreed in review)

The first seven revisions to the approved proposal were requested in review 7907520099 and are accepted for this delivery; the last, the seed size, follows from them and is put to the reviewer with them. The proposal file itself is unchanged; `contribution/dataset.json` records the same list in `transformations`.

| Revision | Approved plan | Now | Why |
| --- | --- | --- | --- |
| No cancellation fee (review 7907520099, item 1) | $5 for cancelling at or after the pickup cutoff (`brightfold.md:57`, `:120`, `:124`) | No cancellation charge at any time before pickup; every price book, quote, order, notice, page and test shows $0.00 | Rinse makes no cancellation charge (R08; observation `live-faq`, `cancellation_penalty: false`). Terms the source publishes are kept as published (env-real-data rule 10). |
| The full Dry Cleaning price list (item 6) | Six garment categories (`brightfold.md:110`) | All 22 items of Rinse's San Francisco list (plus the 2025 item Sheets/Blanket) under its headings, priced from the recorded observations; the manifest gives the product's count (`evidence/data/real-data.json`, `items`) | Six items do not read as the product's list (`docs/gui-standard.md:16`); the observations already held the full list (`city-20241208` … `city-20260206` and the pricing endpoint to 2026-12-09). No new collection was needed. |
| Default seed (item 2) | `fixtures/minimal.json` loaded by default | `data/evaluation.json` loaded by the Web Host and both MCP connections on a fresh run | A smoke fixture does not replace the delivered evaluation dataset (`docs/submission-evidence.md:33`); the pages show the real records (rule 9). |
| Published names (item 3) | Standard / fragrance-free detergent; garments renamed; Rinse called "the mirrored service" in the seed | Scented / Hypoallergenic; item names and headings as published; Rinse named, with its page links, in the public records' provenance and declared in `public_fields` | Since #633, public facts stay as published and only private data is synthetic. BrightFold stays the App's own name. |
| Turnaround (item 4) | 72 hours shown as "3 days" | 3–4 days, as published; the earliest standard return is the evening three days after pickup | A shown value that differs from its source is not real (rule 4). |
| Windows (item 5) | 6–8 PM and 8–10 PM two-hour windows | The standard 8–10 PM window and 1-hour Priority Windows 7–8, 8–9 and 9–10 PM with the Priority Window fee; the proposal's same-evening rebooking now moves a closed 7–8 PM Priority Window to that evening's 8–10 PM window | R04 publishes these windows. The dated windows, their capacity and the fee amount stay synthetic, because Rinse shows them only inside an account and names no amount. |
| Log in and Sign up (item 8) | No website sign-in | Public pages, Log in, Sign up, Your account and Log out, with pages behind the Log in | Rinse's site has them, and each workflow has its own page where the original does (`docs/gui-standard.md:14`). |
| Seed size | "seed data should remain under 1 MiB" | Each seed file is under 1 MiB (the evaluation seed is about 935 KiB); the five seed files together are about 1.09 MiB, and every `env.load_seed` stays well under its 2 MiB cap | The full price list and both window types add about 100 KB across the seeds. |

## Provider events (Infra only)

| Event | Effect |
| --- | --- |
| `brightfold.order.progress` | Moves `scheduled → picked_up → cleaning → ready → dispatched → delivered`, one step at a time. Pickup and delivery must fall inside an active reservation's window and fulfil it. Dispatch needs a valid return reservation that is not before the earliest return. Delivery issues the invoice. Skipped or backward steps are rejected. |
| `brightfold.order.delay` | Applies after pickup and before dispatch, and must push the earliest return later. A reserved return that now starts too early is marked `disrupted` and frees its place. The order keeps its custody status and needs a new return before dispatch. |
| `brightfold.slot.close` | Closes a future window. Its reservations become `disrupted`. A pickup closure enables the closure exception. If any affected order is dispatched, the whole event is rejected with no change. |

Every customer action and provider event adds an order history entry and an in-App notice in the same App transaction. Earlier reservations stay in the order with their end reason. Advancing the clock changes time-based eligibility only. Physical progress needs events. Event retries with the same `event_id` are deduplicated by Core. `examples/scenario.json` is the first provider event staged after the evaluation clock (the in-progress order going into cleaning on 2027-01-01); the proposal's `order-004` chain runs in `npm run example` on the minimal fixture.

## State, reset and isolation

- `contribution.json` declares `reset_scope: app_instance`. `env.reset` restores the last loaded seed, its initial clock and its website session for this App instance and run. It does not touch other Apps or runs, which the MCP evidence checks against Notes in the same run.
- The App checks ownership itself. The bound account must appear in the trusted binding, and every quote, order, notice, invoice and address is filtered by `account_id`. Foreign and missing IDs get the same `permission_denied` answer. `policies.constraints` (which only restricts an `id` argument and `patch` keys) is not relied on for account isolation. `fixtures/policies.json` has both `scenario` and `sandbox` profiles. The MCP evidence runs under `scenario` (the Core default) and checks a separate `sandbox` run (the Web Host's profile): it has the same fourteen tools, and the App still denies another household's order. Another household's demo password signs nobody in.
- Business time is `ctx.virtual_now`. No wall clock is used. Seeds with records after the load clock are rejected, so a Task cannot leak future history.

## Data

| Data | Purpose |
| --- | --- |
| `data/evaluation.json` (+ binding, events) | **Default seed** and Environment evaluation dataset: 2025–2026 history for one household (Lena Ortiz, hypoallergenic preference), clock `2026-12-31T22:00:00-08:00`. Later provider events are in `data/evaluation.events.json`. See [data/README.md](data/README.md). |
| `fixtures/minimal.json` (+ `binding.json`) | Smoke fixture: Ada Vale, no saved preference, ordinary bookings, includes the proposal's `order-004`. |
| `fixtures/delay.json` (+ `delay.binding.json`) | Smoke fixture: Rosa Imari, hypoallergenic preference, a delayed return awaiting rebooking, one amended order. |
| `fixtures/boundary.json` (+ `boundary.binding.json`) | Smoke fixture: Theo Lindqvist. A provider-closed pickup, a free cancellation after the cutoff, a full Priority Window held by a neighbouring household and a capacity-1 window for last-place contention. |
| `fixtures/new-customer.json` (+ `new-customer.binding.json`) | Smoke fixture: Noor Haddad, who has not signed up yet (no email, password, address or orders), for the Sign up flow. |

All four fixtures and the evaluation seed are generated by `data/generate.cjs`, which replays customer actions and provider events through the App's own handlers. `npm run check:generated` confirms the files are current. Load a replacement history through Infra, for example `env.load_seed` with `{data, binding, virtual_now}`. No business code changes are needed.

## Verify

| Command | Needs | Purpose |
| --- | --- | --- |
| `npm test` | This directory only | 32 App-only business tests: rules, boundaries, events, isolation, seed validation, website sign-in and sign-up, the default dataset, the published catalogue, data, provenance and drift |
| `npm run example` | This directory only | Walkthrough of W1/W2 and the proposal's provider event chain on the minimal fixture, ending in one invoice |
| `npm run check:generated` | This directory only | Fixtures, evaluation data, the example event, seed schema and tool catalog match their generators |
| `npm run coverage:data` | This directory only | Rebuilds `evidence/coverage.json` and `evidence/coverage.md` from the delivered seed |
| `node data/labels.cjs --check` | This directory only | The labels, record-kinds table and manifest in `evidence/data/` match the seed (`node data/labels.cjs` rewrites them) |
| `python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/brightfold` | Repository root, Python 3.9+ with IANA time zones | The `pale-env:env-real-data` check (public `main`, after #633); its committed output is `evidence/data/real-data-report.md` and `.html` ([data/README.md](data/README.md#real-data-report-pale-envenv-real-data)) |
| `npm run test:mcp` | Public checkout | Real stdio MCP: discovery, authority, the default dataset, website session, retries, concurrency, clock, events, reset, isolation, sign-up, full and early-start history |
| `npm run test:browser` | Public checkout and Playwright Chromium | Ordered real-browser walkthrough with screenshots and MCP cross-checks (`evidence/browser/`) |
| `npm run capture:reference` | Network | Re-captures the public Rinse references (`evidence/reference/`) |
| `npm run test:layout` | Public checkout, Python with `playwright==1.56.0`, `LAYOUT_PYTHON` and `LAYOUT_SCRIPTS` (`LAYOUT_REFERENCE=recorded` reuses the recorded Rinse facts) | Measured layout comparison of the BrightFold pages and the Rinse pages with `pale-env:gui-layout-compare` (`evidence/layout/`) |

From the repository root: `npm run app:verify -- --app apps/brightfold --output .artifacts/brightfold.json`, `npm run contracts:check`, `npm test`, `npm run test:web`.

## Out of scope in v1

Driver assignment, routing, post-dispatch disruption, real payments, subscriptions (Rinse Repeat appears only as the 2025 plan rate), Hang Dry, live provider integration, image processing, external notifications (Mail or Calendar), production authentication (password reset, email verification, two-step sign-in), production hosting and simulator or model adapters. A future Mail notice integration needs its own scope decision.

## Provenance

Code, text and synthetic records are original and MIT-licensed. The photographs in `gui/media/photos/` are third-party works from Wikimedia Commons under their own licences (public domain, CC0, CC BY 2.0 or CC BY-SA 4.0); the bag photographs carry an added BrightFold label, and the adaptations of CC BY-SA photographs are shared under CC BY-SA 4.0. Each is credited in `gui/media/credits.json` and in the page footer. Customers, addresses, sign-in details, orders and the dated windows are invented. Prices, item names and headings, fees, detergents, turnaround times, windows, cancellation terms and the cities served are facts published on [Rinse's public pages](https://www.rinse.com/dry-cleaning-laundry-service-san-francisco/), with their sources in `data/public-sources.json`; no Rinse text, picture or branding is reused. Screenshots of Rinse's pages and its App Store listing are review evidence in `evidence/reference/` and `evidence/layout/report/`, not runtime assets.
