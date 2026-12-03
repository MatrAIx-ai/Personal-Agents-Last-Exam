# GateReturn

GateReturn is a lost-property App for a fictional airport and airline desk. A traveler reports a loss, corrects or transfers the report, proves ownership to the desk holding a possible match, and arranges a pickup or a domestic shipment. Trusted scenario events supply desk and carrier actions. The App has an MCP interface and business web pages on the public Web Host; both read and write the same state.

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
| W1. File and route | `desks.list`, `account.get`, `reports.preview`, `reports.confirm`, `reports.list`, `reports.get` | A report holds the reference-form fields: item name, brand, model, color, material, category, description, where (`location.kind`, `area` from the public SEA place list, optional `details`), when (`loss_window`), optional `flight` and `preferred_return` (`shipping` or `pickup`). Filing assigns a reference such as `GR-270202-3550`. Places on board go to the airline desk, all others to the terminal desk. An amendment keeps the desk; if it names a place the other desk serves, the preview terms and the report carry `referral_needed` until the desk refers it. A transfer needs a current referral and a place the new desk serves; it keeps the report ID and reference and supersedes pending proof. Open reports can be withdrawn. |
| W2. Verify | `claims.preview`, `claims.confirm`, `reports.get` | One pending review per report revision and candidate set. Candidates show only category, colour, desk, found date and area. A desk event compares the proof and reserves a unique still-held item. |
| W3. Arrange | `reports.get`, `returns.preview`, `returns.confirm` | A verified report lists pickup windows, collectors and saved addresses with quotes and reasons a choice is unavailable. Arrange, replace or cancel while the item is held. |
| W4. Close and inspect | `reports.list`, `reports.get`, `notices.list` | Infra applies collection, dispatch and delivery; dispatch has one shipment and one simulated charge; collection and delivery close the report with a receipt. Notices are plain-language text. |

`reports.list` takes an optional `status` filter (array of `open`, `verified`, `in_transit`, `closed`, `withdrawn`, `expired`), `order` (`oldest` by default, or `newest`), `limit` (1–100) and `cursor`; `notices.list` takes `report_id`, `order`, `limit` and `cursor`. Both return `total` and `next_cursor` (the offset of the next row, `null` at the end). Without `limit` they return everything, as before. `desks.list` also returns `places`, `categories` and `as_of` (the virtual clock); `account.get` returns the traveler's name, phone, home address, collectors and saved addresses.

### Desk policy (fictional) and the public reference values

GateReturn defines its own desks, holds, hours, cutoffs and fees (proposal line 8). The public values below are from `fixtures/reference/public-sources.json`, collected 2026-12-02; the short holds let a scenario reach expiry within days.

| Parameter | GateReturn (fictional) | Public reference |
| --- | --- | --- |
| Terminal desk hours | 08:00–17:00 daily, dispatch cutoff 14:00, ship-back $12.95 | SEA Lost and Found: 8 a.m.–6 p.m. daily; FedEx shipping through the online system |
| Airline desk hours | 08:00–18:00 daily, cutoff 15:00, $15.95 | Delta: search about 30 days; shipping paid through a checkout link after verification |
| Hold | Umbrellas 5 days, headphones 8, backpacks 10, from intake | SEA: at least 30 days; unclaimed items donated after 30 days |
| Updates | Confirmation on filing; day-3 and weekly updates for a month while searching (derived) | SEA: email on filing, update on day 3, then weekly for a month |
| Who handles what | On board → airline desk; terminal, gates, checkpoints, baggage claim → terminal desk | SEA: plane → airline; SFO: airplane, airline gate or lounge → airline; public areas → airport |
| Place and category lists | The SEA form's "Where Lost" (minus Dropbox and POSPD) and "Category" lists; three categories handled online | sea.odinlf.com/lost-item-inquiry |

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

**Default seed** (`fixtures/minimal.json`, what a new run and the web pages start from): the authored scenario inventory (`fixtures/scenario-inventory.json`: eight found items, nine evidence entries, saved addresses) plus Maya Chen's three past reports copied from the generated history with every record they reference: 45 records. `node fixtures/build-history.cjs --baseline` writes it; `--check` verifies it.

**Evaluation history** (the delivered dataset): `node fixtures/build-history.cjs OUT.json` writes `env.load_seed` arguments for 2025-01-01 through 2026-12-31: 145 traveler accounts, 156 reports on 144 distinct dates in all 24 months (3 to 15 per month), 314 found items (including lookalikes and unclaimed items) and 1,835 records dated on 460 distinct desk-local dates (IANA `Etc/GMT+8`), with nothing after the history clock of 2026-12-31 23:59:59; sha256 `ff3c3d119605a074363d79894f0a04a8b5775a56d26778d1833925aaa3f92926` of the file written (deterministic, seed `gatereturn-history-v2`; `sha256sum OUT.json` reproduces it). The bound traveler sees only her own three reports; the rest are Infra-only desk records. `--merged OUT.json` adds the scenario inventory and sets the clock to 2027-02-02 08:00, so the scenarios replay on the history (an MCP test does this). Counts by month and source are in the [evidence index](evidence/README.md#data).

- **Real partition** (`fixtures/reference/public-sources.json`, collected 2026-12-02 from nine public SEA, SFO and Delta pages with URL, capture time and text sha256): the "Where Lost" and category lists of the SEA report form, which the App and the generator use directly, and the public policy and volume facts the fictional desk values are compared with. It contains no case records.
- **Synthetic partition**: every traveler, report, item, proof, decision, return and notice. The generator calls the App's own operations and events in time order, with seasonal monthly volume, times sampled around flight banks, brand-specific serial and order numbers, lookalike candidates, plausible fictional addresses (US cities; Canada, Korea and Australia for travelers abroad, as SEA's international shipments) and every outcome the App supports. Nothing generated is presented as an observed case.

No private airport cases, traveler records, logos or site text are packaged. Web page photos come from Wikimedia Commons with their credits (see the [GUI README](gui/README.md#data-and-pictures)).

V1 covers ordinary items lost in terminals or on planes, two desks, and simulated domestic returns over MCP and the web pages. It requires no other Apps or external services.
