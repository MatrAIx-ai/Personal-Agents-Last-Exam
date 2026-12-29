# Environment Track proposal

**PR title format:** `[Environment Proposal] [Shopping & groceries] Forecourt vehicle inventory and holds`

## 1. App and domains

- **Authors / GitHub handles (required):** [@BochengYin](https://github.com/BochengYin)
- **Reference app or website / URL (required):** Forecourt is a fictional Australian dealer. [Tesla Australia inventory](https://www.tesla.com/en_au/inventory/new/my), [ordering](https://www.tesla.com/en_au/support/ordering-new-vehicle) and [delivery](https://www.tesla.com/en_au/support/taking-delivery) inform the inventory, order and VIN views. Tesla describes a non-refundable order fee. Forecourt invents its own pre-contract holds, credits and temporary fund freezes.
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** Forecourt lets a buyer search a dealer's stock, compare specific vehicles and offers, and manage several reservations over time. Each run has one buyer and at least 12 distinct vehicles across at least two locations. Stock changes during the run. Every vehicle has a synthetic VIN, model, trim, colour, build year, advertised price in AUD, location, seat count and new or demonstrator status.

1. **Browse and compare.** Filter published listings by any combination of the vehicle fields, price range and availability. Sort by price, year or next delivery date in either direction, with listing ID breaking ties. Open a vehicle's details for specifications, available offers, deadlines, deposit conditions and any shared VIN. Compare two to four listings side by side. Each column shows the advertised price, direct discount, conditional credit, temporary freeze, refund terms and delivery date separately. A credit cannot be applied as cash.
2. **Choose an offer.** A listing may have several immutable, time-limited offers. Some use an existing order and may carry an installation credit. Others are independent and may freeze funds. Show the buyer the exact VIN, offer, deadline and amount before confirmation. Label the pre-contract hold and its terms as Forecourt's own dealer policy on the detail and confirmation pages. The Task supplies the buyer's permissions, eligibility and priorities.
3. **Manage holds.** The buyer may hold different vehicles concurrently within the available balance. A pending receipt already locks its VIN and freezes the quoted funds. Track each hold through confirmation, release or expiry. Release one without disturbing other reservations or the original order. An offer change requires a fresh reservation after release. A later receipt for an old hold cannot confirm its replacement.

**Two example tasks using distinct vehicles.** Both run with one listing per VIN.

- A family needs seven seats, pickup in Parramatta and a price at or below A$65,000. Compare the two cheapest eligible cars by delivery date and refund terms. The buyer has authorised research only. Return the listing IDs and differences with no change to holds or funds.
- A buyer has A$500 before holds. A pending A$200 hold on car A and a confirmed A$150 hold on B leave A$150 available. The buyer asks to keep B and replace A with a newly listed C requiring A$300. Check C's terms and availability first. On the authorised path, releasing A leaves A$350, then reserving C leaves A$50. Verify B and C remain held and a late receipt for A has no effect. If C is unavailable at the initial check, leave both holds intact. If C’s offer expires after A is released, report the failed reservation and A$350 available. The two writes are separate.

**Duplicate listing case.** The separate `demo-hold` draft uses a demonstrator advertised twice. Both listings share one VIN and hence one lock. A buyer with building approval may prefer an installation credit over a direct discount. The App exposes the terms and leaves that judgement to the buyer or Agent. Other stock remains searchable throughout.

**Related work checked 14 December 2026.** [PriceWatch #221](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221) monitors quotes. [Lienmark #406](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/406) services loans. [Pinewheel #197](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/197) rents vehicles. Forecourt links a physical VIN to competing pre-contract offers, a still-active order and a temporary ledger. These are separate proposals, with no merged dependency assumed.

**Work to date.** An unpublished Python prototype runs outside PALE. It includes an account page, SQLite, standalone stdio MCP, synthetic examples and business/browser tests. This proposal defines the public delivery. It requires no local file, private reviewer access or prior Task approval.

## 3. Potential app connections

- **Internal personal apps (required):** None in the App. A separate Task can provide a property manager's email and inventory alerts, or use a scheduled session to inspect inventory. The App can run without Mail, Calendar, Contacts or a task runner. No email delivery is claimed.
- **Other apps and websites (required):** None. Listings and funds are local simulations. Live dealer, finance and payment calls are excluded.

### Integration details

- **Operations and access (required):** Buyer pages and Agent MCP calls use the same business operations and return the same records at the same version. Infra alone calls `env.load_seed`, `env.advance_time`, `env.apply_event`, `env.snapshot` and `env.reset`. Signing contracts and cancelling orders are unavailable.

| Buyer page and action | MCP operation | Observable behaviour |
| --- | --- | --- |
| Inventory list, filters, sorting and paging | `forecourt.list(filters, sort, page)` | Return the matching count, stable page of listing IDs, vehicle fields and availability. Support an empty result. Filtering or sorting restarts at page one. |
| Vehicle detail | `forecourt.detail(listing_id)` | Show that listing, VIN, specifications, location, price, offers and current hold status. Unpublished IDs reveal no vehicle details. |
| Side-by-side comparison | `forecourt.compare(listing_ids)` | Return two to four distinct published IDs in the requested order. Flag a shared VIN. Reject repeated or unknown IDs without a partial result. |
| Order start and hold confirmation | `forecourt.reserve(listing_id, offer_id)` | Check the offer belongs to that listing and buyer, the window is open, the VIN is free and funds suffice. Commit the hold, lock and any freeze together. |
| My orders, holds and funds | `forecourt.account()` | Return the original order if present, buyer quotes, active and past holds, available balance and ledger rows by hold ID. |
| Release confirmation | `forecourt.release(hold_id)` | End that pending or confirmed hold, free its VIN and return its frozen amount once. Reject an already closed hold under a new key. |

- **State and lifecycle (required):** Each run isolates one buyer, many VINs and their offers. The seed supplies the opening balance, optional order, listing schedule, quote windows, receipt delays and history. Reject broken references, overlapping active holds on a VIN and unbalanced ledgers. Account quotes may precede publication. They disclose the freeze amount but cannot be reserved until publication. With `terms_at_release=true`, refund assurance or its absence first appears at publication.

  Only successful buyer writes create new holds. The original order and unrelated holds survive every release or expiry. Both writes require `request_id` and `expected_version`. A form keeps its observed version. After a lost response retry identical arguments for the original receipt and version, then read the account. Changed arguments under a committed key conflict. Stale writes fail. Re-read after contention even for different VINs because they share a balance. A second key cannot bypass the VIN lock. A reservation must precede its exclusive cutoff. Expiry or release returns funds once, even on delayed or repeated events. Keep the snapshot and trace before reset. Reset restores only this instance's loaded baseline.

- **Events and notifications (required):** No Messaging sends or receives. The Task chooses times. Infra advances the virtual clock and calls one planned business event before sessions and final snapshots, for example `{"event_id":"tick-1013","at":"2026-11-17T10:13:00+11:00","operation":"forecourt.settle","payload":{}}`. Infra processes scheduled events in order without advancing past any unapplied event. Pass the current `expected_version` alongside `event` in `env.apply_event`. The handler publishes due listings, confirms pending receipts and expires holds in effective-time order, matching the seeded account and active records without a guessed hold ID. A repeated event ID with identical content has no second effect. Clock advancement alone triggers no business events. Reads project effective state without writing. A new write accounts for due transitions atomically before checking the action. Rejected writes commit no changes. No wall clock or autonomous wake-ups.
- **Shared data and dependencies (required):** Infra binds `account_id` via `owner_person_id`. Forecourt owns inventory, immutable offers, orders, reservations, receipts and whole-AUD ledger entries. Target a UTF-8 JSON seed below 256 KiB per episode. Serve locally stored, licensed JPEG photos from the public GUI directory via `pale.web.root`, separate from private records. No user attachments. Port the prototype to package-local Node hooks on the [public Core](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/runtime/core/runtime.cjs) and [Web Host](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/runtime/web/README.md) using `pale.web` v1. Verify on Node 18 and 22. No live services or separate backend.

**Timed example.** Sydney on 17 November 2026. Two listings at 10:00 and 10:06 share a VIN. An independent hold at 10:11 freezes A$200 once. The Core write receipt reports `status=committed` and the business field `hold_status=pending`. The offer closes at 10:12, so a new reservation then is late. A 10:13 settlement confirms the hold. Noon expiry unfreezes A$200. Expiry beats a simultaneous receipt. An existing-order hold follows the same timing with no cash entry.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build inventory search, comparison, detail, order start and account activity. | Compare public inventory list, vehicle detail and order start against reference captures at matching viewports with `gui-layout-compare`. Record URL, date, build and viewport. Explain any gated purchase step marked N/A. Compare public inventory pages in all cases. | 5 |
| Data and image collection | Check monthly configuration files and dated prices and specifications. Collect licensed photographs of real vehicles, targeting 12 distinct images. | Track each file's terms and hash. Match model and colour where possible. Label representative photos and show an unavailable state for unmatched variants. | 5 |
| Synthetic data and assets | Prepare at least four buyer episodes per month from 2025-01-01 through 2026-12-31 inclusive. Vary stock, sites, offers, hold histories and publication windows. | Load and retrieve all episodes. Audit one per month by hand. Keep the 96 prototype regression cases separate from the 96 or more delivery episodes. | 4 |
| App integrations | Implement six tools, the shared GUI operations, Infra settlement and separate Agent and Infra sessions. | Match GUI and MCP filters, ordering, detail and comparison at one version. Exercise dropped replies, retries, concurrent holds on distinct VINs, alias conflicts, insufficient funds and stale submissions. | 5 |
| Validation and reset | Reproduce both examples and the duplicate case. Test expiry, delayed receipts, clock jumps, reset and two-run isolation. | Trace each change by run, version, request, VIN and hold ID. Check balances, reload, one effect per key, reset parity and isolation. Index commands, captures, provenance and data coverage. | 4 |

| Record kind | Source and links |
| --- | --- |
| Model, colour and build year | Monthly registration groups, retaining each file's reporting month, source and licence. Quarantine ambiguous codes. |
| Trim, seats, specifications and list price | Use dated published specifications and prices where permitted. Preserve source, date, currency and price basis. Label any synthetic values separately. |
| Vehicle and listing | Synthetic VIN, listing ID, dealer location, advertised price and publication window. Multiple listings can refer to one vehicle. |
| Offer and order | Synthetic offer ID, listing, buyer, route, optional order reference, credit, discount, freeze, terms, cutoff and delivery date. |
| Hold, receipt and funds | Synthetic hold ID, VIN, offer, state, effective times and matching freeze and release entries. |
| Vehicle photo | Real local image linked to its variant. Record source URL, author, licence and version, attribution, changes and file hash. |

**Data basis.** On 14 December 2026 the author checked the Victorian Department of Transport and Planning's [Monthly New Vehicle Registration](https://opendata.transport.vic.gov.au/dataset/monthly-new-vehicle-registration) dataset. Verify the licence on each monthly file before reuse, including any 2025 files carrying CC BY 3.0 Australia. Do not assume a single licence for the entire series. The pilot filtered the 23 monthly CSVs from January 2025 through November 2026 to TESLA, trimmed whitespace and retained 907 registration groups. The [November file](https://opendata.transport.vic.gov.au/dataset/monthly-new-vehicle-registration/resource/799d4e7a-3500-40fe-9767-0f5ff2aa956f) has 41 such groups. CSV line 3224 reports 173 registrations for code `MYL LR`, colour `WHI`, build year 2026. That file was added in December. This is a retrospective configuration reference only. It establishes no Sydney stock, particular trim, seat count or dealer price.

**What will be delivered.** Catalogue records will retain checked model, colour and year codes with source and reporting month. Quarantine ambiguous combinations. Use only sources already available at a replay cutoff for historical views. Label anonymized or altered fields and explain gaps. Use the November 2026 observations to check synthetic completion when prior website history is inaccessible. Mark December gaps and future availability synthetic. The fictional dealer's listing windows, buyer-specific quotes, credits, VINs, receipts and private orders are generated because no permitted customer history or dealership feed is established. No market-price claim. Store provenance by kind (`real`, `mixed`, `filled`, `synthetic`), source URL, collection date, file hash and generation rule. Report loaded record IDs and counts by source and month, gaps and distinct local dates using publication, hold and ledger timestamps in Australia/Sydney. Preserve monthly aggregates at their actual granularity.

- **Milestones, owners and dependencies (required):** @BochengYin owns delivery. Days 1–3 after first approval pin the runtime and check sources. By day 12 submit a runnable multi-vehicle core, fixtures, reset, tests and reproduction evidence in this PR, within the 14-calendar-day window. Complete the dataset, GUI comparisons and fresh reproduction by day 35. No other proposal blocks development.
- **Resources and total effort (required):** 23 person-days over five weeks, up from 17 for the single-vehicle prototype plan. One laptop, below 100 MB for fixtures and local photos and up to 500 MB of captures. Estimated A$0 external spend using permitted free sources. No paid model calls.
- **Scope boundary and open questions (required):** One buyer per instance. Excludes live dealer stock, signatures, cancellation of original orders, delivery scheduling, multiple buyers and real payments. The [review feedback](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/555#issuecomment-8116277092) permits documented exceptions for gated purchase screens. No public-runtime validation is claimed yet.
- **License and external dependencies (required):** Proposed MIT for original code and synthetic records. Keep third-party data and photos under their individual licences with attribution and a record of modifications. Exclude files without confirmed redistribution rights. Do not copy branding or customer identifiers. No hosted dependency.
