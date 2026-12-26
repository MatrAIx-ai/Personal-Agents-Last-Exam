# Mochadillo App

Self-contained PALE App package, version 1.0.0, Core API 1.2.0, built for environment proposal #299 (`proposals/environment/mochadillo.md`). Mochadillo is a fictional 10-store coffee chain in the Alder Springs metro (`America/Denver`, US cents), seen from one customer's account: Maren Holt (`person-maren`, account `acct-maren`), an office manager who orders ahead, earns and spends points, and pays with gift cards. Stores, the loyalty program, gift senders and register purchases act through Infra events on the virtual clock. Every change records who made it (`acted_by`). Notices (an eGift received, an offer issued, an order cancelled by the store, an order unclaimed) go to Mail 1.3.0 through a host-run publisher.

All 33 tools (16 reads, 17 writes), all 10 events and all seven phone-layout pages are built. Delivery evidence is indexed in [`evidence/README.md`](evidence/README.md).

## Setup and start

Requires Node.js 18 or newer (CI runs 18 and 22). No package install, account or remote service is needed to run the App. Run tests, generators and the verifier on a compute node, not a login node.

From inside `apps/mochadillo`:

```sh
npm test                    # App-only business tests (tests/business.test.cjs loads every tests/*.test.cjs): 36 tests
npm run build               # regenerate tools.json, schemas, policies and app.json event_types from scripts/contracts.cjs (node scripts/build.cjs --check fails on drift)
npm run fixtures            # node scripts/minimal-fixture.cjs: rewrite fixtures/minimal.json, binding.json, clock.json and the bundle's expected_counts, and check the pinned facts
npm run example             # node examples/run.cjs: applies examples/scenario.json (evt-5110, Elise's eGift) on the App-only harness
npm run connected           # node examples/connected.cjs evidence/connected-trace.json: Mochadillo, Mail 1.3.0, Calendar 1.3.0 and Messaging as real MCP processes (needs the checkout's runtime/, examples/apps/mail, examples/apps/calendar, examples/registry.mail.json and examples/registry.calendar.json)
npm run default-seed        # node examples/default-seed.cjs evidence/default-seed-run.json: the evaluation dataset through real Core, the staged schedule and three slices
npm run permissions         # node examples/permissions-check.cjs evidence/permissions.json: Agent has no env.* tool, two tools unlisted in the scenario policy, per-tool ids
npm run perf                # node scripts/perf-check.cjs: a 1.8 MB synthetic seed through real Core, timed per call
npm run coverage            # node scripts/coverage-report.cjs --slices: writes evidence/coverage-report.json and .md (America/Denver, 2025-01-01..2026-12-31)
npm run sample              # node scripts/sample-content.cjs: writes evidence/representative-content.md
npm run dataset             # node scripts/generate-dataset.cjs: rebuild the default seed, the briefs, the staged schedule from the stored text bank
npm run dataset:check       # check-pinned.cjs and check-dataset.cjs on data/default-seed.json
npm run dataset:json        # node scripts/write-dataset-json.cjs: rebuild contribution/dataset.json from repository files
npm run dataset:slice -- --clock <instant> --out FILE   # a seed valid at any clock, an exact prefix of the simulation
npm run dataset:sources     # node scripts/fetch-anchors.cjs: offline check of data/sources/*.json (no network)
npm run dataset:text        # node scripts/check-text.cjs --check: every drafted text against its brief (no network)
npm run pictures            # node scripts/draw-pictures.cjs: redraw the GUI pictures in gui/public/media/ and manifest.json (identical bytes on every run)
npm run pictures:check      # node scripts/draw-pictures.cjs --check: the files equal what the script draws and every record has its picture
npm run web                 # node examples/web-demo.cjs: the pages on the smoke fixture (--seed default for the evaluation dataset, --port N)
npm run capture             # node evidence/capture.cjs: the headless-browser capture of the pages (needs the repository's Playwright and Chromium)
npm run reproduce           # node scripts/reproduce.cjs: the reproduction checklist (evidence/README.md section 9); for a fresh clone only
```

From the repository root:

```sh
npm run app:verify -- --app apps/mochadillo --output .artifacts/mochadillo.json
npm run app:verify -- --app apps/mochadillo --with examples/apps/mail --output .artifacts/mochadillo-mail.json
node runtime/cli.cjs serve --app apps/mochadillo --role infra --run demo --state-dir .state   # the management connection first: it initializes the run
node runtime/cli.cjs serve --app apps/mochadillo --role agent --run demo --state-dir .state   # then the Agent's MCP service on the same run and state directory
node runtime/web/server.cjs --app mochadillo --registry apps/mochadillo/registry.json --run web-demo --profile sandbox   # the pages, with the package registry
node apps/mochadillo/examples/web-demo.cjs --seed default                    # the pages on the evaluation dataset (a temporary copy; the package is not touched)
```

`app:verify` runs the same 65 checks with and without Mail: Mail 1.3.0 is an optional connection and the package declares no dependency. `registry.json` lists only this App, at the clock of `fixtures/clock.json` (2026-12-03T07:40:00-07:00); Mochadillo is not in the repository's `apps.registry.json`. `service.cjs` uses the public runtime or `PALE_RUNTIME_ROOT`; it embeds no server. The examples and scripts that reach the runtime (`examples/connected.cjs`, `default-seed.cjs`, `permissions-check.cjs`, `web-demo.cjs`, `scripts/perf-check.cjs`, `write-dataset-json.cjs`) find it the same way (`scripts/paths.cjs`): `PALE_RUNTIME_ROOT` first, then the nearest `runtime/` above the package; `examples/connected.cjs` takes Mail, Calendar and their registries from that runtime's parent directory.

## Layout

- `scripts/contracts.cjs` is the single source of the record model, the 10 events and the 33 tools; `scripts/build.cjs` renders `tools.json`, `schemas/seed.schema.json`, `schemas/events.schema.json`, `schemas/state.schema.json`, `fixtures/policies.json`, the `app.json` event types and the generated parts of `contribution/contribution.json`.
- `src/model.cjs` (validateSeed and the record hooks), `src/operations.cjs` and `src/events.cjs` (dispatch), `src/areas.cjs` (area registry), `src/areas/*.cjs` (tool and event handlers), `src/engines/*.cjs` and `src/time-rules.cjs` (pure business rules), `src/common.cjs` (shared helpers), `src/publisher.cjs` and `src/notices.cjs` (notices to Mail).
- `fixtures/minimal.json` is the smoke fixture the package loads (clock 2026-12-03T07:40:00-07:00, 79 records), written by `scripts/minimal-fixture.cjs`. `data/default-seed.json` is the evaluation dataset.
- `gui/` holds the App-owned `pale.web` pages (see `gui/README.md`); `evidence/` holds the delivery evidence.

## Workflows

| Workflow | Tools and events | Status |
| :--- | :--- | :--- |
| W1 Stores and menu | `stores.list/get`, `menu.list`, `menu.item.get`; `store.hours_changed`, `store.availability_changed` | implemented |
| W2 Order ahead and pickup | `cart.add_line/update_line/remove_line/add_from`, `checkout.preview`, `orders.place/change/cancel/check_in/report_issue`, `orders.list/get/receipt`; `order.progress`, `order.cancelled_by_store`, `order.timeout`, `user.acted` | implemented |
| W3 Rewards and offers | `rewards.get/ledger`, `offers.list/activate`, `account.get`; `offer.issued`, `points.adjusted` | implemented |
| W4 Payment methods and gift cards | `gift_cards.list/get/reload/update/transfer/report_lost/add_egift`; `gift_card.received`, `in_store.purchase` | implemented |
| W5 Favorites and saved orders | `saved.list/save/delete`, `cart.add_from` | implemented |
| Notices to Mail | built from public tool views by the host-run publisher `src/publisher.cjs` after the triggering event commits; nothing is stored | implemented |

Every write takes Core's `expected_version` and `request_id`. A repeated `request_id` returns the stored receipt before the handler runs. Every record-targeting operation takes its target as `id`, so per-tool `ids` constraints apply. `fixtures/policies.json` lists 31 tools in `scenario` and all 33 in `sandbox`: `gift_cards.reload` and `gift_cards.report_lost` are only in `sandbox`. Receipts come back as bytes inline (the asset bundle is empty).

## State and time

No timers run. Kitchen release, ready and hold times, unclaimed orders, offer, credit and points expiry, the birthday window and card expiry are pure functions of stored fields and the clock (`src/time-rules.cjs`, `effectiveState`). Each write and event first stores the transitions due at its time as history entries dated when they fell due (`acted_by: {via: 'rule', ...}`). Nothing fires when `env.advance_time` moves the clock. A store's timeout event decides that an order was not collected; the App guards `too_early`. `validateSeed` runs after every call and event, and rejects activity after the clock, wrong amounts, taxes, ledgers and balances, and dangling references.

## Evaluation dataset

`scripts/generate-dataset.cjs` simulates the two years day by day through the App's own handlers and engines (fixed RNG streams), so totals, taxes, ledgers and balances agree, and writes `data/default-seed.json`, `data/text/briefs.json` and `examples/schedule.json`. Text comes only from `data/text/bank.json` (see "LLM drafting" below). `scripts/slice-seed.cjs --clock <instant>` re-runs the simulation to an earlier clock, so a slice is an exact prefix, never a filter of the final seed. `scripts/fetch-anchors.cjs` checks `data/sources/*.json` (real facts with URL, terms, retrieval date and SHA-256); `scripts/check-dataset.cjs` checks the seed against them.

- **Default seed:** `data/default-seed.json`, 1,749,865 bytes, 2,218 records (419 orders with 953 lines, 464 points lots, 818 ledger entries, 87 offers, 4 credits, 3 gift cards with 338 card transactions, 2 eGifts, 70 register purchases, 13 saved orders; 10 stores, 36 calendar entries, 6 closures, 64 items, 75 options, 101 ingredients), clock 2026-12-03T07:40:00-07:00, SHA-256 `7c2d8e4c533b42fc306dcd3cd94cdaef41f4220e81b650fa9a632a3ffb35c44b`. The activity runs 2025-01-02 to 2026-12-03; December 4 to 31, 2026 holds only calendar entries and menu changes. Later activity arrives as the 16 events of `examples/schedule.json`.
- **Loaded through real Core:** the `env.load_seed` request line is 1,773,875 bytes with the seed and its bundle, under the transport's 2 MiB limit (2,097,152 bytes), so Infra loads it directly (`examples/default-seed.cjs`; the bundle is `contribution/dataset.json` with `expected_counts.records` set to `records(seed).length`, and the assets catalog). The three slices (2025-06-30, 2026-01-15, 2026-07-01) load the same way.
- **Coverage:** `evidence/coverage-report.{json,md}` count only what `env.load_seed` loads (the delivered seed and the generated slices) by month, type and partition (real, mixed, synthetic). Provenance (sources, hashes, retrieval dates, partitions, the drafting model and prompts, the invented rules) is in `contribution/dataset.json`.
- **Task authors:** a task loads its own account with `env.load_seed` and an explicit `virtual_now`, or one of the slices; `examples/default-seed.cjs` is the working call.

## Notices to Mail and the connected example

`src/publisher.cjs` is host-run and send-only. After an event commits, the scenario script advances Mail's clock to the event's time and calls `publish(...)` with a trusted Agent connection under its own client name and a Messaging connection from `examples/router.json`. It reads Mochadillo's own tools, sends one CloudEvents envelope per notice (Mail 1.3.0's router-message and email-payload schemas) and returns the receipts. The CloudEvent id is `mochadillo-<epoch>-<event_id>-<object_id>`, with the source epoch read from the publisher's own MCP read, so a Mochadillo-only `env.reset` followed by the same event gives a new notice rather than a duplicate. `npm run connected` (needs `runtime/`, `examples/apps/mail`, `examples/apps/calendar`, `examples/registry.mail.json` and `examples/registry.calendar.json` of the checkout) writes `evidence/connected-trace.json`.

## GUI

Seven `pale.web` pages in a phone layout (390 x 844): Stores and menu, Item customization, Cart and checkout, Order status, Rewards and offers, Gift cards and payment, Order history and saved orders (`gui/`, `contribution/gui.json`; see `gui/README.md`). `evidence/capture.cjs` drives them in headless Chromium and writes `evidence/screens/` and `evidence/gui-sequences.json` (81 steps in two runs, 247 checks, 0 page errors; all 17 write tools committed from the pages; run 2 reads the evaluation dataset; the revision the pages ran is recorded as git object IDs). Pages 1 and 2 are measured against the public reference pages with the repository's `gui-layout-compare` skill in `evidence/layout/` (four pairs measured by day, average 0.97, pass; every pair 0.94 or more); the other pairs are N/A with their reasons, and `evidence/README.md` section 6 compares their states by rule text where the proposal says so. The pictures are the App's own drawings (`gui/public/media/`, see below).

## Provenance and licence

**References.** Workflow references, public pages only, named only here: the Starbucks app, A https://apps.apple.com/us/app/starbucks/id331177714, B https://www.starbucks.com/ways-to-order/, C https://www.starbucks.com/menu, D Rewards Terms (effective 2026-03-10) https://www.starbucks.com/rewards/terms, E Card Terms (effective 2023-07-24) https://www.starbucks.com/terms/manage-gift-cards/; the McDonald's app, F https://apps.apple.com/us/app/mcdonalds/id922103212, G https://www.mcdonalds.com/us/en-us/mobile-order-and-pay.html, H https://www.mcdonalds.com/us/en-us/contact-us/help-center/mobile-ordering.html, I https://www.mcdonalds.com/us/en-us/contact-us/help-center/deals.html. G to I refused automated fetching on 2026-11-29; their rules come from search excerpts, confirmed at capture. Mochadillo is an independently branded synthetic chain. Nothing of either brand (code, names, logos, menus, prices, screenshots, data) is in the package. Elsewhere in the package the references are only letters. The layout comparison (`evidence/layout/`) measured four public pages of C's site on 2026-12-02, named there only by path on C's origin: `/store-locator` (after a search for "Denver, CO"), `/menu`, `/menu/coffee-espresso/hot-coffee-espresso` and `/menu/product/496/hot`; it holds their measured geometry and none of their pictures.

**Licence per field.**

| What | Licence |
| --- | --- |
| Code: `scripts/`, `src/`, `gui/` (except `gui/public/media/`), `tests/`, `examples/` | MIT (`LICENSE`) |
| GUI pictures and icons (`gui/public/media/`, 145 SVG files including 22 line icons, and `manifest.json`): drawn for Mochadillo by `scripts/draw-pictures.cjs` from shapes, no third-party material; regenerate with `npm run pictures`, verify with `npm run pictures:check` | CC0 1.0 |
| Synthetic records of `data/default-seed.json` and `fixtures/minimal.json`, and all text, hand-written or LLM-drafted | CC0 1.0 |
| `stores[].weekly` of stores whose `weekly_source_id` is `osm-opening-hours`, and `data/sources/osm-hours.json` (a derived database kept as its own file) | ODbL 1.0, © OpenStreetMap contributors (shown by the pages beside the hours) |
| Sourced facts | keep their source records' terms: Toast median prices (facts only), USDA FoodData Central energy values (CC0 1.0), FDA allergen names and OPM holiday dates (U.S. Government works); URL, retrieval date and SHA-256 in `data/sources/*.json` and `contribution/dataset.json` |
| The two search-tool summaries in `data/sources/toast-prices.json` (`artifacts[].text` of kind `search_summary`) | third-party text, kept verbatim only so that their SHA-256 can be re-checked (the hashed artifacts of two Toast pages that answer HTTP 403 to scripts); not covered by the MIT or CC0 grants |

A store that does not cite the OpenStreetMap aggregate has synthetic weekly hours (CC0). The licence mix (ODbL-derived hours inside an otherwise CC0 dataset) is for the reviewer to decide. No real person's data; every address and link uses `.example`.

**LLM drafting.** The 315 text values of the seed (item, store and offer descriptions, offer titles, calendar and menu-change notes, closure reasons, report notes, eGift messages; 11,999 words) were drafted on 2026-12-02 by `deepseek-v4.1-flash` (temperature 0.9, top_p 0.95, JSON output) from per-record briefs in batches of 8 to 16, each text checked against its brief and the drafted bank; `npm run dataset:text` (`scripts/check-text.cjs`) repeats those checks on the delivered bank without any network call. The prompts, the SHA-256 of every prompt and output of each batch, the rejection reasons and the earlier prompt versions are in `data/prompts/drafting/`; `data/text/briefs.json` holds one brief per text field. The storyline texts the decisive facts depend on are hand-written. Licence: The owner dedicates the drafted text, with the rest of the synthetic data, under CC0 1.0.

## Invented rules and readings for reviewers to confirm

The proposal leaves these open; each is also in `contribution/dataset.json` (`transformations`: "Invented rule" for the proposal's gaps, "Reading" for the build's readings of DESIGN gaps).

1. Errors: `order_closed` also answers `orders.change`, `orders.cancel` and `orders.check_in` on a cancelled, unclaimed or picked-up order, and `orders.report_issue` answers `not_picked_up` for every order not picked up; `invalid_state` answers a check-in on an order that is neither on-arrival nor curbside, a timeout kind that does not apply to the order, and a report on a line the store fully cancelled; `limit_reached` also answers a 13th cart line.
2. Who acted: `acted_by` also takes `{via: 'rule', rule, request_id | event_id}` for a time transition (`kitchen_release`, `points_expiry`, `offer_expiry`, `credit_expiry`) stored by a later write or event and dated at the instant it fell due. Points and credit expiry have no record of their own with history, so they are top-level history entries.
3. Pickup timing: scheduled pickups use a five-minute window from 15 minutes to 72 hours ahead, released to the kitchen at window start minus the store's lead time; asap needs the store open for the next 15 minutes (and no closure inside them); on-arrival check-in closes 15 minutes before closing, and a placement with no open minute left before that is `store_closed`.
4. One discount per line: a line carries at most one of a tier reward, a credit, the birthday reward or the order's offer; a second is `reward_not_eligible`.
5. Offers: a time-of-day condition is checked at the placement time; a fixed-price offer prices one unit of its line; a line-level discount stays while any unit of its line remains after `orders.change`; the store's partial line cancellation keeps the offer use.
6. Curbside check-in on an asap or scheduled order records the arrival and the spot only.
7. `orders.change` can move a scheduled window, change the mode (not of on-arrival orders), relabel, and remove lines or lower quantities; it cannot add lines or change options.
8. `offer.issued` refuses an unknown item or store with `not_found`.
9. Points: 2 points per $1 of paid pre-tax amount (floor of paid cents / 50 per order) plus offer bonuses, none on gift-card loads, transfers or eGifts; lots expire at 23:59:59 local on the last day of the sixth calendar month after posting; redemption takes the oldest lots first; returned points rejoin their lots (an expired lot is returned, then expired); a reversal beyond the balance leaves a deficit repaid only by later earnings; one `redeemed` ledger entry per rewarded line.
10. Reward tiers: 50 points (one add-on up to $1.50), 150 (brewed coffee, tea or bakery up to $4.50), 300 (a handcrafted drink or breakfast up to $7.50), 450 (lunch or beans up to $13.00); one reward per line, the excess paid.
11. Birthday reward: one item up to $12.00 from 00:00 on the birthday to 23:59:59 two days later, for members of at least 7 days with a points-earning purchase in the previous 365 days; a cancelled birthday line or order restores it.
12. Orders: carts of up to 12 lines, quantities 1 to 5, labels up to 24 characters; one tender pays the whole order; a ready order not collected by `hold_until` becomes unclaimed, unrefunded, when the store's timeout event arrives; one report per line within 24 hours of pickup, refunded or credited with the same item valid 30 days (the same wall time 30 local days later), credit only when a reward, credit or birthday reward paid the line.
13. Gift cards: balances up to $400 except by refunds; reloads of $10 to $200 in whole dollars; auto-reload threshold $10 to $50 and amount $10 to $100, run in the same commit after a debit leaves the balance below the threshold and switched off when it fails; partial transfers between two active cards; a lost card is frozen and its balance, label and auto-reload move to a new digital card (the lost card keeps its nickname and label); eGifts of $5 to $200; a declined card transaction carries 0 cents; a new eGift card's first transaction has kind `egift`; a debit of 0 cents posts nothing.
14. Saved orders: at most 30; adding a saved or past order to the cart skips and lists lines whose item or option was discontinued.
15. Actors: store, program, other_person (eGift senders), user (`user.acted`) and, for register purchases, the scenario's `presented_by`.
16. Validity boundaries: lots, offers and credits are expired when now is at or after `expires_at`; the stored card is expired when now is after 23:59:59 on the last day of its `expires` month; the birthday window includes 23:59:59 on day 3. Items not yet introduced on the pickup date are flagged `out_of_season` and listed under upcoming availability.
17. Store events and order progress: `store.hours_changed` counts an asap or checked-in on-arrival order as outside the new hours only when its local date is among the affected dates (a not-checked-in on-arrival order only when placed on an affected date; scheduled orders by the plain hours rule), so an override for next week does not cancel a preparing asap order; `order.progress` `accepted` defaults to the later of `at` plus the kitchen lead and the current estimate.
18. Quotes and birthday status: `checkout.preview` returns a `quote_token` whenever a quote exists, even with issues, and the token is refused as `quote_changed` once the quoted facts changed; the birthday status is `upcoming` for a future window of a member. Birthday eligibility counts orders that are not cancelled and earned points, and scanned register purchases with points, in the 365 days before the window; a birthday reward counts as used by a line with the birthday discount that is not cancelled, on an order that is not cancelled.
19. Ledger and card references: a ledger `expired` entry uses the lot's own `ref`; every other entry uses the causing order, purchase or adjustment; card transaction refs are the card's own ID for a reload, the counterpart card for transfers and lost-card moves, the triggering debit for auto-reload and its failure, the eGift ID for an eGift, and the caller's value for a refund.
20. Data: the medium drip and cold brew prices of the four price lists come from Toast medians or are derived as round(median / (1 + yearly change)); every other price is synthetic. A store cites the OpenStreetMap aggregate only when its hours lie within the stored per-weekday ranges. Federal holidays use OPM's dates. The Fairgrove storyline (office renovation July to October 2026) lowers order volume in those months; the dip is a storyline fact, not a coverage gap. The generator closes three pinned figures (a register purchase, a point correction and Maren's 06:52 order on 2026-12-03) with ordinary dated records sized at build time.

## Limitations

- One customer per instance; store, program and colleague actions are events.
- Notices to Mail are not stored in the App: the host-run publisher builds them from public tool views when the scenario script calls it after an event (no platform hook yet, issue #135). The App never hears back and stores no notice status.
- The package loads the minimal fixture. The evaluation dataset is loaded with `env.load_seed` and its own bundle.
- Two October 2026 Toast medians rest on a search tool's summary of pages that answered HTTP 403 to scripts; they are confirmed against the pages at the reference capture.
- Two kinds of text read differently from their records. The reason of closure `clo-0006` gives the closure as the store announced it (6:30 to 10:00 AM); the store reopened at 9:20 AM (`seed-evt-1196`), which the closure record shows. The three calendar entries a store's override event made (`cal-0034` to `cal-0036`) carry the App's generic name ("Special hours" or "Closed") and no note, because `store.hours_changed` carries neither.
- A refusal shows the App's own explanation under a short heading, with internal IDs replaced by names and dates written out (the code and the verbatim message stay on the alert as `data-code` and `data-message`), so some sentences keep the App's formal wording.

## What remains

- Reference comparison: pages 1 and 2 are measured by day (`evidence/layout/`, average 0.97, pass); the reference pictures stay outside the package until the owner decides. Pages 5 to 7 wait for the owner's capture or MHTML of a signed-in session; cart and checkout (an account is needed to order ahead) and order status (a real paid order is needed) stay N/A, with the owner's hand-driven capture as their alternative for review.
- The reproduction from a fresh clone by a contributor who did not build the flows (`evidence/README.md` section 9).
- The owner's read-through of `evidence/representative-content.md` (30 orders, all saved orders, the storyline); `contribution/dataset.json` keeps its review status `pending` until then.
- Reviewer confirmation of the invented rules above, the licence mix, and the October 2026 Toast medians.
- Platform dependency: the publisher needs a runner after each committed event (issue #135, owner Infra); until then the scenario script calls it.
