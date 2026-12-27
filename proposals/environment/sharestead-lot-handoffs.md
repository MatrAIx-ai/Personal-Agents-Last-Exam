# Environment Track proposal

Sharestead follows the [Food & dining review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/397#pullrequestreview-6214338995). Open Food Network (OFN) is the sole interface reference. Section 4 identifies the paired pages, the extensions and how each will be checked.

## 1. App and domains

- **Authors / GitHub handles (required):** Yuan Gao / @XuanmiaoG; prepared with Codex assistance.
- **Reference app or website / URL (required):** Open Food Network UK — https://openfoodnetwork.org.uk/shops
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** Social & communities

## 2. What you plan to build

**✍️ Your answer (required):** A reusable service for allocating shared harvest lots, authorizing preparation, and following each portion through household delivery, recipient intake, or seed-library return. An agent must distinguish ownership, food versus seed units, storage capacity, current recipient terms, and actual custody. A reservation or a driver's completed route must never manufacture a recipient's intake receipt.

The web interface and MCP tools share the same Core state. A cooperative member can allocate only stock they control. A separate cooperative operator can publish a pickup notice. The launch binding controls those permissions. Every page uses OFN navigation, headers, list and form patterns, including pages for the additional business states. Product listings use distinct photographs and accessible descriptions.

### Reusable business workflows

1. **Inspect and allocate lots.** Query lots by owner, stage, location, date, and availability. Lots have stable IDs, declared source and variety, inspection records, and typed integer quantities. Meal portions and seed pouches cannot be interchanged. Converting raw produce to prepared portions requires an explicit provider transformation record, not a name-based inference. Co-owners' read visibility does not grant mutation rights.
2. **Reserve capacity and reconfirm acceptance.** Allocate household storage and recipient capacity against current versions. A storage reduction marks affected reservations as needing reconciliation; it does not silently choose replacement food. Recipient terms identify accepted preparation formats, quantities, and windows. A terms revision makes affected acceptance stale until explicitly reconfirmed. An alternate recipient uses the same contracts.
3. **Authorize fixed-price preparation.** Review the provider's offer with input and output units, price in cents, revision and expiry. Approve or cancel before processing. A changed offer requires fresh authorization. Expired terms fail without charging. On completion the provider records measured output and waste against the authorized inputs. The Task supplies the user's budget and preferences.

4. **Book and complete separate handoffs.** Create a route with individually identified destinations. Booking, pickup, driver completion, household receipt, recipient intake, and seed accession are distinct states. Partial intake consumes only the accepted quantity; refusal leaves explicit custody/residual quantities requiring a return or new allocation. A missing receipt remains missing. Seed returns preserve accession ID, source, variety, year, and typed quantity independently of food donations.
5. **Cancel, reopen and read charges.** Cancellation releases unconsumed holds. Preserve custody and payments for work performed. Reopening creates a linked new order after fresh stock and capacity checks. The original stays cancelled. Read each charge by service and receipt ID. Duplicate events cannot bill twice. Refund and correction accounting is deferred.
6. **Publish an optional pickup notice.** An authorized operator writes a pickup note in Shop Preferences. The local Notices tab displays the saved text and disappears after removal. An edit against an old revision returns `stale_version`, leaves the published text intact and prompts a reload before retry. A member without publication authority receives a denial. The Task evaluates privacy choices in the submitted text.

This supports shared-garden commitments, household surplus donations, and pantry pickup redistribution. Task authors supply personalities, histories, constraints, event timing, and grading. The App contains no fixed persona, correct allocation, Task budget, preferred ingredient, or success rubric.

### Reference and placement

OFN documents [product units and photos](https://guide.openfoodnetwork.org/basic-features/products-1/products), [order editing, payments and shipment](https://guide.openfoodnetwork.org/basic-features/orders/view-orders), and a [Shopfront Message and Notices tab](https://guide.openfoodnetwork.org/basic-features/enterprise-profile/enterprise-settings). Checkout and an operator's shipment mark cannot establish recipient intake. The [legacy Inventory tool](https://guide.openfoodnetwork.org/basic-features/products-1/inventory-tool) is retired. The [public packing discussion](https://community.openfoodnetwork.org/t/digital-packing-warehouse-interface-scoping-feedback-wanted/3970) describes proposed features. Neither supplies a screen for household storage capacity.

Background research only includes [Olio Baskets](https://help.olioapp.com/en/articles/12399826-what-are-baskets-and-how-do-i-use-them), [Food Rescue US](https://support.foodrescue.us/hc/en-us/articles/7683827276563-FAQ), [multi-stop rescues](https://foodrescuehero.org/introducing-multi-stop-rescues/), [donation confirmation](https://foodrescuehero.org/2024-a-year-of-food-rescue-hero-platform-updates/) and [The Plot](https://slcpl.libnet.info/theplot). These inform quantity and custody cases only. No pages from these sources enter the layout comparison.

The [domain owner](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/276#issuecomment-7429111715) confirmed the shared-lot and intake workflows need a separate Environment. #358 handles CSA subscriptions and #196 covers meal planning. [Harvest #276 has permission](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/276#issuecomment-7532182137) to use a bounded service during development. After merge, migration will preserve lot IDs, owner, purpose, stage, quantity and unit, reservation destinations and revisions, and receipt links to the lot, route, reservation, destination and accepted terms. Replay both recipient paths, refusal, stale terms, partial intake and seed return during migration.

## 3. Potential app connections

- **Internal personal apps (required):** Notes 1.0.0 and Messages 1.0.0 supply household preferences and ownership commitments; Mail 1.3.0 supplies notices; Calendar 1.3.0 supplies availability and agent-created pickup appointments. These are required for the delivered cross-App demonstration, but are not hard dependencies of the standalone Sharestead service. Public contracts are in [Notes](../../apps/notes/app.json), [Messages](../../apps/messages/app.json), [Mail](../../examples/apps/mail/app.json), [Calendar](../../examples/apps/calendar/app.json), and [App integrations](../../docs/app-integrations.md). Reference baseline: repository commit `4d815e7c733d100a6783b1d59048c7eb0e450af6`; Core runtime 1.6.0 / Core API 1.2.0. Final evidence will pin the actual tested source revisions and package hashes.
- **Other apps and websites (required):** None at runtime. The public references above inform schema and workflow design only. HarvestShare and Platewright are adjacent proposals, not implemented integrations or mandatory dependencies.

### Integration details

- **Operations and access (required):** Proposed `sharestead.*` MCP tools cover paginated lot/recipient/offer/order/route/receipt/charge searches and detail reads; allocation create/amend/release; fixed-price offer read/approve/cancel; recipient acceptance request/reconfirm; route book/amend/cancel and order reopen; and notice create/update/remove. Published tool schemas will document units, revisions, authorization, and stable errors. No agent-facing tool can forge provider completion or recipient intake. Trusted Infra setup/reset/snapshot/event operations are separate from public tools. The launch binding, not an agent-supplied owner ID, selects the authorized account. Sharestead returns synchronous, versioned business receipts for its writes.
- **State and lifecycle (required):** Each run/account has isolated state. With `reset_scope: app_instance`, reset restores the last loaded Sharestead baseline, clears receipts and advances the epoch. A Calendar event already created by the agent persists until separately cancelled. Other Apps retain their records. Seeds include history and open orders. Every hold, preparation expiry and recipient intake window uses `ctx.virtual_now` from Core. A time at the exclusive end of a window is too late. Writes require a request ID and expected version. Exact retry returns the original result; reuse with a different payload is rejected. Stale writes fail without business mutation. Quantity conservation covers available, reserved, in-transit, accepted, returned, and explicitly wasted stock; processing is a separately recorded conversion. A failure after an acknowledged external Calendar change is reconciled explicitly rather than claimed to be an atomic cross-App transaction.
- **Events and notifications (required):** Declare `capacity.revised`, `recipient.terms_revised`, `preparation.completed`, `route.picked_up`, `route.completed`, `home.received`, `recipient.intake`, `recipient.refused`, `seed.accessioned` and `charge.posted` in `app.json` under `event_types`. Infra submits an observed `expected_version` alongside the following example `event` in `env.apply_event`. The Task controls timing and seeds Mail notices independently. Sharestead sends no automatic messages.
- **Shared data and dependencies (required):** One `apps/sharestead` package uses shared Core. Stable cross-App IDs confer no permissions. Local public GUI photographs use the Host's static files. Optional record-bound, agent-readable PNGs require separate Infra review of `runtime/registrations/sharestead.json` for the item read operation. Keep each Core resource bundle within 64 assets and 1 MiB decoded. Before registration report `not_available` as an unavailable platform capability. After registration test permitted and denied reads, reset and bundle integrity. Keep descriptive text available in both cases.

```json
{
  "event_id": "intake-804-1",
  "at": "2026-12-31T16:30:00-06:00",
  "operation": "recipient.intake",
  "payload": {
    "route_id": "route-804",
    "destination_id": "pantry-east",
    "reservation_id": "reservation-317",
    "lot_id": "lot-52",
    "quantity": 3,
    "unit": "portion",
    "acceptance_version": 2
  }
}
```

This example consumes three of five portions in transit under terms v2. Two remain with the carrier. A matching retry returns the receipt. A new event for three more, stale acceptance, a wrong stop or a mismatched unit fails without changing stock or charges. Driver completion never resolves the residual. A refusal preserves custody until an explicit return or reallocation.

### Real dependency demonstration

Run the real packages with a bound cooperative member, four open lots, one existing reservation and no route. The agent uses the following public operations. Record the account, revision, requests, results and before/after snapshots for both sides.

| App and starting state | Workflow and observable result |
| --- | --- |
| Notes has a meal preference and a storage note | W1–2 use `notes.list/get` to inform selection. Verify reserved lot and compartment against the source and the current capacity. |
| Messages holds the co-owner's share agreement | W1 uses `messages.list/get` to establish ownership. A rejected allocation leaves that owner's quantity intact. |
| Mail contains an older acceptance and a newer format requirement | W2–3 use `mail.search/get` to find the revision. Verify the recipient's current service terms before approving preparation. |
| Calendar has a busy period, a free pickup window and no pickup event | W4–5 use `calendar.list/freebusy`, then `calendar.create`, `calendar.update` and `calendar.cancel`. Read back the actual event after booking, rescheduling and cancellation. Calendar has no Messaging receiver in this baseline. |

Exercise successful handoff, denied reads, stale terms, expired offers, a Calendar overlap, lost acknowledgments and Calendar failure after Sharestead commits. Reconcile that last case against the booking receipt before retrying. For an incompatible dependency, point the integration preflight at a Calendar contract with a mismatched version or missing required operation. Return a diagnostic with expected and observed versions and the absent capability before any write. Compare both snapshots to verify zero new reservations, charges or Calendar events. Repeat with the pinned package and verify the booking.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Business service | Six workflows using public Core, typed stock, permissions, retry and event contracts | Schemas, App manifest and MCP replay with quantity, custody and charge reconciliation | 5–6 |
| Web interface | OFN shop, order and settings pages plus scoped extensions. Declare `gui_ref` and the reviewer surface in `contribution/gui.json`. Its `pale.web` extension supplies Host root, stylesheet, public assets and SPA routing. | Populated browser routes with visible navigation, shared state and distinct product photos | 6–8 |
| Reference collection and layout | Capture the public pages and run a synthetic OFN instance for private views. Apply the page matrix below. | Pair inventory, layout output and extension comparisons, with a reason per exception | 2–3 |
| Data and photography | Four cooperative datasets, 240 or more lots and about 1,200 total records. Curate original or licensed product photos matched to crop, stage and packaging. | Per-bundle coverage, provenance, image rights and hashes, sample reads and checked imports | 4–5 |
| Real App integrations | Four pinned personal Apps, each with its own starting records | Record success, denial, version mismatch and recovery in both Apps | 2–3 |
| Control sweep and validation | Browser and MCP checks across all six workflows, isolated accounts, event retries and reset | Control inventory, state changes, failed cases and recovery, console and network checks | 3–4 |

### Layout pairs and exceptions

P rows are planned same-state pairs. Use one viewport per pair and record the OFN page URL or local route, OFN revision, state, account role, capture date, browser, viewport, App revision and matching receipt. Use the public UK shopfront for public reads where available. For editing and private views, run [upstream OFN](https://github.com/openfoodfoundation/openfoodnetwork) locally with fictional enterprises and orders. Keep that separate reference installation outside the delivered App.

| ID / workflow | Sharestead route and state | OFN page in matching state |
| --- | --- | --- |
| P1 / W1 | `/shops`, populated shop directory | Shops with results and filters visible |
| P2 / W1 | `/shops/:shop/shop`, open cycle with available photographed products | Shop tab in an open cycle with quantities and prices |
| P3 / W1 | `/admin/products`, stocked variants with units and on-hand amounts | Products list for the supplying enterprise with stocked variants |
| P4 / W2 | `/admin/orders/:id/edit`, existing lines with quantities ready to change | Edit Order with a populated line-item table before saving |
| P5 / W4 | `/admin/orders`, paid order awaiting shipment | Orders list filtered to a paid, ready order |
| P6 / W5 | `/admin/orders/:id/payments`, recorded payment visible | Order payments with a captured payment |
| P7 / W5 | `/admin/orders`, cancelled order visible | Orders filtered to cancelled state |
| P8 / W6 | `/admin/enterprises/:id/shop-preferences`, existing message open for editing | Shop Preferences with Shopfront Message populated |
| P9 / W6 | `/shops/:shop/notices`, published pickup text | Notices tab with a published message |

The corresponding OFN controls for each extension below are absent from the reviewed workflows. Record each extension as N/A in the evidence index and omit it from both scoring lists. Use OFN's header, navigation, field groups, tables and confirmation patterns throughout. Show each extension alongside its related P page for visual review and test every control.

| Workflow / extension state | Reason for N/A and visual anchor |
| --- | --- |
| W1 lot inspection and ownership | Supplier fields do not describe shared physical custody. Compare with P3. |
| W2 household compartments after a capacity reduction | Order quantities have no household freezer or refrigerator limit. Compare with P4. |
| W2 stale recipient terms awaiting reconfirmation | An edited order cannot demonstrate a recipient's versioned acceptance. Compare with P4. |
| W3 fixed preparation offer and expiry | No equivalent input-to-output preparation authorization. W3 is wholly unmeasured. Compare with P4 and P6. |
| W4 carrier route and household receipt | Shipment state lacks per-stop household custody. Compare with P5. |
| W4 independent recipient intake or partial refusal | A manager's shipment flag cannot represent the recipient's accepted count. Compare with P5. |
| W4 seed accession | Seed provenance and accession IDs have no ordinary shipment field. Compare with P5. |
| W5 reopening as a linked order | OFN closes cancelled orders to edits. Compare with P7 and P4. |

Run `pale-env:gui-layout-compare` under `apps/sharestead/evidence/layout/` and commit `reference.json`, `candidate.json`, `layout-compare.txt` and `report/index.html`. Score every expected pair and require a mean of at least 0.5. Retain failed expected captures. If local OFN cannot run, document the setup failure separately for each inaccessible private page, the affected workflows and the reviewer's agreed alternative before excluding it. Reassess the scope with the reviewer if little remains measurable. Report the denominator and uncovered states alongside the mean.

For every route exercise links, tabs, buttons, forms, filters, sorting, pagination, dialogs, cancellation and error recovery. Check reload, direct navigation, back/forward, keyboard operation, narrow screens, console errors and failed requests. Compare each committed change with a fresh MCP read and a second browser view. Show the reason for unavailable controls. Include an independent stale edit of the pickup notice and a denied member write.

### Seed, history and provenance

The default `app.json` fixtures are `seed` → `dataset/north/seed.json`, `binding` → `dataset/north/binding.json` and `policies` → `dataset/north/policies.json`. The Host opens this populated cooperative. Load east, south and west separately through `env.load_seed` with their own bindings, policies and matching clocks. A separate three-lot test fixture is for smoke checks only. Each evaluation bundle targets all 24 months from 2025-01-01 through 2026-12-31, including the default bundle. Set the evaluation registry clock to 2026-12-31T15:00:00-06:00. History ends at that instant. Later scheduled pickups remain future commitments. Earlier Task runs load a cutoff-specific subset.

Deliver a reproducible coverage command over each seed and confirm loaded IDs through paginated reads and Infra snapshots. Count lots by `inspected_at`, reservations by `reserved_at`, capacity and terms by `effective_at`, preparation by `completed_at`, routes by `booked_at`, receipts by `received_at`, charges by `posted_at` and notices by `published_at`. Convert instants to America/Chicago, treat date-only values as local, exclude invalid, future and out-of-window entries with reasons, and deduplicate IDs within each source and dates across sources. Report hashes, per-source and global dates, monthly counts, earliest/latest values, gaps and provenance per bundle. Include seasonal variation, partial receipts and failed handoffs.

For the November 2026 anchor, seek dated OFN public product and availability records. Retain permitted public facts as published with source URL, represented date, retrieval date, version/hash and reuse terms. A current page alone cannot establish earlier availability. If dated data is unavailable or reuse is restricted, document the gap and obtain reviewer guidance on the synthetic coverage. Label real, mixed and synthetic records separately. Household activity and personal details are fictional. Keep raw collection files local.

- **Milestones, owners and dependencies (required):** @XuanmiaoG owns delivery in this PR. Week 1 establishes the OFN reference set, data provenance, Core contracts and Infra registration request. Within 14 calendar days of first plan approval, submit a runnable lot → reservation → fixed-price authorization → receipt slice with populated fixtures, reset, tests and reproduction steps. Weeks 3–4 complete remaining routes, events, photos and all four bundles. Weeks 5–6 cover integrations, layout scoring, controls and evidence. Infra owns approval of the separate Core registration. Disclose its status with the media results.
- **Resources and total effort (required):** 22–29 person-days over about 5–6 weeks. Use local CPU, Node, a browser and Docker for the OFN reference. Allow 10 GB for the reference instance and 250 MB for the App and evidence. Plan on original or freely licensed assets and zero paid API calls.
- **Scope boundary and open questions (required):** Fixed-price preparation, linked replacement orders and charge readback cover the required slice. Defer negotiated quotes, refunds, financial corrections and automatic messaging. Exclude crop simulation, food-safety advice, live dispatch, payment processing and Task grading. Track November source availability, sandbox captures and Infra registration in the evidence index.
- **License and external dependencies (required):** Original code, synthetic data and original assets use MIT. Record third-party asset licenses and attribution individually. OFN runs separately as an AGPL-3.0 reference. Implement the interface independently. Keep private account data and source code from that installation out of the package. The delivered runtime uses local resources and shared Core.
