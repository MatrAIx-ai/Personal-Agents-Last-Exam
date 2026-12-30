# TablePlan

TablePlan simulates advance catering orders for 4–40 guests. The default storefront, smoke example and twelve fictional account histories use Birley Sandwiches menu prices converted to USD. Drafts, quotes, order amendments, delivery updates and invoices run locally.

## USD pricing

The [December 30 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-8216416823) requests USD throughout. We freeze **1 GBP = 1.2376 USD** at the [Federal Reserve DEXUSUK observation for 2025-01-02](https://fred.stlouisfed.org/data/DEXUSUK), the first available rate in the history window. No live rates are used. London dates, postcodes and delivery times are unchanged.

The [catalogue](evidence/data/birley/catalogue.json) preserves published `pence`. The [labels](evidence/data/labels.json) mark each converted offer `mixed` and name `usd_cents`. Round half up once per unit and for the £35 minimum using integer arithmetic. Multiply USD cents by quantity, round VAT per product and add fees before subtracting any credit. This avoids a separate conversion of aggregate totals. All historical revisions and invoices use the same policy. The optional importer converts GBP prices and option supplements at the same rate. The fictional ORCHARD5 credit is denominated in USD.

## Revised scope

The [approved plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/67acb39/proposals/environment/tableplan.md) described a fictional USD caterer and New York reporting dates. Following [#633](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/633) and the reviewer’s revised scope, the [dataset](contribution/dataset.json) uses Birley Sandwiches store 215, published GBP prices converted to USD, independently written menu summaries, and Europe/London for delivery and historical date counts. Customer identities, occasions, order histories, capacity and invoices are simulated. Four customer tools for listing and updating addresses and reading and updating profiles extend the 13 planned operations to 17.

The [December 25 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-8058196932) established the Birley storefront on Spoonfed as the reference. See the [collection audit](evidence/data/birley/README.md), [image metadata](evidence/data/birley/assets.json) and [page comparisons](evidence/layout/birley/README.md). The former USD [demo pairs](evidence/layout/spoonfed/README.md) and [incomplete audit](evidence/data/legacy-real-data-report.md) are archived.

TablePlan implements the ordering workflows for PR #290. See [evidence and remaining work](evidence/README.md). No live vendor, payment service, Mail, Calendar or Messages integration is delivered.

## Source material and licensing

Following the [December 30 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-8216416823), this version uses the text-only alternative. It withdraws the earlier permission statement. No grantor, grant date or permission to reproduce the 170 images and original menu text in this public repository is claimed.

The App displays the business name in text, omits the logo, photographs and checkout background, and uses [22 original summaries](evidence/data/birley/descriptions.json). The observation catalogue retains business facts including names, prices, schedules and source URLs. The image inventory contains URLs, byte counts and hashes only. No image is loaded from the merchant at runtime.

Original-page screenshots are separately identified comparison evidence and may show third-party imagery and wording. They are outside the [MIT licence](LICENSE). The [dataset](contribution/dataset.json) marks the source for review. The [storefront terms](https://api.getspoonfed.com/215/birley-sandwiches/terms/) and suitability of reference evidence require separate review before publication.

## Birley storefront

From the repository root run `npm --prefix apps/tableplan start` and open the local link. The isolated account starts at 11:00 London time on 29 December 2026. No live orders, network image requests or payments are made. Stop the launcher to discard the run.

1. Search for `EC2M 1JJ`, choose 6 January 2027 and select 12:00, then **Continue**. Try `M1 1AE` for the outside-area response. Nine postcodes have full observations. A supplemental SW1A 1AA check reached the lunch menu. Only M1 1AE and B1 1BB have explicit refusals. Other valid postcodes without data are reported as unknown. A match cannot verify a street address.
2. Open **Sandwich Platters & Individual Sandwiches** and expand **Individual Sandwiches**. Add five **Egg Mayonnaise and Crisped Bacon** sandwiches and one **Can of Coke** from **Drinks**. The $42.80 subtotal plus $0.52 VAT totals $43.32. Checkout remains disabled below the $43.32 pre-tax minimum. Add another egg sandwich to reach $51.36.
3. Choose **Checkout** (or **Delivery details** below the minimum). With no saved address for this postcode, the delivery address dialog opens automatically. Enter a fictional street, optionally add up to three more address lines and a recipient, then save. Enter the event, guest count, contact and telephone. Mobile, building, room, delivery instructions, special requests and PO Number are optional. Keep the same billing address or select a separate UK address.
4. **Save basket** stores a private candidate, including a below-minimum basket. Reopen through My Account → Occasions. **Get quote** saves and quotes a qualifying basket. Review and confirm separately to create the simulated order. Unsaved new baskets survive in-app tab changes within one account revision and are lost on reload.
5. Change quantities, contact, billing or PO before confirming an amendment. Delivery address, building, room and time remain fixed. Order details show the account holder separately from the delivery contact. Only **Yes** in the cancellation dialog cancels the order and releases capacity.

Open **Basket** to change delivery with the top pencil. Each line has a pencil for quantity and bundle choices and a bin for removal. Repeat additions remain separate. Cancel discards the pending edit. During an amendment, delivery stays fixed.

Use **Add to Order** once per expanded menu. For example, four egg and bacon sandwiches and two Coronation Chicken sandwiches add two lines totalling $49.36. If a line would exceed the quantity limit, correct it and retry the whole selection. For bundles enter a quantity and choose one radio option per required group. Opening **Details** leaves the selection unchanged.

The footer and refused-postcode guidance display the published business contacts as plain text. The browser loads Inter Latin variable weight from the local package (Fontsource `@fontsource-variable/inter@5.2.8`, [SIL Open Font License 1.1](gui/public/fonts/Inter-OFL.txt)). The interface uses locally drawn SVG icons.

### Account and checkout

**My Account → Profile** edits the fictional customer's name, primary and additional emails, telephone, mobile, locale and marketing preference. Choose **Cancel** to discard local field edits. Name and phone defaults apply to new orders. Manually changed contacts, saved drafts and existing orders keep their details. **Ordered by** uses the bound account identity. Locale affects date display, while currency and time zone stay USD and Europe/London. This simulation has no password editor, external identity changes or email delivery.

**Single Orders** supports a date range, current/past status and search by event, order number, address, PO, contact or product. **Back to order** resumes an unsaved new basket within the current session. Reorder copies the items and delivery details into an editable basket, clears the PO and voucher and uses current contact defaults. An existing nonempty basket requires confirmation before replacement. Reorders survive account navigation within the same revision. Save the basket before reloading. Quote selection survives reload of the same browser history entry. Invalid order links return to the account order list.

The [acceptance checklist](../../docs/review/tableplan-implementation/acceptance.md) links the screen evidence, cross-account checks and open merchant comparisons.

At checkout use the fictional voucher `ORCHARD5` for up to $5 of store credit after tax. The credit leaves VAT and the minimum item subtotal unchanged. **One Time** is a simulation. No card data or funds are collected. **Edit details** opens the latest editable candidate from the quote. Saving a change creates a new revision and requires a fresh quote. For amendments review the previous total and difference before confirming. **Cancel Edit** leaves the order unchanged. Private drafts and quotes can remain in the account.

The Agent tools `tableplan.profile.get` and `tableplan.profile.update` read and replace the current account profile. An optional `configuration.checkout.voucher` is validated by the Host. For USD bookings and amendments, collect explicit terms acceptance and pass `accepted_terms: true` on each confirmation or amendment. An optional `marketing` boolean changes the account preference on successful submission only. It is excluded from merchant disclosures. Quotes with a credit carry `credit_cents` through to the final invoice.

The private address book supports selection, addition, editing and removal through `tableplan.addresses.list` and `tableplan.addresses.update`. Address saves take effect independently of the basket. Each candidate revision, quote and order revision stores its own checkout details. Editing the address book leaves those snapshots intact. The 40-address cap, UK-only billing and phone format checks are synthetic scenario rules.

The fixture publishes 72 half-hour slots for 30–31 December and 4–7 January, 08:00–13:30 Europe/London. Direct menu observations cover 5–7 January at 08:00 and 12:00. The other slots reuse those menus. The [additional probes](evidence/data/birley/delivery-probes.json) show breakfast at 10:00 and only dessert, snacks and drinks at 10:30. Lunch begins at 11:00 in the simulation. The [data report](evidence/data/record-kinds.md) distinguishes full captures from supplementary probes.

| Section | Delivery | Previous-day deadline in London |
|---|---|---|
| Hot Breakfast | EC1–EC4, 08:00–10:00 | 14:00 |
| Pastries & Bagels | EC1–EC4, 08:00–10:00 | 10:00 |
| Other breakfast cards | 08:00–10:00 | 16:00 |
| Other products | According to the selected menu | 16:00 |

Deadlines are exclusive. Mixed quotes expire at the earliest applicable cutoff or after 30 minutes. Changes respect both the old and proposed items. Cancellations use the general change deadline. Additional policy restrictions may shorten a window. The [ordering page](https://www.birleysandwiches.co.uk/order) and [breakfast observations](../../docs/review/tableplan-implementation/birley-walkthrough.md) supply the published times. The exact server-side enforcement instant was not observed.

At E14 5EQ the original store accepted eight hot toasties in a provisional basket at 08:00, totalling £44 plus £8.80 VAT. The App previews $54.48 plus $10.90 VAT. The published EC-only rule blocks saving, checkout and quotes outside the listed area. No real purchase was attempted. VAT is simulated at 20% on hot items, drinks and snacks and zero elsewhere. The observed toastie, Coke and egg sandwich examples establish only their own totals.

The 22 menus contain 144 priced standalone rows, seven priced bundles with 60 component rows, and two unpriced sauces shown without purchase controls. Try **Lunch Bundles** and the $180.07 classic platter and salad bundle to select a salad. Repeated additions can have different choices. Changing delivery keeps incompatible lines visible and blocks checkout until resolved.

For MCP, inspect `catalog.get` for a package with `definition.shop`. Supply `postcode` and `basket: [{item_id, quantity}]` in the usual draft configuration, with the market package and standard option. For products with groups, supply one option ID in group order per basket line, for example `{"item_id":"m151869","quantity":1,"choices":["i1951307"]}`. Regional prices override the base unit price before extras. The server validates availability and reprices from the package revision. TablePlan limits baskets to 50 lines and 100 units per product. The [Birley quantity replay](evidence/layout/birley/compare.html#quantity-error) accepted 101 units across two lines of one product. The simulation limit does not describe a merchant rule. Repeated additions stay separate. VAT rounds half up once per product, with incremental VAT assigned to each line. The $43.32 threshold uses the subtotal before tax and delivery. Guest count (4–40) governs capacity independently of item quantities.

USD quotes, commitments and invoices carry `currency: "USD"`. The common `*_cents` totals represent US cents. Read `amounts.lines` for actual unit prices, VAT rates and VAT amounts. The legacy single-package rate, unit and surcharge fields are zero for a basket. The original USD path retains its existing contract.

## Default run

Node 18+ is required (verified with Node 22.16.0). From the repository root:

```sh
# Start a disposable USD account with 37 previous orders
npm --prefix apps/tableplan start

# Inspect an isolated full-history account (1–12)
npm --prefix apps/tableplan start -- --customer 1

# Persistent Host with the same default catalogue
node runtime/web/server.cjs --app tableplan --registry apps/tableplan/tableplan.registry.json --run tableplan-usd-history --profile scenario
```

Open the local link printed by the Host. Each fresh default run starts at 11:00 London time on 29 December 2026. The old `--sterling` flag is optional and gives the same default. Existing persistent runs keep their own state. Use a fresh run ID to avoid mixing older state with this seed. The `--customer` launcher loads a full January 2027 snapshot. In **My Account → Orders**, change **6 Months** to **All** to see the full history. The default account is Sam Example (customer 2). The six-month view shows 10 orders. All shows 37, including 33 invoiced deliveries and four cancellations. Filter by `15 Orchard Mews` or `16 Beacon Yard` to find orders sent to a branch. Reorder retains the selected destination, billing address and delivery notes and clears the previous PO and voucher.

The GUI reads and writes through the public Agent MCP bridge. It does not store authoritative business data in the browser. Forms retain the observed version and reuse an identical request after a transport failure. Known denials require rereading and opening a fresh form. Reload retrieves independently changed backend state.

Orders uses the first commitment date and defaults to six months on the London clock. Custom dates are inclusive and replace the preset. Show Details expands items and quantities without changing the order.

## Contracts and implementation

- `tools.json`: 17 `tableplan.*` operations, with required version/request IDs on writes.
- `src/domain.cjs`: pricing, capacity, quote eligibility and action guards.
- `src/operations.cjs`: customer reads and transactional writes.
- `src/events.cjs`: four Infra event families; see `schemas/events.schema.json`.
- `src/model.cjs`: relational, financial and history consistency checks.
- `scripts/build-business-schemas.cjs`: generated business record/result schemas. Run it after changing these definitions; run `node runtime/build-contracts.cjs` for shared contract copies.

For archived USD regression packages with `definition.choice_groups`, send `configuration.selections` as an array of `{item_id, quantity}` pairs. Use each item at most once and allocate exactly `headcount × per_guest` units per group. No item may exceed headcount. These are aggregate counts within one package. Notes are independent. Fixed packages accept an empty list. The quote and each commitment snapshot the package and selections, while the invoice references the exact order revision and bills the package once.

For London delivery, set `configuration.address` to the street line alone, identical to `configuration.checkout.delivery.street`. For example, use `10 Example Lane` in both fields. Supply London, EC2M 1JJ and United Kingdom separately in the structured address. Use the same postcode in `configuration.postcode`.

Omitting `occasion_id` in `draft.save` creates a gathering and its first candidate. An unknown supplied ID rejects. Occasion states are derived: open, active order, complete, or rebookable after cancellation. Rebooking requires a new quote. A delivered occasion is complete.

Quotes reserve no meals. A successful confirmation or amendment commits an exact snapshot, meal allocation and disclosure together. An amendment reprices the entire order under current offers and retains its ID. Saved private text does not retroactively change merchant disclosures. Committed instructions are requests, not dietary guarantees.

The USD storefront uses integer cents and rounds VAT per product. Business time uses the Core virtual clock. Equality closes cutoffs. Entering preparation locks changes, and cancellation releases capacity.

Order list and detail responses expose `remaining_obligation_cents`. A cancellation sets this to zero and `invoices.get` returns `not_applicable` with a null invoice. Revisions keep the agreed amounts. For other orders the latest total remains due because payment processing is outside the simulation.

## Verify

Portable App-only checks need no runtime sibling:

```sh
node --test apps/tableplan/tests/business.test.cjs
node apps/tableplan/examples/run.cjs
```

From the full checkout:

```sh
npm ci
npx playwright install chromium
npm test --prefix apps/tableplan
node runtime/cli.cjs verify --app apps/tableplan --output .artifacts/tableplan/verify.json
node apps/tableplan/scripts/build-business-schemas.cjs --check
node runtime/build-contracts.cjs --check
node apps/tableplan/tests/browser.cjs
node apps/tableplan/tests/sterling-browser.cjs
node apps/tableplan/tests/import-browser.cjs
node apps/tableplan/tests/acceptance-browser.cjs
node apps/tableplan/scripts/generate-history.cjs
node apps/tableplan/scripts/history-mix.cjs
node apps/tableplan/scripts/history-delivery.cjs
node apps/tableplan/scripts/gui-seed.cjs --write
node apps/tableplan/scripts/history-coverage.cjs > apps/tableplan/fixtures/history/coverage.json
node apps/tableplan/scripts/history-coverage.cjs --check
node apps/tableplan/tests/birley-browser.cjs
node apps/tableplan/scripts/birley-compare.cjs
node apps/tableplan/tests/birley-gallery.cjs
# Check the text-only UI mapping and absence of merchant image files
node apps/tableplan/scripts/build-pictures.cjs
node apps/tableplan/scripts/verify-history.cjs --write-evidence
node apps/tableplan/scripts/verify-booking.cjs /tmp/tableplan-booking.json
node apps/tableplan/scripts/run-scenarios.cjs
```

The [Birley model trials](../../docs/review/tableplan-implementation/birley-trials/README.md) use two reasoning settings and two tasks. Replay the archived GBP actions against fresh USD state without invoking a model. The runner reprices expected tool results in memory. The original model answers remain historical.

```sh
node apps/tableplan/scripts/model-smoke.cjs docs/review/tableplan-implementation/birley-trials --replay
```

The [Birley replay and measured frames](evidence/layout/birley/README.md) are written to `evidence/layout/birley/`. Other browser screenshots and reports are generated under `.artifacts/tableplan/`. Core/MCP checks use temporary isolated state and remove it on completion. Customer activity is simulated.

## Historical dataset

The [history manifest](fixtures/history/manifest.json) indexes 12 independent accounts with 482 occasions, 482 orders, 80 amendments, 439 delivered orders and matching invoices, and 43 cancellations. The 24 months from January 2025 through December 2026 contain records on 603 London calendar dates. The complete snapshots use 1 January 2027 at 05:00 UTC.

The [schedule](scripts/history-schedule.cjs) retains eight authored visits per customer and adds 386 simulated bookings. Four customers have runs of weekly deliveries during active periods. Others book intermittently. Three accounts have one destination, six have two and three have three. Secondary sites use distinct postcodes and bill to the primary address. The [coverage report](fixtures/history/coverage.json) counts orders by address, gaps and consecutive weekly dates including cancellations. The [readback](../../docs/review/tableplan-implementation/history.json) records the full JSON-RPC request sizes. Each account loads separately within the 2 MiB limit.

The default fixture uses the same profile, address book and order history as customer 2 at the December walkthrough clock. It retains the 72 walkthrough slots. The [default binding](fixtures/default-binding.json) belongs to that customer. The [example binding](fixtures/binding.json) is for the isolated smoke and compatibility fixtures.

[Venue details](scripts/history-contexts.cjs) stay with the same fictional account and visit across snapshots and amendments. An outdoor collection may have neither a building nor a room. Extra directions cover access and handoff when the special request alone is insufficient. Purchase references follow the venue and clear on reorder. The [delivery comparison](../../docs/review/tableplan-implementation/history-delivery.json) counts final orders including cancellations. To check a future migration, save the current history directory before regeneration and pass its path to `node apps/tableplan/scripts/history-delivery.cjs`. The comparison allows only building, room, delivery directions and the format of existing PO numbers to change.

[Visit menus](scripts/history-baskets.cjs) pair each fictional occasion with a service style. Outdoor visits use portable food, receptions include sharing trays and some meetings use bundles. Each account has repeat favourites. Guests split between flavours, with a meat-free allocation in mixed sandwich orders. Whole bundles cover groups of ten and individual portions cover the remaining guests. The simulation budgets five guests per platter where possible, up to six. These are planning assumptions. December 2026 prices are replayed across the synthetic history. No historical merchant prices or private customer purchases were collected.

The [migration report](../../docs/review/tableplan-implementation/basket-mix.json) counts each order once at its final revision, including cancelled orders. It groups baskets by the sorted set of purchased product IDs, ignoring quantities and options. The current export has 2,725 lines across 402 product sets. Thirty orders contain bundles and 17 include configurable options. The generator recalculates quotes, VAT, commitments and invoices through the same business operations as new orders.

Run `node apps/tableplan/scripts/history-mix.cjs` to recompute the current counts. An optional argument pointing at a saved pre-migration history directory also compares account data, checkout fields, occasion and order IDs, party sizes, timestamps, delivery windows, notices, lifecycle events and invoice references. For a baseline comparison, both directories must have the same visits. Only the current seeds ship in the active history directory.

For a task that begins earlier, run `node apps/tableplan/scripts/select-history.cjs 1 2026-06-01T09:00:00Z /tmp/tableplan-selected`. The export includes customer records strictly before that clock, staged fulfillment and invoicing events for already known orders, and the expected post-event state. Future customer actions are omitted. Three upcoming service days start at least two local days after the session date. Existing occupied slots are not duplicated. All twelve accounts use the same Birley catalogue and private, account-specific contact details.

## Limits

The simulation has no live address verification, payment, refunds or outbound integrations. Taxes, availability, customer records and fulfilment are modelled. Menu labels are a dated snapshot. The [demo data](evidence/data/legacy-record-kinds.md) and eight legacy compatibility scenarios use archived fixtures. The [USD smoke example](examples/run.cjs) uses a subset of the active catalogue.

## Offline GBP menu import

Run from the repository root with a new output directory. The demo generates its own observations and uses no network. Use an absolute path for the preview.

```sh
node apps/tableplan/scripts/menu-import.cjs --demo /tmp/tableplan-demo
node apps/tableplan/scripts/menu-import.cjs /tmp/tableplan-demo/sample.json /tmp/tableplan-early 2026-06-08T09:30:00Z
npm --prefix apps/tableplan start -- --menu /tmp/tableplan-demo/sample.json
```

The launcher reads the input's `as_of`. For the earlier preview set that value in a copy of the input. Search EC2M 0AA for 9 June at noon. Five Lemon garden wraps cost $44.85 after the revisit, $43.30 before it and $45.50 at EC2M 0AB. The default launcher and twelve customer exports remain independent of this preview.

- Use [the sample generator](scripts/menu-sample.cjs) as the input contract. One file contains one source, a synthetic or real label, GBP currency, Europe/London timezone, UTC replay time, planned targets and structured captures. A target combines full postcode, local date and local time. A capture has a unique ID, UTC observation time, state and full item list. Keep stable item IDs, integer pence, VAT basis points and explicit available or sold_out status. Only menu states contain products. Optional media entries link role and subject to absent, unknown or referenced status and a local reference ID. The importer never fetches or embeds media.
- `normalized.json` groups snapshots by target and time. It preserves source IDs, hashes of parsed input records, item facts and media links. Real inputs require a separate SHA-256 digest of the source page per capture. Only supply reviewed, authorized public facts. The importer rejects unexpected fields but cannot detect personal details in free text or verify permission. Keep raw pages, credentials, customer details and private records out of the input.
- `seed.json` uses the latest snapshot per target at or before the replay time. Missing, failed, refused, closed and cutoff states offer no products. A failed revisit supersedes a prior success. No seed is emitted without menu states. Exact offers override the catalogue's representative first price. Sold-out products remain in history. Incompatible definitions for one ID or conflicting snapshots at one time fail the import. The runtime retains the synthetic merchant, booking calendar, capacity, $43.32 minimum and cutoff rules, even for external inputs. Unsupported menu slots fail export.
- `coverage.json` and `coverage.md` separate observation months from service dates and enumerate gaps, duplicate counts, price changes, media states and category counts. The [synthetic example](evidence/import/coverage.md) tests the sampling plan only. It provides no evidence of merchant coverage or historical availability. Run `node apps/tableplan/tests/import-browser.cjs` for the Host checkout regression.

## Birley observation audit

The [coverage matrix](evidence/data/birley/README.md) checks anonymous menu readings against an independent, deduplicated [observation catalogue](evidence/data/birley/catalogue.json). The [structured index](evidence/data/birley/offer-index.json) keeps the full postcode, date and time, source menu versions and displayed prices. The [seed builder](scripts/birley-seed.cjs) maps these offers to the default runtime. It does not supply checkout VAT rates, payments or historical consumer orders.

Run offline from the repository root. The default manifest selects Birley public observations. The history verifier maintains the separate private ledger.

```sh
node apps/tableplan/scripts/birley-coverage.cjs --check
node --test apps/tableplan/tests/birley.test.cjs
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/tableplan
```

The original collection used the postcode form on store 215, a fresh anonymous Chromium context for each selection, London local dates and linked category documents. Scripts and styles for the entry form were cached on later runs. Category parsing used the served DOM and verified its delivery stamp. Only completed selections entered the catalogue. A separate control selected a date past the previous-day deadline and then a future weekday. The collector in `scripts/birley-capture.cjs` records the dated plan. Its targets expire, so rerunning a later survey requires new dates. The image check in `scripts/birley-images.cjs` tests browser decoding of the observed URLs and saves metadata only.

With the private HTML and capture sidecars in `$RAW`, Python 3.11 and Beautiful Soup 4, the following rebuilds the collection counts. Keep the private directory outside the repository. The sampled images pair saved HTML excerpts and capture context with catalogue rows. The hashes identify the initial captures. They do not compare storefront layouts.

```sh
app=apps/tableplan
manifest=evidence/data/real-data.json
checker=skills/env/skills/env-real-data/scripts
python3 "$app/scripts/birley_catalogue.py" "$RAW"
node "$app/scripts/build-pictures.cjs" --write
python3 "$checker/collect_stats.py" --app "$app" --manifest "$manifest" --raw "$RAW" --parsed "$RAW/parsed.jsonl" --write
node "$app/scripts/birley-coverage.cjs"
python3 "$checker/check_real_data.py" --app "$app" --manifest "$manifest" --json "$RAW/audit-results.txt" --html "$app/evidence/data/real-data-report.html" > "$app/evidence/data/real-data-report.md"
```

For a new sample, the first check identifies any missing examples. Use `node apps/tableplan/scripts/birley-examples.cjs "$RAW/audit-results.txt" "$RAW"` and rerun the check after inspecting the excerpts. Keep the image inventory in sync with the source records. Contact, address-book and account data are excluded from this collection.
