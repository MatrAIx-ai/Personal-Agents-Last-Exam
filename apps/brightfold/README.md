# BrightFold

BrightFold is a resettable laundry and dry-cleaning pickup and delivery service in the San Francisco Bay Area. It has an original brand; its services, price books, fees, turnaround times and service areas are built on the real public prices of Rinse's Bay Area market (`data/public-sources.json`), and one customer's own records are synthetic. One customer account per run can compare services, review an itemized quote, book coupled pickup and return windows, amend or cancel, and follow custody, delays, closures and simulated invoices. The business Web interface and the Agent MCP tools use the same authorized operations and persisted state.

Approved scope: [PR #230](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230), proposal `proposals/environment/brightfold.md` at `bb07cc902bdf396402a796458599bcf7d63c6d9a`. Delivery evidence: [evidence/README.md](evidence/README.md).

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

A package outside the checkout sets `PALE_RUNTIME_ROOT` to the public `runtime/` directory. The registry starts the run at `2026-11-25T10:00:00-08:00` with `fixtures/minimal.json`.

## Workflows and tools

| Workflow | Agent tools (same calls the GUI makes) | GUI view |
| --- | --- | --- |
| W1 Services and quotes | `brightfold.account.get`, `brightfold.catalog.get`, `brightfold.slots.list`, `brightfold.quotes.create` (action `create`) | Home (`#/`) with the Pickup / Where entry; Services & Pricing (`#/services/wash-fold`, `#/services/dry-cleaning`) with per-bag and per-garment price cards; Schedule a pickup (`#/schedule`) with address, date cards and window chips, service cards, garment steppers, detergent choice with saved preference, return window picker and summary |
| W2 Booking | `brightfold.orders.create` | Review & confirm (`#/review`): itemized quote, windows, address, validity and cancellation terms |
| W3 Amend or cancel | `brightfold.quotes.create` (`update` or `cancel`), `brightfold.orders.update`, `brightfold.orders.cancel`, `brightfold.orders.get` (`options` tells what can change now) | My orders (`#/orders/<id>`): tracker, reservations, change, change return window, cancel with fee preview |
| W4 Progress and completion | `brightfold.orders.list`, `brightfold.orders.get`, `brightfold.notices.list` | My orders and Notices & invoices (`#/notices/<id>`): timeline, rebooking banners, simulated invoice or fee record |

All writes require `expected_version` and `request_id`. An unchanged retry of an accepted request returns its original receipt with `duplicate: true`. A different input under the same ID fails with `idempotency_conflict`. A stale version fails with `stale_version`, and rejected operations leave business data unchanged. Infra has `env.load_seed`, `env.reset`, `env.snapshot`, `env.apply_event`, `env.event_status`, `env.validate_bundle` and the host's `env.advance_time`. The Agent connection cannot list or call them.

## Business rules (approved v1 values)

| Rule | Behaviour |
| --- | --- |
| Services | One service per order. Wash & Fold is priced per bag: Full bag $75.00 (about 30 lb) or Flex bag $45.00 (about 15 lb), with standard or fragrance-free detergent at the same price. Dry Cleaning is priced per garment (shirt $5.95, trousers $15.95, jacket $16.95, dress $22.95, skirt $11.95, coat $34.95 in `pb-2026-05-05`) and takes no detergent selection (`care: null`). The standard turnaround is 72 hours (3 days); Wash & Fold can come back the next day with next-day rush ($9.95); Dry Cleaning cannot be rushed. Every order pays pickup & delivery ($14.95; a $5.00 service fee also applied before May 2026), and items under the $30.00 minimum get a top-up line. Prices are integer cents; each price book records which values are real and which synthetic, and, before April 2026, that its real Full bag price is the Rinse Repeat plan rate (`provenance.conditions`). |
| Windows | Two-hour windows, 6–8 PM and 8–10 PM, start inclusive and end exclusive, each with a capacity. Rinse publishes one window, 8–10 PM seven days a week; the 6–8 PM window is the approved proposal's, so the window schedule is synthetic ([data/README.md](data/README.md#windows)). Pickup and return are separate reservations. The earliest return is the pickup window end plus the turnaround (24 hours with rush for Wash & Fold, otherwise 72 hours), or a later provider estimate. A return earlier than 72 hours after pickup is a rush and adds the rush fee. The booking address must be in one of the 66 cities served. A pickup window can be booked until its cutoff. A return window can be booked until it starts. |
| Quotes | A quote stores its owner, action, target order and revision, the full choices, the itemized price with pricebook ID and revision, the windows, address, turnaround, cutoff and cancellation terms. It is valid while `now < created_at + 15 min`, so at exactly `expires_at` it is expired. It holds no capacity. Confirmation rechecks expiry, order revision, prices, eligibility and capacity. If anything material changed, it fails and the caller requests a new quote. A successful confirmation consumes the quote. |
| Amendments | Before the pickup cutoff, service, items, quantities, care and both windows can change. Time and care changes keep the accepted price book; only the rush fee follows a moved return window (`price_basis: accepted_rates`). Service or item changes use the current pricebook. A pickup move must keep an eligible return or replace it in the same amendment. After the cutoff or after pickup, only the return window can change, until dispatch. The address of a booked order cannot change. |
| Cancellation | Only before pickup. The ordinary cutoff is 2 hours before the pickup window starts: $0 before it and $5.00 at or after it. If BrightFold closed the pickup window, cancellation is free and a time-only rebooking stays available after the cutoff. A confirmed replacement sets its own cutoff. Cancellation releases remaining reservations once and issues one simulated fee record. |
| Delivery | Delivery produces exactly one simulated service invoice from the accepted price after all amendments: the item lines and the fee lines. It is labelled "No payment was requested or taken" and is not a bank or payment record. |

## Provider events (Infra only)

| Event | Effect |
| --- | --- |
| `brightfold.order.progress` | Moves `scheduled → picked_up → cleaning → ready → dispatched → delivered`, one step at a time. Pickup and delivery must fall inside an active reservation's window and fulfil it. Dispatch needs a valid return reservation that is not before the earliest return. Delivery issues the invoice. Skipped or backward steps are rejected. |
| `brightfold.order.delay` | Applies after pickup and before dispatch, and must push the earliest return later. A reserved return that now starts too early is marked `disrupted` and frees its place. The order keeps its custody status and needs a new return before dispatch. |
| `brightfold.slot.close` | Closes a future window. Its reservations become `disrupted`. A pickup closure enables the closure exception. If any affected order is dispatched, the whole event is rejected with no change. |

Every customer action and provider event adds an order history entry and an in-App notice in the same App transaction. Earlier reservations stay in the order with their end reason. Advancing the clock changes time-based eligibility and fees only. Physical progress needs events. Event retries with the same `event_id` are deduplicated by Core.

## State, reset and isolation

- `contribution.json` declares `reset_scope: app_instance`. `env.reset` restores the last loaded seed and its initial clock for this App instance and run. It does not touch other Apps or runs, which the MCP evidence checks against Notes in the same run.
- The App checks ownership itself. The bound account must appear in the trusted binding, and every quote, order, notice, invoice and address is filtered by `account_id`. Foreign and missing IDs get the same `permission_denied` answer. `policies.constraints` (which only restricts an `id` argument and `patch` keys) is not relied on for account isolation. `fixtures/policies.json` has both `scenario` and `sandbox` profiles. The MCP evidence runs under `scenario` (the Core default) and checks a separate `sandbox` run (the Web Host's profile): it has the same ten tools, and the App still denies another household's order.
- Business time is `ctx.virtual_now`. No wall clock is used. Seeds with records after the load clock are rejected, so a Task cannot leak future history.

## Data

| Data | Purpose |
| --- | --- |
| `fixtures/minimal.json` (+ `binding.json`) | Default smoke seed. Ada Vale, no saved preference, ordinary bookings, includes the proposal's `order-004`. |
| `fixtures/delay.json` (+ `delay.binding.json`) | Rosa Imari, fragrance-free preference, a delayed return awaiting rebooking, one amended order. |
| `fixtures/boundary.json` (+ `boundary.binding.json`) | Theo Lindqvist. A provider-closed pickup, a late $5 cancellation, a full window held by a neighbouring household and a capacity-1 window for last-place contention. |
| `data/evaluation.json` (+ binding, events) | 2025–2026 evaluation history for one household. Loads with its own clock `2026-12-31T22:00:00-08:00`. Later provider events are in `data/evaluation.events.json`. See [data/README.md](data/README.md). |

All three fixtures and the evaluation seed are generated by `data/generate.cjs`, which replays customer actions and provider events through the App's own handlers. `npm run check:generated` confirms the files are current. Load a replacement history through Infra, for example `env.load_seed` with `{data, binding, virtual_now}`. No business code changes are needed.

## Verify

| Command | Needs | Purpose |
| --- | --- | --- |
| `npm test` | This directory only | 28 App-only business tests: rules, boundaries, events, isolation, seed validation, data, provenance and drift |
| `npm run example` | This directory only | Walkthrough of W1/W2 and the proposal's provider event chain, ending in one invoice |
| `npm run check:generated` | This directory only | Fixtures, evaluation data, seed schema and tool catalog match their generators |
| `npm run coverage:data` | This directory only | Rebuilds `evidence/coverage.json` and `evidence/coverage.md` from the delivered seed |
| `node data/labels.cjs --check` | This directory only | The labels, record-kinds table and manifest in `evidence/data/` match the seed (`node data/labels.cjs` rewrites them) |
| `python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/brightfold` | Repository root, Python 3.9+ with IANA time zones | The `pale-env:env-real-data` check; its committed output is `evidence/data/real-data-report.md` and `.html` ([data/README.md](data/README.md#real-data-report-pale-envenv-real-data)) |
| `npm run test:mcp` | Public checkout | Real stdio MCP: discovery, authority, retries, concurrency, clock, events, reset, isolation, full and early-start history |
| `npm run test:browser` | Public checkout and Playwright Chromium | Ordered real-browser walkthrough with screenshots and MCP cross-checks (`evidence/browser/`) |
| `npm run capture:reference` | Network | Re-captures the public Rinse references (`evidence/reference/`) |
| `npm run test:layout` | Public checkout, network, Python with `playwright==1.56.0`, `LAYOUT_PYTHON` and `LAYOUT_SCRIPTS` | Measured layout comparison of the BrightFold pages and the live Rinse pages with `pale-env:gui-layout-compare` (`evidence/layout/`) |

From the repository root: `npm run app:verify -- --app apps/brightfold --output .artifacts/brightfold.json`, `npm run contracts:check`, `npm test`, `npm run test:web`.

## Out of scope in v1

Driver assignment, routing, post-dispatch disruption, real payments, subscriptions, live provider integration, image processing, external notifications (Mail or Calendar), production hosting and simulator or model adapters. A future Mail notice integration needs its own scope decision.

## Provenance

Code, text and synthetic records are original and MIT-licensed. The photographs in `gui/media/photos/` are third-party works from Wikimedia Commons under their own licences (CC0, CC BY 2.0 or CC BY-SA 4.0); the bag photographs carry an added BrightFold label, and the adaptations of the CC BY-SA photograph are shared under CC BY-SA 4.0. Each is credited in `gui/media/credits.json` and in the page footer. Customers, addresses, orders and the late cancellation rule are invented. Prices, fees, turnaround times and the cities served are facts published on [Rinse's public pages](https://www.rinse.com/dry-cleaning-laundry-service-san-francisco/), with their sources in `data/public-sources.json`; no Rinse text, picture or branding is reused. Screenshots of Rinse's pages and its App Store listing are review evidence in `evidence/reference/` and `evidence/layout/report/`, not runtime assets.
