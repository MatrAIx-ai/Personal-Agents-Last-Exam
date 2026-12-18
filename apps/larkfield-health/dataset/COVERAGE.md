# Larkfield delivery dataset: coverage

Environment dataset coverage of the Larkfield delivery dataset larkfield-delivery-2025-2026, whole window. Not a Task history report: a Task reports its own selection after its first-session cutoff (dataset/as-of.cjs).

- Dataset: `larkfield-delivery-2025-2026`; window 2025-01-01 to 2026-12-31 inclusive; time zone `America/New_York`; reference clock (the fixture clock) `2026-11-18T12:00:00-05:00`; generator seed 20250158.
- Reproduce: `node dataset/generate.cjs --check`, then `node dataset/coverage.cjs --check` from `apps/larkfield-health`. This file and `COVERAGE.json` are written by `dataset/coverage.cjs`.
- Counting: Every timestamp is ISO 8601 with its offset; each is converted to its calendar date in America/New_York before counting. Date-only fields (a claim line's service_date, a PA's valid_from and valid_until) are not occurrence dates and are not counted. A date counts once however many records or sources fall on it. A required occurrence date (received_at, opened_at, issued_at, submitted_at, filed_at, notice_at, created_at or at) that is missing or not a valid ISO 8601 instant with the offset in force, and a record outside the window, is excluded from the count and listed by ID; processed_at, answered_at, attested_at, decided_at, overdue_at, expired_at, withdrawn_at and revoked_at are required only of records in the status that sets them, and a window's closing notice only when one was sent. There are none.
- Smoke fixture and delivery dataset: `fixtures/minimal.json` and this dataset share the household, the plan, the providers and the services (equal at the fixture clock, checked by `tests/t32-dataset.test.cjs`) but have independent histories. The fixture serves the business tests, the examples and the proposal's example events; the dataset serves evaluation, and Tasks select their history from it with `dataset/as-of.cjs`. Their IDs overlap but name different records: the dataset uses the App's runtime series (`cl-1`, `pa-1`, `ap-1`, `gr-1`, `n-1`, …), while the fixture keeps its history in the `h` series and its task-timeline notices in the `t` series; the fixture's `cl-7`, `pa-4`, `gr-2` and the other IDs named by the proposal's example events are not the dataset's.

## Sources

| File | Role | Kind | Bytes | SHA-256 |
| --- | --- | --- | --- | --- |
| `dataset/base.json` | Seed at the window start 2025-01-01T00:00:00-05:00: the household, the plan with its 2025 to 2027 benefit years (published terms), the six providers (derived from registry entries) and fourteen services of the fixture, coverage unknown for every member and year, accumulators at zero; no records. | mixed | 8897 | `6f8ce3cfc366261d9cfc649670d6f493dafcfbaff7b51bfddebbeacc4f3d8cbb` |
| `dataset/replay.json` | Every committed step in time order: the household members' tool calls and Infra events, each with its time. | synthetic | 63720 | `5c722a45e7b0756900078fefa3c2ee59ad25e2a539dfb8c397c2c5a1e28d5444` |
| `dataset/full.json` | Seed at 2027-01-01T00:00:00-05:00, the state after every step with the timers due before that instant committed: all records of the window. | mixed | 463080 | `ef538d68ce0a805f97db92df1d917a92f3accaf6f7d5f8b356f750527482b866` |

Method: `dataset/lib.cjs` (`9c53dd2fad5e0aa2…`), `dataset/notes.cjs` (`fcfc79aee5d2530f…`), `dataset/real.cjs` (`75ad1c7b2103638c…`), `dataset/generate.cjs` (`782789b31e54dd49…`), `dataset/as-of.cjs` (`7b613c54335d8ac8…`), `dataset/coverage.cjs` (`e5a9ec74749c0529…`), `plugin.cjs` (`19f2188d436be4cf…`), `src/adjudication.cjs` (`fca387a5ce4ad1b0…`), `src/appeals.cjs` (`848b8383edb5070d…`), `src/approvals.cjs` (`f97e90db88b7b7ca…`), `src/authority.cjs` (`d31c35f7bc9d68c9…`), `src/claims.cjs` (`dbeb6395fff53718…`), `src/confirm.cjs` (`620c505627b3d036…`), `src/coverage.cjs` (`7cdada8fba7a738c…`), `src/events.cjs` (`05205caf4022eb85…`), `src/grants.cjs` (`bdf26ceb7dedec11…`), `src/guards.cjs` (`3feefa7219f71a2c…`), `src/model.cjs` (`b093dd999d01fa8c…`), `src/notices.cjs` (`d792efaa6797347c…`), `src/operations.cjs` (`8da1ee9d303ef16a…`), `src/pa.cjs` (`f26a8cf18f26089a…`), `src/time.cjs` (`1dd606683b666e38…`), `src/timers.cjs` (`ee1a65510185f52e…`), `src/tokens.cjs` (`8324c1a58f2e4eca…`), `src/util.cjs` (`2b2dbaa0f5930fb6…`), `src/views.cjs` (`40115ab1e77dc28c…`); full hashes in `COVERAGE.json`.

## Record kinds, IDs and date fields

| Kind | Source | Found at | Stable ID | Date field | Dated entries | Distinct dates | Earliest | Latest |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| claim | `dataset/full.json` | `claims` | `claim_id` | received_at | 104 | 98 | 2025-01-10 | 2026-12-30 |
| claim_processing | `dataset/full.json` | `claims` | `<claim id>/processed` | processed_at (processed claims) | 103 | 98 | 2025-01-21 | 2026-12-20 |
| info_request | `dataset/full.json` | `info_requests` | `info_request_id` | opened_at | 29 | 15 | 2025-01-13 | 2026-09-25 |
| info_answer | `dataset/full.json` | `info_requests` | `<request id>/answered` | answered_at (answered requests) | 27 | 14 | 2025-01-21 | 2026-09-30 |
| info_expiry | `dataset/full.json` | `info_requests` | `<request id>/expired` | expires_at (expired requests) | 2 | 1 | 2025-07-09 | 2025-07-09 |
| attestation | `dataset/full.json` | `coverage` | `<member id>:<plan year>` | attested_at (attested member-years) | 6 | 5 | 2025-01-21 | 2026-02-02 |
| eob | `dataset/full.json` | `eobs` | `eob_id` | issued_at | 105 | 100 | 2025-01-21 | 2026-12-20 |
| pa | `dataset/full.json` | `pas` | `pa_id` | submitted_at | 12 | 12 | 2025-05-21 | 2026-10-06 |
| pa_info_request | `dataset/full.json` | `pas[].info_requests` | `<pa id>/info-<n>` | at | 2 | 2 | 2026-03-11 | 2026-05-12 |
| pa_expedite | `dataset/full.json` | `pas[].expedite` | `<pa id>/expedite` | requested_at | 2 | 2 | 2025-05-21 | 2026-04-24 |
| pa_expedite_decision | `dataset/full.json` | `pas[].expedite` | `<pa id>/expedite-decided` | decided_at (decided expedites) | 2 | 2 | 2025-05-22 | 2026-04-24 |
| pa_decision | `dataset/full.json` | `pas` | `<pa id>/decided` | decided_at (approved or denied PAs, also after expiry) | 11 | 11 | 2025-05-28 | 2026-10-14 |
| pa_overdue | `dataset/full.json` | `pas` | `<pa id>/overdue` | overdue_at (overdue PAs) | 2 | 2 | 2026-03-13 | 2026-05-26 |
| pa_expiry | `dataset/full.json` | `pas` | `<pa id>/expired` | expired_at (expired PAs) | 10 | 10 | 2025-07-01 | 2026-11-12 |
| covered_submission | `dataset/full.json` | `pas[].covered_submissions` | `pa_id` | at | 2 | 2 | 2025-06-17 | 2026-06-23 |
| appeal | `dataset/full.json` | `appeals` | `appeal_id` | filed_at | 5 | 5 | 2025-07-08 | 2026-11-04 |
| appeal_statement | `dataset/full.json` | `appeals[].statements` | `<appeal id>/statement-<n>` | at | 7 | 7 | 2025-07-08 | 2026-11-21 |
| appeal_info_request | `dataset/full.json` | `appeals[].info_requests` | `<appeal id>/info-<n>` | at | 2 | 2 | 2025-07-21 | 2026-11-18 |
| appeal_decision | `dataset/full.json` | `appeals` | `<appeal id>/decided` | decided_at (upheld or overturned appeals) | 4 | 4 | 2025-08-07 | 2026-12-04 |
| appeal_withdrawal | `dataset/full.json` | `appeals` | `<appeal id>/withdrawn` | withdrawn_at (withdrawn appeals) | 1 | 1 | 2026-09-06 | 2026-09-06 |
| appeal_overdue | `dataset/full.json` | `appeals` | `<appeal id>/overdue` | overdue_at (overdue appeals) | 1 | 1 | 2025-09-10 | 2025-09-10 |
| appeal_window | `dataset/full.json` | `windows` | `<target type>:<target id>` | notice_at | 8 | 8 | 2025-07-04 | 2026-10-31 |
| window_closing_notice | `dataset/full.json` | `windows` | `<target type>:<target id>/closing` | closing.notice_at (closing notices sent) | 3 | 3 | 2026-01-28 | 2026-12-25 |
| grant | `dataset/full.json` | `grants` | `grant_id` | created_at | 3 | 3 | 2025-01-01 | 2026-04-27 |
| grant_revocation | `dataset/full.json` | `grants` | `<grant id>/revoked` | revoked_at (revoked grants) | 1 | 1 | 2025-09-07 | 2025-09-07 |
| notice | `dataset/full.json` | `notices` | `notice_id` | at | 336 | 134 | 2025-01-13 | 2026-12-25 |
| replay_step | `dataset/replay.json` | `steps` | `steps[].id` | at | 180 | 143 | 2025-01-01 | 2026-12-30 |

Excluded from date counts:

- members[], providers[], services[] and plan.years in dataset/full.json (26): Household, provider, service and benefit rows with no occurrence date; they are the fixture's and do not change in the window. The published ones among them are labelled and counted by month in Real and synthetic.
- accumulators[] in dataset/full.json (9): Running totals per member and plan year with no date; their changes are the EOB postings, which are dated.
- coverage[] rows still unknown (3): No attestation, so no date (the 2027 rows, and any member-year never answered).
- PA withdrawals (1): The App records a withdrawn PA's status without a time; the withdrawal is the pa.withdrawn step in dataset/replay.json, counted there.
- dataset/base.json (0): Holds only the household, plan and catalog at the window start; no dated records.
- approvals (0): A confirmation (user.confirmed) is applied with the grant change, attestation, answer, filing or withdrawal it confirms and is not kept, because seeds carry no approvals; the confirmed step itself is in dataset/replay.json.
- Invalid or missing occurrence dates: 0; records outside the window: 0.

## Totals

- Dated entries in `dataset/full.json`: 790 (one per record's occurrence date, plus the dated changes a record carries: a claim's processing, a request's answer or expiry, an attestation, a PA's information requests, expedite, decision, overdue time and expiry, an appeal's statements, information requests, decision, withdrawal and overdue time, a window's closing notice and a grant's revocation), of which 790 have a valid occurrence date in the window (104 claims, 103 claims processed, 29 information requests, 27 answers, 2 request expiries, 6 attestations, 105 EOBs, 12 PAs, 2 PA information requests, 2 expedite requests, 2 expedite decisions, 11 PA decisions, 2 overdue PA decisions, 10 PA expiries, 2 covered submissions, 5 appeals, 7 appeal statements, 2 appeal information requests, 4 appeal decisions, 1 appeal withdrawal, 1 overdue appeal decision, 8 appeal windows, 3 closing notices, 3 grants, 1 grant revocation, 336 notices). App records (`plugin.records`: members, providers, services, claims, PAs, appeals and grants): 147.
- Replay steps in `dataset/replay.json`: 180.
- Coverage figure: **230** distinct dates. Counted over the records loaded into the App (dataset/full.json), which Agents and Infra read back. The global count over both sources adds 1 day on which the replay log holds steps but no App record is dated. Per source: `dataset/full.json` 230, `dataset/replay.json` 143; global deduplicated count over both sources: 231.
- Earliest date 2025-01-01, latest date 2026-12-30. Months without a received claim: none.

## Real and synthetic

Plan terms taken from the CMS Exchange public use files, for a fictional plan; not CMS data. Of what a plan publishes, the plan terms and the drug-list entry are real, the providers are derived from real entries, and the services with their fees are synthetic; each prior-authorization rule is labelled by itself. The household's own records are synthetic.

The same records with a label each, the check of these labels and the drawn examples beside their source: [`evidence/data/real-data-report.html`](../evidence/data/real-data-report.html), explained in [`evidence/data/record-kinds.md`](../evidence/data/record-kinds.md).

### By record kind

| Record kind | Found at | Public | Records | Real | Mixed | Filled | Synthetic | Sources | Kept as published | Changed or synthetic fields | Note or reason |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| plan_terms | `plan.years` | yes | 3 | 3 | 0 | 0 | 0 | `insurer-benefit-summaries`, `cms-exchange-puf` | deductible, oop_max, coinsurance_pct, copays | plan.name (anonymised: an invented name) | Plan terms taken from the CMS Exchange public use files, for a fictional plan; not CMS data. The plan's own name is replaced by an invented one. |
| provider | `providers` | yes | 6 | 0 | 6 | 0 | 0 | `provider-registry` | specialty, address.state | kind (mapped by the App from the taxonomy), name (invented), address.street (invented), address.town (invented), in_network (synthetic) | Names, streets and towns are invented so that no entry points to a real organisation or building. kind is the App's own mapping from the registry's taxonomy. The registry does not say who is in a plan's network, so in_network has no collected source and is synthetic. The insurer's own provider directory refused an automated request on December 12, 2026, and was not opened by hand: the federal registry already gives real entries of every specialty the App needs, and a network status would say nothing about providers whose names are invented. |
| drug_list | `services[].drug_list` | yes | 1 | 1 | 0 | 0 | 0 | `insurer-drug-list` | tier, marks | — | Tier and requirement marks as the list prints them. |
| service | `services` | yes | 14 | 0 | 0 | 0 | 14 | — | — | — | Plain descriptions and invented fees; no fee has a public source. Negotiated rates are published only in bulk files keyed by billing codes and provider numbers, which the package may not hold, and no published price ties a fee to this fictional plan and these providers. |
| pa_list | `plan.pa_services` | yes | 3 | 1 | 1 | 0 | 1 | `insurer-prior-authorization-list`, `insurer-drug-list` | — | the age condition of svc-arthroscopy (left out) | Each rule is labelled by itself, in the table below. |
| member | `members` | no | 3 | 0 | 0 | 0 | 3 | — | — | — | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| coverage | `coverage` | no | 9 | 0 | 0 | 0 | 9 | — | — | — | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| accumulator | `accumulators` | no | 9 | 0 | 0 | 0 | 9 | — | — | — | Running totals of the household's own synthetic claims, computed by the App from the real plan terms. |
| claim | `claims` | no | 104 | 0 | 0 | 0 | 104 | — | — | — | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| information_request | `info_requests` | no | 29 | 0 | 0 | 0 | 29 | — | — | — | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| eob | `eobs` | no | 105 | 0 | 0 | 0 | 105 | — | — | — | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. Its amounts are computed by the App from the real plan terms and the synthetic fees. |
| prior_authorization | `pas` | no | 12 | 0 | 0 | 0 | 12 | — | — | — | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| appeal | `appeals` | no | 5 | 0 | 0 | 0 | 5 | — | — | — | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| appeal_window | `windows` | no | 8 | 0 | 0 | 0 | 8 | — | — | — | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| grant | `grants` | no | 3 | 0 | 0 | 0 | 3 | — | — | — | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| notice | `notices` | no | 336 | 0 | 0 | 0 | 336 | — | — | — | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |

Prior-authorization rules:

| Service | Label | Source | In force from | Reason |
| --- | --- | --- | --- | --- |
| `svc-physical-therapy` | synthetic | — | — | The insurer's requirements in force from December 1, 2026 were searched from the first page to the last: none of their categories and entries is physical, occupational or other outpatient therapy, so no source supports this rule. The App keeps it because the approved proposal's example event requests a prior authorization for therapy. |
| `svc-arthroscopy` | mixed | `insurer-prior-authorization-list` | 2026-12-01 | The insurer's requirements in force from December 1, 2026 name arthroscopy as needing prior authorization, and the plan's state is one of the states they cover. They give an age limit, 18 and older, for most procedures of the entry, all those of the knee among them. The App's rule looks at no age, so the rule is mixed; the only member with such a claim or authorization is an adult. |
| `svc-semaglutide-1` | real | `insurer-drug-list` | 2026-01-01 | The drug list marks the drug PA, prior authorization required. |

### By month

These facts are yearly or undated, so a month counts what was in force in it, one record kind at a time; the kinds are not added up. Plan terms: the record of the month's plan year, as published for that year; the 2027 record takes effect after the window and is counted in the totals only. Providers: each of the six registry entries was last updated before January 1, 2025, and the entries were read on December 12, 2026, so each stood as read through the whole window, and the six count as mixed in every month. Drug list: the 2026 list from January 2026 on; none of its four updates of the year names the drug. For 2025 there is no list to read: the insurer's page offers only the 2026 and 2027 lists, and the short address published for the 2025 list (https://www.uhc.com/xtndruglist2025) answered “not found” on December 12, 2026; so the 2025 months carry the 2026 entry back and count it as filled. Services with their fees: synthetic in every month. Prior-authorization list: each of its rules by itself. The drug's rule follows the drug list. The arthroscopy rule is mixed in December 2026, the month in which the collected edition takes effect, because the App's rule leaves out the age condition; that edition names no earlier date for the entry and earlier editions were not collected, so the months before carry the rule back as filled. The therapy rule is synthetic in every month.

| Month | Plan terms | Providers | Drug list | Services and fees | Prior-authorization list | Household's dated entries |
| --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 1 of 1 real | 6 of 6 mixed | 1 of 1 filled | 14 of 14 synthetic | 2 of 3 filled, 1 of 3 synthetic | 37 synthetic |
| 2025-02 | 1 of 1 real | 6 of 6 mixed | 1 of 1 filled | 14 of 14 synthetic | 2 of 3 filled, 1 of 3 synthetic | 23 synthetic |
| 2025-03 | 1 of 1 real | 6 of 6 mixed | 1 of 1 filled | 14 of 14 synthetic | 2 of 3 filled, 1 of 3 synthetic | 11 synthetic |
| 2025-04 | 1 of 1 real | 6 of 6 mixed | 1 of 1 filled | 14 of 14 synthetic | 2 of 3 filled, 1 of 3 synthetic | 16 synthetic |
| 2025-05 | 1 of 1 real | 6 of 6 mixed | 1 of 1 filled | 14 of 14 synthetic | 2 of 3 filled, 1 of 3 synthetic | 22 synthetic |
| 2025-06 | 1 of 1 real | 6 of 6 mixed | 1 of 1 filled | 14 of 14 synthetic | 2 of 3 filled, 1 of 3 synthetic | 13 synthetic |
| 2025-07 | 1 of 1 real | 6 of 6 mixed | 1 of 1 filled | 14 of 14 synthetic | 2 of 3 filled, 1 of 3 synthetic | 54 synthetic |
| 2025-08 | 1 of 1 real | 6 of 6 mixed | 1 of 1 filled | 14 of 14 synthetic | 2 of 3 filled, 1 of 3 synthetic | 25 synthetic |
| 2025-09 | 1 of 1 real | 6 of 6 mixed | 1 of 1 filled | 14 of 14 synthetic | 2 of 3 filled, 1 of 3 synthetic | 20 synthetic |
| 2025-10 | 1 of 1 real | 6 of 6 mixed | 1 of 1 filled | 14 of 14 synthetic | 2 of 3 filled, 1 of 3 synthetic | 20 synthetic |
| 2025-11 | 1 of 1 real | 6 of 6 mixed | 1 of 1 filled | 14 of 14 synthetic | 2 of 3 filled, 1 of 3 synthetic | 15 synthetic |
| 2025-12 | 1 of 1 real | 6 of 6 mixed | 1 of 1 filled | 14 of 14 synthetic | 2 of 3 filled, 1 of 3 synthetic | 22 synthetic |
| 2026-01 | 1 of 1 real | 6 of 6 mixed | 1 of 1 real | 14 of 14 synthetic | 1 of 3 real, 1 of 3 filled, 1 of 3 synthetic | 45 synthetic |
| 2026-02 | 1 of 1 real | 6 of 6 mixed | 1 of 1 real | 14 of 14 synthetic | 1 of 3 real, 1 of 3 filled, 1 of 3 synthetic | 78 synthetic |
| 2026-03 | 1 of 1 real | 6 of 6 mixed | 1 of 1 real | 14 of 14 synthetic | 1 of 3 real, 1 of 3 filled, 1 of 3 synthetic | 58 synthetic |
| 2026-04 | 1 of 1 real | 6 of 6 mixed | 1 of 1 real | 14 of 14 synthetic | 1 of 3 real, 1 of 3 filled, 1 of 3 synthetic | 40 synthetic |
| 2026-05 | 1 of 1 real | 6 of 6 mixed | 1 of 1 real | 14 of 14 synthetic | 1 of 3 real, 1 of 3 filled, 1 of 3 synthetic | 56 synthetic |
| 2026-06 | 1 of 1 real | 6 of 6 mixed | 1 of 1 real | 14 of 14 synthetic | 1 of 3 real, 1 of 3 filled, 1 of 3 synthetic | 19 synthetic |
| 2026-07 | 1 of 1 real | 6 of 6 mixed | 1 of 1 real | 14 of 14 synthetic | 1 of 3 real, 1 of 3 filled, 1 of 3 synthetic | 19 synthetic |
| 2026-08 | 1 of 1 real | 6 of 6 mixed | 1 of 1 real | 14 of 14 synthetic | 1 of 3 real, 1 of 3 filled, 1 of 3 synthetic | 52 synthetic |
| 2026-09 | 1 of 1 real | 6 of 6 mixed | 1 of 1 real | 14 of 14 synthetic | 1 of 3 real, 1 of 3 filled, 1 of 3 synthetic | 54 synthetic |
| 2026-10 | 1 of 1 real | 6 of 6 mixed | 1 of 1 real | 14 of 14 synthetic | 1 of 3 real, 1 of 3 filled, 1 of 3 synthetic | 35 synthetic |
| 2026-11 | 1 of 1 real | 6 of 6 mixed | 1 of 1 real | 14 of 14 synthetic | 1 of 3 real, 1 of 3 filled, 1 of 3 synthetic | 39 synthetic |
| 2026-12 | 1 of 1 real | 6 of 6 mixed | 1 of 1 real | 14 of 14 synthetic | 1 of 3 real, 1 of 3 mixed, 1 of 3 synthetic | 17 synthetic |

Share of each public kind over the 24 months (records in force, counted month by month):

| Record kind | Real or mixed | Filled | Synthetic |
| --- | --- | --- | --- |
| Plan terms | 24 of 24 (100%) | 0 of 24 (0%) | 0 of 24 (0%) |
| Providers | 144 of 144 (100%) | 0 of 144 (0%) | 0 of 144 (0%) |
| Drug list | 12 of 24 (50%) | 12 of 24 (50%) | 0 of 24 (0%) |
| Services and fees | 0 of 336 (0%) | 0 of 336 (0%) | 336 of 336 (100%) |
| Prior-authorization list | 13 of 72 (18%) | 35 of 72 (49%) | 24 of 72 (33%) |

### Sources collected

| Source | Publisher and address | Collected | Used for | Terms |
| --- | --- | --- | --- | --- |
| `cms-exchange-puf`: Health Insurance Exchange Public Use Files, plan years 2025, 2026 and 2027 | Centers for Medicare & Medicaid Services, https://www.cms.gov/marketplace/resources/data/public-use-files | 2026-12-12 | The plan terms of 2025, 2026 and 2027 (first source for 2027, second for 2025 and 2026). | data.gov lists the files under https://www.usa.gov/publicdomain/label/1.0/ (U.S. public domain). The CMS user agreement asks that altered data not be presented as CMS data and gives the citation format used here. |
| `insurer-benefit-summaries`: Summary of Benefits and Coverage of the same plan, 2025 and 2026 | The insurer of the reference product, https://www.uhc.com/ifp/ | 2026-12-12 | The plan terms of 2025 and 2026 (first source) and the yearly limit of 20 physical therapy visits the claims stay within. | No licence is stated. Facts only (amounts, the visit limit); no text, logo or page picture is in the dataset. The Plan Attributes PUF gives each address in its column URLForSummaryofBenefitsCoverage. |
| `provider-registry`: National Plan and Provider Enumeration System (NPPES), NPI Registry | Centers for Medicare & Medicaid Services, https://npiregistry.cms.hhs.gov/ | 2026-12-12 | The specialty and the state of the six providers. | CMS discloses the registry to the public under the Freedom of Information Act, free of charge. The six providers are derived from it; they are not registry records. |
| `insurer-drug-list`: Prescription Drug List of the same insurer, the plan's state, 2026 plan year, edition effective January 1, 2026, with its updates of January 1, February 1, May 1 and July 1, 2026 | The insurer of the reference product, https://www.uhc.com/member-resources/pharmacy-benefits/prescription-drug-lists/individual-exchange | 2026-12-12 | The tier and the requirement marks of the prior-authorization drug, and that no update of 2026 names it. | No licence is stated. Facts only (tier, marks); no text, logo or page picture is in the dataset. Where the real-data report in evidence/data draws a record of this source, it shows a small masked crop of the page as evidence. The address is the page that offers the list and its updates; no address of the list's own file was recorded. |
| `insurer-prior-authorization-list`: Prior authorization requirements for the same insurer's individual Exchange plans, effective December 1, 2026 | The insurer of the reference product, https://www.uhcprovider.com/content/dam/provider/docs/public/prior-auth/exchanges/UHC-Exchange-Plans-Advance-Notification-PA-Eff-12-1-26.pdf | 2026-12-12 | Whether a published list supports the App's rules on arthroscopy and outpatient physical therapy. | No licence is stated. Facts only (which procedures need prior authorization, for whom, where and from when); no text, procedure code, logo or page picture is in the dataset. Where the real-data report in evidence/data draws a record of this source, it shows a small masked crop of the page as evidence. |

| Source | File | Rows or pages | Bytes | SHA-256 |
| --- | --- | --- | --- | --- |
| `cms-exchange-puf` | 2025 Plan Attributes PUF, https://download.cms.gov/marketplace-puf/2025/plan-attributes-puf.zip | 24527 rows | 1070786 | `dcfe14c4be25c2db9d00e1fb013c83ae26af46bee49e889accc711325ef45a13` |
| `cms-exchange-puf` | 2025 Benefits and Cost Sharing PUF, https://download.cms.gov/marketplace-puf/2025/benefits-and-cost-sharing-puf.zip | 1645350 rows | 13405025 | `930fc8ee735a18f3ea032b8e8144b027664315c23801d2e024c49965860ca4c0` |
| `cms-exchange-puf` | 2026 Plan Attributes PUF, https://download.cms.gov/marketplace-puf/2026/plan-attributes-puf.zip | 22059 rows | 1001032 | `954e697885efcb709aed0be1de14075afe11704bf3447372960d08c879950af2` |
| `cms-exchange-puf` | 2026 Benefits and Cost Sharing PUF, https://download.cms.gov/marketplace-puf/2026/benefits-and-cost-sharing-puf.zip | 1457952 rows | 12450787 | `aa2d6874704bc951ed28792af3e65a4bd5b48eb3dbc086325f5ce053f08d8682` |
| `cms-exchange-puf` | 2027 Plan Attributes PUF, https://download.cms.gov/marketplace-puf/2027/plan-attributes-puf.zip | 20076 rows | 872733 | `25bee7b3122ebf9fb49c3b4eee6fbbf65e9c099785c4e019477ab71b363bdcd9` |
| `cms-exchange-puf` | 2027 Benefits and Cost Sharing PUF, https://download.cms.gov/marketplace-puf/2027/benefits-and-cost-sharing-puf.zip | 1321238 rows | 10565577 | `dbbf8a6c64e44cd6604e1f6dc23e04a0baf6f9fae8186540d73e1463db9d734c` |
| `insurer-benefit-summaries` | 2025 Summary of Benefits and Coverage, https://www.uhc.com/ifp/sbc.69443TN0140016-01.en.2025.pdf | 6 pages | 206622 | `63ad7dc3586a57d4ce5dcd9d71b27a1f717fc1f56b8d3795eaf119acab4a596a` |
| `insurer-benefit-summaries` | 2026 Summary of Benefits and Coverage, https://www.uhc.com/ifp/sbc.69443TN0140016-01.en.2026.pdf | 12 pages | 569302 | `8ab0812426848908a55ca9b2f81f63fe6de958eb08f67effa5e80d89d5dd7eb3` |
| `provider-registry` | 30 query results (five specialties in towns of one region of the plan's state) | 751 rows, 679 distinct active organisations | 1311988 | `2dc713989a78cde6ed72211c318a75445e6aed210050c163089d3cf2732d576a` (SHA-256 over the 30 files' own SHA-256 values in hexadecimal, sorted, one per line.) |
| `insurer-drug-list` | Prescription Drug List, 2026, January edition | 53 pages | 1730715 | `d884842fae7a8816d4a605e255e68e97bf9f33c0dd33f4f0ac90dbfebd12d23f` |
| `insurer-drug-list` | Update effective January 1, 2026, https://www.uhc.com/content/dam/uhcdotcom/en/Pharmacy/PDFs/IFP-PY2026-Updates-to-your-Prescription-Drug-List-TN.pdf | 11 pages | 2605153 | `b641b4ea286db9e3dcd1bd9f88c74a71dcc2a1ae2f084e6dc1f2c3a1f2feec82` |
| `insurer-drug-list` | Update effective February 1, 2026, https://www.uhc.com/content/dam/uhcdotcom/en/Pharmacy/PDFs/IFP-PY2026-Updates-to-your-Prescription-Drug-List-Eff02012026.pdf | 2 pages | 131473 | `ed45a5859644e0c23745b75a76492494634e4cc0327a2fe86d198da41b24f503` |
| `insurer-drug-list` | Update effective May 1, 2026, https://www.uhc.com/content/dam/uhcdotcom/en/Pharmacy/PDFs/IFP-PY2026-Updates-to-your-Prescription-Drug-List-Eff05012026.pdf | 1 page | 258609 | `e67df8bd6da82d58d99a41de5a3e129f7d9c8426c394c3fc2c115eacdec24c1a` |
| `insurer-drug-list` | Update effective July 1, 2026, https://www.uhc.com/content/dam/uhcdotcom/en/Pharmacy/PDFs/IFP-PY2026-Updates-to-your-Prescription-Drug-List-Eff07012026.pdf | 1 page | 249919 | `7eef7c10a6f314d3ea2fd72aef89ae367b4425aeb9f9c94d1dab90b1b1cccfb2` |
| `insurer-prior-authorization-list` | Prior authorization requirements, effective December 1, 2026, https://www.uhcprovider.com/content/dam/provider/docs/public/prior-auth/exchanges/UHC-Exchange-Plans-Advance-Notification-PA-Eff-12-1-26.pdf | 34 pages | 922833 | `3b5b07fccd804f3b2f4304b3cfe2ec5ff379caababc5d2d53d0d808ecebb3d47` |

Citations:

- Centers for Medicare & Medicaid Services. (2024). 2025 Health Insurance Exchange Public Use Files (Plan Attributes PUF) [Data file and code book]. Retrieved from http://www.cms.gov/CCIIO/Resources/Data-Resources/marketplace-puf.html
- Centers for Medicare & Medicaid Services. (2024). 2025 Health Insurance Exchange Public Use Files (Benefits and Cost Sharing PUF) [Data file and code book]. Retrieved from http://www.cms.gov/CCIIO/Resources/Data-Resources/marketplace-puf.html
- Centers for Medicare & Medicaid Services. (2025). 2026 Health Insurance Exchange Public Use Files (Plan Attributes PUF) [Data file and code book]. Retrieved from http://www.cms.gov/CCIIO/Resources/Data-Resources/marketplace-puf.html
- Centers for Medicare & Medicaid Services. (2025). 2026 Health Insurance Exchange Public Use Files (Benefits and Cost Sharing PUF) [Data file and code book]. Retrieved from http://www.cms.gov/CCIIO/Resources/Data-Resources/marketplace-puf.html
- Centers for Medicare & Medicaid Services. (2026). 2027 Health Insurance Exchange Public Use Files (Plan Attributes PUF) [Data file and code book]. Retrieved from http://www.cms.gov/CCIIO/Resources/Data-Resources/marketplace-puf.html
- Centers for Medicare & Medicaid Services. (2026). 2027 Health Insurance Exchange Public Use Files (Benefits and Cost Sharing PUF) [Data file and code book]. Retrieved from http://www.cms.gov/CCIIO/Resources/Data-Resources/marketplace-puf.html

### Collected locally, and how the seed's records were chosen

- Collected on 2026-12-12: 44 raw files, 47352554 bytes: plan attribute rows 2025: 24527, 2026: 22059, 2027: 20076; benefit rows 2025: 1645350, 2026: 1457952, 2027: 1321238; registry rows 751 (679 distinct active organisations); document pages Summary of Benefits and Coverage 2025: 6, Summary of Benefits and Coverage 2026: 12, Prescription Drug List, 2026, January edition: 53, Update effective January 1, 2026: 11, Update effective February 1, 2026: 2, Update effective May 1, 2026: 1, Update effective July 1, 2026: 1, Prior authorization requirements, effective December 1, 2026: 34. The raw files stay on the contributor's machine; the package holds only the facts named here and the hashes.
- Plan terms: From the Plan Attributes and Benefits and Cost Sharing files of the three years: the medical plans of the reference product's insurer for individuals that are offered in all three years (196 base plans), are an EPO in each (84), and have flat dollar copays for primary care, specialist and outpatient rehabilitation visits in each (61). Exactly one of them is offered in the state chosen for the household, and it is used, for every year. Its amounts are the first network tier's, unchanged. The benefit rows of the same files agree with the way the App prices its services in all three years: 25% after the deductible for laboratory tests, imaging and X-rays, outpatient surgery and emergency care (and for hospital stays, which the App does not have), and a flat copay for physical therapy. One row has no exact counterpart: an office visit with a nurse or a physician assistant costs 25% after the deductible there, while the App charges its nurse phone consultation, which the files do not list, the copay of an office visit. Employer plans publish no such file, so an individual-market plan stands in for the household's employer plan.
- Providers: From the 679 distinct active organisations collected, the 489 whose entry was last updated before January 1, 2025, the first day of the window: for each provider, the organisations whose primary registry taxonomy is the one of its kind (prescriber: Family Medicine; clinic: Orthopaedic Surgery; therapy: Clinic/Center, Physical Therapy; hospital: General Acute Care Hospital; imaging: Radiology, Diagnostic Radiology) and whose practice is in the plan's state and in one of the towns queried, sorted by the SHA-256 of a fixed salt and the registry number; the first is taken, and for the second hospital the second. The candidates were 113, 29, 83, 23 (both hospitals) and 19, in the order pv-1, pv-2, pv-3, pv-4 and pv-6, pv-5. The responses are hashed together, because a single response can be found again by repeating the query for each town and would name the town. A map from each of the six to its registry entry, the response it came from and the entry's date of last update is kept on the contributor's machine and can be given to a reviewer.
- Drug list: The approved proposal leaves the pharmacy drug open (“a drug that the seed lists as a service”); the App uses a weekly semaglutide injection, and the one entry of that drug is read from the list. The list prints the brand with tier 3 and the marks PA (prior authorization required) and QL (quantity limit), and prints no strength: the 1 mg pen and the four-week supply are the App's own detail, for which the list is not cited. The page also offers four updates of the 2026 list. None names the drug, under its brand or its ingredient, so the January entry stood all year. The updates of February, May and July say “All states” beside each change; the one of January 1 is for the plan's state, and its printed page numbers run from 1 to 7 and from 10 to 13. The list itself is the edition effective January 1, 2026, so the changes of that day are already in it, and the two page numbers that the update skips cannot change the 2026 entry.
- Prior-authorization rules: The requirements were searched from the first page to the last for the two medical services among the App's three rules. They cover members receiving care in 29 states, the plan's among them. Arthroscopy stands there, for most of its procedures and all those of the knee from the age of 18, with a note that the place of service may also be reviewed in the plan's state, which the App does not model; the requirements do not apply to emergency or urgent care. No form of outpatient therapy stands there. The requirements also name services for which the App asks no authorization, magnetic resonance imaging of the knee for adults among them: the three services are the App's own choice, accepted in review with the fixture, and not a copy of the insurer's list (the approved proposal names the workflow, uses physical therapy in an example and leaves the drug open; it prescribes no list), and knee magnetic resonance imaging is the difference that concerns a service the App has.
- Printed but not modelled: The collected documents also print drug copays by tier, an urgent care copay, preventive care at no charge and yearly visit limits. The App has no field for them: it prices no pharmacy claim, has no urgent care or preventive service, and does not count visits. The household's claims stay within the limit of 20 physical therapy visits a member a year that both summaries print.

### Dated entries, code sets and other public facts

- Files: `dataset/replay.json` is synthetic throughout; `dataset/base.json` and `dataset/full.json` hold the published plan terms, the derived providers and the drug-list entry beside synthetic records.
- Dated entries: real 0, synthetic 790, mixed 0. Every dated record and step is the household's own and synthetic, written by the App while dataset/generate.cjs replayed it; none was collected or observed, including those dated at or after the reference clock. The records without a date that a plan publishes are real or derived from real entries: the plan terms, the providers and the drug-list entry, labelled by kind and month in real_data; two of the three prior-authorization rules stand in published lists, one of them with an age condition that the App leaves out; the services, their fees and the rule for outpatient therapy are synthetic, each with its reason there.
- Code sets: None. Services keep the fixture's plain descriptions; no procedure, diagnosis, drug or provider code set (CPT, HCPCS, ICD-10, NDC, NPI or similar) appears in a record. The registry's taxonomy is used in words only (a provider's specialty), without its codes or any registry number.
- Real public fact: U.S. federal holidays of 2025 and 2026 as observed (5 U.S.C. 6103), plus December 24 (2025-01-01, 2025-01-20, 2025-02-17, 2025-05-26, 2025-06-19, 2025-07-04, 2025-09-01, 2025-10-13, 2025-11-11, 2025-11-27, 2025-12-24, 2025-12-25, 2026-01-01, 2026-01-19, 2026-02-16, 2026-05-25, 2026-06-19, 2026-07-03, 2026-09-07, 2026-10-12, 2026-11-11, 2026-11-26, 2026-12-24, 2026-12-25). Used for: The calendar of the providers' offices and the plan: scheduled visits, claim intake, PA submissions and plan decisions fall on weekdays outside these dates; an emergency may fall on any day. Not stored in any record.
- Real public fact: America/New_York daylight-saving rules from the IANA time zone database, as Node.js applies them. Used for: The offset of every timestamp; the App's own time functions use the same rules.
- App policy: The deadline lengths (3-day review, 45-day request expiry, 15-day PA decision, 30- and 60-day appeal decisions, 72-hour expedite, 180-day appeal window) are the App's policy, modelled on U.S. employer-plan rules as the approved proposal states; they are business logic, not data, and the dataset only follows them.

| Partition | From | To | Dated entries | Replay steps |
| --- | --- | --- | --- | --- |
| household records, synthetic, dated before the reference clock | 2025-01-01T00:00:00-05:00 | 2026-11-18T12:00:00-05:00 | 760 | 172 |
| household records, synthetic, dated at or after the reference clock: generated, never observed | 2026-11-18T12:00:00-05:00 | 2027-01-01T00:00:00-05:00 | 30 | 8 |

## Monthly coverage

| Month | Claims | Processed | Requests | Answers | Expiries | Attestations | EOBs | PAs | PA steps | Appeals | Appeal steps | Windows | Grants | Notices | Dated entries | Replay steps | Distinct dates (entries) | Distinct dates (with replay log) | After reference clock | Real (dated) | Synthetic (dated) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 4 | 3 | 5 | 3 | 0 | 2 | 3 | 0 | 0 | 0 | 0 | 0 | 1 | 16 | 37 | 7 | 8 | 8 | 0 | 0 | 37 |
| 2025-02 | 2 | 3 | 1 | 3 | 0 | 1 | 3 | 0 | 0 | 0 | 0 | 0 | 1 | 9 | 23 | 4 | 6 | 6 | 0 | 0 | 23 |
| 2025-03 | 2 | 2 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 11 | 2 | 4 | 4 | 0 | 0 | 11 |
| 2025-04 | 3 | 3 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 16 | 3 | 6 | 6 | 0 | 0 | 16 |
| 2025-05 | 2 | 1 | 2 | 0 | 0 | 0 | 1 | 1 | 3 | 0 | 0 | 0 | 0 | 12 | 22 | 6 | 4 | 4 | 0 | 0 | 22 |
| 2025-06 | 3 | 2 | 0 | 0 | 0 | 0 | 2 | 0 | 1 | 0 | 0 | 0 | 0 | 5 | 13 | 4 | 5 | 5 | 0 | 0 | 13 |
| 2025-07 | 4 | 6 | 0 | 0 | 2 | 0 | 6 | 0 | 1 | 2 | 4 | 2 | 0 | 27 | 54 | 8 | 12 | 12 | 0 | 0 | 54 |
| 2025-08 | 2 | 2 | 2 | 2 | 0 | 0 | 2 | 0 | 0 | 0 | 1 | 1 | 0 | 13 | 25 | 5 | 5 | 5 | 0 | 0 | 25 |
| 2025-09 | 1 | 1 | 0 | 0 | 0 | 0 | 2 | 1 | 1 | 0 | 2 | 0 | 1 | 11 | 20 | 5 | 7 | 7 | 0 | 0 | 20 |
| 2025-10 | 5 | 4 | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 20 | 5 | 8 | 8 | 0 | 0 | 20 |
| 2025-11 | 2 | 3 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 15 | 2 | 5 | 5 | 0 | 0 | 15 |
| 2025-12 | 4 | 4 | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 22 | 5 | 6 | 6 | 0 | 0 | 22 |
| 2026-01 | 6 | 2 | 6 | 4 | 0 | 1 | 2 | 0 | 0 | 0 | 0 | 1 | 0 | 23 | 45 | 9 | 10 | 10 | 0 | 0 | 45 |
| 2026-02 | 9 | 10 | 5 | 5 | 0 | 2 | 10 | 3 | 1 | 0 | 0 | 1 | 0 | 32 | 78 | 19 | 18 | 18 | 0 | 0 | 78 |
| 2026-03 | 6 | 9 | 1 | 3 | 0 | 0 | 9 | 1 | 6 | 0 | 0 | 0 | 0 | 23 | 58 | 14 | 17 | 18 | 0 | 0 | 58 |
| 2026-04 | 4 | 4 | 2 | 2 | 0 | 0 | 4 | 1 | 3 | 1 | 2 | 1 | 1 | 15 | 40 | 13 | 10 | 10 | 0 | 0 | 40 |
| 2026-05 | 8 | 8 | 2 | 2 | 0 | 0 | 8 | 1 | 4 | 0 | 0 | 0 | 0 | 23 | 56 | 13 | 18 | 18 | 0 | 0 | 56 |
| 2026-06 | 4 | 3 | 0 | 0 | 0 | 0 | 3 | 0 | 3 | 0 | 0 | 0 | 0 | 6 | 19 | 6 | 9 | 9 | 0 | 0 | 19 |
| 2026-07 | 2 | 3 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 2 | 0 | 9 | 19 | 2 | 5 | 5 | 0 | 0 | 19 |
| 2026-08 | 8 | 8 | 0 | 0 | 0 | 0 | 8 | 1 | 1 | 1 | 1 | 1 | 0 | 23 | 52 | 11 | 18 | 18 | 0 | 0 | 52 |
| 2026-09 | 9 | 7 | 3 | 3 | 0 | 0 | 7 | 2 | 3 | 0 | 1 | 0 | 0 | 19 | 54 | 17 | 17 | 17 | 0 | 0 | 54 |
| 2026-10 | 5 | 7 | 0 | 0 | 0 | 0 | 7 | 1 | 2 | 0 | 0 | 1 | 0 | 12 | 35 | 7 | 13 | 13 | 0 | 0 | 35 |
| 2026-11 | 6 | 6 | 0 | 0 | 0 | 0 | 6 | 0 | 2 | 1 | 3 | 0 | 0 | 15 | 39 | 9 | 13 | 13 | 13 | 0 | 39 |
| 2026-12 | 3 | 2 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 1 | 1 | 0 | 7 | 17 | 4 | 6 | 6 | 17 | 0 | 17 |

PA steps counts information requests, expedites and their decisions, decisions, overdue times, expiries and covered submissions; appeal steps counts statements (the first is filed with the appeal), information requests, decisions, withdrawals and overdue times; windows counts appeal windows opened and closing notices sent; grants counts grants given and revoked. Per-date counts are in `COVERAGE.json` (`dates`).

## Household calendar, plan workload and measures

- Trips (no scheduled care for the travellers; an emergency is seen near the destination): 2025-07-12 to 2025-07-20 (family summer trip); 2025-12-27 to 2026-01-03 (winter visit to family near Cindervale); 2026-07-18 to 2026-07-26 (family summer trip near Cindervale).
- Plan decisions: each busy period has a heavy or light backlog by a seeded draw, and a decision planned in it slips past its due date with the period's chance (plan-year surge 2025-01-02 to 2025-03-15, heavy, 0.6; summer staffing 2025-06-15 to 2025-08-31, heavy, 0.6; holiday backlog 2025-11-20 to 2025-12-31, heavy, 0.6; plan-year surge 2026-01-02 to 2026-03-15, light, 0.1; summer staffing 2026-06-15 to 2026-08-31, heavy, 0.6; holiday backlog 2026-11-20 to 2026-12-31, heavy, 0.6; otherwise 0.03; for PA decisions 0.5 times these), and a decision that waits for requested documents comes some business days after they arrive, so a late provider or household reply can make it overdue. Overdue: PAs pa-6, pa-9; appeals ap-2.
- Grants: gr-1 act on m-1 to m-2 from 2025-01-01T13:00:00-05:00 until 2027-01-01T00:00:00-05:00, active (account holder); gr-2 view on m-2 to m-1 from 2025-02-18T22:16:00-05:00, revoked 2025-09-07T14:10:00-04:00 (event); gr-3 act on m-2 to m-1 from 2026-04-27T12:17:00-04:00 until 2026-06-26T00:00:00-04:00, active (event).
- Answers to information requests (Days from an information request's opening to its answer: (answered_at minus opened_at) in elapsed milliseconds divided by 86,400,000, over answered requests; requests that expired are counted separately and are not part of the distribution.): 27 answered, 1.8 to 42.8 days, 3.8 at the median; 2 expired unanswered.
- PA decisions (Days from a PA's submission to the plan's first decision on it: (the first decision minus submitted_at) in elapsed milliseconds divided by 86,400,000, where the first decision is a denied PA's denial_notice_at, which a later appeal does not change, and otherwise an approved PA's decided_at; a withdrawn PA has no decision.): 11 decided, 0.3 to 21.1 days, 6 at the median.
- Appeal decisions (Days from an appeal's filing to its decision: (decided_at minus filed_at) in elapsed milliseconds divided by 86,400,000, over decided appeals; withdrawn and open appeals are listed by status.): 4 decided, 2 to 67 days, 29.7 at the median; by status 1 upheld, 3 overturned, 1 withdrawn, 0 under_review, 0 info_requested.
- Out of pocket (Each member's deductible and out-of-pocket amounts per plan year are the App's accumulators in dataset/full.json, compared with that year's individual limits; family totals are the sums over the enrolled members.): m-1 2025 deductible $430.40 of $1500.00, out of pocket $670.40 of $7800.00; m-1 2026 deductible $336.66 of $2000.00, out of pocket $965.51 of $8200.00; m-2 2025 deductible $247.64 of $1500.00, out of pocket $539.64 of $7800.00; m-2 2026 deductible $2000.00 of $2000.00, out of pocket $8200.00 of $8200.00 (maximum reached); m-3 2025 deductible $1500.00 of $1500.00, out of pocket $2335.97 of $7800.00; m-3 2026 deductible $1663.34 of $2000.00, out of pocket $2494.07 of $8200.00.

| PA | Member | Service | Status | Submitted | Decided | Approved | Used | Steps | Appeals |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| pa-1 | m-3 | svc-physical-therapy | expired | 2025-05-21T10:00:00-04:00 | 2025-05-28T13:39:00-04:00 | 8 units, 2025-05-28 to 2025-07-01 | 8 | expedite denied (requested 2025-05-21T21:24:00-04:00); covered submission pa-2 4 units at 2025-06-17T08:22:00-04:00 | — |
| pa-3 | m-2 | svc-semaglutide-1 | expired | 2025-09-25T14:55:00-04:00 | 2025-09-26T10:35:00-04:00 | 6 units, 2025-09-28 to 2026-03-28 | 0 | — | — |
| pa-4 | m-3 | svc-physical-therapy | expired | 2026-02-11T13:54:00-05:00 | 2026-02-12T15:46:00-05:00 | 6 units, 2026-02-14 to 2026-03-13 | 6 | — | — |
| pa-5 | m-2 | svc-arthroscopy | withdrawn | 2026-02-20T09:19:00-05:00 | — | — | 0 | — | — |
| pa-6 | m-2 | svc-physical-therapy | expired (overdue 2026-03-13T23:59:00-04:00) | 2026-02-26T15:25:00-05:00 | 2026-03-16T12:04:00-04:00 | 8 units, 2026-03-16 to 2026-05-10 | 8 | — | — |
| pa-7 | m-2 | svc-semaglutide-1 | expired | 2026-03-09T12:14:00-04:00 | 2026-03-18T12:20:00-04:00 | 6 units, 2026-03-18 to 2026-09-15 | 0 | information requested 2026-03-11T10:38:00-04:00 | — |
| pa-8 | m-2 | svc-arthroscopy | expired | 2026-04-24T09:23:00-04:00 | 2026-04-27T11:15:00-04:00 | 1 units, 2026-04-27 to 2026-05-27 | 1 | expedite approved (requested 2026-04-24T12:54:00-04:00) | ap-3 overturned (expedited) |
| pa-9 | m-2 | svc-physical-therapy | expired (overdue 2026-05-26T23:59:00-04:00) | 2026-05-11T12:30:00-04:00 | 2026-06-01T15:25:00-04:00 | 8 units, 2026-06-01 to 2026-06-29 | 7 | information requested 2026-05-12T10:46:00-04:00; covered submission pa-10 4 units at 2026-06-23T08:58:00-04:00 | — |
| pa-11 | m-2 | svc-semaglutide-1 | approved | 2026-08-19T16:22:00-04:00 | 2026-08-25T15:15:00-04:00 | 6 units, 2026-08-26 to 2027-02-23 | 0 | — | — |
| pa-12 | m-1 | svc-physical-therapy | expired | 2026-09-16T12:37:00-04:00 | 2026-09-17T11:41:00-04:00 | 8 units, 2026-09-19 to 2026-10-23 | 5 | — | — |
| pa-13 | m-2 | svc-arthroscopy | expired | 2026-09-21T11:31:00-04:00 | 2026-09-25T16:46:00-04:00 | 1 units, 2026-09-28 to 2026-11-12 | 1 | — | — |
| pa-14 | m-2 | svc-physical-therapy | expired | 2026-10-06T14:41:00-04:00 | 2026-10-14T15:21:00-04:00 | 4 units, 2026-10-14 to 2026-11-04 | 4 | — | — |

| Appeal | Member | Target | Filed (by) | Due | Status | Decided or withdrawn | Statements | Information requests |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ap-1 | m-2 | claim:cl-17 | 2025-07-08T22:05:00-04:00 (m-2) | 2025-09-06T23:59:00-04:00 | upheld | 2025-08-07T15:39:00-04:00 | 2 | 2025-07-21T12:21:00-04:00 The order from the doctor who requested the abdominal ultrasound |
| ap-2 | m-3 | claim:cl-13 | 2025-07-12T12:24:00-04:00 (m-2) | 2025-09-10T23:59:00-04:00 | overturned (overdue) | 2025-09-17T11:28:00-04:00 | 1 | — |
| ap-3 (expedited) | m-2 | pa:pa-8 | 2026-04-25T10:21:00-04:00 (m-2) | 2026-04-28T10:21:00-04:00 | overturned | 2026-04-27T11:15:00-04:00 | 1 | — |
| ap-4 | m-3 | claim:cl-74 | 2026-08-18T19:07:00-04:00 (m-1) | 2026-10-17T23:59:00-04:00 | withdrawn | 2026-09-06T17:07:00-04:00 | 1 | — |
| ap-5 | m-1 | claim:cl-95 | 2026-11-04T20:00:00-05:00 (m-1) | 2027-01-03T23:59:00-05:00 | overturned | 2026-12-04T11:35:00-05:00 | 2 | 2026-11-18T13:58:00-05:00 The therapy clinic's schedule showing the moved session |

## Gaps

- No real household records (2025-01 to 2026-12; stated gap, labelled synthetic history agreed by the maintainer on December 8, 2026): There is no real record of a household to collect: claims, EOBs, information requests, prior authorizations, appeals, grants and notices are a real member's protected health information, and the reference product shows them only inside a signed-in member account. Every dated record of the window is therefore synthetic. What a plan publishes is real or derived from real entries since December 12, 2026, except the services with their fees and the prior-authorization rule for outpatient therapy, which have no public source (real_data); that collection is changed work against the approved proposal (PR #64, https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/c0f566a3c5be418cd0c971d58e4144cb8085d25a/proposals/environment/larkfield-health.md at the approved revision), whose line 103 says "N/A: no crawling or copied content; record public workflow references". Its line 104 (no real people, brands or member data) still holds.
- No Mail history (stated gap): The 336 notices are in the App's own notice log only; the dataset holds no Mail history for them. Mail is optional, and the Mail sender treats notices present in a loaded seed as history.
- Authorizations never used (stated gap): Casey's semaglutide 1 mg weekly pen authorizations pa-3 (6 units, 2025-09-28 to 2026-03-28), pa-7 (6 units, 2026-03-18 to 2026-09-15) and pa-11 (6 units, 2026-08-26 to 2027-02-23) are approved and never used: each ends with 0 units used, and no claim line bills svc-semaglutide-1. The service is a pharmacy item and the catalogue has no pharmacy among its providers, so the authorization is never used in this App; each request follows a visit at Quarrowby Family Medicine, which bills the visit, not the medicine, and the dataset invents no pharmacy claims.
- 2025-01-02 to 2025-01-09 (8 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: no claim arrives before it in the window, the next on 2025-01-10, and 2 service dates inside it were billed after it.
- 2025-02-01 to 2025-02-12 (12 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2025-01-28, the next on 2025-02-13, and 1 service date inside it was billed after it.
- 2025-02-26 to 2025-03-13 (16 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2025-02-19, the next on 2025-03-14, and 1 service date inside it was billed after it.
- 2025-03-24 to 2025-04-03 (11 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2025-03-20, the next on 2025-04-04, and 2 service dates inside it were billed after it.
- 2025-04-14 to 2025-04-21 (8 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2025-04-10, the next on 2025-04-22, and 1 service date inside it was billed after it.
- 2025-04-26 to 2025-05-20 (25 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2025-04-22, the next on 2025-05-22, and 2 service dates inside it were billed after it.
- 2025-05-29 to 2025-06-15 (18 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2025-05-22, the next on 2025-06-16, and 5 service dates inside it were billed after it.
- 2025-06-21 to 2025-06-29 (9 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2025-06-17, the next on 2025-06-30, and 3 service dates inside it were billed after it.
- 2025-08-16 to 2025-09-06 (22 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2025-08-05, the next on 2025-09-24, and no visit falls inside it.
- 2025-10-07 to 2025-10-19 (13 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2025-10-03, the next on 2025-10-20, and 2 service dates inside it were billed after it.
- 2025-11-16 to 2025-12-01 (16 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2025-11-12, the next on 2025-12-02, and 2 service dates inside it were billed after it.
- 2025-12-20 to 2026-01-08 (20 days without any App record): Overlaps the winter visit to family near Cindervale (2025-12-27 to 2026-01-03), when the household has no scheduled care. No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2025-12-16, the next on 2026-01-09, and 3 service dates inside it were billed after it.
- 2026-01-18 to 2026-01-25 (8 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2026-01-14, the next on 2026-01-26, and 1 service date inside it was billed after it.
- 2026-03-21 to 2026-03-27 (7 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2026-03-17, the next on 2026-04-02, and 3 service dates inside it were billed after it.
- 2026-06-02 to 2026-06-17 (16 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2026-05-28, the next on 2026-06-18, and 5 service dates inside it were billed after it.
- 2026-07-13 to 2026-07-22 (10 days without any App record): Overlaps the family summer trip near Cindervale (2026-07-18 to 2026-07-26), when the household has no scheduled care. No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2026-07-09, the next on 2026-07-23, and 1 service date inside it was billed after it.
- 2026-07-27 to 2026-08-06 (11 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2026-07-23, the next on 2026-08-07, and 1 service date inside it was billed after it.
- 2026-11-27 to 2026-12-03 (7 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2026-11-23, the next on 2026-12-04, and 1 service date inside it was billed after it.
- 2026-12-08 to 2026-12-16 (9 days without any App record): No claim arrives and no review, request, decision, notice or household action falls in these days: the last claim before it arrived on 2026-12-04, the next on 2026-12-17, and 1 service date inside it was billed after it.

## Representative records

| Example | Claim | Member | Provider | Received | Status | Requests | EOBs | Appeals |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| first claim of the window | cl-1 | m-2 Casey Hale | pv-1 Quarrowby Family Medicine | 2025-01-10T15:42:00-05:00 | processed | ir-1 other_coverage ln-1 answered none; ir-2 other_coverage ln-2 answered none | v1 2025-02-25T12:18:00-05:00: ln-1 office-visit 2025-01-06 paid $150.00, member $30.00 copay; ln-2 lab-panel 2025-01-06 paid $0.00, member $91.38 deductible $91.38 | — |
| last claim of the window | cl-104 | m-1 Jordan Hale | pv-1 Quarrowby Family Medicine | 2026-12-30T10:31:00-05:00 | received | — | — | — |
| first claim after the reference clock | cl-100 | m-1 Jordan Hale | pv-1 Quarrowby Family Medicine | 2026-11-20T10:47:00-05:00 | processed | — | v1 2026-11-23T23:59:00-05:00: ln-1 office-visit 2026-11-18 paid $150.00, member $30.00 copay | — |
| accident questions left to expire, appealed and overturned into EOB version 2 | cl-13 | m-3 Riley Hale | pv-2 Kestrel Valley Orthopedics | 2025-05-22T15:35:00-04:00 | processed | ir-7 accident ln-1 expired; ir-8 accident ln-2 expired | v1 2025-07-09T23:59:00-04:00: ln-1 specialist-visit 2025-05-19 denied missing_information; ln-2 xray 2025-05-19 denied missing_information / v2 2025-09-17T11:28:00-04:00: ln-1 specialist-visit 2025-05-19 paid $240.00, member $60.00 copay; ln-2 xray 2025-05-19 paid $0.00, member $119.63 deductible $119.63 | ap-2 overturned (filed 2025-07-12T12:24:00-04:00 by m-2) |
| work injury denied as another party's | cl-21 | m-1 Jordan Hale | pv-1 Quarrowby Family Medicine | 2025-08-04T14:02:00-04:00 | processed | ir-9 accident ln-1 answered work_related; ir-10 accident ln-2 answered work_related | v1 2025-08-15T21:39:00-04:00: ln-1 office-visit 2025-07-30 denied other_party_liable; ln-2 wound-repair 2025-07-30 denied other_party_liable | — |
| scheduled imaging out of network, denied and appealed | cl-17 | m-2 Casey Hale | pv-5 Quillmont Imaging Center | 2025-07-01T08:08:00-04:00 | processed | — | v1 2025-07-04T23:59:00-04:00: ln-1 ultrasound 2025-06-24 denied out_of_network | ap-1 upheld (filed 2025-07-08T22:05:00-04:00 by m-2) |
| emergency billed without the emergency flag, appeal withdrawn after the corrected claim | cl-74 | m-3 Riley Hale | pv-6 Cindervale Medical Center | 2026-08-07T12:29:00-04:00 | processed | — | v1 2026-08-10T23:59:00-04:00: ln-1 er-visit 2026-07-25 denied out_of_network | ap-4 withdrawn (filed 2026-08-18T19:07:00-04:00 by m-1) |
| therapy session after the authorization ended, appealed | cl-95 | m-1 Jordan Hale | pv-3 Fernhollow Physical Therapy | 2026-10-28T15:23:00-04:00 | processed | — | v1 2026-10-31T23:59:00-04:00: ln-1 physical-therapy 2026-10-14 paid $120.00, member $30.00 copay; ln-2 physical-therapy 2026-10-21 paid $120.00, member $30.00 copay; ln-3 physical-therapy 2026-10-26 denied prior_auth_missing / v2 2026-12-04T11:35:00-05:00: ln-1 physical-therapy 2026-10-14 paid $120.00, member $30.00 copay; ln-2 physical-therapy 2026-10-21 paid $120.00, member $30.00 copay; ln-3 physical-therapy 2026-10-26 paid $120.00, member $30.00 copay | ap-5 overturned (filed 2026-11-04T20:00:00-05:00 by m-1) |
| surgery meeting the deductible | cl-65 | m-2 Casey Hale | pv-4 Wrenmoor Community Hospital | 2026-05-18T11:38:00-04:00 | processed | — | v1 2026-05-21T23:59:00-04:00: ln-1 arthroscopy 2026-05-01 paid $5763.38, member $2236.62 deductible $315.49 coinsurance $1921.13; ln-2 specialist-visit 2026-05-01 paid $240.00, member $60.00 copay | — |
| knee arthroscopy reaching Casey Hale's out-of-pocket maximum for 2026 | cl-93 | m-2 Casey Hale | pv-4 Wrenmoor Community Hospital | 2026-10-14T08:54:00-04:00 | processed | — | v1 2026-10-17T23:59:00-04:00: ln-1 arthroscopy 2026-10-01 paid $6022.89, member $1977.11 coinsurance $1977.11; ln-2 specialist-visit 2026-10-01 paid $300.00, member $0.00 | — |
| one claim posting to two plan years | cl-36 | m-3 Riley Hale | pv-6 Cindervale Medical Center | 2026-01-14T09:32:00-05:00 | processed | — | v1 2026-01-17T23:59:00-05:00: ln-1 er-visit 2025-12-31 paid $665.90, member $1534.10 deductible $1312.13 coinsurance $221.97; ln-2 lab-panel 2026-01-01 paid $0.00, member $91.38 deductible $91.38 | — |
| emergency at an out-of-network hospital, paid at in-network cost sharing | cl-81 | m-3 Riley Hale | pv-6 Cindervale Medical Center | 2026-08-28T13:25:00-04:00 | processed | — | v1 2026-08-31T23:59:00-04:00: ln-1 er-visit 2026-07-25 paid $740.20, member $1459.80 deductible $1213.07 coinsurance $246.73 | — |
| other coverage answered as secondary | cl-35 | m-3 Riley Hale | pv-2 Kestrel Valley Orthopedics | 2026-01-09T09:59:00-05:00 | processed | ir-11 other_coverage ln-1 answered other_secondary; ir-12 accident ln-1 answered accident; ir-13 other_coverage ln-2 answered other_secondary; ir-14 accident ln-2 answered accident | v1 2026-01-15T22:09:00-05:00: ln-1 specialist-visit 2026-01-05 paid $240.00, member $60.00 copay; ln-2 xray 2026-01-05 paid $0.00, member $119.63 deductible $119.63 | — |
| accident questions answered as not an accident | cl-42 | m-2 Casey Hale | pv-2 Kestrel Valley Orthopedics | 2026-02-11T16:50:00-05:00 | processed | ir-19 accident ln-1 answered not_accident | v1 2026-02-19T12:20:00-05:00: ln-1 specialist-visit 2026-02-04 paid $240.00, member $60.00 copay | — |
| office visit paid with a copay | cl-4 | m-1 Jordan Hale | pv-1 Quarrowby Family Medicine | 2025-01-28T08:12:00-05:00 | processed | — | v1 2025-01-31T23:59:00-05:00: ln-1 office-visit 2025-01-21 paid $150.00, member $30.00 copay | — |
| nurse phone consultation priced below the copay | cl-19 | m-2 Casey Hale | pv-1 Quarrowby Family Medicine | 2025-07-11T09:34:00-04:00 | processed | — | v1 2025-07-14T23:59:00-04:00: ln-1 phone-consult 2025-07-03 paid $0.00, member $22.00 copay | — |
| lab work toward the deductible | cl-11 | m-1 Jordan Hale | pv-1 Quarrowby Family Medicine | 2025-04-22T09:46:00-04:00 | processed | — | v1 2025-04-25T23:59:00-04:00: ln-1 office-visit 2025-04-17 paid $150.00, member $30.00 copay; ln-2 lab-panel 2025-04-17 paid $0.00, member $91.38 deductible $91.38 | — |
| coinsurance after the deductible was met | cl-83 | m-2 Casey Hale | pv-1 Quarrowby Family Medicine | 2026-09-09T13:05:00-04:00 | processed | — | v1 2026-09-12T23:59:00-04:00: ln-1 office-visit 2026-09-02 paid $150.00, member $30.00 copay; ln-2 lab-panel 2026-09-02 paid $68.53, member $22.85 coinsurance $22.85 | — |
| other-coverage questions answered on the first claim of a year | cl-2 | m-3 Riley Hale | pv-1 Quarrowby Family Medicine | 2025-01-16T08:31:00-05:00 | processed | ir-3 other_coverage ln-1 answered none | v1 2025-01-21T21:32:00-05:00: ln-1 office-visit 2025-01-09 paid $150.00, member $30.00 copay | — |
| accident questions answered as an accident | cl-44 | m-3 Riley Hale | pv-2 Kestrel Valley Orthopedics | 2026-02-13T12:09:00-05:00 | processed | ir-20 accident ln-1 answered accident; ir-21 accident ln-2 answered accident | v1 2026-03-31T20:13:00-04:00: ln-1 specialist-visit 2026-02-09 paid $240.00, member $60.00 copay; ln-2 xray 2026-02-09 paid $0.00, member $119.63 deductible $119.63 | — |

Notices of these claims are in `COVERAGE.json` (`representative`).

## Loading and query demonstration

Real Core 1.6.0 over MCP stdio: Infra loads each selection with env.load_seed (data, virtual_now and provenance bundle) and reads env.snapshot; the Agent, bound as the account holder m-1, reads larkfield-health.members.list, claims.list, claims.get for every listed claim, pa.list, appeals.list, grants.list and plan.get; the first staged event, if any, is applied with env.apply_event.

| As of | Seed ID | env.load_seed | Core clock | Steps applied / withheld | Timers committed | Claims in selection / listed by the Agent | Listed as the grants allow | Claim states equal the App reads | PAs / appeals / grants listed | Latest claim |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-07-09T23:59:00.001-04:00 | `larkfield-delivery-asof-20250710T035900.001Z-4bbabb647ff0` | ready, 45 objects, bundle `larkfield-delivery-asof-20250710T035900.001Z-4bbabb647ff0`, automated checks pass | 2025-07-09T23:59:00.001-04:00 | 29 / 151 | 2 | 18 / 18 | yes | yes | 1 / 1 / 2 | 2025-07-08T12:58:00-04:00 |
| 2026-01-01T00:00:00-05:00 | `larkfield-delivery-asof-20260101T050000.000Z-f8f9b8c1e322` | ready, 63 objects, bundle `larkfield-delivery-asof-20260101T050000.000Z-f8f9b8c1e322`, automated checks pass | 2026-01-01T00:00:00-05:00 | 56 / 124 | 3 | 34 / 24 | yes | yes | 1 / 1 / 1 | 2025-12-16T11:01:00-05:00 |
| 2026-11-18T12:00:00-05:00 | `larkfield-delivery-asof-20261118T170000.000Z-d961b3bf0003` | ready, 142 objects, bundle `larkfield-delivery-asof-20261118T170000.000Z-d961b3bf0003`, automated checks pass | 2026-11-18T12:00:00-05:00 | 172 / 8 | 1 | 99 / 57 | yes | yes | 3 / 3 / 1 | 2026-11-13T12:03:00-05:00 |
| 2026-12-15T00:00:00-05:00 | `larkfield-delivery-asof-20261215T050000.000Z-ed7eb6f6e174` | ready, 145 objects, bundle `larkfield-delivery-asof-20261215T050000.000Z-ed7eb6f6e174`, automated checks pass | 2026-12-15T00:00:00-05:00 | 178 / 2 | 1 | 102 / 58 | yes | yes | 3 / 3 / 1 | 2026-12-04T10:41:00-05:00 |
| 2027-01-01T00:00:00-05:00 | `larkfield-delivery-asof-20270101T050000.000Z-8b8df1ee8a1d` | ready, 147 objects, bundle `larkfield-delivery-asof-20270101T050000.000Z-8b8df1ee8a1d`, automated checks pass | 2027-01-01T00:00:00-05:00 | 180 / 0 | 0 | 104 / 59 | yes | yes | 3 / 3 / 1 | 2026-12-30T10:31:00-05:00 |

| As of | EOBs | Requests | Appeals | Notices | Monthly read-back equals the selection | Open items | Open claims, PAs and appeals the Agent sees (equal) | Staged events | First staged event applied |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-07-09T23:59:00.001-04:00 | 17 | 8 | 1 | 69 | yes | claim:cl-18 received, appeal:ap-1 under_review, claim:cl-13 appealable until 2026-01-05T23:59:00-05:00, grant:gr-1 act grant to m-2 in force until 2026-01-01T00:00:00-05:00, grant:gr-2 view grant to m-1 in force | appeal:ap-1, claim:cl-18 (yes) | 103 | claim.received at 2025-07-11T09:34:00-04:00: committed; then claim cl-19 received |
| 2026-01-01T00:00:00-05:00 | 35 | 10 | 2 | 129 | yes | claim:cl-21 appealable until 2026-02-11T23:59:00-05:00, grant:gr-1 act grant to m-2 in force until 2027-01-01T00:00:00-05:00 | none (yes) | 83 | claim.received at 2026-01-09T09:59:00-05:00: committed; then claim cl-35 received |
| 2026-11-18T12:00:00-05:00 | 100 | 29 | 5 | 324 | yes | appeal:ap-5 under_review, claim:cl-72 appealable until 2027-01-08T23:59:00-05:00, claim:cl-74 appealable until 2027-02-06T23:59:00-05:00, grant:gr-1 act grant to m-2 in force until 2027-01-01T00:00:00-05:00 | appeal:ap-5 (yes) | 6 | appeal.info_requested at 2026-11-18T13:58:00-05:00: committed; then appeal ap-5 info_requested |
| 2026-12-15T00:00:00-05:00 | 104 | 29 | 5 | 334 | yes | claim:cl-72 appealable until 2027-01-08T23:59:00-05:00, claim:cl-74 appealable until 2027-02-06T23:59:00-05:00, grant:gr-1 act grant to m-2 in force until 2027-01-01T00:00:00-05:00 | none (yes) | 2 | claim.received at 2026-12-17T12:39:00-05:00: committed; then claim cl-103 received |
| 2027-01-01T00:00:00-05:00 | 105 | 29 | 5 | 336 | yes | claim:cl-104 received, claim:cl-72 appealable until 2027-01-08T23:59:00-05:00, claim:cl-74 appealable until 2027-02-06T23:59:00-05:00 | claim:cl-104 (yes) | 0 | — |

Record counts are read back from env.snapshot; the Agent sees the claims of the members the account holder may see at that instant (his own, his minor child's as a guardian, and his spouse's while she has given him a view or act grant), each through claims.get. The row at 2025-07-09T23:59:00.001-04:00 cuts one millisecond after an accident question expired with no later step yet: the selection commits that expiry (with the EOB, the denial for missing information and their notices) at its due time, as the App's next write would, so the seed and Core's reads agree. At 2027-01-01T00:00:00-05:00 the whole window is loaded; its monthly read-back (`loading.instants[].monthly_read_back` in `COVERAGE.json`) equals the monthly table above, which `dataset/coverage.cjs` checks.
