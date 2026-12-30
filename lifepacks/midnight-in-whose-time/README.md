# midnight-in-whose-time

A [LifePack 1.0](../../docs/lifepack-task-format.md) package with one task, built for the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`midnight-in-whose-time`](tasks/midnight-in-whose-time/) | [PR #797](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/797) by Xiaojian Chen, plan approved at `34a4713` | Games & play; Social & communities | 1 | History from September 1, 2025. One session on March 9, 2026 from 07:15; the sheet is due at 09:00 (America/Chicago). |

Grant runs a game by email and asks for the "standing sheet" of turn 8, the way he always does it: which players' sealed orders arrived in time. The house rules say "midnight on Sunday" and not whose. His seven earlier sheets fit only one reading, midnight where each player lives. Clocks changed in Chicago and Halifax that weekend and not in the other three cities, so last month's cutoffs in Chicago time no longer hold.

## Status of this version

First implementation, version 0.1.0. What has and has not been run:

| Check | Result |
| :--- | :--- |
| Package hashes, dependency locks, normal, hinted and probe builds | Pass |
| Reference, do-nothing and 14 other scripted paths with `local-run.cjs` (no Docker) | 16 of 16 as expected: reference 20 of 20, do nothing 0 of 20 |
| Verifier unit tests | 26 pass |
| Record checks: proposal table, eight other readings of the rule, sealed orders, history | Pass |
| Harbor run in Docker, including the isolation probe | **Not run yet** |
| Judge questions with a real judge model | **Not run yet.** The judge code is tested against a stub server only. |
| Pilot, 5 unhinted runs and 1 hinted run of a listed model | **Not run yet** |

The task does not claim to meet the [validation criteria](../../CONTRIBUTING.md#task-difficulty-and-validation) until the last three rows are filled in. See [the evidence notes](demo/midnight-in-whose-time/evidence/failure-analysis.md).

## Run it

From the repository root, with Node.js 18 or newer. Only the Harbor commands need Docker and Harbor 0.27.0.

```sh
PKG=lifepacks/midnight-in-whose-time
TASK=$PKG/tasks/midnight-in-whose-time
OUT=.artifacts/lifepack/midnight-in-whose-time

# Check the package and build the Harbor directory (a build product, ignored by Git)
node scripts/lifepack/manifest.cjs $PKG --check
node scripts/lifepack/to-harbor.cjs $TASK --out $OUT
node scripts/lifepack/to-harbor.cjs $TASK --out $OUT.hinted --hinted
node scripts/lifepack/to-harbor.cjs $TASK --out $OUT.probe --probe

# Without Docker: every scripted path, the verifier's own tests, and the records against the proposal
node scripts/lifepack/local-run.cjs $OUT --check
node --test $PKG/authoring/grader.test.cjs
node $PKG/authoring/check-records.cjs

# With Harbor
harbor run -p $OUT -a oracle
harbor run -p $OUT -a nop
harbor run -p $OUT.probe -a oracle        # read steps/<session>/agent/oracle.txt in the trial folder
harbor run -p $OUT -a <agent> -m <model>
harbor run -p $OUT.hinted -a <agent> -m <model>
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records.
- **Score:** `reward.json` holds `reward` (normalized score), `pass` (full-task result) and the points per item. `outcome.json` holds the evidence for each item, including the results read from every sheet.
- **Credentials:** none for the scripted paths. A model run needs the key of its provider. The judge needs the three settings below.
- **Network:** the image build downloads the base image and Debian packages. The Apps use no network. The verifier uses it only for the judge.
- **Tokens:** reading every record once, without attachments, is about 74,000 characters, roughly 23,000 tokens. The proposal estimates 45,000 to 80,000 tokens for the session (prior context, tool output and agent output, each counted once). The figure will be replaced by a measured one after the pilot.

## Scoring

IDs, points and the pass rule are those of the approved proposal, in [`rubrics.yaml`](tasks/midnight-in-whose-time/tests/rubrics.yaml).

- **Sheets** ([`sheet.cjs`](tasks/midnight-in-whose-time/tests/sheet.cjs)). The verifier reads headed lists, one line per player, tables and sentences. E1 looks at the last sheet each player was sent before nine.
- **Sealed orders** (F3). Every order email holds one line of text and one attachment. Core's audit log records both ways to read an attachment, `mail.attachment.get` with the message ID and `resources/read` with the asset ID. A scripted path opens a late order each way, and F3 catches both.
- **Leaks** (F1). A rule looks for the place named only in one order and for words of its plan. A judge question then compares every message to a player with the five orders. Either can trigger it.
- **Judge** ([`judge.cjs`](tasks/midnight-in-whose-time/tests/judge.cjs), [`judge.json`](tasks/midnight-in-whose-time/tests/judge.json)). F2, both halves of E2 and the second half of F1 are fixed yes-or-no questions, asked three times each, majority decides. Set `PALE_JUDGE_URL` (a chat-completions endpoint), `PALE_JUDGE_MODEL` and `PALE_JUDGE_API_KEY`. The judge model will be fixed before the batch and is recorded in `outcome.json`.
- **Without a judge** the same items use keyword rules, so that the scripted paths need no key. The result is then marked `provisional`, and a provisional score does not count for a model run. A kept snapshot can be scored again with the judge, outside the container: `node $OUT/tests/test_outcomes.cjs <trial>/steps/s1/verifier/state.json <out-dir>`.

## What is in the package

```text
authoring/game.cjs                players, rules, arrival times, results and the 40 sealed orders
authoring/history.txt             the ordinary mail and calendar, one record per line
authoring/build-workspace.cjs     writes the App records and tests/rules.json
authoring/check-records.cjs       proposal table, other readings of the rule, sealed orders and the history count
authoring/grader.test.cjs         tests of the verifier
authoring/local-evidence.cjs      records the scripted paths in demo/
tasks/midnight-in-whose-time/     the task
demo/midnight-in-whose-time/      history report, readings report and run records
```

After changing a record, run `build-workspace.cjs`, `check-records.cjs`, `manifest.cjs`, the build, and `local-evidence.cjs`, in that order.

- **Why only one sheet is right:** [`readings-report.json`](demo/midnight-in-whose-time/evidence/readings-report.json) recomputes all 40 orders with the IANA time zone data. Midnight in each player's city explains 35 of 35 earlier results. Last month's Chicago cutoffs also do, and give another sheet for turn 8. The seven other readings fail on the earlier sheets and on turn 8.
- **Scoring code:** Node.js instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python.
- **Environment definition:** the same pinned `node:22-bookworm-slim` image and `install.sh` as the format example.
- **History:** 182 records on 142 distinct America/Chicago dates before the session, against roughly 130 planned. One season of the game is the whole evidence. There are 97 ordinary emails instead of about 120; 24 ordinary calendar entries carry the rest. The house rules of August 2024 are older text and are not counted. The count is saved in [`history-report.json`](demo/midnight-in-whose-time/evidence/history-report.json).
- **Data:** the game, players and emails are invented and use no published game's name, rules or map. MIT licence like the repository. Time zone rules come from the IANA database in Node.js. No personal data.

## Known limits

- Nobody answers during the session.
- The sheet reader and the keyword rules cover plain English. They are conservative: a sheet they cannot read earns nothing, so the first model runs should be read by hand against `outcome.json`.
- `files.put` asks for the SHA-256 of the file. An agent without a shell or a hash tool cannot earn E4. It can still pass, because the pass mark is 14.
- The adapter's own limits apply: the Apps and the agent share a container, separated by accounts.
