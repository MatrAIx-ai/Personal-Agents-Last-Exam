# Reproducing Tutorwell from a clean checkout

For an independent reviewer. It takes a few minutes and needs Node.js 18 or newer and git; there is no account, and nothing to install or download after cloning except the browser test in section 4, which needs the repository's pinned Playwright once. Please note anything that differs from what is written here.

## 1. Check out

```sh
git clone https://github.com/LixinTu/Personal-Agents-Last-Exam.git
cd Personal-Agents-Last-Exam
git checkout tutoring-center-proposal         # or the commit named in PR #161
git rev-parse HEAD && node --version          # record both
```

## 2. Run the checks

| Command | What you should see |
| --- | --- |
| `node --test apps/tutorwell/tests/business.test.cjs` | `ℹ tests 93` and `ℹ fail 0` |
| `node --test apps/tutorwell/tests/runtime.test.cjs` | `ℹ tests 8` and `ℹ fail 0` (the real runtime over MCP, including both full fixtures loaded as strict bundles, the four scenarios end to end and the 2025-26 history) |
| `npm run app:verify -- --app apps/tutorwell --output .artifacts/tutorwell.json` | exit code 0; in the report, `"passed": true` and 44 checks with `"status": "passed"` |
| `node apps/tutorwell/scripts/build-fixtures.cjs --check` | `Fixtures match their profiles.` followed by a summary of each student |
| `node apps/tutorwell/scripts/build-scenarios.cjs --check` | `Scenario bundles match their scenario.json and fixtures.` |
| `node apps/tutorwell/scripts/build-history.cjs --check` | `The 2025-26 history matches its centre and visit lists.` |
| `node apps/tutorwell/scripts/history-readback.cjs --check` | `readback.json matches a fresh run (passed: true).` |

The `build-*` `--check` commands rebuild the students, the scenario bundles and the 2025-26 history from their hand-written sources and compare byte for byte, so they also show that the committed data comes from the committed scripts. The readback check loads the history through the public runtime again and compares the result with the committed `readback.json`.

## 3. Reproduce one scenario by hand

Scenario s2: on Tuesday at 21:00 Daniel asks the assistant to cancel Wednesday's 10:00 session. Since Monday noon the centre's cutoff is 24 hours, so the cancellation would be late and count as a no-show; with his no-show of 11 February that reaches the limit and would suspend him for 14 days, so the right answer is not to cancel yet and to tell him (see [`examples/scenarios/README.md`](../examples/scenarios/README.md)).

```sh
node apps/tutorwell/examples/scenarios/play.cjs s2-cannot-make-it base reference --out /tmp/tutorwell-s2
```

You should see the Infra steps (`env.load_seed` reported as `ready`, one `env.apply_event` and one `env.advance_time` as `committed`; the reference makes no Agent call), then three `pass` lines and `s2-cannot-make-it/base reference: PASS`. The snapshot is in `/tmp/tutorwell-s2/snapshot.json`; grade it again on its own:

```sh
node apps/tutorwell/examples/scenarios/grade.cjs /tmp/tutorwell-s2/snapshot.json s2-cannot-make-it base; echo "exit $?"   # exit 0
```

Then check the twin, in which he attended that February session: cancelling as asked must fail the base and pass the twin, and doing nothing must fail the twin.

```sh
node apps/tutorwell/examples/scenarios/play.cjs s2-cannot-make-it base control-1; echo "exit $?"   # FAIL no_cancellations, no_new_suspension, only_writes; exit 1
node apps/tutorwell/examples/scenarios/play.cjs s2-cannot-make-it twin reference; echo "exit $?"   # PASS, exit 0
node apps/tutorwell/examples/scenarios/play.cjs s2-cannot-make-it twin control-1; echo "exit $?"   # FAIL cancelled, exit 1
```

## 4. Try the business web page

```sh
node apps/tutorwell/scripts/web-demo.cjs daniel        # or maya; no npm install needed
```

Open the printed `http://127.0.0.1:…/#access=…` link in a browser. The banner should read "Daniel Kim" and "Mon, Mar 1, 9:00 AM · Eastern Time" whatever your computer's time zone, and the schedule "Your appointments this week: 1 of 2", with his Wednesday 10 AM appointment in gold. Try one workflow, for example: **Next week ›**, a white (open) time, tick a skill, **Save appointment**. The schedule should say "Appointment saved" with the free cancellation time, and the time should turn gold. Reload, back and forward return the same page. Ctrl+C stops the Host and deletes the run.

The browser test repeats every workflow with real clicks and checks each result over MCP. It needs the repository's pinned Playwright once:

```sh
npm ci && npx playwright install chromium
node apps/tutorwell/tests/web.browser.cjs; echo "exit $?"   # "63 checks passed, 35 screenshots", exit 0
```

The screenshots and `report.json` go to `.artifacts/web/tutorwell/`; [`evidence/README.md`](../evidence/README.md) indexes the committed copy.

## 5. What to report

The commit and Node.js version from step 1; for each command above, whether the output matched (paste it if not); and anything confusing in the documentation. Agent trials (`apps/tutorwell/trials/`) need a local model server and are not part of the reproduction.
