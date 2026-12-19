# Validation runs

Evidence that the Visitwise package passes the repository's checks and its GUI browser suite, from 2026-12-18 to 2026-12-19 (UTC). Code commit `62fb11650445a5279e041a3e10a388c821243ed0`; its package sha256, from `app:verify`, is `a92011b564180695c20cc579d57606c3b1817a1f9119fb7ea64c392f0b228246`. The GUI suite ran twice, one run after the other, on that commit, in a clean clone checked out at that commit; its screenshots, steps and reports were then copied into the worktree's `apps/visitwise/evidence/`, for committing. `app:verify` and the CI-equivalent checks ran in a clean clone of the same commit. The CI base is `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a` (`git merge-base HEAD upstream/main`). GitHub's own runs of the required checks on the pull request head are the authoritative record.

| File | What it is |
|---|---|
| [suite-run-1.log](suite-run-1.log) | First run of the whole GUI suite (node --test spec output) |
| [suite-run-2.log](suite-run-2.log) | Second run of the whole GUI suite (node --test spec output) |
| [page-load-seed-1.json](page-load-seed-1.json) | Time to a ready page for each route, from the last suite run |
| [verify-node22.json](verify-node22.json), [verify-node18.json](verify-node18.json) | `app:verify` reports on Node 22 and Node 18 |
| [npm-test-node22.log](npm-test-node22.log), [npm-test-node18.log](npm-test-node18.log) | `npm test` (business tests) on Node 22 and Node 18 |
| [mcp-test-node22.log](mcp-test-node22.log), [mcp-test-node18.log](mcp-test-node18.log) | `npm run test:mcp` (real Core over MCP stdio, and the Mail delivery) on Node 22 and Node 18 |
| [example-and-schemas.log](example-and-schemas.log) | `npm run example` on Node 22 and Node 18 (byte-identical output), `check:tools` and `contracts:check`, from a clean `git archive` of the same commit |
| [ci-checks.log](ci-checks.log) | The CI-equivalent commands and their output, run in a clean clone; reports in [ci-node22/](ci-node22/), [ci-node18/](ci-node18/), [ci-base-runtime/](ci-base-runtime/) |
| [../dependencies/mail-booking.md](../dependencies/mail-booking.md), [traces](../dependencies/mail-booking.traces.json) | The five Mail delivery cases, run in the same clean clone |

## Versions

| Component | Version |
|---|---|
| Host Node (app:verify, CI scripts on Node 22) | v22.24.0 |
| Node 18 image | `node:18-bookworm`, v18.20.8, `sha256:c6ae79e38498325db67193d391e6ec1d224d96c693a8a4d943498556716d3783` |
| Browser image | `mcr.microsoft.com/playwright:v1.56.1-noble`, Node v22.20.0, `sha256:f1e7e01021efd65dd1a2c56064be399f3e4de00fd021ac561325f2bfbb2b837a` |
| Playwright | 1.56.1 (Node package, installed outside the repository and mounted read-only; the App adds no dependency) |
| Chromium | 141.0.7390.37 (Playwright build chromium-1194, headless) |
| Git | 2.47.3 |
| Seed | `apps/visitwise/seeds/seed-1.json`, loaded through Infra `env.load_seed`; virtual clock 2026-11-18 09:00 America/Los_Angeles |

## GUI browser suite

From the repository root (`$PWD`), with Playwright installed in `/tmp/visitwise-tests-pw` (`npm install playwright@1.56.1` there):

```sh
docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -e NODE_PATH=/deps/node_modules \
  -v /tmp/visitwise-tests-pw:/deps:ro -v "$PWD:/repo" -w /repo mcr.microsoft.com/playwright:v1.56.1-noble \
  node --test --test-reporter=spec apps/visitwise/tests/browser/gui.test.cjs
```

For these runs `$PWD` was the clean clone, with `-e VISITWISE_SEQUENCES_DIR=/dev-out/sequences -e VISITWISE_RUNS_DIR=/dev-out/runs -v <out>:/dev-out`; `<out>/sequences/` and the log and `<out>/runs/page-load-seed-1.json` were then copied into the worktree's `apps/visitwise/evidence/`.

The Web Host binds 127.0.0.1:8860 (Mail's GUI 8861); `--network host` lets the browser in the container reach it. The suite writes `apps/visitwise/evidence/sequences/` (set `VISITWISE_SEQUENCES_DIR` and `VISITWISE_RUNS_DIR` to write elsewhere).

| Run | Started (UTC) | Tests | Passed | Failed | Canceled | Skipped | Duration |
|---|---|---|---|---|---|---|---|
| 1 | 2026-12-18T23:01:46Z | 19 | 19 | 0 | 0 | 0 | 30 min 56 s |
| 2 | 2026-12-18T23:32:43Z | 19 | 19 | 0 | 0 | 0 | 30 min 34 s |

| Test | Run 1 | Run 2 |
|---|---|---|
| the access link opens the home page and leaves no token in the address bar | pass, 7 s | pass, 7 s |
| search: home, specialty + ZIP + plan, one result for list and map, Mandarin and Saturday, sort, page 2 | pass, 40 s | pass, 39 s |
| profile and availability: the profile sheet over the results, locations, plans, reviews, availability by location and the next two weeks | pass, 56 s | pass, 58 s |
| book for a dependent: hold, booking page, Mia with her plan and intake, confirm, appointments, notice and Mail | pass, 32 s | pass, 32 s |
| slot taken: hold, Infra closes the slot, Book is stale, Reload shows the slot was taken and the three alternatives, pick one, booked | pass, 31 s | pass, 30 s |
| hold expired: hold, Infra advances the clock 11 minutes, Book is stale, Reload shows the hold ended, hold again and book | pass, 31 s | pass, 30 s |
| out of network: the patient’s plan is not taken on the visit date, out_of_network, switch to self-pay, booked | pass, 31 s | pass, 30 s |
| stale form: two tabs on one booking and on one profile; the second write is refused, reload recovers, nothing written twice | pass, 44 s | pass, 43 s |
| duplicate submit: a double click sends one booking; a lost reply is resent with the same request_id and Core answers duplicate | pass, 36 s | pass, 36 s |
| navigation: reload, back/forward and a direct visit to every route return the same page; unknown ids show a not-found page; a released hold | pass, 99 s | pass, 99 s |
| independent update: Infra opens and closes slots and an Agent saves a provider while the page is open; the page shows them on its next read | pass, 25 s | pass, 25 s |
| error codes: each booking error has its own message; the App’s real replies by clicks, or through the bridge where the GUI guards against it | pass, 38 s | pass, 39 s |
| refusals: an unknown plan and a range over 14 days in the address, an unknown clinician; the availability refusals no page sends, through MCP | pass, 18 s | pass, 18 s |
| saved providers: save from a profile, see it in the saved list and on the home page, remove it | pass, 20 s | pass, 20 s |
| control sweep: every control on every page responds, with no console error | pass, 1278 s | pass, 1259 s |
| accessibility: one h1 per page, labelled controls, focus visible, and a booking made with the keyboard only | pass, 63 s | pass, 63 s |
| the browser gets no management access: env.* through /api/call is refused (403) and changes nothing | pass, 7 s | pass, 7 s |
| no console errors on any page the tests opened, except the expected ones | pass, 0 s | pass, 0 s |
| no page or dialog the tests opened showed the text “null”, “undefined” or “NaN” | pass, 0 s | pass, 0 s |

Evidence from the last run: [book-dependent](../sequences/book-dependent/steps.md) (9 screenshots), [duplicate-retry](../sequences/duplicate-retry/steps.md) (4 screenshots), [error-codes](../sequences/error-codes/steps.md) (13 screenshots), [hold-expired](../sequences/hold-expired/steps.md) (5 screenshots), [independent-update](../sequences/independent-update/steps.md) (5 screenshots), [navigation](../sequences/navigation/steps.md) (19 screenshots), [out-of-network-self-pay](../sequences/out-of-network-self-pay/steps.md) (5 screenshots), [profile-availability](../sequences/profile-availability/steps.md) (12 screenshots), [refusals](../sequences/refusals/steps.md) (4 screenshots), [saved](../sequences/saved/steps.md) (5 screenshots), [search](../sequences/search/steps.md) (14 screenshots), [slot-taken](../sequences/slot-taken/steps.md) (5 screenshots), [stale-two-tabs](../sequences/stale-two-tabs/steps.md) (8 screenshots); the [control sweep and accessibility report](../sequences/control-sweep/report.md): 359 control actions, 0 failed. Disabled controls: 8; out-of-scope (aria-disabled) controls: 14. Accessibility failures: 0.

## Page-load times

Milliseconds from `page.goto` (or a reload) until the router reports the page ready (`body[data-ready=true]` and `#page` not busy), measured by the navigation sequence of the last run on seed-1, in headless Chromium in the container, with the Web Host on the same machine. App calls are the `/api/call` requests of the direct visit.

| Route | Path | Direct visit (ms) | Reload (ms) | App calls |
|---|---|---|---|---|
| home | `/` | 2825 | 2823 | 4 |
| results | `/search?…` | 1607 | 1577 | 2 |
| provider | `/doctor/prv-0013?…` | 2801 | 2792 | 4 |
| specialties | `/specialties` | 882 | 881 | 1 |
| specialty | `/specialties/pediatrics` | 2260 | 2176 | 3 |
| book | `/book/hold-0001?…` | 2129 | 2122 | 3 |
| appointments | `/appointments?…` | 1572 | 1609 | 2 |
| appointment | `/appointments/appt-0073` | 2745 | 2734 | 4 |

## Where it ran

Not in the live worktree (other agents write there) and not a copy of it: in a clean clone checked out at the commit under test, where nothing else writes. `app:verify` checks that nothing under `apps/visitwise` changes while it runs ("Submitted package remains unchanged").

```sh
git clone --no-hardlinks <worktree> /tmp/visitwise-tests-clean
git -C /tmp/visitwise-tests-clean checkout 62fb11650445a5279e041a3e10a388c821243ed0
```

For the suite, `git status --porcelain` of the clean clone was empty before the runs and empty after. For the CI-equivalent checks, `git status` before them read:

```
HEAD detached at 62fb1165
nothing to commit, working tree clean
```

and at their end `git status --porcelain` was empty; the files under `apps/visitwise` changed while the checks ran: none. A clean clone holds the evidence as committed; the new evidence was copied into the worktree.

## app:verify

In the clean clone:

```sh
cd /tmp/visitwise-tests-clean
node runtime/cli.cjs verify --app apps/visitwise --with examples/apps/mail --output verify-node22.json      # same as npm run app:verify -- ...
docker run --rm -v "$PWD:/repo:ro" -v "$OUT:/out" -w /repo node:18-bookworm \
  node runtime/cli.cjs verify --app apps/visitwise --with examples/apps/mail --output /out/verify-node18.json
```

| Node | Checks passed | Passed | Package sha256 |
|---|---|---|---|
| v22.24.0 | 53/53 | true | `a92011b564180695c20cc579d57606c3b1817a1f9119fb7ea64c392f0b228246` |
| v18.20.8 | 53/53 | true | `a92011b564180695c20cc579d57606c3b1817a1f9119fb7ea64c392f0b228246` |

The package hash covers `apps/visitwise/` at `62fb1165`. Committing the evidence of these runs changes the hash of the folder, not the code it was computed over. Still to do by people (from the reports' `remaining`): App-specific approved workflow coverage; Human data/media/provenance review; Production remote authentication and deployment checks when applicable.

## npm test and the MCP tests

In the clean clone, from `apps/visitwise/` (Node 18: the same in `node:18-bookworm`, the clone mounted read-only):

```sh
npm test             # node --test tests/business.test.cjs
npm run test:mcp     # node --test tests/mcp/core.test.cjs tests/mcp/mail.test.cjs
```

| Node | npm test: tests, passed, failed | test:mcp: tests, passed, failed |
|---|---|---|
| v22.24.0 | 61, 61, 0 (2.2 s) | 12, 12, 0 (11.7 s) |
| v18.20.8 | 61, 61, 0 (2.0 s) | 12, 12, 0 (7.5 s) |

## Mail delivery cases

In the clean clone, Node v22.24.0: `node apps/visitwise/examples/deliver-to-mail.cjs <case> <trace.json>`, one fresh run per case on real Core, the real Messaging Router and real Mail 1.3.0. What each case shows, and its trace: [../dependencies/mail-booking.md](../dependencies/mail-booking.md).

| Case | Exit | Delivery | Router receipt | Booking | Mail messages after |
|---|---|---|---|---|---|
| `allowed` | 0 | delivered | committed | booked | 1 |
| `no_grant` | 0 | not_delivered | rejected, `recipient_not_authorized` | booked | 0 |
| `mail_absent` | 0 | not_delivered | rejected, `recipient_unavailable` | booked | 0 |
| `unknown_ack` | 0 | unknown | unknown, `receiver_unconfirmed` | booked | 0 |
| `incompatible_contract` | 0 | not_delivered | rejected, `incompatible_contract` | booked | 0 |

## CI-equivalent checks

The commands of `.github/workflows/app-validation.yml` (jobs `public-runtime` on Node 18 and 22 and `base-runtime-compatibility`), in the clean clone:

```sh
BASE=2fab224d1a6fe66cf64ad4e5c1882ff47be5335a                       # git merge-base HEAD upstream/main
node runtime/ci/select-apps.cjs . $BASE
node runtime/ci/verify-submissions.cjs . ci-node22 $BASE
# Node 18: the same two commands in node:18-bookworm, with the clean clone mounted read-only
git archive $BASE | tar -x -C /tmp/visitwise-tests-base         # the base revision's own validator
node /tmp/visitwise-tests-base/runtime/ci/verify-submissions.cjs . ci-base-runtime $BASE
```

| Check | Result |
|---|---|
| select-apps (Node 22 and 18) | `{"full":false,"ids":["visitwise"]}`: no runtime or example change, so the full reference suite (`npm test`) is not selected |
| verify-submissions, Node 22 | visitwise: PASS |
| verify-submissions, Node 18 | visitwise: PASS |
| base-runtime compatibility (base validator, Node 22) | visitwise: PASS |
