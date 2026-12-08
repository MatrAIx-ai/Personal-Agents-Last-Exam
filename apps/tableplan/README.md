# TablePlan

A synthetic single-caterer customer portal for advance group ordering. One order feeds 4–40 people with one package and one preparation option. It supports independent private candidates, immutable quotes, meal-capacity windows, separate booking/change cutoffs, same-order amendments, exact merchant-disclosure history, delivery updates and final invoice reconciliation.

The primary interaction and layout reference is now [Spoonfed’s catering demo](https://api.getspoonfed.com/1329/chco-demo-site/). See the [reference transition](evidence/layout/spoonfed/README.md); the GUI has not yet been adapted to the new reference.

This is an implementation checkpoint for approved proposal PR #290, not a final acceptance submission. See [evidence and remaining work](evidence/README.md). No live vendor, payment service, Mail, Calendar or Messages integration is delivered.

## Run

Node 18+ is required (verified with Node 22.16.0). From the repository root:

```sh
node runtime/web/server.cjs --app tableplan --registry apps/tableplan/tableplan.registry.json --run tableplan-demo --profile scenario
```

Open the local access link printed by the Host. A new run starts at December 2, 2026; the sample delivery window is December 10. Both example profiles explicitly permit the 13 customer operations. Only Infra can load/reset state, move the clock or apply merchant events. Existing runs retain their state and policies.

The GUI reads and writes through the public Agent MCP bridge. It does not store authoritative business data in the browser. Forms retain the observed version and reuse an identical request after a transport failure. Known denials require rereading and opening a fresh form. Refresh retrieves independently changed backend state.

## Contracts and implementation

- `tools.json`: 13 `tableplan.*` operations, with required version/request IDs on writes.
- `src/domain.cjs`: pricing, capacity, quote eligibility and action guards.
- `src/operations.cjs`: customer reads and transactional writes.
- `src/events.cjs`: four Infra event families; see `schemas/events.schema.json`.
- `src/model.cjs`: relational, financial and history consistency checks.
- `scripts/build-business-schemas.cjs`: generated business record/result schemas. Run it after changing these definitions; run `node runtime/build-contracts.cjs` for shared contract copies.

Omitting `occasion_id` in `draft.save` creates a gathering and its first candidate. An unknown supplied ID rejects. Occasion states are derived: open, active order, complete, or rebookable after cancellation. Rebooking requires a new quote. A delivered occasion is complete.

Quotes reserve no meals. A successful confirmation or amendment commits an exact snapshot, meal allocation and disclosure together. An amendment reprices the entire order under current offers and retains its ID. Saved private text does not retroactively change merchant disclosures. Committed instructions are requests, not dietary guarantees.

Money is integer cents, with tax rounded half up once on the subtotal. Delivery is untaxed. All business time uses the Core virtual clock; equality closes cutoffs. Entering preparation permanently locks customer changes. Delivered meals remain consumed in that delivery window; cancellation releases allocation. Identical business invoice duplicates produce no additional invoice or notice.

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
node apps/tableplan/scripts/verify-history.cjs
node apps/tableplan/scripts/run-scenarios.cjs
```

Browser screenshots and reports are generated under `.artifacts/tableplan/`. Core/MCP checks use temporary isolated state and remove it on completion. Tests retain synthetic data only.

## Historical dataset

`fixtures/history/manifest.json` indexes 12 compact, independent customer seeds containing 96 occasion/order histories. The deterministic generator varies dates, quantities, packages, amendments, cancellation, delayed delivery and price revisions. Every customer record and menu offer is synthetic. Three separately labelled public menu facts from the Spoonfed Catering Demo Site's public Lunch menu are exposed through `catalog.get`; source URL, observation time, content hash and field mappings are retained. They are the only real-source records. TablePlan's own package names, prices and declarations are fictional and are not derived from them, and the facts do not establish historical customer activity.

Each history file contains `{data, binding, virtual_now}` for a separate `env.load_seed`; it is not a concatenatable fragment. Load with the supplied policies and an observed Core version. Whole-load replacement is intentional. The verifier checks the complete serialized request against a 512 KiB budget, loads one fresh run per seed, reads records through Agent tools and checks them against the hashed source before aggregating dates.

Full history uses a virtual time of January 1, 2027, after the coverage window. **Do not load the full history into an earlier Task session.** Use `node apps/tableplan/scripts/select-history.cjs 1 2026-06-01T09:00:00Z /tmp/tableplan-selected` to export past-only history and staged Infra events for already-known orders. Future customer actions are omitted. Coverage is measured in America/New_York using actual record timestamps; no daily-activity claim is made.

## Limits

Single merchant, one service-area label, no geocoding or address verification; the supplied address must be represented as in-area. No mixed menus, per-guest choices, vendor rejection/substitution, real payments/refunds, invoice correction or cross-App integrations. Commercial policies and menu declarations are fictional. Seven candidate workflow captures are supplied. The active Spoonfed baseline covers 7/7 measured pairs, averaging 0.18 (below 0.50); the demo create/edit/cancel workflow is verified, but visual adaptation remains outstanding. Previous ezCater captures (3/7, subset average 0.30) are historical evidence only. Four model-policy trials (gpt-6-astra, low and medium reasoning, ordinary booking and changed cutoff) passed; this small smoke sample does not establish general reliability.
