# TablePlan

A single-caterer customer portal with an observed menu and simulated transactions for advance group ordering. One order feeds 4–40 people with one package and one preparation option. It supports independent private candidates, immutable quotes, meal-capacity windows, separate booking/change cutoffs, same-order amendments, exact merchant-disclosure history, delivery updates and final invoice reconciliation.

The primary interaction and layout reference is now [Spoonfed’s catering demo](https://api.getspoonfed.com/1329/chco-demo-site/). See the [seven-pair catalogue run](evidence/layout/spoonfed/README.md).

This is an implementation checkpoint for proposal PR #290, not a final acceptance submission. See [evidence and remaining work](evidence/README.md). No live vendor, payment service, Mail, Calendar or Messages integration is delivered.

## Run

Node 18+ is required (verified with Node 22.16.0). From the repository root:

```sh
# Interactive review with all 601 observations in a disposable account
npm --prefix apps/tableplan start

# Persistent Host with the same default catalogue
node runtime/web/server.cjs --app tableplan --registry apps/tableplan/tableplan.registry.json --run tableplan-demo --profile scenario
```

Open the local access link printed by the Host. Both paths start fresh accounts on 15 December 2026 at 02:00 UTC. The menu presents six demo categories and a Catering menu containing seven commercial categories. Lunch uses a zero-fee checkout. The featured merchant sandwich is orderable by the group. A previously persisted run retains its own clock and state. `fixtures/minimal.json` is used only by separate smoke tests and examples.

The GUI reads and writes through the public Agent MCP bridge. It does not store authoritative business data in the browser. Forms retain the observed version and reuse an identical request after a transport failure. Known denials require rereading and opening a fresh form. Reload retrieves independently changed backend state.

The menu and editor expand available item labels. The quote shows current catalogue information only for selected choices. Missing declarations stay unknown. In Orders, Last 6 months uses the first commitment date and the virtual New York calendar. Show Details expands the latest committed menu and quantities without changing the order.

## Contracts and implementation

- `tools.json`: 13 `tableplan.*` operations, with required version/request IDs on writes.
- `src/domain.cjs`: pricing, capacity, quote eligibility and action guards.
- `src/operations.cjs`: customer reads and transactional writes.
- `src/events.cjs`: four Infra event families; see `schemas/events.schema.json`.
- `src/model.cjs`: relational, financial and history consistency checks.
- `scripts/build-business-schemas.cjs`: generated business record/result schemas. Run it after changing these definitions; run `node runtime/build-contracts.cjs` for shared contract copies.

For packages with `definition.choice_groups`, send `configuration.selections` as an array of `{item_id, quantity}` pairs. Use each item at most once and allocate exactly `headcount × per_guest` units per group. No item may exceed headcount. These are aggregate counts within one package. Notes are independent. Fixed packages accept an empty list. The quote and each commitment snapshot the package and selections, while the invoice references the exact order revision and bills the package once.

Omitting `occasion_id` in `draft.save` creates a gathering and its first candidate. An unknown supplied ID rejects. Occasion states are derived: open, active order, complete, or rebookable after cancellation. Rebooking requires a new quote. A delivered occasion is complete.

Quotes reserve no meals. A successful confirmation or amendment commits an exact snapshot, meal allocation and disclosure together. An amendment reprices the entire order under current offers and retains its ID. Saved private text does not retroactively change merchant disclosures. Committed instructions are requests, not dietary guarantees.

Money is integer cents, with tax rounded half up once on the subtotal. Delivery is untaxed. All business time uses the Core virtual clock; equality closes cutoffs. Entering preparation permanently locks customer changes. Delivered meals remain consumed in that delivery window; cancellation releases allocation. Identical business invoice duplicates produce no additional invoice or notice.

Order list and detail responses expose `remaining_obligation_cents`. A cancellation sets this to zero and `invoices.get` returns `not_applicable` with a null invoice. Revisions keep the agreed amounts. For other orders the latest total remains due because payment processing is outside the simulation.

## Verify

Portable App-only checks need no runtime sibling:

```sh
node --test apps/tableplan/tests/business.test.cjs
node apps/tableplan/examples/run.cjs
```

From the full checkout:

```sh
node --test apps/tableplan/tests/*.test.cjs
node runtime/cli.cjs verify --app apps/tableplan --output .artifacts/tableplan/verify.json
node apps/tableplan/scripts/build-business-schemas.cjs --check
node runtime/build-contracts.cjs --check
npm ci
npx playwright install chromium
node apps/tableplan/tests/browser.cjs
node apps/tableplan/scripts/generate-history.cjs
node apps/tableplan/scripts/gui-seed.cjs --write
node apps/tableplan/scripts/build-pictures.cjs
node apps/tableplan/scripts/verify-history.cjs
node apps/tableplan/scripts/verify-booking.cjs /tmp/tableplan-booking.json
node apps/tableplan/scripts/run-scenarios.cjs
```

Browser screenshots and reports are generated under `.artifacts/tableplan/`. Core/MCP checks use temporary isolated state and remove it on completion. Customer activity is simulated.

## Historical dataset

Each task export publishes simulated one-hour delivery slots for 10 am, noon and 3 pm New York time on local days 3, 5 and 7 after the first session. Existing overlapping windows take precedence. Terms are visible before the session. New bookings close 24 hours before service and changes close 12 hours before service for these slots. `catalog.get` reports `booking_open` when the current booking cutoff has not passed and at least four meals remain. Check the party size and package minimum before quoting. The schedule is set at export and does not roll forward automatically.

The [history manifest](fixtures/history/manifest.json) indexes 12 isolated seeds with 96 simulated occasions. [Coverage and limitations](evidence/data/record-kinds.md) describe the 601 public Spoonfed observations exposed via `catalog.get`, the six adapted USD packages and reconstructed history. The separate minimal fixture retains three Lunch facts.

For tasks use the exporter below. It includes all observations available to the customer at the session clock. The compact history files partition the public catalogue for deduplicated reporting. Each history file contains `{data, binding, virtual_now}` for a separate `env.load_seed`; it is not a concatenatable fragment. Load with the supplied policies and an observed Core version. Whole-load replacement is intentional. The verifier checks the complete serialized request against a 512 KiB budget, loads one fresh run per seed, reads records through Agent tools and checks them against the hashed source before aggregating dates.

Full history uses a virtual time of January 1, 2027, after the coverage window. **Do not load the full history into an earlier Task session.** Use `node apps/tableplan/scripts/select-history.cjs 1 2026-06-01T09:00:00Z /tmp/tableplan-selected` to export past-only history and staged Infra events for already-known orders. Future customer actions are omitted. Coverage is measured in America/New_York using actual record timestamps; no daily-activity claim is made.

## Limits

Single merchant, one service-area label, no geocoding or address verification; the supplied address must be represented as in-area. No mixed menus, per-guest choices, vendor rejection/substitution, real payments/refunds, invoice correction or cross-App integrations. Capacity and deadlines are simulated. Published item declarations are partial. Seven candidate workflow captures are supplied. Review the seven Spoonfed pairs side by side. Human review remains pending. Previous ezCater captures (3/7, subset average 0.30) are historical evidence only. The earlier [trial report](../../docs/review/tableplan-implementation/catalogue-trials.json) passed 2/4 exact address checks. The [trace review](../../docs/review/tableplan-implementation/catalogue-trial-review.json) passed 4/4 when accepting the exact Manhattan suffix on a new booking.
