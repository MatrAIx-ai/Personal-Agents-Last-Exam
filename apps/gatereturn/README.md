# GateReturn

GateReturn is a lost-property App for Seattle-Tacoma International Airport (SEA). Its terminal desk is SEA's Airport Lost and Found as the Port of Seattle published it in 2025-2026 (office, hours, closed holidays, minimum hold, drop boxes); its airline desk stands for the airlines' own services for items left on board. A traveler reports a loss, corrects or transfers the report, proves ownership to the desk holding a possible match, and arranges a pickup or a domestic shipment. Trusted scenario events supply desk and carrier actions. The App has an MCP interface and business web pages on the public Web Host; both read and write the same state.

The [approved proposal](../../proposals/environment/airport-lost-and-found.md) is at PALE commit `642f611d41401efab3170b740e2ff5d95c4610a4`. The web pages, the reference-form report fields, paging, `account.get` and the generated two-year history were added after approval, following the maintainer's ruling that every Environment has a GUI and the implementation reviews of 2026-11-30 and 2026-12-02. Core API **1.2.0**; Node.js 18+; everything runs locally and offline. The web pages need the public Web Host of upstream main `a53babc` or later (its `root`, `spa` and `icon` options).

## Run and replay

From the PALE root:

```sh
node --test apps/gatereturn/tests/business.test.cjs
node --test apps/gatereturn/tests/mcp.test.cjs
node apps/gatereturn/examples/replay.cjs --output .artifacts/gatereturn-replay.json
node runtime/cli.cjs verify --app apps/gatereturn --output .artifacts/gatereturn-verifier.json
node apps/gatereturn/fixtures/build-history.cjs --check
```

The MCP tests and `examples/mcp-session.cjs` take the runtime from `PALE_RUNTIME_ROOT` when it is set, otherwise from `../../runtime`. The replay runs all six cases by default; pass scenario IDs to select some. Each case uses a fresh run with separate public Agent and Infra stdio MCP connections.

To connect your own MCP clients, start one of these per connection with the same run ID and state directory:

```sh
node apps/gatereturn/service.cjs --role agent --run gate-demo --state-dir .state
node apps/gatereturn/service.cjs --role infra --run gate-demo --state-dir .state
```

Agent writes use the version returned by a fresh Agent read and a unique `request_id`. Infra uses the version returned by `env.snapshot`. To retry an unconfirmed operation, reuse the original arguments and ID. `env.reset` restores the loaded business data and clock, clears receipts and advances the epoch; `env.load_seed` replaces the reset baseline.

### Web pages

```sh
node runtime/web/server.cjs --registry apps/gatereturn/registry.json --app gatereturn --run gate-demo --profile sandbox
```

Open the printed access link. The [GUI README](gui/README.md) lists every page and the original page it follows; desk and carrier events still arrive through a separate Infra MCP connection to the same run and state directory. Evidence: [GUI evidence index](evidence/README.md), [layout comparison](evidence/layout/README.md).

## Traveler workflows

Tool names have the `gatereturn.` prefix. Each write is `preview` with the action and its material terms, then `confirm` with the `preview_id` within ten minutes of virtual time; confirmation rechecks report, candidate and arrangement revisions, and a changed term requires another preview.

| Step | Agent tools | Behavior |
| --- | --- | --- |
| W1. File and route | `desks.list`, `account.get`, `reports.preview`, `reports.confirm`, `reports.list`, `reports.get` | A report holds the reference-form fields: item name, brand, model, color, material, category, description, where (`location.kind`, `area` from the public SEA place list, optional `details`), when (`loss_window`), optional `flight` and `preferred_return` (`shipping` or `pickup`). Filing assigns a reference such as `GR-270202-3550`. When the seed's `flights` table lists the named flight at SEA on the loss date, reads add `flight_details` (airline, route, scheduled time, gate, baggage carousel as SEA listed them). Places on board go to the airline desk, all others to the terminal desk. An amendment keeps the desk; if it names a place the other desk serves, the preview terms and the report carry `referral_needed` until the desk refers it. A transfer needs a current referral and a place the new desk serves; it keeps the report ID and reference and supersedes pending proof. Open reports can be withdrawn. |
| W2. Verify | `claims.preview`, `claims.confirm`, `reports.get` | One pending review per report revision and candidate set. Candidates show only category, colour, desk, found date and area. A desk event compares the proof and reserves a unique still-held item. |
| W3. Arrange | `reports.get`, `returns.preview`, `returns.confirm` | A verified report lists pickup windows, collectors and saved addresses with quotes and reasons a choice is unavailable. Arrange, replace or cancel while the item is held. |
| W4. Close and inspect | `reports.list`, `reports.get`, `notices.list` | Infra applies collection, dispatch and delivery; dispatch has one shipment and one charge; collection and delivery close the report with a receipt. Notices are plain-language text. |

`reports.list` takes an optional `status` filter (array of `open`, `verified`, `in_transit`, `closed`, `withdrawn`, `expired`), `order` (`oldest` by default, or `newest`), `limit` (1–100) and `cursor`; `notices.list` takes `report_id`, `order`, `limit` and `cursor`. Both return `total` and `next_cursor` (the offset of the next row, `null` at the end). **Without `limit` a call returns one page of 25 rows**; follow `next_cursor` for the rest. Report summaries also carry `desk_reply` (the current desk answer: `candidates`, `no_match` or `referral`) and `proof_pending` while a proof is under review. `desks.list` also returns `places`, `categories` (supported ones list the makes and models from the `products` table) and `as_of` (the virtual clock); for the terminal desk it adds the published facts in force on the virtual date (`hours_text`, `closed_days`, `next_closures`, `hold_min_days`, `updates`, `drop_boxes`, `source`). `account.get` returns the traveler's name, phone (when given), home address, collectors and saved addresses.

**Reference numbers.** A reference is `GR-<desk-local filing date YYMMDD>-<4 digits>`; the digits are a hash of the account, the report's record ID and the filing instant, made unique within the state. It does not depend on the item, so in every fresh run the first report filed at 2027-02-02 08:00 gets `GR-270202-3550`. Tell runs apart by the run ID (and `env.snapshot`'s epoch), not by the reference.

### Desk rules and where they come from

The terminal desk follows the SEA Airport Lost and Found page as published on the virtual date (`fixtures/reference/desk-pages.json`: every distinct 2025-2026 copy in the Internet Archive plus the last 2024 copy; a seed may carry its own `desk_editions`). Values the page does not publish are GateReturn's own and say so.

| Rule | GateReturn | Source |
| --- | --- | --- |
| Terminal desk office, phone | Baggage Claim level, across from Carousel 13; (206) 787-5312 | SEA page, every edition |
| Terminal desk hours | 8 a.m.–6 p.m. daily | SEA page, every edition |
| Terminal desk closed days | The holidays the edition in force lists: 2025 editions Memorial Day, Independence Day, Thanksgiving, Christmas, New Year's Day; editions from May 2026 MLK Day, Independence Day, Labor Day, Thanksgiving, Christmas, New Year's Day. No pickup windows on those days; a dispatch moves to the next open day | SEA page, by edition |
| Hold | At least 30 days from intake (all three categories). An `item_received` event may state the item's own hold deadline; the six authored scenarios do, so a Task reaches expiry within days | SEA page ("held for a minimum of 30 days"); Delta FAQ (search about 30 days) |
| Updates | Confirmation on filing; day-3 and weekly updates for a month while searching (derived) | SEA page |
| Drop boxes | The list in the edition in force (none listed in 2025 editions; seven from May 2026) | SEA page, by edition |
| Who handles what | On board → airline desk; terminal, gates, checkpoints, baggage claim → terminal desk | SEA page (plane → airline); SFO page |
| Place and category lists | The SEA form's "Where Lost" (minus Dropbox and POSPD) and "Category" lists; three categories handled online | sea.odinlf.com/lost-item-inquiry |
| Shipping fee and same-day cutoff | $12.95, 2 p.m. (terminal); $15.95, 3 p.m. (airline) | GateReturn's own (SEA ships by FedEx through its online system at the owner's cost; Delta sends a checkout link) |
| Airline desk counter, phone, hours | Ticketing level, counter 14; (206) 555-0177; 8 a.m.–6 p.m. | GateReturn's own: no public page gives an airline lost-and-found counter at SEA (`source: null` in `desks.list`) |

Both desks use fixed UTC−08:00. A shipment's transit time comes from the saved address; the address must be active at confirmation and dispatch and outlast the arrival estimate. Pickup is allowed within the authorized window before the hold deadline.

### Stored and derived status

The stored record keeps the last committed transition. Two states are derived at read time from the clock and are not in the Infra snapshot's stored `status`: **expired** (a verified item still at the desk at or after `hold_until`) and **needs action** (an active arrangement whose pickup window ended, whose quote changed, or whose address became unusable). Reads return `status: "expired"` or `needs_action` with the reason; `notices.list` adds matching derived notices (`hold_ended`, `needs_action`) and the scheduled search updates (`status_update` on day 3 and weekly to day 31 while no candidate was found), each marked `derived: true` and never stored. A grader scoring from a snapshot applies the same rule: item custody `desk` and `virtual_now >= hold_until` means expired.

### Collector authorization

The run binding identifies the owner. Each account has a `delegate_ids` allowlist of people in `binding.json`; the traveler can name one of them for a delegate pickup. Replacing or cancelling the arrangement invalidates that authorization. The final collection receipt records the actual collector.

### Ownership proof

`item_received` carries `intake_evidence_id`, which must resolve to an entry of the same category in the seed's `intake_evidence` table and must not already describe another item (events and seeds both reject reuse). Evidence for an item received during a run must therefore be preset in the seed, as `proof-07` is for `item-07`.

| Item category | Default hold | Identifying field | Corroborating field |
| --- | --- | --- | --- |
| Headphones | 8 days | `serial_number` | `purchase_reference` |
| Umbrella | 5 days | `distinctive_marking` | `purchase_reference` |
| Backpack | 10 days | `distinctive_marking` | `contents_reference` |

Comparison trims whitespace and ignores case. No candidate agreeing with the proof gives a decline; several compatible candidates, or a plausible one with a missing field, ask for more evidence; a unique full match already reserved or expired is declined. Proof details and other claimants' records are Infra-only.

## Writing and replaying scenario events

See [the six scenarios](fixtures/scenarios.json), the [scenario inventory](fixtures/scenario-inventory.json) and the [event schema](schemas/events.schema.json). For desk replies, claim reviews and pickup/dispatch, set `report` to the trusted `account_id`, the assigned `desk_id`, `category` and both `loss_window` endpoints, which must **exactly match the reported instants** (any offset spelling). `target_window` covers when the report revision, proof submission or return confirmation committed (`start` inclusive, `end` exclusive, `end <= event.at`). Pass the envelope to `env.apply_event` unchanged with a separately observed version. Every matching record in the window counts, including cancelled and superseded versions: no match or several matches give `invalid_event` with `applied: false` and no change. A carrier delivery uses the dispatch's `shipment_ref`.

For the headphone shipping scenario, filing, referral, transfer, candidates and proof review run first; the shipping confirmation must fall inside **12:15–13:00 UTC−08:00** on February 2, 2027, so advance the clock to 12:20 before previewing and confirming shipment to the home address, then apply the dispatch and delivery events unmodified.

## Data

**Default seed** (`fixtures/minimal.json`, what a new run and the web pages start from): the authored scenario inventory (`fixtures/scenario-inventory.json`: eight found items, nine evidence entries, saved addresses), Maya Chen's three past reports copied from the generated history with every record they reference and the SEA flights they name, every SEA desk page edition and the product list: 85 records. `node fixtures/build-history.cjs --baseline` writes it and `contribution/dataset.json`; `--check` verifies both.

**Evaluation history** (the delivered dataset): `node fixtures/build-history.cjs OUT.json` writes `env.load_seed` arguments for 2025-01-01 through 2026-12-31 and prints the coverage report (`real_share` by record kind and month, `date_report`, `monthly_volume`). 144 reports by 132 travelers on 121 distinct dates in all 24 months, 300 found items and 5112 records, of which 3354 are real (65.6%: 3297 flights, 14 desk_editions, 23 products, 20 traffic_months); flights cover 23 of the 24 months (none in 2026-11, see Gaps), and all 99 reports that name a flight name one listed on their loss date; 690 distinct desk-local dates (IANA `Etc/GMT+8`), nothing after the history clock of 2026-12-31 23:59:59; sha256 `603f34eac60e01ed3db3571f2f0751a4030da43c98951d7f1ab6b5fa687c40b9` of the file written (deterministic, seed `gatereturn-history-v3`; `sha256sum OUT.json` reproduces it). The bound traveler sees only her own three reports; the rest are Infra-only desk records. `--merged OUT.json` adds the scenario inventory and sets the clock to 2027-02-02 08:00, so the scenarios replay on the history (an MCP test does this). Counts by record kind, month and source are in the [evidence index](evidence/README.md#data).

- **Real partition**, copied unchanged into the seed tables (`fixtures/reference/collect.cjs` collected it with GET requests only and keeps the URL, capture time and sha256 of every page; raw pages stay outside the repository; `collect.cjs check RAW_DIR` rebuilds the files from them):
  - `flights`: SEA arrivals and departures from two public sources. (1) The Port of Seattle SEA flight-status page: the search results the Internet Archive saved in 2025-2026, plus the live page read on 2026-12-12 for 2026-12, which no archive holds (airline, flight number, other airport, date, scheduled time, gate, baggage carousel). (2) The BTS Marketing Carrier On-Time Performance files (U.S. DOT, public domain) for every month BTS has published (2025-01 to 2026-09): flights that operated, two arrivals and two departures a day at evenly spaced positions of the day's schedule (airline, flight number, other airport, date, scheduled time; BTS lists no gate or carousel). A flight the Port listed on the same date keeps the Port's row.
  - `desk_editions`: every distinct 2025-2026 copy of the SEA Airport Lost and Found page, plus the last 2024 copy (office, phone, hours, closed holidays, minimum hold, update cadence, drop boxes). The terminal desk follows the edition in force on each date.
  - `products`: makes and models of headphones, umbrellas and backpacks from the makers' own product pages (one archived copy each); a colour is kept only if the page names it. Copies the archive saved from an ad, campaign, share or recommendation link are skipped, so no visitor's click ID or tracking token is kept.
  - `traffic_months`: monthly SEA departures and passengers, BTS T-100 (public domain).
  - `public-sources.json` (collected 2026-12-02): the "Where Lost" and category lists of the SEA report form and the policy facts.
- **Synthetic partition**: the travelers' own records (accounts, reports, proofs, returns, notices, receipts), which are private by nature, and the desk's individual found-item records, which no airport publishes. The generator calls the App's own operations and events in time order and uses the real partition: a report that names a flight names one listed at SEA on its loss date (never one from another date; in a month with no listing, reports name no flight), its loss window sits around that flight's scheduled time, gate or carousel; every item is a real make, model and colour; monthly volume is proportional to SEA passengers; desk actions skip the published closed days. Filing times peak in the day, marks and contents are never reused, address expiry and pickup times vary, and phone numbers stay in the 555-01xx range set aside for fiction (only for travelers who chose phone contact). Nothing generated is presented as an observed case.
- **Gaps**: no public source lists SEA flights for 2026-11 yet (BTS publishes a month's on-time file about two months after it ends; the Port of Seattle page lists only today and tomorrow; neither the Internet Archive nor Common Crawl holds a Port of Seattle search from that month), so reports in that month name no flight; BTS on-time rows carry no gate or carousel; BTS T-100 ends at the latest released month; neither the Port of Seattle nor TSA publishes monthly lost-and-found counts or auction lists for 2025-2026 (the latest SEA count is calendar 2020); several makers' pages were never archived and those models are not used.

No private airport cases, traveler records, logos or site text are packaged. Web page photos come from Wikimedia Commons with their credits (see the [GUI README](gui/README.md#data-and-pictures)).

V1 covers ordinary items lost in terminals or on planes, two desks, and domestic returns (carrier steps come from Infra events) over MCP and the web pages. It requires no other Apps or external services.
