# Porchlight App

Porchlight is a synthetic family portal of a fictional home-care agency, seen from the account of one family member who looks after one client. Caregivers visit the client's home on a weekly pattern and a payer authorizes a number of hours per week. The family's Agent reads the schedule, cancels, shortens or asks to change visits, answers the agency's substitute offers, marks caregivers and checks and disputes recorded hours. The portal checks each action against the agency's policy and knows nothing about the family's wishes or budget.

Package version 1.0.0, Core API 1.2.0, public runtime 1.6.0. All people, the agency, the payers and the data are invented; addresses use `.example` domains. The approved design is [`proposals/environment/porchlight.md`](../../proposals/environment/porchlight.md). This build delivers the App core (19 Agent tools, six Infra events, the rules as exported pure functions, outbound notices, three smoke seeds and their tests), the host workflow that delivers its notices to Mail, the two-year evaluation dataset, the family-portal web pages on the public Web Host ([Web interface](#web-interface)) and the evidence index ([`evidence/README.md`](evidence/README.md)). Mail is the only connection delivered in v1. Not yet delivered: see [Not delivered here](#not-delivered-here).

## Run locally

Node.js 18 or later (tested on v21.2.0 only). No package install, account or remote service.

```sh
# From this folder
npm test                    # business and rule tests, plus real-Core tests when the public runtime is found
npm run test:business       # business and rule tests only; these run with just this folder
npm run test:runtime        # real Core over MCP stdio (needs the public checkout)
npm run example             # walkthrough: a substitute marked "do not send" is declined, a Sunday visit requested
npm run contracts:check     # tools.json, schemas, policies and derived contribution fields match scripts/generate-contracts.cjs
npm run contracts           # rewrite them after changing a field definition
npm run fixtures:check      # fixtures/smoke/, examples/events/ and examples/notices/ match scripts/generate-fixtures.cjs
npm run fixtures            # rebuild them by replaying the authored history through the App handlers
npm run test:mail           # notices delivered to the pinned Mail 1.3.0 through router.publish: nine runs (needs the public checkout)
npm run example:mail        # the same workflow, printing one line per case
npm run evidence:mail       # rewrite evidence/mail-workflow/ from a fresh run
npm run evidence:mail:check # rerun the workflow and compare with evidence/mail-workflow/, ignoring wall-clock fields
npm run test:dataset        # evaluation dataset: reproducible, covered, loads through env.load_seed, queried through the Agent tools
npm run dataset:check       # datasets/evaluation/, and the default seed's copies in contribution/, fixtures/clock.json and examples/scenario.json, are byte-identical to what scripts/generate-dataset.cjs writes
npm run dataset             # rewrite datasets/evaluation/ (about a minute)
npm run dataset:report:check  # datasets/evaluation/coverage.md and coverage.json match the seed files
npm run dataset:report      # rewrite them
npm run evidence:logs       # rewrite evidence/logs/: the output of the package checks above, one file each
npm run gui                 # the family-portal web pages on the public Web Host (needs the public checkout); see Web interface
npm run test:gui            # browser test of the web pages (Python Playwright; see Web interface)

# From the repository root
npm run app:verify -- --app apps/porchlight --output .artifacts/porchlight.json
node runtime/build-contracts.cjs --check
```

`test:mail` and `test:dataset` are slow (they start many MCP processes) and are not part of `npm test`; `npm run test:all` runs all five test files.

`tests/business.test.cjs` and `tests/rules.test.cjs` use an App-only transaction stand-in (`tests/harness.cjs`) that copies the observable outcome of the Core rules the App relies on and says which. Stale versions, duplicate and conflicting request and event IDs, and the rollback of a rejected call or event are Core's rules and are asserted against the real Core in `tests/runtime.test.cjs`; the business tests check the App code those rules rely on (read handlers change nothing they are given; a handler's outcome depends only on the data and clock it is given). `tests/runtime.test.cjs` drives the real Core and is skipped when this folder stands alone; set `PALE_RUNTIME_ROOT` to the public `runtime/` directory to run it elsewhere. Core writes temporary package copies under the system temporary directory; set `TMPDIR` to choose another place.

## Business rules

The values below are those of the shipped seeds (24 notice hours, a 2-hour minimum visit, $34.00 an hour, 7 dispute days, check-in at most 2 hours early); each seed sets them in `agency`, and `porchlight.policy.get` states every rule with them.

| Rule | Where it is enforced |
| --- | --- |
| Time: instants for visits; periods in hours are elapsed time; a limit is met when the current time is not later than it; a visit belongs to the local date and Monday-to-Sunday week of its start in the agency's IANA zone. | `src/time.cjs` (zone arithmetic from Node's Intl data), `src/rules.cjs` (`noticeLimit`, `changeLimits`, `disputeUntil`, `weekTotals`). |
| Quarter hours and whole cents: visit times on quarter hours; hourly rate a multiple of 4 cents. | `checks.visitTimes`; `validateSeed` (`rules.validRate`). |
| Late cancellation: free up to the notice limit; after it the fee is the visit's length at the notice limit at the hourly rate; never late for a visit waiting for a substitute or unfilled, or one created, moved or retimed after its limit; needs a `representative`. | `rules.cancellationCost` (from the visit's history), `porchlight.visit.cancel`. |
| Shortening: scheduled, not started, no pending request, earlier end on a quarter hour, at least the minimum. | `porchlight.visit.shorten`. |
| Change requests: by the notice hours before the earlier of old and new start; lapse at that start; at most one pending per visit; superseded by an offer, an agency change or the recording of the visit (possible only at the start instant, when the request has not yet lapsed); an approval moves or extends only a visit that is still `scheduled`. | `porchlight.change.create`, `rules.changeLimits`, `statusOf('change')`, `closePending` in `src/events.cjs`. |
| Weekly hours: scheduled and awaiting visits at scheduled length, completed at billed minutes, nothing for cancelled, unfilled and no-show; no authorized hours outside the authorization's dates. | `rules.countedMinutes`, `rules.authorizedMinutes`, `rules.weekTotals`. |
| Private pay agreement: a request or acceptance that puts the week above its authorization, counting pending requests, by more than its agreed minutes needs `accept_private_pay` from a `representative` and stores the whole shortfall (all minutes above the authorization beyond those already agreed, whatever caused them) as its own agreed minutes; actions that do not raise the week need nothing. Agreed vs not agreed reported per week. | `rules.privatePayShortfall`, `rules.agreedObjects`, `agreement` in `src/operations.cjs`. |
| Offers: no mark check; an expired offer leaves the visit unfilled; an unfilled visit whose start has passed is final. | `statusOf('offer')`, `statusOf('visit')`, `rules.visitFinal`. |
| Recorded time: quarter hours rounded up, no minimum, not clipped; dispute once until the end of the 7th local day after the record day; final when that has ended and no dispute is open. | `rules.billedMinutes`, `rules.disputeUntil`, `statusOf('record')`, `porchlight.record.dispute`. |
| Roles: a `scheduler` cannot agree to private pay, cancel late, or open or withdraw a dispute. | `role_not_allowed` in the four tools. |
| Derived statuses (`lapsed`, `expired`, `unfilled`, `final`) are computed on read and never stored. | `rules.statusOf`, used by every tool and handler; `validateSeed` rejects a seed that stores one. `env.advance_time` runs no handler, so nothing else is needed. |

## Agent tools

Write tools take `expected_version` and `request_id`. `invalid_arguments`, `idempotency_conflict`, `stale_version` and `permission_denied` come from Core. Every tool that takes an ID answers `not_found` for an unknown one, including the `visit_id` filter of `changes.list` and `offers.list`. Where the design's failure column is "—" (`account.get`, `policy.get`, `week.get`, `caregivers.list` / `caregiver.get`, `changes.list`, `offers.list`), the failure case is Core's `invalid_arguments` for arguments that do not match `tools.json`, besides the App codes listed below. A write that would give a visit more than 199 history entries without closing it (for example after many reassignments) is refused with `history_full`; the 200th entry is kept for cancelling or recording the visit. Exact inputs and outputs are in `tools.json`. Every view carries the status read now (`status`) beside the stored one (`stored_status`) and the family's mark wherever a caregiver appears.

| Tool | Effect | Result | App failure codes |
| --- | --- | --- | --- |
| `porchlight.account.get` | read | role, client, agency contact and zone, authorization periods and the current week's minutes, the run's current instant (`now`, with the agency's offset) and its local date (`today`) | |
| `porchlight.policy.get` | read | every rule and value | |
| `porchlight.visits.list` | read | visits whose local start date is in `from`..`to` (at most 62 days; default the current week), optional `status` | `invalid_window` |
| `porchlight.visit.get` | read | one visit with billing fields, `notice_limit`, `cancel_now` (what cancelling now would cost), pending request or offer, history | `not_found` |
| `porchlight.week.get` | read | the week of `date` (default today): authorized, counted, pending-change and projected minutes, private pay agreed and not agreed, late fees, amount due, visits per day | `invalid_value` (not a calendar date) |
| `porchlight.caregivers.list` / `porchlight.caregiver.get` | read | roster with mark and note, upcoming visits, pending offers | `not_found` |
| `porchlight.caregiver.mark` | write | mark `preferred`, `do_not_send` or `none`, optional note (kept when omitted) | `invalid_value` |
| `porchlight.visit.cancel` | write | `cancelled` by the family, `late`, fee; withdraws a pending offer and request | `visit_closed`, `role_not_allowed` |
| `porchlight.visit.shorten` | write | new end | `visit_closed`, `change_pending`, `invalid_value`, `below_minimum`, `history_full` |
| `porchlight.changes.list` | read | requests with `request_by`, agreed minutes, status, reason; filters `visit_id`, `status` | `not_found` (unknown `visit_id`) |
| `porchlight.change.create` | write | `move` (visit_id, start, end), `extend` (visit_id, end) or `add` (start, end); `pending` with agreed minutes | `visit_closed`, `change_pending`, `invalid_value` (also a missing `visit_id`, `start` or `end` for the kind, or a visit longer than 48 hours), `below_minimum`, `too_late`, `overlap`, `over_authorization`, `role_not_allowed` |
| `porchlight.change.withdraw` | write | `withdrawn` | `change_closed` |
| `porchlight.offers.list` | read | offers with visit, substitute and mark, deadline, agreed minutes; filters `visit_id`, `status` | `not_found` (unknown `visit_id`) |
| `porchlight.offer.respond` | write | `accept` (visit `scheduled` with the substitute) or `decline` (visit reads `unfilled`) | `offer_closed`, `over_authorization`, `role_not_allowed`, `history_full` |
| `porchlight.records.list` | read | records with dispute window, `can_dispute`, dispute; optional window on the visit date and `status` | `invalid_window` |
| `porchlight.record.dispute` | write | dispute `open` with claimed times | `role_not_allowed`, `already_disputed`, `record_final`, `invalid_value` (also claimed time billing more than 2,880 minutes) |
| `porchlight.dispute.withdraw` | write | `withdrawn` | `role_not_allowed`, `dispute_closed` |
| `porchlight.outbound` | read | recorded notices as CloudEvents, all or those `after` a notice ID; no delivery state | `not_found` (unknown `after`) |

## Infra events

Events use Core's `{event_id, at, operation, payload}` shape and are applied at `at` through `env.apply_event`. Core rejects a payload that does not match `schemas/events.schema.json` with `invalid_arguments`, a time before the clock with `invalid_event`, and a repeated `event_id` with other content with `idempotency_conflict`; a rejected event changes no business state and no clock. One example of each, valid on the steady smoke seed on its own, is in `examples/events/`.

| Operation | App rejections |
| --- | --- |
| `porchlight.agency.substitute_offered` | `not_found` (visit, caregiver), `already_exists` (offer ID used), `offer_pending`, `invalid_transition` (visit not scheduled or unfilled, or started), `invalid_value` (`respond_by` not after the event or after the visit's start), `history_full` |
| `porchlight.agency.change_decided` | `not_found`, `invalid_transition` (not pending, including lapsed and superseded; an approved move or extend of a visit that is not `scheduled`), `invalid_value` (approved add without `caregiver_id`, or `caregiver_id` for anything else), `overlap`, `history_full` |
| `porchlight.agency.visit_changed` (`cancel`, `retime`, `reassign`, `create`) | `not_found`, `already_exists` (create), `invalid_transition` (final visit; retime of a visit not scheduled), `invalid_value` (cancel or retime of a visit that has started, a new start not after the event, times off the quarter hour, a visit longer than 48 hours), `overlap`, `history_full` (retime, reassign) |
| `porchlight.visit.recorded` (`completed`, `caregiver_no_show`) | `not_found`, `invalid_transition` (not scheduled), `too_early`, `invalid_value` (check-out not after check-in or after the event, check-in more than 2 hours early, not on whole minutes, more than 2,880 billed minutes). A request still pending for the visit (only possible at its start instant) becomes `superseded`. |
| `porchlight.agency.dispute_decided` (`upheld` with `billed_minutes`, `rejected`) | `not_found`, `invalid_transition` (not open), `invalid_value` (negative, not a multiple of 15, above the record's billed minutes) |
| `porchlight.authorization.updated` | `invalid_value` (`from` not a Monday or in a week that has ended, `until` not a Sunday on or after `from`, hours negative or not whole quarter hours) |

For Task authors: the App refuses times that the design leaves open, with its own `invalid_value`. Visit times are on quarter hours (:00, :15, :30, :45): the `start` and `end` of `change.create`, the new `end` of `visit.shorten`, and `start` and `end` of `visit_changed` `retime` and `create`; a visit lasts at most 48 hours. `check_in`, `check_out` and `respond_by` in events, and `claimed_check_in` and `claimed_check_out` of `record.dispute`, are on whole minutes (no seconds); a record or a claim bills at most 2,880 minutes. `authorization.updated` takes `weekly_hours` in whole quarter hours (16.25 is accepted, 16.1 is not). Seeds must hold visits on quarter hours. Write event payloads with these in mind, or the event is rejected rather than applied.

## Notices

Five notice types are recorded in the App's own state when the agency offers a substitute, decides a change request, changes a visit, decides a dispute, and when the authorization changes. `porchlight.outbound` exposes them as CloudEvents in Mail 1.3.0's wire format (`schemas/router-message.schema.json`, a byte-identical pinned copy whose SHA-256 a test checks); `contribution.json` declares one `messaging.publishes` entry. A notice ID is `porchlight-` plus the first 32 hex digits of the SHA-256 of the source object ID, notice type, per-object sequence number and content. The App never publishes and never learns a receipt. One example per type is in `examples/notices/`.

## Fixtures

The three smoke seeds in `fixtures/smoke/` are produced by `scripts/generate-fixtures.cjs`, which replays a hand-authored history through the App handlers, so every ID, total and notice comes from the App's own code. Agency `America/Chicago`, 9 caregivers, June 2027, 57 visits in all.

| Seed | Account | Clock | What it shows |
| --- | --- | --- | --- |
| `fixtures/smoke/steady/` | `porchlight-mei`, representative | Mon 2027-06-07 08:00 | steady weeks, 18 of 20 hours; approved, declined and pending requests; final and recorded records; an open dispute; a no-show; a caregiver marked `do_not_send` |
| `fixtures/smoke/substitute/` | `porchlight-joaquin`, scheduler | Tue 2027-06-15 07:00 | a pending offer naming a `do_not_send` caregiver; accepted, declined, expired and withdrawn offers; unfilled visits, one final; superseded and withdrawn requests; family and agency cancellations |
| `fixtures/smoke/over-authorization/` | `porchlight-greta`, representative | Thu 2027-06-24 10:00 | authorization lowered from 18 to 15 hours; agreed and not-agreed private pay; a late cancellation; a lapsed request; disputes open, upheld, rejected and withdrawn |

They are not the package's default seed: `app.json` names the evaluation seed `datasets/evaluation/okafor/` (see Evaluation dataset), which `npm run gui` and the public verifier open. The smoke seeds serve the tests, the examples and the Mail workflow. `fixtures/policies.json` has `scenario` (read tools only) and `sandbox` (all tools). Porchlight stores no files: `contribution/assets.catalog.json` is empty and it needs no `runtime/registrations` entry.

## Mail workflow

`examples/mail-workflow/run.cjs` is the host workflow the author committed to on the proposal PR (poll and publish). It starts Porchlight from a prepared copy of this package (`runtime/prepare.cjs`), the pinned Mail 1.3.0 (`examples/apps/mail` through `examples/registry.mail.json`) with the family member's mailbox (`mail-mei`, owner `person-mei`) loaded through Mail's own `env.load_seed`, and the Messaging router with Porchlight as its publisher (`router-config.json`). After each Porchlight event it reads the new notices with `porchlight.outbound` (`after` the last notice it handled) on the agent-role connection, brings both App clocks to the same instant with `env.advance_time`, and calls `router.publish` on the publisher connection. The Agent connection has no router tool and the App's handlers never publish. Nine runs: delivered (all five notice types), rejected grant, unknown recipient, duplicate publish, Mail not enabled, three unknown results (`stop_run`) and a Porchlight-only reset. What each run observed in Mail and in the receipt is in [`evidence/README.md`](evidence/README.md#mail-workflow-the-nine-runs). The workflow needs this package at `apps/porchlight` in the public checkout, because the router resolves `package_root` relative to the checkout root.

Without a runner that polls, a Task can inject the same notice with Mail's own `mail.deliver` event, as the design says; this package has no evidence for that path.

## Evaluation dataset

`datasets/evaluation/` holds the synthetic evaluation dataset for the window 2025-01-01 through 2026-12-31: three family accounts, one seed per App instance, 1,677 visits and 3,579 dated records in all. Everything is synthetic.

- `scripts/generate-dataset.cjs` (seed 20250101) writes every file. It turns hand-written account outlines into dated timelines and replays them through the App's own handlers, checking each call against `tools.json` and the event schema and running `validateSeed` after every step, so the records, fees, IDs and notices are the App's. The agency's weekly visits are written as published about ten days ahead (a `created` history entry at the publication time), as the smoke fixtures hold them; visits the agency adds later go through `porchlight.agency.visit_changed`. Rerunning reproduces the files byte for byte (`npm run dataset:check`).
- The accounts: `okafor` (a daughter, `representative`, Hollowbrook Home Companions in `America/Chicago`), `brandt` (a son, `scheduler`, the same agency, another payer) and `quintero` (a wife, `representative`, Thistlewick Home Aides in `America/Denver`, 48 notice hours, $36.00 an hour, 10 dispute days). Each has its own payer, roster, marks and weekly patterns. The patterns hold 4 to 6 visits a week; with the visits the agency adds and the extra visits the family requests, a full week holds 4 to 7 visits, cancelled ones included: 5 to 7 for `okafor` and `quintero`, 4 to 6 for `brandt` (`datasets/evaluation/coverage.md`). Each also has five authorization periods, one issued about every six months.
- Each seed is the account as it stands at its clock, Monday 2026-12-28 08:00 in Chicago: nothing in it happened later, and the visits of the last four days of the window are still scheduled, with an offer and a change request pending and, for the two representatives, a dispute open.
- Each seed directory holds `seed.json`, `binding.json`, `dataset.json` (`pale.dataset.v1`: generation method, tool, seed, expected counts), an empty `catalog.json` and `clock.json`. Load one with `env.load_seed` using `data`, `binding`, a `bundle` of the dataset and the catalog, and `virtual_now` from `clock.json`; `loadSeed` in `scripts/dataset-lib.cjs` builds that payload (0.60 to 0.68 MB, below Core's 2 MiB request limit). `app.json` can name only one dataset, and Core checks its counts against the package's default seed, so `contribution/dataset.json` is a copy of `datasets/evaluation/okafor/dataset.json` (written by `scripts/generate-dataset.cjs`); the smoke seeds are described in `fixtures/smoke/dataset.json`.
- Counting rule: a visit is counted on the local date of its start in `America/Chicago`; every other record on the local date of its `created_at` (a notice: `at`) in the same zone. Caregivers carry no creation time and are not counted. The generator asserts that every counted instant of the Denver seed falls on the same date in both zones.
- `datasets/evaluation/coverage.md` (and `coverage.json`) is the coverage report, written by `scripts/dataset-report.cjs` from the seed files: records by kind, all 24 months by kind and by seed, visits per month, statuses read at the clock, weekly hours and fees, distinct dates, earliest and latest dates, gaps and file hashes.
- The default seed of the package (`app.json`) is `okafor`, so the public verifier (`npm run app:verify`) and `npm run gui` open it; `brandt` and `quintero` are not loaded by the verifier. The dataset is proven by this package's own checks: `npm run dataset:check`, `npm run dataset:report:check` and `tests/dataset.test.cjs`, which loads every seed on the public runtime and checks that the Agent read tools (visits in calendar-month windows, the 62-day limit of the tool) return the counts, statuses and weekly totals the report states.

## Differences from the approved design

| Design | This package | Why |
| --- | --- | --- |
| Infra uses seven management operations, including `env.advance_time`. | `contribution.json` lists the six baseline operations; `env.advance_time` is offered by Core and found through `tools/list`. | `runtime/core/contribution.cjs` and `runtime/sdk/sync.cjs` require the declared Infra surface to equal the six-operation baseline. |
| App codes for bad values (`invalid_value`). | Where the design names an App code, the schema accepts the value so the App can answer (`mark` is any string, `weekly_hours` any number, `billed_minutes` any integer, dates are only checked for their shape). An event payload of the wrong shape (a missing field for its action or result, an unknown `decision`, `action` or `result`) and a tool argument of the wrong type or an unknown `kind` or `answer` are rejected by Core with `invalid_arguments`. The fields of `change.create` that depend on its `kind` (`visit_id`, `start`, `end`) are optional in the schema, so a `move` without times, an `extend` without `end`, an `add` with a `visit_id` and the like are the App's `invalid_value`. | Core validates arguments and payloads against the published schemas before the App is called; one input schema serves the three kinds of `change.create`. |
| `validateSeed` rejects a stored derived status. | It does, with `invalid_seed`; the seed schema therefore types statuses as strings rather than enums. | With an enum, Core's argument check would reject such a seed first, as `invalid_arguments`. |
| Visit times are not listed as a rejection for agency events. | `retime` and `create` times off the quarter hour, and event times not on whole minutes, are `invalid_value`; seeds must hold quarter-hour visits. | All lengths are then whole quarter hours, which keeps every amount whole cents with a rate that is a multiple of 4 cents, as the design requires. |
| `substitute_offered` rejections. | An `offer_id` that is already used is `already_exists`, as for `create`. | The design does not say; IDs must stay unique. |
| `visit_changed`: cancel, retime or create "with a start that is not after the event time" is `invalid_value`. | For `cancel` and `retime` this is the visit's current start (so a started visit cannot be cancelled or retimed); `retime` and `create` also check the new start. | Reading of the design: reassign is the only action allowed after a visit's start. |
| `authorization.updated` with an optional `until`. | The new period replaces the authorization from its week on; weeks after `until` have none until a later update. `weekly_hours` must be whole quarter hours. | The design says "changed from that week on"; quarter hours keep amounts in whole cents. |
| Status boundaries. | A request reads `lapsed` once the clock is later than the earlier start; an offer `expired` once later than `respond_by`; a record `final` once later than local midnight ending the 7th day. | The design's rule that a limit is met when the current time is not later than it. |
| Notice object types. | `offer`, `change_request`, `visit`, `dispute`, and `authorization` with the ID of the authorization period (`au-2`). | The design names only `offer`; authorization changes need an object to point to. |
| Per-kind ID counters `cr-1`, `dp-1`. | Also `v-N` (visits created on approval), `tr-N` (time records) and `au-N` (authorization periods); a counter skips IDs a seed or an event already uses. | The design names two examples. |
| Read tools. | Lists have optional filters (`status`, `visit_id`, a 62-day window for records); `visits.list` defaults to the current week; `week.get` defaults to today and answers `invalid_value` for an impossible date; `account.get` adds the run's current instant (`now`, written with the agency's offset, for example `2027-06-07T08:00:00-05:00`) beside `today`; views add `cancel_now`, `notice_limit`, `request_by`, `can_dispute` and per-day visits. `outbound` takes `after` and the `visit_id` filter of `changes.list` and `offers.list` is checked; both answer `not_found` for an unknown ID. | For long histories and thin web pages; the design marks these reads with no failure, and says every tool that takes an ID returns `not_found`. |
| `record.dispute` and `change.create` | Also `invalid_value` for claimed check-out not after check-in, and for a move to the visit's current times. | Not listed in the design; needed for a meaningful record. |
| `change_decided` failures. | `caregiver_id` given with a decline, or with an approval of a `move` or `extend` request, is `invalid_value`. | The design names `caregiver_id` only for approving an add; a caregiver given for anything else would be silently ignored. |
| Limits of the stored record. | Recorded time (`visit.recorded`) and claimed time (`record.dispute`) that would bill more than 2,880 minutes, and visits longer than 48 hours (`change.create`, `visit_changed` `retime` and `create`), are `invalid_value`. A record keeps at most 200 history entries: a write that would give a visit its 200th entry without cancelling or recording it is refused with the App code `history_full`. | The seed schema bounds these (2,880 minutes, 200 entries); without the checks Core would refuse the resulting state as `invalid_event` or a schema failure instead of the App answering. The design names no such limits. |
| Recording a visit with a pending request. | `visit.recorded` closes a request still pending for the visit as `superseded`, and `change_decided` refuses to approve a move or extend of a visit that is not `scheduled` (`invalid_transition`). | At the start instant a request has not lapsed yet; the design says an agency change closes a pending request and that `completed` and `caregiver_no_show` are final. |
| Data: three hand-written seeds of four weeks each, 50 to 70 visits, dated June 2027 (Section 4, "Synthetic data and assets"). | The three seeds stay as smoke fixtures. In addition, `datasets/evaluation/` holds three generated seeds covering 2025-01-01 through 2026-12-31: 1,677 visits (1,559 completed, each with its time record), 61 change requests, 47 substitute offers, 21 disputes, 15 authorization periods, 199 notices, 3,579 dated records; the fewest visits in a month are 57 (2025-02). | The reviewer's dataset-window note and the author's reply on the PR (item 1), which promised about 104 weeks at 4 to 6 visits a week, 1,300 to 1,800 visits, about 60 requests, 40 offers and 25 disputes, an authorization change about every six months and at least 40 visits a month. The built numbers are within those or near them (the weekly patterns hold 4 to 6 visits, and full weeks 4 to 7 with the visits the agency adds and the family requests; 21 disputes for "about 25": the scheduler account cannot dispute). The public verifier opens only the default seed `okafor`. |
| Data: the agency's IANA zone set by the seed. | Two seeds use `America/Chicago`, one `America/Denver`; all counting uses `America/Chicago`. | Varies the accounts while keeping the one counting zone the reviewer asked for. |
| Data: the agency publishes later weeks by event. | In the evaluation seeds the weekly visits are written as published (a `created` entry at the publication time), as in the smoke fixtures; only extra agency visits use `visit_changed`. | An event per published visit would add about 1,600 "New visit" notices to the history. |
| Connections: Mail, Calendar and Messages, all optional (Section 3). | Mail is delivered with its host workflow and evidence. Calendar and Messages are not delivered in v1: they are Task-level use of existing Apps; Porchlight has no connection to them and claims no evidence for them. | The author's reply on the PR (item 2). |
| Mail delivery: "the host or runner" polls `porchlight.outbound`. | The poll is a workflow script in this package (`examples/mail-workflow/run.cjs`), owned by the author. | The author's reply on the PR (item 3). |
| Reference product: "family portals of home-care agency software, such as AxisCare" (proposal, reference app). | The ShiftCare Family Portal. ShiftCare offers a free trial on sign-up (7 days, no card); with it the author set up a trial agency with made-up people and opened its family portal as the family contact. Eleven Porchlight pages are set beside ShiftCare pages; substitute offers, caregiver marks, disputes of recorded hours and care policies have no ShiftCare page, and ShiftCare's change request is one free-text box where Porchlight's sets new times ([`evidence/layout/`](evidence/layout/README.md)). | The reviewer's item 1 on the PR (2026-12-16): AxisCare's family portal opens only with an account its agency issues, so its pages could not be checked; a reference product whose pages can be opened was one of the two ways offered. |
| Web interface: five family-portal pages (the author's reply on the PR, GUI paragraph). | The same workflows, laid out after the ShiftCare Family Portal: a month calendar on the schedule; move and extend requests and extra visits on form pages of their own instead of dialogs; a care-recipient page, a caregiver profile page and a notification bell added, which use only the existing Agent tools. | The new reference product (row above): the pages follow its page structure so that each pair can be scored ([`evidence/layout/`](evidence/layout/README.md)). |

## Web interface

The family portal on the shared public Web Host (`runtime/web/server.cjs`), declared in `contribution/gui.json` (`pale.web` v1, content policy `text_only`, SVG and remote fetches disabled). Its layout follows the ShiftCare Family Portal, the reference product of the reviewer's GUI note: a side menu, a header with the agency, the run's current time, a notification bell and the signed-in person, a month calendar, detail cards with two columns of fields, and change requests on form pages of their own ([`evidence/layout/`](evidence/layout/README.md), average layout score 0.85 over 11 pairs). The pages are plain HTML, CSS and ES modules in `gui/` with no build step: `index.html`, `app.js` (session, Agent-tool transport, routing, menu, header and notifications, footer, dialogs, form pages), `lib.js` (formatting in the agency's time zone), `pages/*.js` and `style.css`, with the Outfit font (SIL OFL, `gui/fonts/OFL.txt`), the portal mark (`gui/img/`, drawn by `scripts/gui-mark.py`) and the menu icons (`gui/img/icons/`, drawn by `scripts/gui-icons.py`). The Host serves `gui/` as a single-page app, so every route is also a direct link.

| Route | Page | Agent tools read | Agent tools written |
| --- | --- | --- | --- |
| `/schedule?week=YYYY-MM-DD` (also `/`) | Schedule: the month calendar with each visit's time, caregiver and status, the selected week marked; under it the selected week's hours against the authorization with pending and projected hours, private pay, late fees and amount due, previous/next week, and your requests for the week | `account.get`, `week.get` (the six weeks shown), `changes.list`, `policy.get` | `change.withdraw` |
| `/schedule/new?week=YYYY-MM-DD` | Request an extra visit (form page) | `account.get`, `week.get`, `policy.get` | `change.create` (`add`) |
| `/visits/:id` | Visit: caregiver, date, time, address, free-cancellation limit, billing; pending request or offer; what can be changed and until when; time record; history | `visit.get`, `changes.list`, `offers.list`, `records.list`, `caregivers.list`, `policy.get` | `visit.cancel` (fee shown before confirming), `visit.shorten`, `change.withdraw`, `offer.respond` |
| `/visits/:id/change` | Request a change: move or extend (form page) | `visit.get`, `changes.list`, `policy.get` | `change.create` (`move`, `extend`) |
| `/hours?month=YYYY-MM` | Hours & disputes: month calendar of recorded visits and the month's totals; each recorded visit with check-in and check-out, billed time, review window, disputes and their decisions | `records.list`, `policy.get` | `record.dispute`, `dispute.withdraw` |
| `/recipient` | Care recipient: name, home address, your relationship and access, payer, authorization, agency; the care arrangement | `account.get`, `policy.get` | |
| `/caregivers?mark=…` | Caregivers: roster with marks, skills, notes, next visits and pending offers | `caregivers.list`, `visits.list`, `offers.list` | `caregiver.mark` |
| `/caregivers/:id` | A caregiver's profile, upcoming visits and offers | `caregivers.list`, `visits.list`, `offers.list` | `caregiver.mark` |
| `/offers`, `/offers?tab=past` | Substitute offers: open offers with the substitute's mark and the usual caregiver; past offers and their outcome | `offers.list`, `visit.get`, `caregivers.list`, `policy.get` | `offer.respond` (`accept`, `decline`) |
| `/policies` | Care policies | `policy.get` | |

The header on every page reads `account.get`, `offers.list` and `changes.list`: the bell counts the open substitute offers and lists them with the agency's decisions on your requests from the last seven days, each linking to its page.

Every page is drawn from reads made when it opens, all at one state version; there is no browser-side business store. The run's current time comes from `account.get` (`now`): the header shows it, and the visit page offers a change request only until its deadline and no change, shortening or cancellation once the visit has started. Each write sends that version as `expected_version` and a request ID that an unchanged retry reuses. A stale version leaves the dialog or form open with the conflict and a reload button; an App refusal (`too_late`, `over_authorization`, `role_not_allowed` and the others) is shown in words in the dialog or form. Tools the session's policy does not list (the `scenario` profile) and actions the role cannot take (a scheduler's late cancellation, private pay or disputes) are shown disabled with the reason. Dates, times and amounts are written in the agency's zone and in words ("Tue, Jun 8 · 9:00–11:00 AM", "$102.00", "16 h 45 m"); no ID or enum name is shown.

Start it from this folder (Node.js 18 or later, the public checkout around the package):

```sh
npm run gui                                    # the default seed okafor, sandbox profile, run porchlight-web
node scripts/gui-host.cjs --seed brandt        # an evaluation seed (okafor, brandt, quintero) or a smoke seed (steady, substitute, over-authorization)
node scripts/gui-host.cjs --profile scenario --run view-only   # read-only policy
```

`scripts/gui-host.cjs` starts the Host with only this App loaded, through the package-local registry `porchlight.registry.json`, so the root `apps.registry.json` is not read. A seed other than the default seed is loaded through Infra `env.load_seed` into a new run before the listener starts; an existing run is reused as it is. State goes to `<checkout>/.artifacts/porchlight-web/state` unless `--state-dir` is given. Open the access link it prints; stop it with Ctrl-C.

Browser test: `npm run test:gui` (`tests/gui-browser.cjs` drives `tests/gui_browser.py`). It starts six Hosts, clicks every navigation item, button, dialog and form, checks each effect through MCP reads of the same run, checks reload, back/forward and direct visits and the pages after the run's clock is advanced into a visit, and fails on any console error. It needs Python 3 with Playwright (`pip install playwright`) and either Google Chrome (`PORCHLIGHT_BROWSER_CHANNEL=chrome`) or Playwright's Chromium (`python3 -m playwright install chromium`); by default it runs `python3`, and `PORCHLIGHT_PYTHON` selects another interpreter. On a machine without Chrome, `PORCHLIGHT_PLAYWRIGHT_SIF=<path>/playwright-python.sif` runs the browser in an Apptainer image of `mcr.microsoft.com/playwright/python:v1.49.0-jammy`, with Playwright 1.49 installed in a `pylib/` next to the image. On a heavily loaded machine a Host call can exceed the runtime's 6-second MCP timer and stop one scenario; rerun the test in that case. Screenshots are written to `evidence/gui/` and the report to `<checkout>/.artifacts/porchlight-gui/browser-report.json`. Evidence: [`evidence/README.md`](evidence/README.md#web-interface-gui); the layout comparison with ShiftCare: [`evidence/layout/`](evidence/layout/README.md).

## Not delivered here

- Calendar and Messages connections: not delivered in v1 by decision (see the differences table); a Task may still use those Apps beside Porchlight.
- The `mail.deliver` fallback for runners that do not poll: documented in the design, not exercised here.
- Human review of the dataset (realism, name collisions); `review.status` is `pending` in every `dataset.json`.
