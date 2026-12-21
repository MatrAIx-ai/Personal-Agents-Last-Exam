# Alderbrook Mutual claims validation report

Checked November 26, 2026 (America/New_York). Scope: the package `apps/alderbrook` version **1.0.0**, public runtime **1.6.0**, Core API **1.2.0**, Mail **1.3.0**. The approved plan is [`proposals/environment/alderbrook-claims.md`](../../proposals/environment/alderbrook-claims.md) at commit `556d425`, and that file is unchanged. The exact package hash, the counts of every run and the raw reports are in [`alderbrook/index.json`](alderbrook/index.json) and the files beside it. The package hash is the same in both Node runs and in the base-runtime report.

**Automated outcome: passed.** This document records implementation evidence for review. Human workflow acceptance and provenance review remain pending; no approval is claimed.

## GUI addendum (3 December 2026)

After the MCP delivery, the maintainer asked for a GUI, and the GUI scope was posted on pull request #181. This addendum covers that added scope. It adds `gui/`, `contribution/gui.json` (with `gui_ref` in `contribution/contribution.json`), `examples/web.cjs`, `tests/browser.cjs`, two scripts in `package.json` and `evidence/`, and it updates the `ui` capability and the MCP-only limitation in `app.json` and the App README. No tool, input, rule, dataset, fixture or existing test changed, and the approved proposal file is unchanged. The branch was first brought up to date with `main` by a local merge (`8832a83`). The package hash above belongs to the MCP delivery; with the GUI the package SHA-256 is `c0425fe92508b798afadd5942b648c8dac8735169d48755706c7585eb143b745` (public verifier, 43 of 43 checks). The version stays 1.0.0: the repository has no rule that asks for a new version when a GUI is added, no other App pins Alderbrook, and the tools and data are the same.

| Check | Result |
| --- | --- |
| Browser test `apps/alderbrook/tests/browser.cjs` | 1603 of 1603 checks passed, Google Chrome 158.0.8127.108 headless, Node 26.3.0 ([report](../../apps/alderbrook/evidence/reports/browser.json)). Each core workflow at 1440 x 900 and at 390 x 844 on the evaluation account `alderbrook-abernathy` as of 2026-04-08, with reload and MCP readback; an Edit details sequence (Cancel, Save, reload, readback); the error and empty states of the scope (`not_in_force`, `too_late`, `not_covered`, `duplicate_claim`, `invalid_window` for Check and for File, `invalid_state` for a request answered elsewhere, `stale_version` for the File form and the Edit details dialog, `not_found`, an account with no claim, a new claim with no requests or payments); a lost File reply retried with the same request ID; a read-only `scenario` run with a direct write refused by the Host; every kind of link with Back, Forward and a direct visit; no record ID, enum name, ISO date, `null`, `undefined` or `NaN` in the page text, in any attribute value or in any screenshot state; every form control inside the window at 390 x 844; Back after filing does not reopen the form; fields checked in the page against `tools.json` limits with plain messages; Cancel in the evidence dialog, Cancel, Close and Escape in the Edit dialog and a coverage check write nothing (run version before and after); and every page of all 36 evaluation accounts at the seed clock |
| Reference comparison | Written only, no layout score. No Progressive page in these states is available (it needs a Progressive policy), so every reference pair is N/A for layout scoring. GEICO empty-state pages from the author's own account (no claim) are put beside the matching Alderbrook pages in [`evidence/reference/README.md`](../../apps/alderbrook/evidence/reference/README.md); they are not Progressive pages and not claim detail |
| Business, MCP, Mail and evaluation checks after the change | Business 80 of 80 (with `PALE_RUNTIME_ROOT`), MCP 124 of 124, Mail 47 of 47, evaluation 182 of 182; the `dev/` checks (`build`, `build-fixture`, `check-fixture` with and without `--evaluation`, `generate-evaluation-data`, `coverage`, `check-plan-examples`), `examples/run.cjs` and `npm run contracts:check` passed; `node runtime/ci/verify-submissions.cjs` passed for Alderbrook (43 of 43 checks); `npm test` 22 of 22 stages; `npm run test:web` 5 of 5; `git diff --check` clean. `npm run test:web:browser` (the shared Apps, unchanged) was not run: Playwright's own headless Chromium is not installed on this machine, so the App's browser test used the installed Chrome |
| GUI evidence index | [`apps/alderbrook/evidence/README.md`](../../apps/alderbrook/evidence/README.md) |
| Revision checks (14 December 2026) | Browser test 1681 of 1681 with `--evidence` and 1582 of 1582 without it (Google Chrome 158.0.8127.108 headless, Node 26.14.0), including the new walkthrough at 1440 x 900 and 390 x 844; business 80 of 80, MCP 124 of 124, Mail 47 of 47, evaluation 182 of 182 (with `PALE_RUNTIME_ROOT`); `node runtime/ci/verify-submissions.cjs` passed for Alderbrook (43 of 43 checks), package SHA-256 `f7323012453d0d8031d8ae7b8751db66ea15a10ec17b44c248c8d41a683917db`; `git diff --check` clean |

### Revision after review (14 December 2026)

- Reference: the layout scores were removed. The GEICO captures are GEICO empty-state pages, not Progressive pages and not claim detail, so the comparison is now written only ([`evidence/reference/README.md`](../../apps/alderbrook/evidence/reference/README.md)).
- Narrow screen: each row of the claims list now starts with the claim number and its status side by side, then the coverage and the item, then a "Next step" line for open claims. The claim page has a status bar under the title (status and next step), and at 390 x 844 the progress tracker is a vertical list. No page scrolls sideways and no text is clipped at 390 x 844 or 1440 x 900.
- Narrow evidence: the 390 x 844 screenshots of every sequence, the full-page before and after pictures in `evidence/gui/mobile/narrow-revision/`, and the overflow check (no sideways scroll, no clipped text).
- New walkthrough in `tests/browser.cjs` (sequence 9 of the evidence index), at 1440 x 900 and 390 x 844: on the populated account, Check coverage, File claim, reload, then the insurer sends a request (an Infra event), the request is opened and answered, and after a reload the same claim number and status show with the request Answered; MCP readback with `claims.get`.
- Checks and the new package hash: see the "Revision checks" row below.

GUI rows of the delivery evidence index of [`docs/submission-evidence.md`](../submission-evidence.md). Versions: Alderbrook 1.0.0, runtime 1.6.0, Core API 1.2.0.

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GUI 1: claims list and claim status | Required by the GUI scope of pull request #181 | N/A: no Progressive claims page is available. Written comparison with a GEICO empty-state page in [`evidence/reference/README.md`](../../apps/alderbrook/evidence/reference/README.md) | [Sequence 1](../../apps/alderbrook/evidence/README.md#1-claims-list-and-claim-status): `/claims` → Show Open → claim 0004 (open request, due time) → closed claim 0002 (line decisions, money summary) → reload → MCP readback | `tests/browser.cjs` ([report](../../apps/alderbrook/evidence/reports/browser.json)); business and MCP tests unchanged | N/A: no dependency | N/A: no Task history supplied | Passed |
| GUI 2: file a claim | Required by the GUI scope | N/A: no Progressive report page is available. Written comparison with a GEICO first page in [`evidence/reference/README.md`](../../apps/alderbrook/evidence/reference/README.md) | [Sequence 2](../../apps/alderbrook/evidence/README.md#2-file-a-claim): Report an auto claim → Start claim → fill → Check coverage (saves nothing) → File claim (`clm-0005`, `open`) → reload → list → MCP readback | `tests/browser.cjs` | N/A: no dependency | N/A: no Task history supplied | Passed |
| GUI 3: answer a request | Required by the GUI scope | N/A: no GEICO claim to share files on; Progressive Guided Photo steps compared in text | [Sequence 3](../../apps/alderbrook/evidence/README.md#3-answer-a-request): Answer this request → Cancel a dialog (nothing written, picture after Cancel) → add two evidence items → answer both questions with items → Send (`answered`) → reload → MCP readback | `tests/browser.cjs` | N/A: no dependency | N/A: no Task history supplied | Passed |
| GUI 4: edit claim details | Inside the GUI scope (its read-only line names Edit; the stale-form state) | N/A: no GEICO claim | [Sequence 4](../../apps/alderbrook/evidence/README.md#4-edit-claim-details): Edit details → Cancel (nothing written) → number and driver → Save → reload → MCP readback | `tests/browser.cjs` | N/A: no dependency | N/A: no Task history supplied | Passed |

## Reproduction and evidence

| Evidence | Result | What was actually exercised |
| --- | --- | --- |
| App-only business | 80 tests: 78 passed and 2 skipped in a copy of the package alone | The real App hooks, the input, output, seed and event schemas, every App error, every seed rule of the plan and every invalid event of the plan's list that can occur, every seed rule and event check that the package adds, the money and rental sums, day limits in five time zones, notification text, activity rows, and the sender with fake connections, and the evaluation data (`DATA01` to `DATA05`: seed rules, generator `--check`, coverage `--check`, cross-record checks and story rules, the selection as of a time, and story rules that catch planted contradictions). The 2 skipped tests need the runtime (next rows) |
| Isolated App package | Passed | The public verifier copies the package with no sibling runtime, then runs its tests and its event example |
| Real public MCP, common checks | 43 checks passed | Discovery, argument and role restrictions, a read, history loading, event application and retry, reset, a separate run and a restarted process |
| Real public MCP, Alderbrook workflows | 124 checks passed | `tests/mcp.integration.cjs`: a task seed with its own `virtual_now`, the W2 to W4 paths of the plan with its numbers, time moved with `env.advance_time` and no App event, refused calls and refused events that change nothing, replays, audit and activity records, reset, a second run, Core's `invalid_arguments` for data that breaks a schema, and all reads at the default clock of a registry with no `initial_time` |
| Alderbrook to Mail | 47 checks passed | `tests/mail.integration.cjs`: the real Router process and the real Mail package. An inbox record and a committed receipt, read through the Mail Agent. Seed history not sent, an identical retry, a missing grant, no mailbox bound to the owner, a new notice after a reset of Alderbrook only, a refusal by Mail, and a receiver that does not answer |
| Evaluation dataset coverage | 36 synthetic account seeds, 72 claims, 838 counted lifecycle steps on 362 distinct dates from 2025-01-02 to 2026-12-30; every month and every account has activity; 5 claims open at the seed clock; 56 steps from late 2024 excluded; 0 scheduled items | `dev/coverage.cjs` reads the delivered seed files and writes [`coverage.json`](../../apps/alderbrook/data/evaluation/coverage.json) and [`coverage.md`](../../apps/alderbrook/data/evaluation/coverage.md): one date field per lifecycle step (filing, evidence, requests and answers, estimates, determinations, disputes, offers, rentals, payments, repair completion, closing, withdrawal), in `America/New_York`, by month and by account, with gaps, exclusions, file hashes and the record IDs behind each date. Policy effective and expiration dates are not counted |
| Evaluation load and query | 182 checks passed on Node 18.20.8 and 22.23.5 ([node 18](alderbrook/evaluation-load-node18.json), [node 22](alderbrook/evaluation-load-node22.json)) | `tests/evaluation.integration.cjs`: each of the 36 seeds loaded with `env.load_seed` and its own binding and clock, the snapshot equal to the seed byte for byte, and `policies.list`, `claims.list`, `claims.get`, `payments.list` and `notifications.list` read by the Agent. The lifecycle steps, the distinct dates and the monthly counts of `claims.list` and `payments.list` with monthly windows match `coverage.json`. The report shows representative claims |
| Node 18.20.8 | All rows above, and 22/22 full-suite stages passed | The existing Mail, Calendar, Core and Messaging regression suite with this package present |
| Node 22.23.5 | All rows above, and 22/22 full-suite stages passed | The same on the second supported runtime family |
| Independent base validator | All eight discovered packages passed | An unmodified checkout of the `main` commit `a4bce023953061483c41de5a287ba5e43f4a5648` validated the candidate tree: this package and the seven existing ones. That commit is not the newest `main`, and it is not the merge base of this branch (`61b6371`). `git diff` shows that `runtime/` is the same at `61b6371`, at `a4bce02`, at the current `origin/main` `6933c43` and on this branch |
| Development checks | Passed | `dev/build.cjs --check`, `dev/build-fixture.cjs --check`, `dev/check-fixture.cjs` (4 of 4), `dev/check-fixture.cjs --evaluation` (36 of 36 seeds pass all 4 checks; 72 claims have 0 problems with the 18 story rules), `dev/generate-evaluation-data.cjs --check`, `dev/coverage.cjs --check`, `dev/check-plan-examples.cjs` (11 of 11), `examples/run.cjs`, `npm run contracts:check` |
| Human review | Pending | Realism of rules, amounts and wording, and provenance; automated green results do not grant acceptance |

The Node binaries were official releases. All test data was synthetic; tests used temporary directories and local stdio MCP, without private services, user credentials or model APIs. The App validation workflow of this repository has not run on this pull request yet: a run from a fork waits for a maintainer.

Run from the candidate checkout:

```sh
node --version
npm run contracts:check
node apps/alderbrook/dev/build.cjs --check
node apps/alderbrook/dev/build-fixture.cjs --check
node apps/alderbrook/dev/check-fixture.cjs
node apps/alderbrook/dev/check-plan-examples.cjs
node apps/alderbrook/dev/generate-evaluation-data.cjs --check
node apps/alderbrook/dev/coverage.cjs --check
node apps/alderbrook/dev/check-fixture.cjs --evaluation
PALE_RUNTIME_ROOT=$PWD/runtime node --test apps/alderbrook/tests/business.test.cjs
npm run app:verify -- --app apps/alderbrook --output .artifacts/alderbrook.json
node apps/alderbrook/tests/mcp.integration.cjs --runtime runtime --report .artifacts/alderbrook-mcp.json
node apps/alderbrook/tests/mail.integration.cjs --runtime runtime --report .artifacts/alderbrook-mail.json
node apps/alderbrook/tests/evaluation.integration.cjs --runtime runtime --report .artifacts/alderbrook-evaluation-load.json
npm test
```

Run the package alone from a copy that holds only `apps/alderbrook/`:

```sh
node --test tests/business.test.cjs
node examples/run.cjs
```

Run the independent package check from a separate checkout of the pinned base:

```sh
node runtime/ci/verify-submissions.cjs /path/to/candidate /path/to/reports
```

The base checker was not changed or supplied from the candidate. With no base commit as a third argument it validates every package of the candidate tree. This pull request changes no file under `runtime/`, `examples/` or the root, and it does not add the App to `apps.registry.json`.

## Workflow evidence

Test IDs are the IDs of the plan's acceptance table. A letter after an ID marks one more test for that ID. "MCP" is `tests/mcp.integration.cjs` and "Mail" is `tests/mail.integration.cjs`.

| Preconditions → action | Expected and observed result | Failure/control | Where |
| --- | --- | --- | --- |
| W1. On 2 December, `coverage.check` on the auto policy for `collision`, its first vehicle and a loss on 1 December | `covered: true`, deductible 500, last day to file 31 December. With an estimate of 420: expected payment 0 and `under_deductible` | A loss on 15 June lists `not_in_force` and `too_late`. A loss on 20 October lists `too_late` alone. Every read leaves the business data byte-identical | T01 to T04d, MCP |
| W1. `claims.get` on a claim with three lines approved for 2,000 | `approved_total` 2,000, `insurer_owes` 1,500, `my_share` 500, `still_due` 1,500 | A limit with `over_limit`, a line approved for less, a total under the deductible, cents, and sums above the largest single amount | T04 to T04d |
| W2. `claims.file` on 2 December, then a request with two asks, two evidence items, two answers and a driver update | The claim is `open` on the `repair` path with `driver: null`. The request stays `open` after the first answer and is `answered` after the second | `duplicate_claim` for the same vehicle and loss day, and the other vehicle is accepted. `request_overdue` once the clock reaches the due time, with no App event. `claims.withdraw` after a payment returns `invalid_state` | T05 to T08d, MCP |
| W3. An estimate of 2,000, a determination, `payee.set` to the shop, a payment of 1,500, a supplement of 1,500, a second determination and a second payment | `insurer_owes` 1,500, then 3,000 after the supplement is approved. `still_due` 0 and `my_share` 500 at the end. The pending supplement reads `lines_pending` and `not_approved_total` 1,500 | `nothing_to_dispute`, `too_late` on day 31, `already_disputed`. A third payment of 200 to the policyholder reads `payee_mismatch` and `overpaid` 200 | T09 to T13, MCP |
| W4. `offer.issued` with a valuation of 14,200 and a payoff of 15,100, a rejection, a new offer of 15,900, an acceptance | `net` 13,700, `shortfall` 1,400 and `below_payoff`. Then `net` 15,400, `to_lienholder` 15,100 and `to_me` 300 | An offer reads `expired` once the clock reaches its `respond_by`, and `offers.accept` returns `too_late`. A rejected offer returns `invalid_state`. `estimates.submit` after the first offer returns `invalid_state` | T14 to T15c, T17, MCP |
| W4. A rental from 3 December at 45 a day, cap 40, 30 rental days, 5 grace days, read on 18 December | 12 covered days, 3 uncovered days, `my_cost` 195 and `rental_uncovered` | A second rental while one is active returns `already_active`. The 30 day limit across two periods, a stop at the repair completion day, and a 31st rental period on one claim | T16 to T16d, MCP |
| The platform clock. `env.advance_time` moves the clock and no App code runs | Overdue requests, expired offers, the last day to file and the dispute window follow the clock. Nothing is rewritten | The exact instant before and at each limit. A second time zone, the end of daylight saving time, a zone east of UTC, zones where a day has no midnight or two, and the clock of 1970 | T05c, T07b, T11b, T17 to T17l, MCP |
| All. Each event of the plan's list of rejected events that can occur, and each seed of the plan's `validateSeed` list. Two cases of the list cannot occur, "an unknown estimate" and "an unknown offer", because no event names an existing one (README, "Plan and implementation") | `invalid_event` or `invalid_seed`, and the state is unchanged | Also each seed rule and each event check that the package adds (README, "Plan and implementation"). Each case is refused by the rule that its label names | T18, T18b, T18g, T18k to T18n, MCP |
| All. Notifications and activity rows | One notification for each applied event, none for the policyholder's own writes or for a change of time. One activity row for each committed write, each applied event and each effect | A refused call writes no activity row. The example wire message of the plan is reproduced for the same input, except for its notification ID and time | T18c to T18f, T18h to T18j |
| All. Core contracts through real MCP | A repeated `request_id` returns the stored receipt and files no second claim. Reset restores the loaded seed and time | `idempotency_conflict`, `stale_version`, and `permission_denied` for the Agent calling `env.*` | T19 (MCP) |
| Mail. A notification is committed while `email_notices` is on, and Infra runs the sender | An unread inbox record whose subject and body equal the notification, and a committed receipt. The wire time is the event time, and Mail's `received_at` is Mail's own clock | No grant: `recipient_not_authorized` and no Mail record. No mailbox for the owner: `recipient_unavailable`. An identical retry: `duplicate` and one record. Mail refuses, or does not answer: the run halts and Alderbrook keeps its commit | T19b (Mail), T19c to T19h |

## Design review suggestions

The design review approved the plan with two suggestions. Both are answered in code and in tests. The proposal file is not changed.

| Suggestion | What the package does | Evidence |
| --- | --- | --- |
| Say what the sender does after a reset of Alderbrook only, and test an identical retry and a new notice | Publishing continues. In a later lifecycle the message `id` and the `request_id` are `<notification id>.e<epoch>`. The seed exclusions come from each snapshot. An exact retry keeps its identity | Mail: after `env.reset`, a new notification reuses an old ID, is delivered once as a new record, and old messages stay. A retry adds no record. Also a new seed in the same run, and a second sender object. T19c, T19d, T19h |
| Exercise the receiver-rejection and unknown-acknowledgement outcomes | The sender stops, and it never writes to Alderbrook | Mail: a full mailbox makes Mail refuse the delivery (`receiver_rejected`, `stop_run`). A locked Mail instance gives no answer (`unknown`, `receiver_unconfirmed`). For both: the run is halted, the next publish returns `run_halted`, the notification is still in Alderbrook, and the Mail Agent shows what Mail holds |

## Review gates

| Review gate | Outcome |
| --- | --- |
| Package and contracts | Passed the package and schema checks. The same package hash in both Node runs and in the base validator. The wire schema is a byte copy of Mail's, and the shared schema copies match `runtime/contracts/schemas/` |
| App-only business | Passed from an isolated copy with no runtime sibling |
| Public runtime and independent integration | Passed real MCP, lifecycle, permission and delivery checks, and the unmodified base validator. Mail is the only other App, and it is optional |
| Workflow and human review | Automated workflow evidence passed. Human scope, realism and provenance acceptance remain pending |

## Plan and implementation

The package follows the approved plan. The README section ["Plan and implementation"](../../apps/alderbrook/README.md#plan-and-implementation) lists four points that differ from a sentence of the plan, and the choices that the plan left to the implementation. The four points are the sender's rule after a reset, `not_found` as an error of `coverage.check`, Core's `invalid_arguments` for data that breaks a schema, and two cases of the rejected-event list that cannot occur. The choices are argument names, the form of the IDs that the App makes, the stored state of an offer, the bounds of windows, amounts, timestamps and clocks, and the structure checks that the event handlers and `validateSeed` add. Each of them has a test. The fixture has the counts that the plan promises, and `T03c` asserts them.

## Data and licence

The fixture is authored and synthetic. `dev/build-fixture.cjs` replays the authored history once through the App's own hooks. It then keeps the 22 newest notifications, to match the count of the plan, and every activity row. `contribution/dataset.json` records the provenance and the two public pages that were read for the shape of the workflows. No text, data, form, logo or brand was copied. The package has no media. Code and fixtures are under the repository's MIT License.

The evaluation dataset in [`apps/alderbrook/data/evaluation/`](../../apps/alderbrook/data/evaluation/README.md) is also fully synthetic: 0 real and 0 mixed records. `dev/generate-evaluation-data.cjs` (version 1.0.0, PRNG seed `20251231`) writes 36 account seeds. Each claim is a scripted story that is replayed through the App's own hooks up to the seed clock `2027-01-01T00:00:00-05:00`. `manifest.json` records the SHA-256 of every seed and binding, and `contribution/dataset.json` lists the generator as a second synthetic source. `dev/select-evaluation-seed.cjs` writes a seed as of an earlier time, with only the steps before it, so a task never receives later records as history.

## Not claimed, and what remains

- No acceptance, approval or merge is claimed.
- The first version was MCP only, as approved. The GUI was added later as the scope posted on pull request #181 (see the GUI addendum). It is the policyholder's web page on the public Web Host; disputes, the payee, offers, rentals, estimates, withdrawal and preferences stay MCP-only. There is no console for the adjuster, the shop or the lender: what they do arrives as events.
- No Progressive page in these states is available (it needs a Progressive policy). The reference comparison is written only; the GEICO empty-state pages from the author's own account are not Progressive pages and not claim detail.
- The checks call no model API. No agent trial and no benchmark task is part of this evidence.
- The Mail script shows a receiver that refuses and a receiver that does not answer. It does not reproduce a commit by Mail whose acknowledgement is lost.
- All checks use local stdio MCP. Remote deployment, OAuth and production credentials are outside this evidence.
- The official CI result is not part of this report. The workflow run on a pull request from a fork waits for a maintainer.

Recommendation: ready for code and implementation review, with automated local evidence attached. Merge and acceptance remain maintainer decisions.
