# Environment Track proposal

This proposal is submitted together with a complete v1 implementation in the same PR, under `apps/amtrak/`. All booking and payment is simulated inside the App; nothing connects to the real Amtrak.

## 1. App and domains

- **Authors / GitHub handles (required):** Minghao Guo (@MinghoKwok)
- **Reference app or website / URL (required):** Amtrak, https://www.amtrak.com
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

### Domain names

Primary domain Travel & commuting; no secondary domains.

## 2. What you plan to build

**✍️ Your answer (required):** A train booking environment that mimics amtrak.com closely enough for end-to-end personal-agent travel tasks. Workflows, all exposed as nine MCP tools:

- Search real trains with all fare classes and points prices (`amtrak.trains.search`) over a station and route catalog (`amtrak.catalog.get`).
- Book with simulated card, Guest Rewards points or eVoucher payment (`amtrak.bookings.create`). Children price at half fare, coupons are recorded, and card or eVoucher bookings earn 2 points per $1.
- Manage the trip afterwards: list and find reservations (`amtrak.bookings.list`, `amtrak.bookings.find`), preview a cancellation with the exact per-fare-rule refund (`amtrak.bookings.cancel_preview`), cancel with the preview guaranteed equal to the applied refund (`amtrak.bookings.cancel`), and change trains or fares under the same reservation number with the difference settled in the original payment method (`amtrak.bookings.change`).
- Account state (`amtrak.account.get`): points and eVoucher balances plus a ledger that records every movement (redemption, earning, refund, clawback, change settlement).

Value for personal-agent tasks: fare rules are the core difficulty, as on the real site. Refundable fares return to the original payment method, Coach fares refund only as eVoucher credit, non-refundable fares are forfeited, and points earned on a booking are clawed back on cancellation. An agent must read and compare these rules before acting on a user's behalf, and every outcome is checkable in App state.

## 3. Potential app connections

- **Internal personal apps (required):** None in v1. Future optional connection: a booking-confirmation message to Mail, following `docs/app-integrations.md` and the existing Mail receive contract in `examples/apps/mail/` (tools, receive declarations and Email payload schema). It is out of scope for this PR; no Mail capability is missing for it. Calendar currently has no messaging receiver, so no Calendar link is planned.
- **Other apps and websites (required):** None. The package runs standalone on the shared runtime.

### Integration details

- **Operations and access (required):** Agent access is the nine MCP tools listed above through `service.cjs --role agent` (inputs and outputs in `apps/amtrak/tools.json`). Infra uses the standard `env.*` lifecycle operations for seed load, reset and snapshot. No event-injection operations: the App accepts no incoming events in v1 (`event_types: []`, `applyEvent` rejects all). GUI is declared only (see Section 4).
- **State and lifecycle (required):** One Guest Rewards account per App instance, isolated by run. The initial state `fixtures/minimal.json` is one synthetic account (18,450 points, $0 eVoucher) with no bookings; task authors replace it through `env.load_seed`, and Agents cannot load history or reset. Seed, reset and snapshot are owned by Core. Writes use `expected_version` and `request_id` with the run's virtual clock (`ctx.virtual_now`); failed writes leave state unchanged.
- **Events and notifications (required):** None.
- **Shared data and dependencies (required):** No App dependencies (`dependencies: []`). People and account binding come from the package fixture `fixtures/binding.json`. Media is 8 bundled JPEG UI photos under `apps/amtrak/assets/`. The App package runs on its own with only the shared runtime; no package install, account or remote service is needed.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Delivered now: the v1 App (nine MCP tools, booking and ledger model, fare-rule refunds, change settlement) and the standalone React client carried under `apps/amtrak/gui/` as reference source, declared only. The GUI is not wired to the repository reviewer bridge, as `gui/README.md` discloses, and no interactive GUI verification is claimed. Remaining: re-point the client's data calls from its original action transport to the repository GUI bridge shape once maintainers confirm the expected transport, and update the two image imports that still name `.webp` files. | Delivered now: original and implemented screenshot pairs (home page; NYP to WAS results for Dec 23, 2026) in `apps/amtrak/evidence/layout/`, indexed in `apps/amtrak/evidence/README.md`. Layout similarity scores are intentionally left blank for now, as the evidence README states, and will be produced with the gui-layout-compare tooling later. Remaining: ordered GUI workflow sequences tied to MCP state, after the transport is confirmed. | v1 delivered in this PR. Remaining: 2 to 4 (estimate, depends on the transport decision). |
| Data and image collection | Delivered now: 862 real trains, New York Penn Station (NYP) to Washington Union Station (WAS), 20 dates in December 2026, crawled from the amtrak.com booking search on Dec 2, 2026 with published fares and sold-out status; 8 amtrak.com UI photos. Only these 862 real trains are in the App: no generated fill records and no reverse-direction (WAS to NYP) data. Remaining: more routes, directions and dates (298 real January 2027 records are already crawled but not loaded in v1). | Delivered now: provenance, counts and exclusions in `apps/amtrak/contribution/dataset.json`; search returns empty for anything outside the snapshot (no simulated inventory). Excluded and named: 689 generated fill records for 16 failed dates, the 298 January 2027 records, and Dec 3 reseller reference prices. | v1 delivered. Remaining: 3 to 5 (estimate) for route and date expansion. |
| Synthetic data and assets | Delivered now: synthetic seed only (one Guest Rewards account, 0 records). Window conflict, stated openly: `docs/submission-evidence.md` asks for data covering 2025-01-01 to 2026-12-31, and this App does not meet that window. Its actual window is 20 December 2026 travel dates (Dec 2 to Dec 29, 2026), all 862 trains real, 0 generated. The data are forward-looking snapshots: at a maintainer's request, travel dates from December 2026 to March 2027 are being crawled instead of historical data. Remaining, only if maintainers require the guideline window (open question 2): synthesize earlier periods, labeled as synthetic and anchored in the real snapshot, per the contribution guide. | Remaining, in that case: monthly coverage report with real versus synthetic partitions and generation method; consistency checks against the real fare structure. Small smoke fixtures stay separate from the delivery dataset. | Remaining: 3 to 6 (estimate). |
| App integrations | Delivered now: none; no connection is claimed. Future optional link: booking confirmation to Mail through its existing receive contract. | Remaining, only if the Mail link is added: a real-dependency demonstration against Mail with send, delivery and business confirmation, plus rejection and retry outcomes. | N/A for v1 (no connection). Future Mail link: 2 to 3 (estimate). |
| Validation and reset | Delivered now: local business tests, runnable example, public-runtime verification and repository checks. Remaining: rerun after each data or GUI change and add date-coverage counts once the dataset is extended. | Delivered now, Node v22.23.5: `npm run app:verify -- --app apps/amtrak` passed 33/33 checks; `node --test apps/amtrak/tests/business.test.cjs` 9/9; `node apps/amtrak/examples/run.cjs` passes (preview equals applied refund); repository `npm test` 22/22 stages. Evidence index: `apps/amtrak/evidence/README.md`. | v1 delivered. Remaining: 1 to 2 (estimate). |

- **Milestones, owners and dependencies (required):** Owner for all workstreams: Minghao Guo (@MinghoKwok). Order: (1) design review of this proposal with the v1 implementation already in the PR; (2) after plan approval, resolve the GUI transport question and add GUI workflow sequences; (3) extend the dataset and add the coverage report; (4) produce layout similarity scores and refresh the evidence index. The v1 implementation is already in this PR. Calendar duration for steps 2 to 4 is TBD: it will be set in this PR once maintainers answer the two open questions below, since both change the scope of that work. Dependencies: maintainer confirmation of the GUI transport and of the data-coverage approach. Related PRs: sibling Travel & commuting proposals for Delta, Hertz and Expedia, submitted at the same time; links will be added to this PR once they are open.
- **Resources and total effort (required):** Remaining effort about 9 to 17 person-days (estimate), plus 2 to 3 if the Mail link is added. No paid data sources or hosted services. Storage: the App package is about 6.6 MB including evidence screenshots; bundled assets stay within the local 1 MiB profile (674,975 decoded bytes). Compute: Node.js 18 or newer, local only.
- **Scope boundary and open questions (required):** Excluded: real bookings, payments or tickets; generated inventory for unsearched dates; multiple accounts per instance; incoming events. Deferred: data expansion, GUI transport wiring, Mail link. Open questions, settled by maintainer reply in this PR: (1) the GUI transport expected for a carried-over standalone client (bridge-shaped renderer or re-pointed React build); (2) whether a single real snapshot is acceptable for v1 in place of the 2025-01-01 to 2026-12-31 guideline window, or whether earlier periods should be synthesized per the data-coverage fallback in the contribution guide.
- **License and external dependencies (required):** Code is MIT (`apps/amtrak/LICENSE`). Data and media terms are in `contribution/dataset.json`: fares, train data and the 8 UI photos (downscaled renditions, max width 1024 px, JPEG quality 72) were collected from the public amtrak.com website and are reproduced for academic research use; Amtrak names are trademarks of the National Railroad Passenger Corporation. Everything is redistributed in the package; nothing is hosted. No external service is needed at run time.
