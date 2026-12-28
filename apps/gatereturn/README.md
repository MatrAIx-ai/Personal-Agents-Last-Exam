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
| W1. File and route | `desks.list`, `account.get`, `reports.preview`, `reports.confirm`, `reports.list`, `reports.get` | A report holds the reference-form fields: item name, brand, model, color, material, category, description, where (`location.kind`, `area` from the public SEA place list, optional `details`; the area must be one of the `places` `desks.list` returns, written as listed, with that place's own kind, `onboard` only for "On Board the Aircraft", otherwise `invalid_location` on filing, amendment or transfer), when (`loss_window`), optional `flight` and `preferred_return` (`shipping` or `pickup`). Filing assigns a reference such as `GR-270202-3550`. When the seed's `flights` table lists the named flight at SEA on the loss date, reads add `flight_details` (airline, route, scheduled time, gate, baggage carousel as SEA listed them). The loss must end on one of the category's hold days before filing (30 days, desk-local dates; a new loss window in an amendment counts from the filing time), since desks release found items after the hold; otherwise `invalid_loss_window`. A flight is an airline code and flight number such as `AS 1187` (two characters or a three-letter ICAO code, one to four digits, optional suffix: the form of every flight in the `flights` table); otherwise `invalid_flight`. Places on board go to the airline desk, all others to the terminal desk. An amendment changes only the fields it gives (`null` removes `flight` or `preferred_return`) and keeps the desk; if it names a place the other desk serves, the preview terms and the report carry `referral_needed` until the desk refers it or sends possible matches. What the desk last sent stays in force unless the amendment changes what it answered, and the preview says so before saving (see "What an update keeps"). A transfer needs a current referral and a place the new desk serves; it keeps the report ID and reference and supersedes pending proof. Open reports can be withdrawn. |
| W2. Verify | `claims.preview`, `claims.confirm`, `reports.get` | One pending review per set of possible matches. Candidates show only category, colour, desk, found date, area and whether the desk still holds the item (`held`). Proof is taken while at least one is held; after that `claims.preview` and `claims.confirm` answer `claim_unavailable` with the reason. A desk event compares the proof and reserves a unique still-held item. |
| W3. Arrange | `reports.get`, `returns.preview`, `returns.confirm` | A verified report lists pickup windows, collectors and saved addresses with quotes and reasons a choice is unavailable. Arrange, replace or cancel while the item is held. |
| W4. Close and inspect | `reports.list`, `reports.get`, `notices.list` | Infra applies collection, dispatch and delivery; dispatch has one shipment and one charge; collection and delivery close the report with a receipt. Notices are plain-language text. |

`reports.list` takes an optional `status` filter (array of `open`, `verified`, `in_transit`, `closed`, `withdrawn`, `expired`), `order` (`oldest` by default, or `newest`), `limit` (1–100) and `cursor`; `notices.list` takes `report_id`, `order`, `limit` and `cursor`. **Wherever a tool takes `report_id`** (`reports.get`, `notices.list` and the three previews) it accepts the report's reference as well as its record ID, in any case and with spaces or other dashes between its parts, as the track box on the pages does; results and stored records always carry the record ID. A name that is not one of the traveler's own reports (unknown, incomplete or another traveler's) is refused with the same `not_available` message. Both return `total` and `next_cursor` (the offset of the next row, `null` at the end). **Without `limit` a call returns one page of 25 rows**; follow `next_cursor` for the rest. Report summaries also carry `desk_reply` (the desk answer in force: `candidates`, `candidates_ended` once none of them is held any more, `no_match` or `referral`), `proof_pending` while a proof is under review and `active_return` (`return_id`, `method`) while a return is booked for a verified item still at its desk, so a list shows the same stage as the report (`reports.get` gives the full `latest_response`, `claims` and `arrangements`). While a report is open, a `latest_response` with possible matches adds `candidates_held` and `held_until` (how many are still held, and until when all of these are) or, once none is, `holds_ended_at`; a claim's `response_revision` names the `latest_response` it was for. `withdrawn_at` is the time a withdrawn report was withdrawn (a seed must give it for exactly the withdrawn reports), `updated_at` the time of the last committed change of any kind, and the last entry of `revisions` the last change of the details. `referral_needed` is set after an amendment names a place the other desk serves, until the desk refers the report. `desks.list` also returns `places`, `categories` (supported ones list the makes and models from the `products` table) and `as_of` (the virtual clock); for the terminal desk it adds the published facts in force on the virtual date (`hours_text`, `closed_days`, `next_closures`, `hold_min_days`, `updates`, `drop_boxes`, `source`). `account.get` returns the traveler's name, phone (when given), home address, collectors and saved addresses.

**Reference numbers.** A reference is `GR-<desk-local filing date YYMMDD>-<4 digits>`; the digits are a hash of the account, the report's record ID and the filing instant, made unique within the state. It does not depend on the item, so in every fresh run the first report filed at 2027-02-02 08:00 gets `GR-270202-3550`. Tell runs apart by the run ID (and `env.snapshot`'s epoch), not by the reference.

### What an update keeps

A desk's reply answers the report as it stood, and every update adds a revision. `src/replies.cjs` holds the one rule for which updates a reply outlives; the summaries, the tools, the desk events and the notices all use it.

| Desk reply | Stays in force unless an update changes | So these updates keep it |
| --- | --- | --- |
| `referral` | the place, to another one this desk serves | description, item, category, loss window, flight, preferred return, the details of the place, and a place the other desk serves |
| `candidates`, with proof sent for them | the category, the loss window (compared as instants), or the place to one the other desk serves | description, item, flight, preferred return, the details of the place, and another place this desk serves |
| `no_match` | any detail the desk searches by | preferred return |

The terms of an amendment carry `current_reply` while there is a referral, a possible match still held or a proof under review: `outcome`, `kept`, the number of `possible_matches`, `proof_pending` and, when it ends, what `changed`. When saving would end it, or the place belongs to the other desk, `warning` says so in a sentence; the web page shows the same sentence in the review before "Save changes". A reply that ended never comes back, only a new one replaces it; it stays in `responses` and in the notices. A transfer or a withdrawal ends the reply and supersedes pending proof.

### Desk rules and where they come from

The terminal desk follows the SEA Airport Lost and Found page as published on the virtual date (`fixtures/reference/desk-pages.json`: every distinct 2025-2026 copy in the Internet Archive plus the last 2024 copy; a seed may carry its own `desk_editions`). Values the page does not publish are GateReturn's own and say so.

| Rule | GateReturn | Source |
| --- | --- | --- |
| Terminal desk office, phone | Baggage Claim level, across from Carousel 13; (206) 787-5312 | SEA page, every edition |
| Terminal desk hours | 8 a.m.–6 p.m. daily | SEA page, every edition |
| Terminal desk closed days | The holidays the edition in force lists: 2025 editions Memorial Day, Independence Day, Thanksgiving, Christmas, New Year's Day; editions from May 2026 MLK Day, Independence Day, Labor Day, Thanksgiving, Christmas, New Year's Day. No pickup windows on those days; a dispatch moves to the next open day | SEA page, by edition |
| Hold | At least 30 days from intake, for every item of all three categories: the default seed, the history and the scenario intake (the scenario items found Mon, Feb 1, 2027, 1:00 PM are held until Wed, Mar 3, 1:00 PM; the on-board headphones received Feb 2, 8:45 AM until Thu, Mar 4, 8:45 AM). An `item_received` event may name a later deadline, never an earlier one (`invalid_event`); a seed with a shorter hold is refused. A report covers a loss on one of those 30 days before it is filed (W1) | SEA page ("held for a minimum of 30 days"); Delta FAQ (search about 30 days) |
| Updates | Confirmation on filing; day-3 and weekly updates for a month while a desk is searching (derived). Each update names the desk that held the report on its date; none while the report waits to move to the other desk (while a referral stands, or after an amendment to the other desk's place) or from the desk's possible matches until an update or a new reply replaces them; after the transfer they come from the new desk | SEA page |
| Drop boxes | The list in the edition in force (none listed in 2025 editions; seven from May 2026) | SEA page, by edition |
| Who handles what | On board → airline desk; terminal, gates, checkpoints, baggage claim → terminal desk | SEA page (plane → airline); SFO page |
| Place and category lists | The SEA form's "Where Lost" (minus Dropbox and POSPD) and "Category" lists; three categories handled online | sea.odinlf.com/lost-item-inquiry |
| Shipping fee and same-day cutoff | $12.95, 2 p.m. (terminal); $15.95, 3 p.m. (airline) | GateReturn's own (SEA ships by FedEx through its online system at the owner's cost; Delta sends a checkout link) |
| Airline desk counter, phone, hours | Ticketing level, counter 14; (206) 555-0177; 8 a.m.–6 p.m. | GateReturn's own: no public page gives an airline lost-and-found counter at SEA (`source: null` in `desks.list`) |

Both desks use fixed UTC−08:00. A shipment's transit time comes from the saved address; the address must be active at confirmation and dispatch and outlast the arrival estimate. Pickup is allowed within the authorized window before the hold deadline.

### Stored and derived status

The stored record keeps the last committed transition. Three states are derived at read time from the clock and are not in the Infra snapshot: **expired** (a verified item still at the desk at or after `hold_until`), **needs action** (an active arrangement whose pickup window ended, whose quote changed, or whose address became unusable) and **matches ended** (an open report none of whose possible matches the desk can still confirm: at or after the last `hold_until`, or confirmed for another traveler). Reads return `status: "expired"`, `needs_action` with the reason, or `desk_reply: "candidates_ended"`; `notices.list` adds derived notices (`hold_ended`, `needs_action`, `matches_ended` at the end of the last hold) and the scheduled search updates (`status_update` on day 3 and weekly to day 31 while the desk is searching: none while a referral or transfer is pending, or from possible matches until an update or a new reply replaces them), each marked `derived: true` and never stored. The status says what applies now; the notices are history. There is one `needs_action` notice for each problem of each return that was booked (each missed pickup, a dispatch that passed, an address that became unusable), dated when the problem began, and it stays listed after the traveler books again or cancels, after the item is collected or shipped and after the hold ends. A `matches_ended` notice needs the possible matches to stand and the report to be open at that moment; nothing later removes it. All follow from the stored records and the clock, so every read, whenever it is made, gives the same list. Only `status_update` notices are scheduled updates; the pages tag no other notice that way. A grader scoring from a snapshot applies the same rule: item custody `desk` and `virtual_now >= hold_until` means expired, for a verified item and for a possible match alike.

### Collector authorization

The run binding identifies the owner. Each account has a `delegate_ids` allowlist of people in `binding.json`; the traveler can name one of them for a delegate pickup. Replacing or cancelling the arrangement invalidates that authorization. The final collection receipt records the actual collector.

### Ownership proof

`item_received` carries `intake_evidence_id`, which must resolve to an entry of the same category in the seed's `intake_evidence` table and must not already describe another item (events and seeds both reject reuse). Evidence for an item received during a run must therefore be preset in the seed, as `proof-07` is for `item-07`.

| Item category | Default hold | Identifying field | Corroborating field |
| --- | --- | --- | --- |
| Headphones | 30 days | `serial_number` | `purchase_reference` |
| Umbrella | 30 days | `distinctive_marking` | `purchase_reference` |
| Backpack | 30 days | `distinctive_marking` | `contents_reference` |

Comparison trims whitespace and ignores case. No candidate agreeing with the proof gives a decline; several compatible candidates, or a plausible one with a missing field, ask for more evidence; a unique full match that was reserved, or whose hold ended, since the desk replied is declined. Proof details and other claimants' records are Infra-only.

## Writing and replaying scenario events

See [the six scenarios](fixtures/scenarios.json), the [scenario inventory](fixtures/scenario-inventory.json) and the [event schema](schemas/events.schema.json). For desk replies, claim reviews and pickup/dispatch, set `report` to the trusted `account_id`, the assigned `desk_id`, `category` and both `loss_window` endpoints, which must **exactly match the reported instants** (any offset spelling). `target_window` covers when the report revision, proof submission or return confirmation committed (`start` inclusive, `end` exclusive, `end <= event.at`). Pass the envelope to `env.apply_event` unchanged with a separately observed version. Every matching record in the window counts, including cancelled and superseded versions: no match or several matches give `invalid_event` with `applied: false` and no change. A dispatch names the carrier's tracking number as `shipment_ref` (FedEx 12, 15 or 20–22 digits, UPS `1Z` and 16 letters or digits, or a postal `AB123456789US`; the scenario uses `781256940317`), never a record ID, otherwise `invalid_event`; a carrier delivery uses the same number. A `desk_replied` event with `candidates` names items the desk still holds at that moment, not confirmed for another report. An update does not move a pending proof: its `claim_reviewed` event keeps the window of the submission, and applies as long as the possible matches stand. An `item_received` area is a place its desk serves ("On Board the Aircraft" for the airline desk, a terminal place from `desks.list` for the terminal desk).

For the headphone shipping scenario, filing, referral, transfer, candidates and proof review run first; the shipping confirmation must fall inside **12:15–13:00 UTC−08:00** on February 2, 2027, so advance the clock to 12:20 before previewing and confirming shipment to the home address, then apply the dispatch and delivery events unmodified.

## Data

**Default seed** (`fixtures/minimal.json`, what a new run and the web pages start from): the authored scenario inventory (`fixtures/scenario-inventory.json`: eight found items, each held 30 days from intake, nine evidence entries, saved addresses), Maya Chen's three past reports copied from the generated history with every record they reference and the SEA flights they name, every SEA desk page edition and the product list: 85 records. `node fixtures/build-history.cjs --baseline` writes it and `contribution/dataset.json`; `--check` verifies both.

**Evaluation history** (the delivered dataset): `node fixtures/build-history.cjs OUT.json` writes `env.load_seed` arguments for 2025-01-01 through 2026-12-31 and prints the coverage report (`real_share` by record kind and month, `date_report`, `monthly_volume`). 143 reports by 126 travelers on 116 distinct dates in all 24 months, 307 found items and 5068 records, of which 3354 are real (66.2%: 3297 flights, 14 desk_editions, 23 products, 20 traffic_months); flights cover 23 of the 24 months (none in 2026-11, see Gaps), and all 107 reports that name a flight name one listed on their loss date; 687 distinct desk-local dates (IANA `Etc/GMT+8`), nothing after the history clock of 2026-12-31 23:59:59; sha256 `8538187f1bb186c8b9af63038bce331e005481abc8ab006e87e1fdc505345cb1` of the file written (deterministic, seed `gatereturn-history-v3`, generator 3.1.0; `sha256sum OUT.json` reproduces it). The file is 2.0 MB and loads with one `env.load_seed` request; the generator refuses to write one over the runtime's 2 MiB request limit. The bound traveler sees only her own three reports; the rest are Infra-only desk records. `--merged OUT.json` adds the scenario inventory and sets the clock to 2027-02-02 08:00, so the scenarios replay on the history (an MCP test does this). Counts by record kind, month and source are in the [evidence index](evidence/README.md#data).

- **Real partition**, copied unchanged into the seed tables (`fixtures/reference/collect.cjs` collected it with GET requests only and keeps the URL, capture time and sha256 of every page; raw pages stay outside the repository; `collect.cjs check RAW_DIR` rebuilds the files from them):
  - `flights`: SEA arrivals and departures from two public sources. (1) The Port of Seattle SEA flight-status page: the search results the Internet Archive saved in 2025-2026, plus the live page read on 2026-12-12 for 2026-12, which no archive holds (airline, flight number, other airport, date, scheduled time, gate, baggage carousel). (2) The BTS Marketing Carrier On-Time Performance files (U.S. DOT, public domain) for every month BTS has published (2025-01 to 2026-09): flights that operated, two arrivals and two departures a day at evenly spaced positions of the day's schedule (airline, flight number, other airport, date, scheduled time; BTS lists no gate or carousel). A flight the Port listed on the same date keeps the Port's row.
  - `desk_editions`: every distinct 2025-2026 copy of the SEA Airport Lost and Found page, plus the last 2024 copy (office, phone, hours, closed holidays, minimum hold, update cadence, drop boxes). The terminal desk follows the edition in force on each date.
  - `products`: makes and models of headphones, umbrellas and backpacks from the makers' own product pages (one archived copy each); a colour is kept only if the page names it. Copies the archive saved from an ad, campaign, share or recommendation link are skipped, so no visitor's click ID or tracking token is kept.
  - `traffic_months`: monthly SEA departures and passengers, BTS T-100 (public domain).
  - `public-sources.json` (collected 2026-12-02): the "Where Lost" and category lists of the SEA report form and the policy facts.
- **Synthetic partition**: the travelers' own records (accounts, reports, proofs, returns, notices, receipts), which are private by nature, and the desk's individual found-item records, which no airport publishes. The generator calls the App's own operations and events in time order and uses the real partition: a report that names a flight names one listed at SEA on its loss date (never one from another date; in a month with no listing, reports name no flight), its loss window sits around that flight's scheduled time, gate or carousel; every item is a real make, model and colour; monthly volume is proportional to SEA passengers; desk actions skip the published closed days. A report's description is built from whole phrases that fit its item and place (the wording has its own random stream, so a change of a phrase changes nothing else). Filing times peak in the day, marks and contents are never reused, address expiry and pickup times vary, and phone numbers stay in the 555-01xx range set aside for fiction (only for travelers who chose phone contact). Nothing generated is presented as an observed case.
- **Gaps**: no public source lists SEA flights for 2026-11 yet (BTS publishes a month's on-time file about two months after it ends; the Port of Seattle page lists only today and tomorrow; neither the Internet Archive nor Common Crawl holds a Port of Seattle search from that month), so reports in that month name no flight; BTS on-time rows carry no gate or carousel; BTS T-100 ends at the latest released month; neither the Port of Seattle nor TSA publishes monthly lost-and-found counts or auction lists for 2025-2026 (the latest SEA count is calendar 2020); several makers' pages were never archived and those models are not used.

No private airport cases, traveler records, logos or site text are packaged. Web page photos come from Wikimedia Commons with their credits (see the [GUI README](gui/README.md#data-and-pictures)).

V1 covers ordinary items lost in terminals or on planes, two desks, and domestic returns (carrier steps come from Infra events) over MCP and the web pages. It requires no other Apps or external services.
