# Tripmend travel protection

Tripmend is a resettable, synthetic travel insurance portal seen from the account of one policyholder. The policyholder buys trip protection for their own trips and for the travelers on the account. An Agent prices plans, buys and changes policies, and cancels a policy in its free-look period. It also files, supports, withdraws and appeals claims for cancelled, interrupted and delayed trips. The portal applies the insurer's published rules. It knows nothing about the person's health, plans, budget or documents; Tasks supply those.

Approved scope: [environment proposal](../../proposals/environment/tripmend-travel-protection.md). Runtime baseline: public runtime 1.6.0, Core API 1.2.0. App version 1.0.0. Version 1 is MCP only, with no GUI.

All records are synthetic. Every person, carrier, business, amount and document is invented, every address uses `.example`, and the stored payment card numbers are masked and start with 9. Allianz Travel Insurance and World Nomads were read only as interaction references; no wording, plan terms, prices, logos or data were copied from them.

## Status

The MCP scope of the plan is built: the 22 Agent tools, the six Infra events, the rule functions with their table tests, the eight notice types delivered to the real Mail App through Infra's router, documents with bytes and the document workflow from Mail, Files and Messages, the evaluation dataset of twelve accounts with its coverage report, and the [evidence index](evidence/README.md).

One question stays with the reviewer. Reading stored document bytes through the real runtime needs the resource-access registration that the plan proposes at `runtime/registrations/tripmend.json`. This package does not add it, because an Infra maintainer decides on it. Until then the real Core answers `tripmend.claim.document.get` and `tripmend.policy.document.get` with `not_available` for a stored file, and the tests assert that answer.

## Run it

Node.js 18 or later is required, and nothing needs to be installed. From this directory, using only this package:

```sh
npm test                  # node --test tests/business.test.cjs
npm run example           # applies examples/scenario.json to the smoke fixture
npm run contracts:check   # tools.json and the App schemas match dev/contracts.cjs
npm run dataset:check     # data/evaluation/, assets/ and the catalogs match scripts/generate-dataset.cjs
```

Against the public runtime, from this directory inside the public checkout:

```sh
npm run test:runtime      # the real Core in process: versions, replay, files, events, rollback and reset
npm run test:mail         # notices delivered to the real Mail 1.3.0 through Infra's router
npm run test:documents    # files read from the real Mail, Files and Messages and attached to a claim
npm run test:evaluation   # every evaluation seed loaded with env.load_seed and read back
npm run evidence          # reruns the last three and rewrites their reports under evidence/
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

Every event except a disruption report records a notice; see [Notices](#notices). `examples/scenario.json` is the plan's request for information on claim `cl-2`.

## Notices

Tripmend records a notice for the policyholder in the same commit as the change it reports. The notice is a stored record in `data.notices` with a type, time, source object, sequence number, title and text. Its ID is `tripmend-` and the first eight hexadecimal characters of a SHA-256 over the source object, the type, the sequence number and the text.

| Notice type | Recorded by | Source object |
| :--- | :--- | :--- |
| `policy_purchased` | `tripmend.policy.purchase` | the policy |
| `policy_changed` | `tripmend.policy.update`, for new dates and for an added cost | the policy |
| `policy_cancelled_free_look` | `tripmend.policy.cancel` | the policy |
| `policy_documents_issued` | `tripmend.policy.documents_issued` | the policy |
| `known_event_declared` | `tripmend.insurer.event_declared`, once for each active policy whose trip has not ended and that goes to one of the event's regions | the policy |
| `info_requested` | `tripmend.insurer.info_requested` | the claim |
| `claim_decided` | `tripmend.insurer.claim_decided` | the claim |
| `appeal_decided` | `tripmend.insurer.appeal_decided` | the claim |

The texts give amounts, dates and plan names, but never name a document, so the Agent must read the record in Tripmend. The request for information gives the plan's example text word for word. `examples/notices.json` holds one notice of each type, rebuilt and compared by `tests/suite-notices.cjs`.

`tripmend.outbound` returns the notices as CloudEvents in Mail's wire shape (`channel.email`, `org.pale.mail.notification.v1`), addressed to the policyholder's person reference. The contribution declares the matching `messaging.publishes` entry with `schemas/router-message.schema.json`, a byte-identical copy of Mail's wire schema. `infra/sender.cjs` is the host-side step: it reads new notices on an Agent connection and publishes each one with `router.publish` on Infra's publisher connection, using the notice ID as the request ID, so a retry returns the first receipt. It never writes to Tripmend. `infra/router.config.json` grants the account `tripmend-dana` the Mail account `mail-dana`; `infra/router.no-grant.config.json` grants nothing. Tripmend runs without Mail: notices are then recorded and nothing is published.

## Documents

Claim documents have a kind from the rules; policy documents are issued by the insurer as PDF or text. Both are stored through Core's `ctx.assets.add` with their claim or policy as parent, and `assetReferences` reports them to Core. Files are PDF, UTF-8 text, PNG or JPEG, 1 to 8 per call, in the shared file shape of Mail's and Files' tools. An image carries its width and height in `media`, as those tools return it; Core refuses an image without them. A document kept only as metadata, with its name, type, size and hash, answers `document_unavailable`.

`tests/documents.integration.cjs` follows the plan's document workflow with the real Apps. A carrier's delay letter arrives in Mail, Dana stores a hotel receipt in Files, and her co-traveler sends a taxi receipt in Messages. The Agent reads each file with `mail.attachment.get`, `files.read` and `messages.attachment.read`, and passes the same file object to `tripmend.claim.document.add`. Tripmend stores the same bytes and hash, the source Apps do not change, a wrong hash changes nothing, and the claim is then submitted with these documents. Reading the stored bytes back answers `not_available` until the registration is added.

## Data

### Smoke fixture

`fixtures/minimal.json` is a small hand-written smoke fixture in the `America/New_York` zone, at 09:00 on 12 March 2027. It has one account with three travelers, two policies and three claims:

- `pol-1`, a Basic policy for a trip to Ontario in November 2026, with `cl-1`, a trip delay claim that was withdrawn as a draft.
- `pol-3`, the plan's Plus policy with the add-on, bought on 20 January 2027 for a trip to the Bahamas from 5 to 14 March 2027. It has a $900.00 standard layer added on 20 February, the verified disruption `dr-1` and its certificate, which is the plan's 115-byte example file.
- `cl-2`, the plan's submitted trip delay claim with lines `ln-1` and `ln-2`, and `cl-3`, a baggage delay claim decided in part, with its appeal period open.

The IDs follow the plan's examples, so `pol-2` is unused. The counters stand at `cl-3` and `ln-6`, so the next claim the tools create is `cl-4` with line `ln-7`, as in the plan's appeal example. The fixture also holds the six notices that its own history records. Its eight documents have small generated files under `assets/fixture/`, declared in `contribution/assets.catalog.json`, so Core loads them with the fixture. `fixtures/binding.json` binds the account and its three people, and `fixtures/clock.json` sets the fixture's time.

### Evaluation dataset

`scripts/generate-dataset.cjs` writes the evaluation dataset of the plan with the fixed seed `tripmend-evaluation-v1`. It replays the two-year story of twelve policyholder accounts through Tripmend's own tool and event handlers, so every premium, coverage flag, notice and decision is the one a live run computes. Three accounts are in each of `America/New_York`, `America/Chicago`, `America/Denver` and `America/Los_Angeles`, and each is a separate seed under `data/evaluation/<account>/` with its binding, clock (18:00 local time on 31 December 2026) and asset catalog.

Across 2025 and 2026 the dataset has 120 policies, 6 of them cancelled in their free-look period, 50 claims that end in every stored status, every decision and appeal outcome and `closed_incomplete`, 10 known events declared in every seed and 30 verified disruptions. Its records fall on 452 distinct local dates counted in `America/New_York`, with every month covered. Documents dated from 1 July 2026 keep generated files under `assets/evaluation/<account>/`, at most 40 files and 600 KiB per seed; older documents keep only their name, type, size and hash. In all, 115 of 283 documents keep files, 156,309 bytes.

[`data/evaluation/coverage.md`](data/evaluation/coverage.md) and `coverage.json` report occurrences per month for purchase, departure, incident, submission and decision, distinct dates per account and overall, the statuses at each clock, months without records and the hash of every output file. Every record is synthetic, because real claim files are private. `contribution/dataset.evaluation.json` describes the dataset; when a seed is loaded, it is that seed's bundle dataset. `contribution/dataset.json` still counts the smoke fixture, because Core checks that file's counts against the fixture it loads with the package.

## Tests

`npm test` runs the business tests from this package alone, with no runtime import. `tests/harness.cjs` stands in for Core: it checks input and output schemas, runs `validateSeed` after every commit, refuses reads that change data, checks `expected_version`, replays a repeated `request_id` or `event_id`, rolls back data, files and clock on failure, applies Core's file checks, image size check and budget, loads the package catalog's files, and resets to the loaded baseline.

| Suite | What it covers |
| :--- | :--- |
| `tests/suite-rules.cjs` | Table tests of the rule functions at every boundary in the plan, and every worked example: windows, premiums, coverage, delays, cancellation, known events, deadlines and derived values, including windows across daylight-saving changes. |
| `tests/suite-policies.cjs` | Account, rules, quotes, policies and known events, with the plan's purchase, change and free-look traces. |
| `tests/suite-notices.cjs` | The eight notice types, the outbound queue, the plan's notice text and `examples/notices.json`. |
| `tests/suite-claims.cjs` | Claim tools, with the plan's delay-claim and appeal traces. |
| `tests/suite-documents.cjs` | Stored bytes, atomic rejection, the file budget, and the rules for removing and reading documents. |
| `tests/suite-events.cjs` | The six events with the plan's example lines and every rejection. |
| `tests/suite-seed.cjs` | What `validateSeed` refuses. |
| `tests/suite-core.cjs` | Stale versions, request replay, rollback, reset, read-only reads, the time source and the absence of Infra operations. |
| `tests/suite-datasets.cjs` | The generator reproduces every file; the dataset's counts, statuses, dates and file budget; every seed obeys the rules. |

Four tests need the public checkout and run the real runtime:

| Test | What it covers |
| :--- | :--- |
| `tests/runtime.integration.cjs` | The Core checks against the real Core in process. |
| `tests/mail.integration.cjs` | Notices in the real Mail inbox, joined to the committed receipt; a duplicate publish delivered once; a refused grant and an unknown recipient leaving both Apps unchanged. |
| `tests/documents.integration.cjs` | Files from the real Mail, Files and Messages attached to a claim with the same bytes. |
| `tests/evaluation.integration.cjs` | Every evaluation seed loaded with `env.load_seed` and its files, and read back through the Agent tools. |

## Readings of the proposal

Where the plan left a rule open, the App applies the readings below. The reviewer accepted the first sixteen after the first build stage.

1. A cancellation pays the smaller of the traveler's covering layers and the declared prepaid cost, minus refunds and credits, and never less than zero. The other reading subtracts credits from the prepaid cost first; both give the plan's $1,800.00.
2. The minimum premium applies to each cost layer, so a $100.00 cost added on Plus pays $30.00.
3. The add-on premium is 40% of each layer's base premium, rounded up. A layer added later inside its window also pays the add-on premium. The add-on payout of 75% is rounded down.
4. A trip's length counts both its departure and its return date, so 5 to 14 March is 10 days.
5. The trip delay and baggage delay limits apply to each traveler on the claim.
6. A layer insured after the incident does not cover it. The plan does not say this; it is an addition.
7. Only a sickness or injury claim answers `pre_existing`.
8. A layer insured at exactly the time a known event became known is still covered.
9. A verified disruption matches by kind: a delay matches a trip delay claim, a baggage delay matches a baggage delay claim, and a cancellation matches an interruption claim. "The same period" means overlapping periods.
10. A disruption must start during the trip, but it may end after the return date.
11. The add-on's 48 hours are measured to departure from the claim's `incident_at`.
12. A request's `respond_by` comes from the event. The 30-day limit is stated in the rules but not enforced on the event.
13. For `claim_exists`, a claim counts as submitted once it was submitted, even if it was withdrawn later.
14. A decided claim for the same policy, type and incident date blocks a new one; a withdrawn or `closed_incomplete` claim does not.
15. A decision names every line of the claim exactly once, and `payout_on` is given exactly when something is paid.
16. A revised appeal decision replaces the first decision's line amounts and payout.

The second stage added these readings:

- A known event is told only to active policies whose trip has not ended and that go to one of its regions, with the policy as the notice's source object. A trip that is over can no longer be affected.
- Notice texts give amounts and dates but no document names, as the plan's example does for the request for information.
- Evaluation documents keep their files when they are dated from 1 July 2026, within 40 files and 600 KiB per seed. Their catalogs are in `data/evaluation/<account>/`, not in `contribution/assets.catalog.json`, because Core loads the package catalog with the smoke fixture, checks that every file belongs to a fixture record, and allows 64 files per instance.
- The fixture's card slip for the swimsuit is a PNG rather than a JPEG, because Core requires image dimensions that a small generated JPEG would not have.

The App adds these failure codes where the plan names none: `invalid_transition` for submitting a claim that is not a draft, answering without an open request, or appealing a claim that is not decided; `policy_cancelled` for changing, cancelling or submitting against a cancelled policy; `traveler_unknown` for a traveler who is not on the policy; and `already_exists` for a reused request or disruption ID. An event with an unknown operation is refused by Core with `invalid_arguments`, because Core checks the event schema first.

The plan does not name reason codes, expense categories or document kinds, so the rules define them. The listed reasons are `sickness_injury`, `carrier_weather_cancellation`, `jury_duty_subpoena`, `layoff`, `home_uninhabitable` and `named_storm`; they cover cancellation and interruption. The add-on reasons, for cancellation only, are `change_of_plans`, `work_obligation` and `fear_of_travel`. A trip delay claim has the reason `carrier_delay`, and a baggage delay claim `carrier_baggage_delay`. A cancellation has the expense categories `prepaid_cost` and `refund_or_credit`; an interruption `unused_prepaid_cost` and `return_transport`; a trip delay `lodging`, `meals` and `local_transport`; and a baggage delay `essentials`. The document kinds are `carrier_notice`, `receipt`, `invoice`, `refund_statement`, `cancellation_confirmation`, `medical_statement`, `court_summons`, `termination_letter`, `damage_report`, `bank_statement` and `other`. `tripmend.rules.get` returns all three lists with the documents each claim type and reason requires.

## Limitations

- MCP only: there is no GUI and no reviewer console.
- A runner must call `infra/sender.cjs` to publish notices; Tripmend itself never publishes.
- Document reads through the real runtime wait for the platform registration described under Status.
- Tripmend does not read text from PDFs or images; the rules use the document kind and the expense lines.
- Medical expense, evacuation, baggage loss and rental car benefits, annual and group plans, pricing by age, foreign currencies, and more than one account per instance are outside version 1.

## Files

- `app.json`, `package.json`, `service.cjs`, `plugin.cjs` and `registry.local.json`: the manifest, scripts, launcher, hooks and local registry.
- `tools.json` and `schemas/seed.schema.json`, `schemas/events.schema.json`, `schemas/state.schema.json`: written by `dev/contracts.cjs`. The other files in `schemas/` are generated copies of the shared contracts and of Mail's wire schema.
- `src/rules.cjs`, `src/time.cjs`, `src/derive.cjs`: the rules, local dates and derived values. `src/operations.cjs` and `src/events.cjs`: the tools and events. `src/model.cjs`: seed checks and Core hooks. `src/views.cjs`, `src/rule-text.cjs`, `src/notices.cjs`, `src/common.cjs`: read models, rules in words, the notice read model and shared state changes.
- `contribution/`: the contribution declaration, the descriptions of the smoke fixture and the evaluation dataset, and the package asset catalog.
- `infra/`: the host-side sender and the router configurations.
- `scripts/`: the document builders, the fixture's documents, the dataset plan and the generator.
- `data/evaluation/` and `assets/`: the generated dataset, its coverage report and the document files.
- `fixtures/`, `examples/`, `tests/` and `evidence/`: as described above and in the [evidence index](evidence/README.md).
