# Lungelot App

Self-contained PALE App package, version 1.0.0, Core API 1.2.0, built for environment proposal #300 (`proposals/environment/lungelot.md`). Lungelot is a fictional 12-club gym chain in the Kestrel Falls metro (`America/Denver`, US cents), seen from one member's account: Nadia Brennan (`person-nadia`, account `acct-nadia`), her household add-ons Owen and Isla, her agreement, billing, freezes, cancellation, guest passes, check-ins and personal training. The payment processor, clubs, trainers, guests and desk scans act through Infra events on the virtual clock. Every committed change appends an `activity` entry that records who acted: `agent`, `infra` with its party, or `rule`. Notices (a declined payment, a price change, a cancellation, a freeze, a cancelled training session) go to Mail 1.3.0 through a host-run publisher.

Delivery evidence is indexed in [`evidence/README.md`](evidence/README.md).

## First version and what follows

The first version is the plan's day-14 set (milestones M1 and M2):

- the whole backend of all five workflows: 32 tools (17 reads, 15 writes) and 9 events;
- the time rules and the evaluator helper `effectiveState`;
- the agreement and receipt PDFs and the training-session `.ics`;
- the 5 notice builders and the host-run publisher, and the connected example with Mail, Files and Calendar;
- both evaluation seeds, the staged schedule, the minimal fixture and the `in_club_or_mail` variant, and the coverage report;
- **four of the seven pages**: Membership and agreement, Billing and receipts, Freeze, and Cancel, with their ordered sequences.

Weeks 3-4 (M3) add the other three pages (Guest passes and household, Visits, Personal training) with their sequences, the reference comparison for all seven pages, the reproduction by a contributor who did not build the flows, and the final evidence index. All seven pages stay in scope; their backend is already in this version. In this version the menu does not list the three later pages; one plain line in it says they are coming, and a link to one of their routes (`guests`, `visits`, `pt`) opens the Membership overview with a short note.

Effort, as planned. The plan's total and per-workstream figures are unchanged, and the split by milestone is the author's estimate. The days spent are pending: this version does not state them.

| Workstream (plan, person-days) | First version | Weeks 3-4 |
| :--- | :--- | :--- |
| Construction and pages (10-12) | 8-9: backend of all workflows, four pages | 2-3: three pages |
| References and sources (1) | 0.5: sources, A and B captures | 0.5: the seven-way comparison |
| Data (4-5) | 4-5: generator, both seeds, coverage report, drafted text | none |
| Integrations (2-3) | 1.75-2.75: publisher, connected example, receipt into Files' form | 0.25: the session export into Calendar's form |
| Validation (3-4) | 2: tests, verifier, seeds through Core, four sequences | 1-2: three sequences, reproduction, final index |
| **Total (20-25)** | **16.25-19.25** | **3.75-5.75** |

## Setup and start

Requires Node.js 18 or newer (CI runs 18 and 22; the capture runs on 22). No package install, account or remote service is needed to run the App.

From inside `apps/lungelot`:

```sh
npm test                    # App-only business tests (tests/business.test.cjs loads every tests/*.test.cjs): 37 tests
npm run build               # regenerate tools.json, schemas, policies, app.json event_types and the contribution operation lists from scripts/contracts.cjs
npm run build:check         # node scripts/build.cjs --check: fail on drift
npm run fixtures            # node scripts/minimal-fixture.cjs: rewrite fixtures/minimal.json, the in_club_or_mail variant, binding.json, clock.json and the bundle's expected_counts
npm run example             # node examples/run.cjs: applies examples/scenario.json (evt-4101, Isla's desk scan at 20:30) on the App-only harness
npm run pinned              # node scripts/check-pinned.cjs [file]: the pinned facts on fixtures/minimal.json (default) or data/default-seed.json
npm run dataset             # node scripts/generate-dataset.cjs: rebuild both seeds, the schedule and the briefs from the stored text bank
npm run dataset:check       # check-pinned on the default seed, then check-dataset on both seeds with the text check
npm run sample              # node scripts/sample.cjs: evidence/representative-content.md, the representative content of the default seed (--check: fail on drift)
npm run dataset:json        # node scripts/write-dataset-json.cjs: rebuild contribution/dataset.json from package files
npm run dataset:sources     # node scripts/fetch-anchors.cjs: offline check of data/sources/*.json (no network)
npm run dataset:text        # node scripts/check-text.cjs --check: every drafted text against its brief (no network)
npm run coverage            # node scripts/coverage-report.cjs: evidence/coverage-report.{json,md} and evidence/data/record-kinds.md over the loaded seeds
npm run connected           # node examples/connected.cjs evidence/connected-trace.json: Lungelot, Messaging, Mail, Files and Calendar as real MCP processes
npm run default-seed        # node examples/default-seed.cjs evidence/default-seed-run.json: both seeds through real Core, the clock-only check and the reset round trip
npm run permissions         # node examples/permissions-check.cjs evidence/permissions.json: policies and the Agent/Infra separation through real Core
npm run perf                # node scripts/perf-check.cjs: each seed through real Core with its clock, every call timed
npm run pictures            # node scripts/draw-pictures.cjs: redraw the page pictures (identical bytes on every run)
npm run pictures:check      # node scripts/draw-pictures.cjs --check: the files equal what the script draws
npm run web                 # node examples/web-demo.cjs: the pages on the smoke fixture (--seed default|end|variant, --port N)
npm run capture             # node evidence/capture.cjs: the headless-browser capture of the pages (needs the repository's Playwright and Chromium)
npm run reproduce           # node scripts/reproduce.cjs: the reproduction checklist (evidence/README.md section 10); for a fresh clone only
```

From the repository root:

```sh
npm run app:verify -- --app apps/lungelot --output .artifacts/lungelot.json
npm run app:verify -- --app apps/lungelot --with examples/apps/mail --output .artifacts/lungelot-mail.json
node runtime/web/server.cjs --app lungelot --registry apps/lungelot/registry.json --run web-demo --profile sandbox   # the pages on the smoke fixture
node apps/lungelot/examples/web-demo.cjs --seed default                                                             # the pages on the evaluation dataset (temporary state; the package is not touched)
npm ci && npx playwright install chromium-headless-shell                                                            # once, for the capture
node apps/lungelot/evidence/capture.cjs                                                                             # Node 22; replaces evidence/screens and gui-sequences.json (CAPTURE_OUT=<dir> writes there instead)
node apps/lungelot/scripts/effective-state.cjs <snapshot.json | -> [--at <instant>]                                 # the evaluator helper on an env.snapshot result
```

`app:verify` runs the same 62 checks with and without Mail: Mail 1.3.0 is an optional connection and `app.json` declares no dependency. `registry.json` lists only this App, at the clock of `fixtures/clock.json` (2026-11-18T09:00:00-07:00); Lungelot is not in the repository's `apps.registry.json`. `service.cjs` and the scripts that reach the runtime find it through `PALE_RUNTIME_ROOT`, else the nearest `runtime/` above the package (`scripts/paths.cjs`). The pages run in the `sandbox` profile, because `scenario` withholds `plan.change`, `billing.pay`, `cancel.request` and `household.add`.

## Layout

- `scripts/contracts.cjs` is the single source of the record model, the 9 events and the 32 tools; `scripts/build.cjs` renders `tools.json`, the schemas, `fixtures/policies.json`, the `app.json` event types and the generated parts of `contribution/contribution.json`.
- `src/model.cjs` (`validateSeed` and the record hooks), `src/operations.cjs` and `src/events.cjs` (dispatch), `src/areas/*.cjs` (tool and event handlers), `src/engines/*.cjs` and `src/time-rules.cjs` (pure business rules), `src/notices.cjs` and `src/publisher.cjs` (notices to Mail), `src/documents/*.cjs` (PDF and `.ics`).
- `fixtures/minimal.json` is the smoke fixture the package loads (95 records, clock 2026-11-18T09:00:00-07:00), written by `scripts/minimal-fixture.cjs`; `fixtures/variant-in-club-or-mail.json` is the same account on an agreement that is cancelled in person or by mail.
- `data/default-seed.json` and `data/end-seed.json` are the evaluation dataset; `examples/schedule.json` stages what happens between their clocks.
- `gui/` holds the App-owned `pale.web` pages; `evidence/` holds the delivery evidence.

## Workflows

| Workflow | Tools and events | Status |
| :--- | :--- | :--- |
| W1 Membership and billing | `account.get`, `agreement.get`, `billing.list/schedule/receipt/pay/set_default_method`, `plan.quote/change/withdraw_change`; `dues.charged`, `annual_fee.charged`, `price.change_notice` | backend; pages Membership and agreement, Billing and receipts |
| W2 Freeze | `freeze.list/quote/request/end`; `freeze.processed` | backend; page Freeze |
| W3 Cancellation | `cancel.quote/request/reverse`; `cancellation.processed` | backend; page Cancel |
| W4 Guest passes and household | `guests.list/issue/cancel`, `household.list/add/remove`; `guest.visit_recorded` | backend; the add-on removal is also on the Cancel page; page Guest passes and household in weeks 3-4 |
| W5 Visits and personal training | `visits.list/check_in`, `clubs.list`, `pt.list/slots/ics/book/cancel`; `checkin.recorded`, `club.hours_changed`, `pt.trainer_cancelled` | backend; pages Visits and Personal training in weeks 3-4 |
| Notices to Mail | `notices.list`; five kinds (`payment_failed`, `price_change`, `cancellation_update`, `freeze_update`, `pt_session_update`) stored by the handler that makes them, sent by `src/publisher.cjs` | implemented |

Every write takes Core's `expected_version` and `request_id`; a repeated `request_id` returns the stored receipt and adds no `activity` entry. Consequential changes (plan changes, freezes, cancellations, add-ons) are quoted first and committed with the `quote_id` the quote returned. `fixtures/policies.json` lists all 32 tools in `sandbox` and 28 in `scenario`.

## Time rules and the evaluator helper

Time is Core's virtual clock; nothing runs on its own. Every transition (a scheduled downgrade or add-on removal, a freeze starting and ending, a cancellation taking effect, the promotion ending, a past-due suspension, a pass or a training package expiring, a booked session completing) is a pure function of stored fields and the clock, due at an exact effective time (`src/time-rules.cjs`).

In runtime 1.6.0 `env.advance_time` runs no handler. Lungelot materialises time rules lazily: a snapshot taken after advancing the clock alone shows stored state (for example a downgrade still `scheduled`, no `rule` entry). **The documented grading path for time transitions is `effectiveState(snapshot.data, snapshot.virtual_now)`** (exported by `plugin.cjs`; on the command line `scripts/effective-state.cjs`): grade on its `data`. Its output is `{schema: 'lungelot.effective-state.v1', virtual_now, data, transitions}`: `data` is a copy of the snapshot's data with every transition due by `virtual_now` applied as the next write would apply it, and `transitions` lists `{rule, at, record_ids}` in the order applied. A `rule` entry's `at` is the effective time at which the transition fell due; it is appended by the first write or event committed at or after that time, before that call's own entry, and names that call's `request_id` or `event_id`. In the helper's output the IDs are null. Reads already show effective state. A declared tick event is not used.

Evidence: business test item 15 (`tests/actors.test.cjs`) and the clock-only check of `evidence/default-seed-run.json`, where a real `env.advance_time` to 2026-12-06T08:00:00-07:00 leaves the plan change `scheduled` with no rule entry in the snapshot, and the helper shows it `applied` at 2026-12-05T00:00:00-07:00 with Home Club, the promotion lost and both add-ons removed.

## Refusals

Core's refusal result carries only `status`, `message`, `applied: false` and `version`, and a write that returns normally always commits. So a refused write puts every figure the member needs into `message`: `quote_stale` states the current effective date and dues, `deadline_passed` names the earliest start, `amount_mismatch` states the balance, `online_cancellation_not_available` carries the agreement's clause and the club's postal address. Call the quote tool again to get the structured figures. Business test item 16 checks the envelope and the figures in the message.

## Evaluation dataset

`scripts/generate-dataset.cjs` (seed 20250101) replays one ordered log of events and member actions through the App's own handlers, so every record obeys the rules, and writes `data/default-seed.json`, `data/end-seed.json`, `examples/schedule.json` and `data/text/briefs.json`. Records no operation creates (plans, base prices, clubs, trainers, announcements, cards, training packages, CPI values, dues figures, session notes) are written directly, each kind and date with its own seeded activity entry, and never after the default clock. Text comes only from `data/text/bank.json` (see "Drafted text" below).

- **Default seed** `data/default-seed.json`: 428,929 bytes, 871 records, clock 2026-11-18T09:00:00-07:00 (a seed carries no clock; every `env.load_seed` sends it as `virtual_now`, from `scripts/paths.cjs`). 601 check-ins (11 refused), 28 charges, payments and receipts each, 18 guest passes, 20 training sessions, 10 notices.
- **End-of-window seed** `data/end-seed.json`: 465,029 bytes, 946 records, clock 2026-12-31T21:00:00-07:00. `examples/schedule.json` (68 events and 5 member actions) replayed on the default seed gives the end seed byte for byte.
- **Coverage** (`evidence/coverage-report.md`), counted over what `env.load_seed` loaded, in `America/Denver`: 510 distinct dates in the window for the default seed and 545 for the end seed, no month without records, the loaded data equal to the file (SHA-256 of canonical JSON), one retrieval per loaded source through the App's own tools.
- **Notices:** 10 in the default seed and 12 in the end seed, not the 25-35 the plan estimated: the five notice kinds and the storyline make no more.
- **Task authors** load a seed with `env.load_seed`, its clock as `virtual_now`, a `request_id` and its own bundle; `examples/default-seed.cjs` is the working call.

## Notices to Mail and the connected example

`src/publisher.cjs` is host-run and send-only. A handler stores each notice as an App record; after a write or event commits, the scenario script calls `publish(...)` with a trusted Agent connection (client `lungelot-publisher`) and a Messaging connection from `examples/router.json` (publisher `lungelot`, account `acct-nadia`, one grant to `mail-nadia` on `channel.email`). It reads the notices with `lungelot.notices.list` and sends one CloudEvents envelope per notice, valid against Mail 1.3.0's router-message and email-payload schemas (byte-identical copies in `schemas/`). The CloudEvents `id` is `lungelot-<epoch>-<notice_id>`, with the source epoch from the publisher's own read, so a Lungelot-only `env.reset` followed by the same event gives a new Mail message rather than a duplicate. Mail keeps the `id` as the message's `thread_id`; the trace joins on it and on the router's `event_id`.

`npm run connected` (needs the checkout's `runtime/`, `examples/apps/mail`, `examples/apps/calendar`, `apps/files` and their registries) runs four Messaging runs over real MCP processes and writes `evidence/connected-trace.json`: notices to Mail, the provider note read from Mail into a medical freeze, a receipt kept in Files, the work trip read from Calendar (2027-01-04 to 2027-02-26) and a freeze that covers it (every billing date inside the trip is frozen and the last frozen day, 2027-03-04, falls after the trip's last day), the session export imported into Calendar, the missing grant, an off-contract envelope, duplicates, a Lungelot-only reset, a receiver rejection that halts the run and an unknown acknowledgement. The Billing receipt into Files' own upload form is recorded by the GUI capture.

## GUI

Four `pale.web` pages in a phone layout (390 x 844): Membership and agreement (with the plan comparison), Billing and receipts, Freeze, and Cancel (`gui/`, `contribution/gui.json`). The controller is the one file the Host serves (`gui/src/app.js`); every figure on a page comes from a tool result over the Host's Agent connection. `evidence/capture.cjs` drives the pages in headless Chromium and writes `evidence/screens/` and `evidence/gui-sequences.json`. The pictures are the App's own drawings: 40 files under `gui/public/media/` (with its `manifest.json`) and `gui/icon.svg`, drawn by `scripts/draw-pictures.cjs`. The comparison with the reference pages is measured in [`evidence/layout/`](evidence/layout/README.md): `membership` 1.00; `cancel` unscored because its reference page shows no content column, card grid or list, so the run is incomplete.

## Platform bounds

| Bound | Where | What Lungelot does |
| :--- | :--- | :--- |
| One JSON-RPC request line at most 2,097,152 bytes | `runtime/core/mcp.cjs:90`; router `runtime/messaging/service.cjs:27`; Web Host body `runtime/web/server.cjs:28` | `env.load_seed` lines of 455,605 bytes (default seed) and 491,701 bytes (end seed) with seed, bundle and envelope, against a gate of 1,900,000 (`evidence/default-seed-run.json`); a provider note is at most 262,144 bytes |
| Reference client timeout 6 s per call | `runtime/client.cjs:13` | every call under 1 s at seed size: the slowest call of the default-seed run is 116.2 ms (default) and 126.3 ms (end); the publisher, the connected example and the capture use that client |
| App lock wait 2.5 s | `runtime/core/mcp.cjs:20` | no long handler work |
| A PDF needs a `%PDF-` header and `%%EOF` | `runtime/core/assets.cjs:17` | the agreement and receipt PDFs start with `%PDF-1.4` and end with `%%EOF` (business test of the documents) |
| The verifier applies `examples/scenario.json` as one event over `fixtures/minimal.json` at `fixtures/clock.json` | `runtime/verify.cjs:50-58`, `runtime/prepare.cjs:16` | `examples/scenario.json` is the plan's `evt-4101` (Isla's desk scan at 20:30, refused `outside_access_hours`) |
| The Host serves one controller `gui/src/app.js` at `/app.js` | `runtime/web/server.cjs:52` | one file, no bundler, no second script |
| `gui.json` top-level audience reviewer-only; the `pale.web` extension carries agent and user | `runtime/core/contribution.cjs:50` | as declared in `contribution/gui.json` |
| Asset bundle: at most 64 assets and 1,048,576 decoded bytes | `runtime/profiles/local-reference.json`, `runtime/core/assets.cjs:79` | none shipped; at most 3 provider notes of 262,144 bytes each per account (agreement terms) |
| Mail `thread_id` at most 100 characters | Mail `schemas/seed.schema.json` | delivered ids such as `lungelot-1-ntc-cxl-7cf786263fea6ba4` (35 characters); the publisher refuses a longer id before sending |
| `env.advance_time` runs no handler | `runtime/core/runtime.cjs:81-91` | the evaluator helper above |

## Provenance and licence

**References.** Workflow references are public pages of three U.S. gym chains, named only here (A, B and C elsewhere in the package): **A** Planet Fitness, https://www.planetfitness.com/ (A1 `/about-planet-fitness/customer-service/membership-faqs`, A2 `/gym-memberships/`, A3 `/mobileapp/FAQ`, A4 `/about-planet-fitness/welcome-booklet`, A6 `/about-planet-fitness/customer-service/billing-faqs`; search only when the data was built, refuses scripted access); **B** 24 Hour Fitness, https://www.24hourfitness.com/ (B1 `/company/policies/member_policies`, B2 `/members/cancel`, both read 2026-11-29; B3 `/training/training-wide.html`, search only; `/membership/membership-options`, saved for information); **C** LA Fitness, https://lafitness.com/ (C1 `/Pages/MembershipQuestions.aspx`, read 2026-11-29). Lungelot is an independently branded synthetic chain: no code, name, logo, picture, text, price or data of these chains is in the package, and fee levels are invented.

**Licence per field.**

| What | Licence |
| --- | --- |
| Code: `scripts/`, `src/`, `tests/`, `examples/`, `gui/` (except the pictures), `evidence/capture.cjs`, `plugin.cjs`, `service.cjs` | MIT (`LICENSE`) |
| Page pictures: `gui/public/media/` and `gui/icon.svg`, drawn for Lungelot by `scripts/draw-pictures.cjs` from shapes, with no third-party material (`gui/public/media/manifest.json` records source and licence) | CC0 1.0 |
| Synthetic records: `data/default-seed.json`, `data/end-seed.json`, `examples/schedule.json`, `fixtures/*.json`, and all hand-written text (notice texts, the agreement's decisive terms, the storyline) | CC0 1.0 |
| LLM-drafted text: the 110 texts of `data/text/bank.json` | The owner dedicates the drafted text, with the rest of the synthetic data, under CC0 1.0. |
| Sourced facts: BLS CPI values (`price_index`, `data/sources/bls-cpi.json`) and OPM holiday dates and names (`data/sources/opm-holidays.json`) | U.S. Government works, public domain in the United States; cite BLS and OPM |
| Published dues figures (`market_facts`, `data/sources/hfa-fees.json`) | facts only; the report and the article that reported it are not redistributed; HFA's terms of use were read, the article publisher's were not |
| The reference pages (A, B, C) | facts only, not loaded, named by letter and path; any reference capture stays outside the package and outside the MIT and CC0 grants |

No real person's data; every address and link in the data uses `.example`. URL, terms, retrieval date and SHA-256 of every source fetched at build are in `data/sources/*.json` and `contribution/dataset.json`; BLS ATUS Table A-3 was not fetched, so it has none. The reference pages are listed there by letter, path and the date they were read.

**Record kinds.** Real (loaded as records): 22 BLS CPI values for club membership and participant sports fees and 4 published U.S. fitness-facility dues figures. Mixed: 22 holiday-hours entries (OPM date and name, invented hours; Independence Day 2026 on the observed 2026-07-03) and 1 price notice (its basis is the BLS 12-month change). Everything else in the default seed (822 records) is synthetic: plans and prices of the invented brand, clubs, trainers, announcements, the agreement, and the account's own records. `evidence/data/record-kinds.md` gives every kind with its source and reason; the reference pages are calibration only and load nothing.

**Drafted text.** 110 texts (4,196 words, plus 195 in titles): club profiles, trainer bios, announcements, session notes, agreement paragraphs, holiday-hours and closure notes and plan descriptions. They were drafted on 2026-12-15 by `deepseek-v4.1-flash` from per-record briefs (`data/text/briefs.json`), in batches of 1 to 9 per kind over 11 runs, each checked against its brief and the rest of the bank and frozen with its SHA-256. Runs 1-4 drafted 109 texts and redrafted 8 after a check of the bank. Runs 5-11 redrafted the 85 texts whose briefs changed after the read-through of the representative sample ("Declared deviations" below) and drafted 1 new closure note; some of these were drafted more than once after a check of the bank. The word ranges were shortened because the read-through found padded text, so the bank holds 4,196 words where the plan estimated about 10,000. The author chose the model before drafting, and the draft log records it for every run; it was not named in the PR before generation. The prompts, the hints and the draft log are in `data/prompts/drafting/` (the log keeps every earlier version of a prompt file); `npm run dataset:text` repeats the checks offline. Notice texts and the text the storyline's figures depend on are hand-written. Licence: The owner dedicates the drafted text, with the rest of the synthetic data, under CC0 1.0.

## Invented rules and readings for reviewers to confirm

The plan leaves these open. The full list, with the exact wording, is `contribution/dataset.json` `transformations` (38 entries); in short:

1. **Errors beyond the plan's lists.** `duplicate_id` for an event naming a record ID already in use, or a price notice for a plan and date already in the price book; `already_default` for making the default card default again; `invalid_event` for a malformed date or time in an event payload, a price notice amount outside 1-100,000 cents or naming no loaded CPI value, a back-dated `cancellation.processed`, and a `freeze.processed` on a freeze that is not scheduled or active; `not_found` for an unknown card in a dues or annual-fee event; `not_pending` for withdrawing a plan change that is not scheduled; `invalid_arguments` for a provider note on a standard freeze.
2. **One invented event field:** `club.hours_changed` takes an optional `holiday {name, source_id}`, the only path that creates the OPM-sourced holiday entries.
3. **The promotion.** "Lost at any plan change" is read as lost when a plan change moves the membership off the promotion's plan: the downgrade loses it when it takes effect; an upgrade onto All Clubs and add-on changes keep it, as the storyline needs (dues on 2026-12-05 are $57.97 = $27.99 + $14.99 + $14.99). After a downgrade, a later upgrade is priced at the book price.
4. **The membership start.** Home Club since 2024-09-05, upgraded to All Clubs on 2025-03-12 at the promotion, because postings and annual fees from 2025-01-01 and a training package bought 2025-02-10 need an earlier membership.
5. **The CPI basis.** A price change effective 2026-01-01 had to be noticed by 2025-12-02, when September 2025 was the latest CPI value (October 2025 was never published): September 2024 to September 2025 is +6.2% (169.758 / 159.907), and $30.99 x 1.0616 = $32.90, rounded to the nearest price ending in 99 cents, $32.99, the plan's figure.
6. **Two new record kinds** (`price_index`, `market_facts`) carry the published figures as dated App state, shown by `agreement.get` and on the plan comparison; no rule reads them. The plan names the CPI as calibration only; here it is loaded.
7. **Records with no creating operation** are written directly by the fixture builder and the generator, with one seeded entry per kind and date, never after the default clock.
8. **Guest passes.** A refused guest visit is committed on the pass, which stays issued; only an unknown pass is rejected. A closure voids the passes at that club in its range without a notice (no notice kind covers passes) and returns booked sessions with one. A void pass does not count toward the allowance but still holds its host's day. `club_not_on_plan` for a pass can arise only with a home-club add-on as host (the holder's All Clubs plan covers every club), and a host add-on not in effect on the visit date is `visit_date_out_of_range`.
9. **Zero-cent postings.** A waived medical freeze fee is a `paid` charge of 0 cents with no payment and no receipt (`receipt_not_available`).
10. **Quotes.** `quote_id` is optional in the quoted writes; a missing or changed quote is `quote_stale` after the write's own checks.
11. **IDs and delivery identity.** Notice IDs, confirmation numbers (`LGC-`, `LGR-`) and dated IDs are derived from SHA-256 values of the account, the record and the `request_id` or `event_id`; the delivered CloudEvents `id` adds the source epoch (`lungelot-<epoch>-<notice_id>`), where the plan wrote "`lungelot-` plus the notice ID".
12. **Billing.** `awaiting_posting` lists the billing dates after the latest posting up to today; `billing.pay` checks in a fixed order and records no attempt on the charges it collects; cards carry only `credit` or `debit` and the last four digits (no card network or issuer), and a card is expired after 23:59:59 local on the last day of its month.
13. **Rules the plan leaves open:** proration is applied once to the summed monthly total, half up to the cent, over local calendar days; the state shown is cancelled > past_due > frozen > pending_cancellation > active; add-ons share the account's standing; passes are issued up to 30 days ahead; a teen add-on has home-club access only; training attendance is assumed; a reversed cancellation leaves the freezes it cancelled cancelled; the hours of a club on a date come from a closure first, then a chain-wide holiday entry, then the club's own hours entry, then another chain-wide entry, then the weekly hours (Columbus Day 2026 gives Mesa Ridge 08:00 to 14:00 inside its opening-month hours); Mesa Ridge (opened 2026-10-01) keeps its opening-month hours through 2026-10-31 and its weekly hours from 2026-11-01, so no club of the shipped seeds shows `hours_unknown` (a seed with `weekly: null` still does).
14. **Data the plan's examples do not show:** the seeds' `evt-4105` (the Eastgate closure of 2026-12-07 to 2026-12-20) carries the optional `reason` field with a drafted note, where the plan's example payload has none (the smoke fixture keeps the plan's payload); Riverside keeps its earlier address, and the other clubs sit in Kestrel Falls or three invented nearby towns (Harrier Springs, Merlin Ridge, Osprey Bend) with invented postal codes that were not checked against real places.
15. **Views and notices:** default list limits, newest-first orders, the cancellation notice's date style, and notice titles of at most 200 characters (Mail's limit).
16. **Events and quotes:** `not_billable` and `not_in_effect` apply to a posting's first attempt only, and an annual fee takes a second attempt as dues do; `freeze.quote {}` quotes the earliest start with the minimum length; the cancellation quote lists an annual fee dated today that has no posting yet, leaves out 0-cent items, and forfeits only training packages still active on the effective date; a club-processed cancellation also cancels scheduled freezes from its effective date.
17. **Training and price notices:** a late cancellation with `accept_forfeit` is stored `late_cancelled`; a package valid until `expires_on` covers sessions starting before the next day; training packages carry no charge, because buying them is out of scope: billing (`billing.list` and the Billing page) covers the membership agreement's charges only (dues, the annual fee, prorations and freeze fees), and the packages are paid separately at the club, as the Billing page says; a `price_change` notice is made when the noticed plan is hers now or on the effective date (a scheduled downgrade is projected).

**Open for the owner** (defaults in force): void passes do not count toward the guest allowance; `validateSeed` does not reject a Home Club plan with add-ons in effect; `freeze.end` of a scheduled freeze leaves the sessions and passes its request cancelled; whether the two new record kinds and the second-hand dues figures are accepted.

## Declared deviations from the plan

- **Error tests.** The plan promises App-only tests of each §2 error. 20 of the 42 error entries of the §2 workflow lists have no test on that workflow's operations; 16 of these codes appear in no test at all, while `quote_stale` and `cancellation_pending` are tested on `plan.change` and `already_pending` only as the rejection of `cancellation.processed`: W1 `not_in_good_standing`, `membership_frozen`, `payment_declined`, `nothing_due`; W2 `not_in_good_standing`, `cancellation_pending`, `not_active`; W3 `already_pending`, `not_pending`, `quote_stale`; W4 `allowance_exhausted`, `club_not_on_plan`, `visit_date_out_of_range`, `pass_not_cancellable`; W5 `slot_unavailable`, `booking_window`, `session_conflict`, `no_sessions_left`, `membership_inactive_on_date`, `not_cancellable`. The invented `already_default` is untested too. Each is covered by its handler's check order and description, not tested one by one; five short tests planned for 19 of them wait for the owner's decision (W3 `quote_stale` is not among them). Of these, `nothing_due`, `already_default` and `not_active` can appear on the pages only through a race, because the pages offer Pay, Make default and End early only where they apply.
- **Event and check-in tests.** The plan promises tests of the 9 events' effects and rejections. Each event has one test with its effect and one rejection (`evidence/README.md` section 2); 10 of the 19 rejection entries of the plan's event table have no test on their event: `checkin.recorded` `not_found`; `dues.charged` `retry_not_applicable`, `not_billable`, `before_billing_date`; `annual_fee.charged` `already_posted`, `not_in_effect`; `freeze.processed` `not_found`; `cancellation.processed` `already_cancelled`; `guest.visit_recorded` `wrong_club_or_date`, `pass_not_valid`. Seven of these codes appear in no test at all (`not_found` and `already_posted` are tested on other events). Three of the six check-in refusal reasons of W5 have no test: `club_not_on_plan`, `club_closed` and `membership_ended`.
- **Daylight-saving dates.** The 2026-03-08 and 2026-11-01 rules are pinned at engine level (item 27) and as zone offsets, not across `env.advance_time`: both dates lie before the seeds' clocks.
- **Check-in hours.** The generator's check-in hour windows and weekday and weekend rates are hand-set; BLS ATUS Table A-3, which the plan names as their calibration, was not fetched or used.
- **The real anchor** goes beyond the plan: the CPI values and the dues figures are loaded as records (the plan's anchor loaded only holiday dates and names); the dues figures come second-hand, from a trade-press report of a paywalled report.
- **Reference captures.** The plan says "human-captured" reference screenshots, and the reviewer asked that A's pages be driven by hand. On 2026-12-15 seven public pages of A and B were saved as MHTML in the author's browser session by a computer-use assistant the author operates, one page at a time and without sign-in, which departs from both; A's terms of use have not been read yet; B's terms restrict automated access, and the author decided to save B's pages this way. The MHTML files and their screenshots are not in the package.
- **Representative content.** The plan names a logged human read-through. `evidence/representative-content.md` (written by `npm run sample` from the default seed) was read through on 2026-12-15 by a computer-use assistant the author operates, on the version before this round's fixes (SHA-256 `e0e2884f2d7dd8b9c82c1b95bec163d63bd9c4f700c201b8cd879dae1d3e14d0`). It logged 21 findings (3 must-fix, 13 should-fix, 5 notes); the findings and fixes were reviewed by the author, and `evidence/README.md` section 5 lists each finding with its fix. The regenerated sample in the package has not been read through again.
- **Drafted text volume:** 4,196 words (plus 195 in titles), not the plan's "about 10,000 words": the word ranges were shortened after the read-through found padded text.
- **Missing hours:** the plan's "a club without hours shows `hours_unknown`" holds in the App, but no club of the shipped seeds or the smoke fixture shows it, because Mesa Ridge now has weekly hours from 2026-11-01.
- **Notice count:** 10 and 12, not 25-35 (above).

## What remains

- **Reference comparison:** `membership` (plan comparison against A2) scores 1.00; `cancel` (Cancel page against B2) is unscored because B2 shows no content column, card grid or list, so the layout run is incomplete and waits for the reviewer's decision. Billing and Freeze are N/A (signed-in pages at A, B and C; no public freeze page), with rule comparisons in `evidence/README.md` section 7 that await a person's check against the pages.
- **Pages 5-7** (Guest passes and household, Visits, Personal training) with their sequences, in weeks 3-4.
- **The reproduction** by a contributor who did not build the flows (M3). The automated run of `scripts/reproduce.cjs` in `evidence/README.md` section 10a is operated by the author and does not replace it.
- **The read-through of representative content:** the reviewer's acceptance of the assistant read-through, reviewed by the author, in place of the plan's logged human read-through; `contribution/dataset.json` keeps its review status `pending`.
- **Reviewer and owner decisions** on the invented rules and readings above, the two new record kinds, the second-hand dues figures, the untested error entries, the assistant-driven capture of A's and B's pages, the unscored `cancel` pair and the shorter drafted text.
- **The days spent** on the first version (the effort table above gives planned figures only).
- **Platform dependency:** the notice publisher needs a runner after each committed write or event (issue #135); until then the scenario script calls it, as `examples/connected.cjs` does.
