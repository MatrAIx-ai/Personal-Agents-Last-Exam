# Regalia

A resettable graduate-degree portal of the fictional Calderwood University, seen from one doctoral student's account. It carries the last stretch of a degree: forming the committee, scheduling the defense, getting the committee copy in on time, passing format review and depositing the final dissertation. The portal accepts whatever is structurally valid before each cutoff, so an action it accepts can still be wrong for the student; the App holds no rubric and no task answer.

Approved design: [`proposals/environment/regalia.md`](../../proposals/environment/regalia.md) (PR #223).

## What is in the package

| Path | Content |
| :--- | :--- |
| `src/` | Business rules (`rules.cjs`: day counts, business days, the committee shape), Agent tools (`operations.cjs`), Infra events (`events.cjs`), read views (`views.cjs`), the rules page (`policy.cjs`), outbound notices (`notices.cjs`) and the seed invariants (`model.cjs`). |
| `tools.json`, `schemas/` | 25 Agent tools and the seed, event and state schemas, written by `scripts/generate-contracts.cjs` from one set of field definitions. The asset, bundle, dataset, quality, resources and Mail wire schemas are Core's and Mail 1.3.0's, copied byte for byte. |
| `fixtures/` | Four smoke seeds of one student, Wen Zhao, written by `scripts/generate-fixtures.cjs`: `smoke/before-application/` (Jan 11, 2027, no application yet), `smoke/minimal/` two weeks before the defense (Mar 22, 2027), `smoke/committee/` (Feb 8, a proposal waiting for the office) and `smoke/post-defense/` (Apr 26, after a pass with revisions). Each has its document files and asset catalog. `clock.json` is the clock of the default seed, `policies.json` the two policy profiles. |
| `examples/events/` | The six example events of the design, each applying to one smoke seed. |
| `datasets/evaluation/` | The evaluation dataset: eight student accounts, one seed directory each (`seed.json`, `binding.json`, `clock.json`, `catalog.json`, `dataset.json`, `assets/`), written by `scripts/generate-dataset.cjs`, with `manifest.json` and the coverage report `coverage.md` / `coverage.json` written by `scripts/dataset-report.cjs`. |
| `examples/notices/` | One recorded notice of each of the four types, as the CloudEvent `regalia.outbound` returns. |
| `gui/`, `contribution/gui.json` | The student submission site on the public Web Host through the optional `pale.web` v1 extension. Its pages follow the student side of Vireo. The page keeps no business state; it reads and writes through the Host's Agent MCP connection. Pictures are drawn by `scripts/gui-images.py`. |
| `evidence/` | Delivery evidence: see [`evidence/README.md`](evidence/README.md). |
| `../../runtime/registrations/regalia.json` | Maps the `document` asset parent type to `regalia.document.get`, so document bytes are readable only when the task policy allows that tool. |

## Running

```bash
cd apps/regalia
npm test                      # business, rule and real-runtime tests
npm run test:gui              # the submission site in a real browser (see below)
npm run contracts:check       # tools.json and schemas match their generator
npm run fixtures:check        # fixtures, catalogs, examples and notices match their generator
npm run dataset:check         # the evaluation dataset matches its generator
npm run dataset:report:check  # coverage.md and coverage.json match the seed files
npm run real-data:check       # the data report's manifest and labels match the seeds
npm run test:dataset          # every evaluation seed loads on real Core; read tools return the reported counts
# from the repository root:
npm run app:verify -- --app apps/regalia --output .artifacts/regalia.json
```

Node.js 18 or later; no package installs.

## Notices to Mail

Regalia records four notices (defense request received, committee decided, delay decided, format review returned) and exposes them as CloudEvents through the read-only tool `regalia.outbound`. `contribution/contribution.json` declares one `messaging.publishes` entry for `channel.email`, with a byte-identical copy of Mail 1.3.0's wire schema in `schemas/router-message.schema.json`.

`examples/mail-workflow/run.cjs` is the host workflow on the public runtime. It loads `fixtures/smoke/committee` into Regalia and a mailbox for Wen into the pinned Mail package, starts the Messaging router with `examples/mail-workflow/router-config.json`, and after each action reads the new notices on the Agent connection and calls `router.publish` on the publisher connection. Nine runs check delivery of all four notice types (read back with `mail.get`), a missing grant and an unknown recipient (rejected; Mail and Regalia unchanged), a duplicate publish (first receipt, one delivery), a run without Mail, the three unknown-result cases that stop a run, and a reset of Regalia alone.

```bash
npm run example:mail          # prints one PASS line per case
npm run test:mail             # the same run, checked again from its report
```

## Evaluation dataset

Eight doctoral students of Calderwood University, one seed each, with degree records from 2025-01-01 through 2026-12-31 and defenses in each of the six terms from Spring 2025 to Fall 2026; the eighth student's defense is requested for January 2027. Hannah Okoye-Strand's account is the package's default seed (`app.json`): she passed with revisions, her committee copy (Version 14) is format-approved, her revision (Version 15) was returned with a feedback file, and the deposit is open, so the page can both refuse and take a deposit. The generator plans each history from a few dates per student and replays it through the App's own tool and event handlers, so every ID, deadline, status and notice is one the App produced. Minute offsets come from a pseudo-random generator seeded with the student's slug, so `npm run dataset` writes the same bytes every time.

`npm run dataset:report` counts each record once, on its local creation date in `America/Chicago`, and writes the monthly breakdown by record kind and by seed, the totals, distinct dates, earliest and latest dates, months below 10 records, the statuses reached and any record outside the window. The current numbers are in [`datasets/evaluation/coverage.md`](datasets/evaluation/coverage.md). `tests/dataset.test.cjs` loads every seed through `env.load_seed` on the public runtime and checks that the Agent read tools return the counts the report states, kind by kind.

The data report ([`evidence/data/record-kinds.md`](evidence/data/record-kinds.md)) lists every record kind with its reason for being synthetic. `npm run real-data` writes its manifest and labels, and the check of the `env-real-data` skill reads them.

## Student submission site

```bash
npm run gui -- --seed post-defense      # prints an access link; other seeds: before-application, minimal, committee, or a dataset slug such as hannah
npm run test:gui                        # browser test in Chromium (needs Python Playwright, or REGALIA_PLAYWRIGHT_SIF)
```

The browser test runs `tests/gui_browser.py` with `python3` and Python Playwright. `REGALIA_BROWSER_CHANNEL=chrome` uses an installed Chrome. On a machine without Chrome, set `REGALIA_PLAYWRIGHT_SIF` to an Apptainer image of `mcr.microsoft.com/playwright/python:v1.49.0-jammy`. That image has the browsers but not the Python package, so put the package next to the image: `pip install --target <image-dir>/pylib playwright==1.49.0`. The test binds the checkout and the image's directory; temporary files go under the test's output directory. `scripts/layout-candidate.cjs` uses the same setting.

The pages follow the student side of [Vireo 4.3.3](https://github.com/TexasDigitalLibrary/Vireo), the open-source ETD submission system of the Texas Digital Library, in the same order and with the same parts. Branding, texts and code are Regalia's own.

| Page | Shows | Student action | Agent tools |
| :--- | :--- | :--- | :--- |
| `/` | what the site is for and where the submission stands | open Submission History | `status.get`, `application.get` |
| `/submission/history` | the submission with its status, title, manuscript and date | New Submission, Continue, Edit or View | the same |
| `/submission/new` | the graduate college | start the application | `application.update` |
| `/submission/step/1` to `/4` | Personal Information, License Agreement, Document Information, File Upload | fill in; each field is saved when it is left. Upload the manuscript and extra files, delete extra files | `application.update`, `document.add`, `application.add_file`, `application.remove_file` |
| `/submission/step/5` | everything read back, with a link to each gap | Confirm & Submit | `application.submit` |
| `/submission/complete`, `/submission/corrected` | what was received and what comes next | none | `application.get` |
| `/submission/view` | requirements checklist, the application, replaceable files and feedback files, **Final Deposit**, activity, messages, current state | replace the manuscript, change extra files, Corrections Completed, choose and deposit a version, leave a message | `document.add`, `application.*`, `deposit.submit` |

**One state.** The application's status is not stored. A submission of the application is a format submission of the manuscript, so the latest format submission decides it: In Progress, Submitted, Needs Correction, Corrections Received, Approved, then Deposited. The page, `regalia.format.submit` and the reviewer's event `regalia.format.reviewed` therefore cannot disagree.

**Final Deposit has no Vireo page.** In Vireo the office publishes what it approved. The approved design has the student choose the version, because an approval covers one exact version: an older approved version is taken, a newer unapproved one is refused. The step is a section of the submission view. Its submit carries the state version read when the page was opened, so a tab left open across a change gets `stale_version`. The addresses of the earlier site (`/status`, `/deposit`, `/receipt`) lead to the new pages.

**Feedback files.** A `regalia.format.reviewed` event may carry `feedback` (`asset_id`, `filename`, `mime_type`, `bytes`, `sha256`). Pass the run's whole asset bundle with the event, with the new file added, its catalog subject naming the next document ID, and `expected_counts` raised by three records and one asset. `tests/runtime.test.cjs` shows it.

## Rules in one place

`regalia.policy.get` returns the same rules as text, with the term calendar. All day counts compare local calendar dates in the seed's IANA zone (`America/Chicago` in the fixtures), and every deadline includes its whole last minute: the 23:59 deadlines and the 17:00 deposit deadline alike.

| Rule | Example (defense on Tue, Apr 6, 2027) |
| :--- | :--- |
| A defense is requested at least 21 days ahead. | Through Mar 16; on Mar 17 `too_late_to_schedule`. |
| The committee locks from the 21st day before a requested defense: no new proposal, no office approval. | From Mar 16. |
| The committee copy is due at 23:59 on the 14th day before the defense. | Mar 23, 23:59. |
| A delay runs at most to 23:59 on the third business day after the deadline date (Monday to Friday minus closure days), and is asked before the derived deadline. | Mar 26; with a closure day on Mar 25, Mar 29. |
| A new date moves both deadlines and voids an open or approved delay; a new time, room or mode on the same date moves nothing. | |
| A submission is an immutable snapshot of one version; format approval covers that version only; a version is reviewed once. | |
| The deposit opens after `passed` or `passed_with_revisions`, takes an approved version and an embargo of 0, 6, 12 or 24 months, closes at the term's deposit deadline and is final. | A version approved before the defense is accepted on purpose. |

Statuses are all stored; none is derived from the clock alone. Deadlines, the lock and whether the deposit is open are computed on read.

## Differences from the approved design

The runtime and the design agree on every tool, event, status and notice except for the rows below. These are the places where the implementation had to pick a detail the design leaves open, or adds a failure code for a case the design's table does not name.

| Design | Implementation | Why |
| :--- | :--- | :--- |
| Reference: ProQuest ETD Administrator, whose pages open only inside a student account. | Vireo 4.3.3, run locally from source with invented data. | Its pages can be captured and scored. |
| 19 Agent tools; the student page covers the deposit step only (status, deposit, receipt). | Six more tools (`application.get`, `.update`, `.add_file`, `.remove_file`, `.submit`, `.message`) and the pages above. The 19 tools and their rules are unchanged. Committee, defense and delays stay MCP-only. | The page now has the functions of the reference product's student side. |
| `regalia.format.reviewed`: `submission_id`, `result`, `changes`. | Also an optional `feedback` file. | Vireo's reviewers return feedback documents. |
| Notices per format review. | The notice text joins the reviewer's notes without doubling their final periods. | |
| `regalia.committee.propose` takes "a chair plus at least three other members, exactly one external". | Arguments `chair_id` and `member_ids` (the other members); the external count is taken over `member_ids`; listing a person twice, or the chair again, is `invalid_input`. A person must be bound in the seed's `binding.json` and listed in the faculty directory, else `unknown_person`. | The directory says who is external. |
| `regalia.deposit.submit` failures: `version_not_approved`, `already_deposited`, `deadline_passed`. | Before a pass the call fails with `deposit_not_open`, also after the deadline. Checks run in this order: `already_deposited`, `deposit_not_open` (no pass yet), `deadline_passed`, `not_found` (unknown version), `version_not_approved`. | The design's precondition "defense result passed" needed its own code. |
| `regalia.defense.reschedule` / `cancel`: "before the defense time"; after a result `defense_closed`. | A request that is cancelled, held or has started fails with `defense_closed`. | One code for "this request can no longer be changed". |
| `regalia.delay.request`: `deadline_passed`, `delay_too_long`, `delay_pending`. | Also `no_active_defense` without an active request, and `invalid_input` when `until` is not a whole minute after the derived deadline (the same check the chair's event makes). | |
| `regalia.chair.delay_decided`: `until` when approved. | An approval without `until`, or a decline with one, is `invalid_input`. | |
| `regalia.format.reviewed`: `changes` list. | A `changes_required` result with an empty list is `invalid_input`. | The student needs to know what to change. |
| `regalia.term.updated`: `deposit_deadline` and/or `closure_days`. | Neither field, or a closure day that is not a calendar date, is `invalid_input`; closure days are stored sorted and without repeats. | |
| `regalia.member.responded`. | A member may respond again while the proposal waits; views show the latest response. | |
| The evaluation dataset counts "term-calendar entries" among its dated records. | Each seed's term record (deposit deadline and closure days) has no creation instant, so the report lists it per seed and does not count it in a month. The 379 counted records meet the 350–450 target without it. | A record is counted on the date it was created; a calendar has none. |
| Deposit statuses: `deposited`. | The deposit record carries `status: 'deposited'`. | The design lists the status; the record stores it so a reader need not infer it. |
| Delay statuses: `approved`. | A delay that was approved and later voided by the defense result keeps `approved` only in its history. The dataset report counts a status reached in history as present and lists it under "History only". | The voided state is the current one; the approval is still a fact. |
| `regalia.document.add`: `file_too_large` above 16 KB. | The tool schema accepts base64 of up to 88,000 characters (about 64 KB), so every file up to that size reaches the App's own check and gets `file_too_large`; a larger value is refused by Core's schema check as `invalid_arguments`. Passing `title` or `kind` together with an `id` is `invalid_input`. Without a platform asset writer the call is `unsupported_capability`. | Core validates arguments before the App sees them. |
| Record histories. | Each record keeps at most 200 history entries; a change beyond that is `history_full`. Repeated member responses can reach it only after 200 responses. | Keeps one record within the instance budget. |
| Malformed values. | A date that is not `YYYY-MM-DD`, a time that is not `HH:MM`, or a reschedule that changes nothing is `invalid_input`; unknown IDs are `not_found`. | |

## Limitations

- Outbound notices are recorded and exposed by `regalia.outbound`; a host must publish them. The App never publishes and never learns a receipt.
- The web site covers only the student's deposit step (status, deposit, receipt), as the design scopes it.
- Committee members, the chair, the Graduate Office and the format reviewer act only through Infra events. Outside changes to an approved committee or a requested defense (a member leaving, the office moving the date) have no event in this version; a Task sets them up in its seed.
- Each instance holds one student account. Documents are PDF or UTF-8 text of at most 16 KB, within Core's 64-asset / 1 MiB instance budget.

## License

MIT for code and all synthetic fixtures. Everyone and everything in the fixtures is invented; addresses use `.example` domains.
