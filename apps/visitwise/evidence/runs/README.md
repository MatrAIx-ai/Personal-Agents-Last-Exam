# Validation runs

Evidence that the Visitwise package passes the repository's checks and its GUI browser suite, from 2026-12-22 (UTC). Code commit `07aa2ad31a658afd2a69877d23eac0b3c2e95634`; its package sha256, from `app:verify`, is `e0f2c96db6d4a159c3dc9f82553002da58f09aed3d2fde6e911e8db86b081b57`. The GUI suite ran twice, both runs at the same time, on that commit, each in its own clean clone checked out at that commit, its own container and its own ports; the screenshots, steps and reports of run 2 were then copied into the worktree's `apps/visitwise/evidence/`, for committing. `app:verify`, the CI-equivalent checks, SEED's checks and the leak check ran in another clean clone of the same commit, and the wording audit and the layout measures in one more. All of these ran at the same time; the page-ready times were measured afterwards, with nothing else running. The CI base is `a5d737b532bbe3713d831ac755a0a163953011ff`, current `upstream/main` and the pull request's base (its merge-base with the commit is `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`). GitHub's own runs of the required checks on the pull request head are the authoritative record.

| File | What it is |
|---|---|
| [suite-run-1.log](suite-run-1.log) | First run of the whole GUI suite (node --test spec output) |
| [suite-run-2.log](suite-run-2.log) | Second run of the whole GUI suite (node --test spec output) |
| [page-load-seed-1.json](page-load-seed-1.json) | Time to a ready page for each route, from a separate pass of the navigation test with nothing else running ([page-load-run.log](page-load-run.log)) |
| [phone-width-seed-1.json](phone-width-seed-1.json) | The laid-out width, cut texts and controls out of reach of each page at 390 px, from the last suite run |
| [verify-node22.json](verify-node22.json), [verify-node18.json](verify-node18.json) | `app:verify` reports on Node 22 and Node 18 |
| [npm-test-node22.log](npm-test-node22.log), [npm-test-node18.log](npm-test-node18.log) | `npm test` (business tests) on Node 22 and Node 18 |
| [mcp-test-node22.log](mcp-test-node22.log), [mcp-test-node18.log](mcp-test-node18.log) | `npm run test:mcp` (real Core over MCP stdio, and the Mail delivery) on Node 22 and Node 18 |
| [example-and-schemas.log](example-and-schemas.log) | `npm run example` on Node 22 and Node 18 (byte-identical output), `check:tools` and `contracts:check`, from a clean `git archive` of the same commit |
| [ci-checks.log](ci-checks.log) | The CI-equivalent commands, SEED's checks and the leak check, with their output, run in a clean clone; reports in [ci-node22/](ci-node22/), [ci-node18/](ci-node18/), [ci-base-runtime/](ci-base-runtime/) |
| [seed-checks/](seed-checks/) | The whole output of SEED's four checks (`build-seeds`, `build-geo`, `coverage`, `real-data`, each with `--check`), and of `build-cms --check` |
| [extra-checks.log](extra-checks.log) | In its own clean clone: `select-apps` and `verify-submissions` with the merge-base as base, the merge-base's own validator against the candidate (reports in [ci-node22-merge-base/](ci-node22-merge-base/), [ci-base-runtime-merge-base/](ci-base-runtime-merge-base/)), and `build-cms --check` |
| [leak-check.txt](leak-check.txt) | The leak check's report (`tools/leak-check.cjs --report`; it never prints a term) |
| [layout-and-wording.log](layout-and-wording.log) | The rendered dump, the wording audit, `measure.sh` and `measure-ref.sh`, run in their own clean clone; their outputs are in [../layout/](../layout/README.md) |
| [../dependencies/mail-booking.md](../dependencies/mail-booking.md), [traces](../dependencies/mail-booking.traces.json) | The Mail delivery cases (all 6 of the example's `CASES`), run in the same clean clone |

## Versions

| Component | Version |
|---|---|
| Host Node (app:verify, CI scripts on Node 22) | v22.24.0 |
| Node 18 image | `node:18-bookworm`, v18.20.8, `sha256:c6ae79e38498325db67193d391e6ec1d224d96c693a8a4d943498556716d3783` |
| Browser image | `mcr.microsoft.com/playwright:v1.56.1-noble`, Node v22.20.0, `sha256:f1e7e01021efd65dd1a2c56064be399f3e4de00fd021ac561325f2bfbb2b837a` |
| Playwright | 1.56.1 (Node package, installed outside the repository and mounted read-only; the App adds no dependency) |
| Chromium | 141.0.7390.37 (Playwright build chromium-1194, headless) |
| Git | 2.47.3 |
| Layout and dump image | `mcr.microsoft.com/playwright/python:v1.56.0-noble`, `sha256:a7f6cf3ae520c9d670ad956572c13747ed5abdbba5123a01526f873ed1662528` (Playwright for Python 1.56.0, mounted read-only) |
| Python (wording audit, SEED's Python checks) | 3.15.3 |
| Seed | `apps/visitwise/seeds/seed-1.json` (the v2 dev seed), sha256 `70373e9e5a55d1562a49c899ad345064ba2d24d96eb5d840bca14372dec6992a`, 365,095 bytes, loaded through Infra `env.load_seed`; virtual clock 2026-12-19 09:00 America/Los_Angeles |

## GUI browser suite

From the repository root (`$PWD`), with Playwright installed in `/tmp/visitwise-tests-pw` (`npm install playwright@1.56.1` there):

```sh
docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -e NODE_PATH=/deps/node_modules \
  -v /tmp/visitwise-tests-pw:/deps:ro -v "$PWD:/repo" -w /repo mcr.microsoft.com/playwright:v1.56.1-noble \
  node --test --test-reporter=spec apps/visitwise/tests/browser/gui.test.cjs
```

For these runs `$PWD` was each run's own clean clone, with `-e VISITWISE_TEST_PORT=8860` (run 1) or `8864` (run 2), `-e VISITWISE_SEQUENCES_DIR=/dev-out/sequences -e VISITWISE_RUNS_DIR=/dev-out/runs -v <out>:/dev-out`; `<out>/sequences/` and the log and `<out>/runs/phone-width-seed-1.json` of run 2 were then copied into the worktree's `apps/visitwise/evidence/`.

The Web Host binds 127.0.0.1 at `VISITWISE_TEST_PORT` (default 8860), Mail's GUI the next port, and a second Host for the smoke fixture that port + 3; `--network host` lets the browser in the container reach it. The suite writes `apps/visitwise/evidence/sequences/` (set `VISITWISE_SEQUENCES_DIR` and `VISITWISE_RUNS_DIR` to write elsewhere).

| Run | Started (UTC) | Tests | Passed | Failed | Canceled | Skipped | Todo | Duration |
|---|---|---|---|---|---|---|---|---|
| 1 | 2026-12-22T09:06:57Z | 28 | 27 | 0 | 0 | 0 | 1 | 21 min 9 s |
| 2 | 2026-12-22T09:06:57Z | 28 | 27 | 0 | 0 | 0 | 1 | 21 min 5 s |

| Test | Run 1 | Run 2 |
|---|---|---|
| the access link opens the home page and leaves no token in the address bar | pass, 3 s | pass, 3 s |
| search: home, specialty + ZIP + plan, one result for list and map, a language and Saturday, sort, page 2 | pass, 21 s | pass, 21 s |
| profile and availability: the profile sheet over the results, locations, plans, reviews, availability by location and the next two weeks | pass, 18 s | pass, 18 s |
| book for a dependent: hold, booking page, Mia with her plan and intake, confirm, appointments, notice and Mail | pass, 13 s | pass, 13 s |
| slot taken: hold, Infra closes the slot, Book is stale, Reload shows the slot was taken and the three alternatives, pick one, booked | pass, 10 s | pass, 10 s |
| hold expired: hold, Infra advances the clock 11 minutes, Book is stale, Reload shows the hold ended, hold again and book | pass, 10 s | pass, 10 s |
| out of network: the patient’s plan is not taken on the visit date, out_of_network, switch to self-pay, booked | pass, 10 s | pass, 10 s |
| stale form: two tabs on one booking and on one profile; the second write is refused, reload recovers, nothing written twice | pass, 15 s | pass, 15 s |
| duplicate submit: a double click sends one booking; a lost reply is resent with the same request_id and Core answers duplicate | pass, 11 s | pass, 11 s |
| navigation: reload, back/forward and a direct visit to every route return the same page; unknown ids show a not-found page; a released hold | pass, 36 s | pass, 36 s |
| independent update: Infra opens and closes slots and an Agent saves a provider while the page is open; the page shows them on its next read | pass, 8 s | pass, 8 s |
| error codes: each booking error has its own message; the App’s real replies by clicks, or through the bridge where the GUI guards against it | pass, 11 s | pass, 11 s |
| refusals: an unknown plan and a range over 14 days in the address, an unknown clinician; the availability refusals no page sends, through MCP | pass, 6 s | pass, 6 s |
| saved providers: save from a profile, see it in the saved list and on the home page, remove it | pass, 7 s | pass, 7 s |
| phone width (390 × 844): every page fits the window, no text is cut off, every control is in reach, and the header menu opens the site’s pages | pass, 34 s | pass, 34 s |
| link footer: every page ends with the site’s links; each opens a Visitwise page, and the links this version does not have say why they do nothing | pass, 23 s | pass, 23 s |
| specialty directory: /specialties lists all 72 specialties of the App, with their counts, in at least four columns, and each opens its page | pass, 7 s | pass, 6 s |
| specialty page rows: each row names the carriers its clinician accepts, and a clinician with no open time this week offers “Next available”, which opens that day | pass, 10 s | pass, 10 s |
| pagers: the page numbers mark each gap with “…”, which is not a control, on the first, a middle and the last page of the results and of a specialty page | pass, 6 s | pass, 6 s |
| visit history in words: every history row is a sentence from the App, with no action code and no “by visitwise” | pass, 7 s | pass, 7 s |
| language filter: More filters offers exactly the languages the listed clinicians speak, as their profiles name them, and each option finds them all | pass, 3 s | pass, 4 s |
| photos: each clinician shows the photo the listing published, served by the App with the recorded bytes; one without shows the plain no-photo outline | pass, 8 s | pass, 8 s |
| every seed: each seeds/seed-<n>.json loads on its own Host and shows its own region’s clinicians on the home, results and profile pages | todo, 0 s | todo, 0 s |
| control sweep: every control on every page responds, with no console error | pass, 968 s | pass, 964 s |
| accessibility: one h1 per page, labelled controls, focus visible, and a booking made with the keyboard only | pass, 25 s | pass, 25 s |
| the browser gets no management access: env.* through /api/call is refused (403) and changes nothing | pass, 2 s | pass, 2 s |
| no console errors on any page the tests opened, except the expected ones | pass, 0 s | pass, 0 s |
| no page or dialog the tests opened showed the text “null”, “undefined” or “NaN” | pass, 0 s | pass, 0 s |

Todo: “every seed”, with the reason “the county catalog's region seeds wait for the reviewer's answer on the collection method (README, Remaining work)”. node:test counts it under todo, never under pass. While `seeds/` holds a single seed, the test only checks that seed's size against the `env.load_seed` cap and stays a todo; with two or more seeds it is an ordinary test that loads each one.

Evidence from the last run: [book-dependent](../sequences/book-dependent/steps.md) (9 screenshots), [duplicate-retry](../sequences/duplicate-retry/steps.md) (4 screenshots), [error-codes](../sequences/error-codes/steps.md) (10 screenshots), [history-text](../sequences/history-text/steps.md) (6 screenshots), [hold-expired](../sequences/hold-expired/steps.md) (5 screenshots), [independent-update](../sequences/independent-update/steps.md) (5 screenshots), [language-filter](../sequences/language-filter/steps.md) (3 screenshots), [link-footer](../sequences/link-footer/steps.md) (1 screenshots), [navigation](../sequences/navigation/steps.md) (19 screenshots), [out-of-network-self-pay](../sequences/out-of-network-self-pay/steps.md) (5 screenshots), [pager](../sequences/pager/steps.md) (3 screenshots), [phone-width](../sequences/phone-width/steps.md) (16 screenshots), [photos](../sequences/photos/steps.md) (5 screenshots), [profile-availability](../sequences/profile-availability/steps.md) (12 screenshots), [refusals](../sequences/refusals/steps.md) (4 screenshots), [saved](../sequences/saved/steps.md) (5 screenshots), [search](../sequences/search/steps.md) (16 screenshots), [slot-taken](../sequences/slot-taken/steps.md) (5 screenshots), [specialty-directory](../sequences/specialty-directory/steps.md) (4 screenshots), [specialty-rows](../sequences/specialty-rows/steps.md) (2 screenshots), [stale-two-tabs](../sequences/stale-two-tabs/steps.md) (8 screenshots); the [control sweep and accessibility report](../sequences/control-sweep/report.md): 529 control actions, 0 failed. Disabled controls: 9; out-of-scope (aria-disabled) controls: 20. Accessibility failures: 0.

## Page-load times

Milliseconds from `page.goto` (or a reload) until the router reports the page ready (`body[data-ready=true]` and `#page` not busy), measured by a separate pass of the navigation test on seed-1 (`--test-name-pattern='^navigation'`, [page-load-run.log](page-load-run.log)), after every other check had ended, so no other check competed with it for the processor. Headless Chromium in the container, the Web Host on the same machine. The times quoted in [`../sequences/navigation/steps.md`](../sequences/navigation/steps.md) are from suite run 2, which ran beside the other checks. App calls are the `/api/call` requests of the direct visit.

| Route | Path | Direct visit (ms) | Reload (ms) | App calls |
|---|---|---|---|---|
| home | `/` | 605 | 618 | 4 |
| results | `/search?…` | 423 | 394 | 2 |
| provider | `/doctor/prv-z740118?…` | 649 | 653 | 4 |
| specialties | `/specialties` | 224 | 215 | 1 |
| specialty | `/specialties/pediatricians` | 548 | 536 | 3 |
| book | `/book/hold-0001?…` | 465 | 474 | 3 |
| appointments | `/appointments?…` | 360 | 357 | 2 |
| appointment | `/appointments/appt-0028` | 639 | 628 | 4 |

## Where it ran

Not in the live worktree (other agents write there) and not a copy of it: in clean clones checked out at the commit under test, one per group of checks, where nothing else writes. `app:verify` checks that nothing under `apps/visitwise` changes while it runs ("Submitted package remains unchanged").

```sh
# <group>: ci, extra, layout, suite1, suite2, timing
git clone --no-hardlinks <worktree> /tmp/visitwise-tests-v3/<group>
git -C /tmp/visitwise-tests-v3/<group> checkout 07aa2ad31a658afd2a69877d23eac0b3c2e95634
```

For both suite runs and the page-ready pass, `git status --porcelain` of the clone was empty before and empty after. For the CI-equivalent checks, `git status` before them read:

```
HEAD detached at 07aa2ad3
nothing to commit, working tree clean
```

and at their end `git status --porcelain` was empty; the files under `apps/visitwise` changed while the checks ran: none. A clean clone holds the evidence as committed; the new evidence was copied into the worktree.

## app:verify

In the clean clone:

```sh
cd /tmp/visitwise-tests-v3/ci
node runtime/cli.cjs verify --app apps/visitwise --with examples/apps/mail --output verify-node22.json      # same as npm run app:verify -- ...
docker run --rm -v "$PWD:/repo:ro" -v "$OUT:/out" -w /repo node:18-bookworm \
  node runtime/cli.cjs verify --app apps/visitwise --with examples/apps/mail --output /out/verify-node18.json
```

| Node | Checks passed | Passed | Package sha256 |
|---|---|---|---|
| v22.24.0 | 53/53 | true | `e0f2c96db6d4a159c3dc9f82553002da58f09aed3d2fde6e911e8db86b081b57` |
| v18.20.8 | 53/53 | true | `e0f2c96db6d4a159c3dc9f82553002da58f09aed3d2fde6e911e8db86b081b57` |

The package hash covers `apps/visitwise/` at `07aa2ad3`. Committing the evidence of these runs changes the hash of the folder, not the code it was computed over. Still to do by people (from the reports' `remaining`): App-specific approved workflow coverage; Human data/media/provenance review; Production remote authentication and deployment checks when applicable.

## npm test and the MCP tests

In the clean clone, from `apps/visitwise/` (Node 18: the same in `node:18-bookworm`, the clone mounted read-only):

```sh
npm test             # node --test tests/business.test.cjs
npm run test:mcp     # node --test tests/mcp/core.test.cjs tests/mcp/mail.test.cjs
```

| Node | npm test: tests, passed, failed | test:mcp: tests, passed, failed |
|---|---|---|
| v22.24.0 | 76, 76, 0 (3.0 s) | 13, 13, 0 (16.6 s) |
| v18.20.8 | 76, 76, 0 (2.7 s) | 13, 13, 0 (10.7 s) |

## Mail delivery cases

In the clean clone, Node v22.24.0: `node apps/visitwise/examples/deliver-to-mail.cjs <case> <trace.json>` for each of the 6 cases the example lists (`CASES`), one fresh run per case on real Core, the real Messaging Router and real Mail 1.3.0. What each case shows, and its trace: [../dependencies/mail-booking.md](../dependencies/mail-booking.md). Privacy is the trace's `privacy.in_message` and `privacy.in_mail_copy`: the visit reason and intake answers found in the published message and in Mail's stored copy (`[]` is none, `null` is no copy).

| Case | Exit | Last line | Delivery | Router receipt | Visit | Notice | Privacy (message, Mail copy) | Mail messages after |
|---|---|---|---|---|---|---|---|---|
| `allowed` | 0 | DONE: case allowed, delivery delivered. | delivered | committed | booked | `booking_confirmed` | `[]`, `[]` | 1 |
| `no_grant` | 0 | DONE: case no_grant, delivery not_delivered. | not_delivered | rejected, `recipient_not_authorized` | booked | `booking_confirmed` | `[]`, `null` | 0 |
| `mail_absent` | 0 | DONE: case mail_absent, delivery not_delivered. | not_delivered | rejected, `recipient_unavailable` | booked | `booking_confirmed` | `[]`, `null` | 0 |
| `unknown_ack` | 0 | DONE: case unknown_ack, delivery unknown. | unknown | unknown, `receiver_unconfirmed` | booked | `booking_confirmed` | `[]`, `null` | 0 |
| `incompatible_contract` | 0 | DONE: case incompatible_contract, delivery not_delivered. | not_delivered | rejected, `incompatible_contract` | booked | `booking_confirmed` | `[]`, `null` | 0 |
| `plan_changed` | 0 | DONE: case plan_changed, delivery delivered. | delivered | committed | booked | `plan_changed` | `[]`, `[]` | 1 |

## CI-equivalent checks

The commands of `.github/workflows/app-validation.yml` (jobs `public-runtime` on Node 18 and 22 and `base-runtime-compatibility`), in the clean clone:

```sh
BASE=a5d737b532bbe3713d831ac755a0a163953011ff                       # upstream/main, the pull request's base
node runtime/ci/select-apps.cjs . $BASE
node runtime/ci/verify-submissions.cjs . ci-node22 $BASE
# Node 18: the same two commands in node:18-bookworm, with the clean clone mounted read-only
git archive $BASE | tar -x -C /tmp/visitwise-tests-base         # the base revision's own validator
node /tmp/visitwise-tests-base/runtime/ci/verify-submissions.cjs . ci-base-runtime $BASE
```

| Check | Result |
|---|---|
| select-apps (Node 22 and 18) | `{"full":false,"ids":["visitwise"]}`: no runtime or example change (the diff is `$BASE...HEAD`, from the merge-base), so the full reference suite (`npm test`) is not selected |
| verify-submissions, Node 22 | visitwise: PASS |
| verify-submissions, Node 18 | visitwise: PASS |
| base-runtime compatibility (base validator, Node 22) | visitwise: PASS |
| select-apps + verify-submissions with the merge-base `2fab224d` as base (Node 22, [extra-checks.log](extra-checks.log)) | `{"full":false,"ids":["visitwise"]}`, visitwise: PASS |
| base-runtime compatibility with the merge-base's validator (Node 22) | visitwise: PASS |

## SEED's checks

In the clean clone, from `apps/visitwise/`, Node v22.24.0. `<raw>` is the contributor's raw folder, kept outside the repository; it is read, never written. Each check rebuilds or recounts into a temporary folder and compares with the committed files (`build-cms`, run in the `extra` clone, with the working files in `<raw>`). The whole outputs are in [seed-checks/](seed-checks/).

| Check | Command | Exit | Last line |
|---|---|---|---|
| [build-seeds](seed-checks/build-seeds.txt) | `node tools/build-seeds.cjs --raw <raw> --dev --single --check` | 0 | build-seeds --check: seeds, data files and photos are current; the clock is one |
| [build-geo](seed-checks/build-geo.txt) | `node tools/build-geo.cjs --census <raw>/census --check` | 0 | check: rebuild is identical to the committed files |
| [coverage](seed-checks/coverage.txt) | `node tools/coverage.cjs --check` | 0 | {"seed":"seed-1","cross_checks":31,"failed":0,"stale":0,"loaded":606} |
| [real-data](seed-checks/real-data.txt) | `node tools/real-data.cjs --check` | 0 | {"check_real_data_exit":0,"result":"check_real_data: PASS","stale_or_failed":0} |
| [build-cms](seed-checks/build-cms.txt) | `node tools/build-cms.cjs --cms <raw>/cms --work <raw>/visitwise-work --check --quiet` | 0 | check: rebuild is identical to the existing outputs |

## Leak check

In the clean clone, from `apps/visitwise/`: `node tools/leak-check.cjs --raw <raw> --report leak-check.txt` over every text file of the package (household names, raw texts and session values; see the tool's header). Exit 0.

```
Visitwise leak check v2 (tools/leak-check.cjs): household, raw-text, session
terms: saved pages 5, raw texts 119, text runs 2620, short texts 4, session terms 8, real clinician names 62124, reviewer labels 34, household people 4
files scanned: 256
hits: 0
```

## Wording audit and layout

In their own clean clone of the same commit, because `measure.sh` and `measure-ref.sh` write into `apps/visitwise/evidence/layout/`; their outputs were copied into the worktree. A fresh Host (`gui/serve.cjs`) served the rendered dump, a second fresh Host the layout measures; the reference archives stay on the contributor's machine. Commands, the whole audit output and what the dump covers: [../layout/wording-audit.txt](../layout/wording-audit.txt); the layout comparison: [../layout/README.md](../layout/README.md).

| Step | Result |
|---|---|
| Rendered dump (`rendered-text.py`, 220 pages) | exit 0, 2848 lines |
| Wording audit, 3 arguments (the GUI's strings) | exit 0, result: clean |
| Wording audit, 5 arguments (plus the dump and seed-1) | exit 0, result: clean |
| `measure.sh` (1920, 1280 and 390 px) | exit 0; 1920: average 0.89 over 5 page(s), pass mark 0.50  ->  pass; 1280: average 0.89 over 5 page(s), pass mark 0.50  ->  pass; 390: average 0.87 over 4 page(s), pass mark 0.50  ->  pass |
| `measure-ref.sh` (the archives at 1280 and 390 px, `--network none`) | exit 0; reference-1280.json and reference-390.json byte-identical to the committed files |
