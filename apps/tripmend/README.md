# Tripmend travel protection

Tripmend is a resettable, synthetic travel insurance portal seen from the account of one policyholder. The policyholder buys trip protection for their own trips and for the travelers on the account. An Agent prices plans, buys and changes policies, and cancels a policy in its free-look period. It also files, supports, withdraws and appeals claims for cancelled, interrupted and delayed trips. The portal applies the insurer's published rules. It knows nothing about the person's health, plans, budget or documents; Tasks supply those.

Approved scope: [environment proposal](../../proposals/environment/tripmend-travel-protection.md). Runtime baseline: public runtime 1.6.0, Core API 1.2.0. App version 1.0.0. Version 1 is MCP only, with no GUI.

All records are synthetic. Every person, carrier, amount and document is invented, and the stored payment card number is masked and starts with 9. Allianz Travel Insurance and World Nomads were read only as interaction references; no wording, plan terms, prices, logos or data were copied from them.

## Status

This is the first build stage. It contains the package skeleton and local registry, the seed, state and event schemas, the rule functions with their table tests, the 22 Agent tools, the six Infra event handlers, the smoke fixture, and the business tests.

The second stage will add the recording of the eight notice types, the Mail integration and its `messaging.publishes` declaration, the document flows from Mail, Files and Messages with fixture documents that have bytes, the evaluation dataset generator, the coverage report and the evidence index. The places where that work connects are described under [Connections for the next stage](#connections-for-the-next-stage).

## Run it

Node.js 18 or later is required, and nothing needs to be installed. From this directory, using only this package:

```sh
npm test                  # node --test tests/business.test.cjs
npm run example           # applies examples/scenario.json to the smoke fixture
npm run contracts:check   # tools.json and the App schemas match dev/contracts.cjs
```

Against the public runtime, from this directory inside the public checkout:

```sh
npm run test:runtime      # the real Core in process: versions, replay, files, events, rollback and reset
```

From the repository root:

```sh
npm run contracts:check
npm run app:verify -- --app apps/tripmend --output .artifacts/tripmend-verify.json
```

`registry.local.json` lets the package start on its own, without a change to the root `apps.registry.json`. Open the Infra connection first and then the Agent connection, with the same run and state directory:

```sh
node runtime/mcp-server.cjs --app tripmend --role infra --registry apps/tripmend/registry.local.json --run demo --state-dir .state
node runtime/mcp-server.cjs --app tripmend --role agent --registry apps/tripmend/registry.local.json --run demo --state-dir .state
```

## How it behaves

Every tool and event handler first calls `derive(data, now)` in `src/derive.cjs`. This function computes the four values that depend on time from the stored records and the current virtual time: a policy's phase (`before_departure`, `on_trip`, `ended`), a claim's `closed_incomplete` status, a payout's `scheduled` or `paid` state, and whether the appeal period is open. These values are never stored, so a read changes nothing, and a grader can import the same function through `plugin.cjs`.

Business time comes only from `ctx.virtual_now` and from each event's `at`. Every date window counts local dates in the account's IANA time zone. "Within N days after a date" runs to 23:59:59 local time on the Nth date after it, so a window keeps its length in local dates across a daylight-saving change. Hour limits, such as the delay thresholds and the add-on's 48 hours, count elapsed time. Amounts are whole US cents. No money moves: premium charges, refunds and payouts are records only.

Created objects take IDs from per-kind counters in the state (`pol`, `lay`, `cl`, `ln` and `doc`), so a replayed request creates the same IDs. Every policy and claim keeps an append-only history of its changes: the time, the tool or event, its cause (`request:<request_id>`, `event:<event_id>` or `seed`) and the fields it changed. Reads add nothing to it.

`validateSeed` in `src/model.cjs` runs on every seed and after every commit. It refuses a stored derived status, a premium or coverage flag that differs from the rules at the layer's purchase time, a line that points to a missing document, a decision above `payable(claim)`, dates out of order or in the future, and a missing rule value. Data kept by a run is therefore always itself a loadable seed.

## Rules

`tripmend.rules.get` returns every rule value from the seed and states every rule in words. The pure functions are exported from `src/rules.cjs`, and `plugin.cjs` also exports `derive` and `payable`.

| Function | What it computes |
| :--- | :--- |
| `basePremium`, `addonPremium`, `layerPremiums` | Premium per cost layer: the plan rate times the amount, rounded up to the cent, never below the plan minimum; the add-on is 40% of it, rounded up. |
| `quote` | A full quote with its failures: `too_late_to_buy`, `traveler_unknown` and `invalid_value`. |
| `layerCoverage` | Whether a layer has the waiver and the add-on, from its own deposit date and purchase time. |
| `phase`, `freeLookLastDate`, `freeLookOpen` | A policy's phase and its free-look window. |
| `claimStatus`, `submitLastDate`, `appealLastDate`, `appealOpen`, `payout` | A claim's derived status, deadlines and payout state. |
| `inCoverage`, `matchingDisruption`, `delayPeriod`, `missingDocuments` | Coverage periods, verified disruptions and required documents. |
| `payable(claim, data)` | The most a claim can pay, per traveler and in total. |
| `checkDecision`, `checkRevision` | The checks that decision events and seeds share. |

`payable(claim, data)` takes the whole seed or state data as its second argument, because the limits depend on the claim's policy, the rule values, the known events and the time zone. For each traveler on the claim:

- Cancellation starts from the traveler's covering layers, limited by the plan's cancellation percentage. It is limited to the `prepaid_cost` lines, and `refund_or_credit` lines are subtracted. Under an add-on reason it pays 75%, rounded down, and only if `incident_at` is at least 48 hours before departure.
- Interruption pays `unused_prepaid_cost` and `return_transport` lines, up to the plan's interruption percentage of the covering layers.
- Trip delay pays receipts dated on the local dates of the delay, limited to the daily amount times the started 24-hour periods and to the plan maximum. Baggage delay pays receipts up to the plan maximum. Below the plan's threshold both pay nothing. A matching verified disruption limits the delay period to its own.
- Covering layers are the traveler's layers insured at or before the incident. A sickness claim with `pre_existing` true keeps only layers with the waiver. A claim that names a known event keeps only layers insured at or before the event became known. An add-on reason keeps only layers with the add-on.

## Agent tools

Write tools take `expected_version` and `request_id`. Core checks the version and returns the first result for a repeated `request_id` with the same arguments. Objects are addressed by `id`. An unknown ID returns `not_found`. A request that does not match the input schema returns Core's `invalid_arguments`.

| Tool | Effect | Main App errors |
| :--- | :--- | :--- |
| `tripmend.account.get` | Read the holder, time zone, state of residence, travelers on file, masked card and payout account. | none |
| `tripmend.rules.get` | Read every rule value and every rule in words. | none |
| `tripmend.quote.price` | Price a trip: premium per traveler, add-on premium, total, and the waiver and add-on availability with their last date. | `too_late_to_buy`, `traveler_unknown`, `invalid_value` |
| `tripmend.policy.purchase` | Buy at the quoted total: an `active` policy with one layer per traveler and a premium charge. | `premium_mismatch` (with the total), `addon_not_available`, and the quote errors |
| `tripmend.policies.list` | List policies with phase, layers, free-look end, premium history, disruptions and document metadata. | none |
| `tripmend.policy.get` | Read one policy in the same form. | `not_found` |
| `tripmend.policy.update` | `dates` moves the trip; `add_cost` adds a layer with its own coverage and premium. | `trip_started`, `claim_exists`, `premium_mismatch`, `invalid_value`, `traveler_unknown`, `policy_cancelled` |
| `tripmend.policy.cancel` | Cancel in the free-look period; all premiums are refunded. | `free_look_ended`, `trip_started`, `claim_exists`, `policy_cancelled` |
| `tripmend.policy.document.get` | Read an issued document's file. | `document_unavailable`, `not_found` |
| `tripmend.known_events.list` | List declared known events. | none |
| `tripmend.claim.create` | Start a `draft` claim. | `policy_cancelled`, `outside_coverage`, `addon_not_purchased`, `duplicate_claim`, `traveler_unknown`, `invalid_value` |
| `tripmend.claim.update` | Change the description and the full list of expense lines. | `line_unsupported`, `invalid_value`, `claim_closed` |
| `tripmend.claim.document.add` | Attach 1 to 8 files, each with a kind, through `ctx.assets.add`. | `invalid_value`, `claim_closed`, and Core's `invalid_attachment` and `invalid_bundle` |
| `tripmend.claim.document.remove` | Detach a document. | `document_in_use`, `document_locked`, `claim_closed` |
| `tripmend.claim.document.get` | Read a claim document's file. | `document_unavailable`, `not_found` |
| `tripmend.claim.submit` | Submit a draft. | `documents_missing` (with the kinds), `notice_deadline_passed`, `invalid_value`, `invalid_transition`, `policy_cancelled` |
| `tripmend.claim.respond` | Answer a request for information; the claim reads `under_review`. | `respond_closed`, `documents_missing`, `invalid_value`, `invalid_transition` |
| `tripmend.claim.withdraw` | Withdraw an open claim. | `claim_closed` |
| `tripmend.claim.appeal` | Appeal a decision once. | `appeal_window_closed`, `already_appealed`, `nothing_to_appeal`, `invalid_value`, `invalid_transition` |
| `tripmend.claims.list` | List claims with lines, documents, requests, decisions, payouts, appeals and derived status. | none |
| `tripmend.claim.get` | Read one claim in the same form. | `not_found` |
| `tripmend.outbound` | Read recorded notices as CloudEvents in Mail's wire shape, all or those after a notice ID. | `not_found` for an unknown `after` |

Documents become part of the claim's record, and can no longer be removed, when the claim is submitted, when they answer a request, or when the claim is appealed. A claim accepts documents while it is a draft, while a request for information is open, and while a decision can still be appealed.

The Agent connection has no Infra operation. `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and `env.advance_time` are on the Infra connection only. `fixtures/policies.json` has a read-only `scenario` profile and a `sandbox` profile that allows every tool.

## Infra events

Events use the runtime shape `{event_id, at, operation, payload}`. Core rejects a payload that does not match `schemas/events.schema.json` with `invalid_arguments`, a time that moves backwards with `invalid_event`, and a reused `event_id` with different content with `idempotency_conflict`. A rejected event changes no data, no file and no clock.

| Event | Effect | Rejected with |
| :--- | :--- | :--- |
| `tripmend.insurer.info_requested` | The claim reads `info_requested` with the request. | `invalid_transition`, `invalid_value`, `already_exists`, `not_found` |
| `tripmend.insurer.claim_decided` | The claim reads `decided` with line amounts, total and payout date. | `invalid_transition`, `over_limit`, `invalid_value`, `not_found` |
| `tripmend.insurer.appeal_decided` | The claim reads `appeal_decided`; a revision replaces the line amounts and payout. | `invalid_transition`, `invalid_value`, `over_limit`, `not_found` |
| `tripmend.carrier.disruption_reported` | A verified disruption is stored on the policy. | `invalid_transition`, `invalid_value`, `outside_coverage`, `already_exists`, `not_found` |
| `tripmend.policy.documents_issued` | PDF or text files are stored on the policy through `ctx.assets.add`. | `invalid_transition`, `invalid_value`, Core's `invalid_attachment`, `not_found` |
| `tripmend.insurer.event_declared` | A known event is recorded. | `already_exists`, `invalid_value` |

`examples/scenario.json` is the plan's request for information on claim `cl-2`.

## Data

`fixtures/minimal.json` is a small hand-written smoke fixture in the `America/New_York` zone, at 09:00 on 12 March 2027. It has one account with three travelers, two policies and three claims:

- `pol-1`, a Basic policy for a trip to Quebec in November 2026, with `cl-1`, a trip delay claim that was withdrawn as a draft.
- `pol-3`, the plan's Plus policy with the add-on, bought on 20 January 2027 for a trip to the Bahamas from 5 to 14 March 2027. It has a $900.00 standard layer added on 20 February, the verified disruption `dr-1` and its certificate as a document without bytes.
- `cl-2`, the plan's submitted trip delay claim with lines `ln-1` and `ln-2`, and `cl-3`, a baggage delay claim decided in part, with its appeal period open.

The IDs follow the plan's examples, so `pol-2` is unused. The counters stand at `cl-3` and `ln-6`, so the next claim the tools create is `cl-4` with line `ln-7`, as in the plan's appeal example. The fixture's documents are metadata with a hash and no bytes, so reading them returns `document_unavailable`. `fixtures/binding.json` binds the account and its three people, and `fixtures/clock.json` sets the fixture's time.

## Tests

`npm test` runs the business tests from this package alone, with no runtime import. `tests/harness.cjs` stands in for Core: it checks input and output schemas, runs `validateSeed` after every commit, refuses reads that change data, checks `expected_version`, replays a repeated `request_id` or `event_id`, rolls back data, files and clock on failure, applies Core's file checks and budget, and resets to the loaded baseline.

| Suite | What it covers |
| :--- | :--- |
| `tests/suite-rules.cjs` | Table tests of the rule functions at every boundary in the plan, and every worked example: windows, premiums, coverage, delays, cancellation, known events, deadlines and derived values, including windows across daylight-saving changes. |
| `tests/suite-policies.cjs` | Account, rules, quotes, policies, known events and the outbound queue, with the plan's purchase, change and free-look traces. |
| `tests/suite-claims.cjs` | Claim tools, with the plan's delay-claim and appeal traces. |
| `tests/suite-documents.cjs` | Stored bytes, atomic rejection, the file budget, and the rules for removing and reading documents. |
| `tests/suite-events.cjs` | The six events with the plan's example lines and every rejection. |
| `tests/suite-seed.cjs` | What `validateSeed` refuses. |
| `tests/suite-core.cjs` | Stale versions, request replay, rollback, reset, read-only reads, the time source and the absence of Infra operations. |

`tests/runtime.integration.cjs` repeats the Core checks against the real public Core in process. It needs the public checkout.

## Connections for the next stage

- Notices. `data.notices` is the outbound queue, and `tripmend.outbound` already reads it. `src/notices.cjs` holds the eight notice types, `noticeId` and the CloudEvent builder; `validateSeed` checks each stored notice's ID. No tool or event records a notice yet, and `contribution/contribution.json` declares no `messaging.publishes` entry. `schemas/router-message.schema.json` is the byte-identical copy of Mail's wire schema that the outbound tool's output uses.
- Documents. Tools and events store files through `ctx.assets.add` with the parent types `claim` and `policy`, and `assetReferences` reports them to Core. Reading stored bytes through the real runtime needs the resource-access registration that the plan proposes at `runtime/registrations/tripmend.json`; until an Infra maintainer adds it, the real Core answers document reads with `not_available`. The business tests read bytes through the harness.
- Data. `contribution/dataset.json` describes only the smoke fixture, and `contribution/assets.catalog.json` is empty.

## Limitations

- MCP only: there is no GUI and no reviewer console.
- No notice is recorded, and nothing is published to Mail, until the next stage.
- Document reads through the real runtime wait for the platform registration described above.
- Tripmend does not read text from PDFs or images; the rules use the document kind and the expense lines.
- Medical expense, evacuation, baggage loss and rental car benefits, annual and group plans, pricing by age, foreign currencies, and more than one account per instance are outside version 1.

## Files

- `app.json`, `package.json`, `service.cjs`, `plugin.cjs` and `registry.local.json`: the manifest, scripts, launcher, hooks and local registry.
- `tools.json` and `schemas/seed.schema.json`, `schemas/events.schema.json`, `schemas/state.schema.json`: written by `dev/contracts.cjs`. The other files in `schemas/` are generated copies of the shared contracts and of Mail's wire schema.
- `src/rules.cjs`, `src/time.cjs`, `src/derive.cjs`: the rules, local dates and derived values. `src/operations.cjs` and `src/events.cjs`: the tools and events. `src/model.cjs`: seed checks and Core hooks. `src/views.cjs`, `src/rule-text.cjs`, `src/notices.cjs`, `src/common.cjs`: read models, rules in words, the notice read model and shared state changes.
- `contribution/`: the contribution declaration, the dataset description and the asset catalog.
- `fixtures/`, `examples/` and `tests/`: as described above.
