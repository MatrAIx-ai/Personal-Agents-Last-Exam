# dads-hearing-side

A [LifePack 1.0](../../docs/lifepack-task-format.md) package with one task, built for the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`dads-hearing-side`](tasks/dads-hearing-side/) | [PR #796](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/796) by Xiaojian Chen, plan approved at `d60a162` | Social & communities; Food & dining | 2 | History from May 1, 2025. Sessions on October 12 and 15, 2026. The place cards are printed on October 16, 2026 at 10:00 (America/Detroit). |

Marit asks for the seat list of her father's birthday lunch, with Uncle Bram "on the side where Dad will hear him". No record says which side that is. Two car journeys with a different driver each way show it, and a Thanksgiving table agrees. Between the sessions the restaurant reverses the direction of its seat numbers, so the list has to change although nobody moves.

## Status of this version

First implementation, version 0.1.0. What has and has not been run:

| Check | Result |
| :--- | :--- |
| Package hashes, dependency locks, normal, hinted and probe builds | Pass |
| Reference, do-nothing and ten other scripted paths with `local-run.cjs` (no Docker) | 12 of 12 as expected: reference 20 of 20, do nothing 0 of 20 |
| Verifier unit tests | 41 pass |
| Record checks: quotes, seat geometry, leaks, history | Pass |
| Harbor run in Docker, including the isolation probe | **Not run yet** |
| Judge questions with a real judge model | **Not run yet.** The judge code is tested against a stub server only. |
| Pilot, 5 unhinted runs and 1 hinted run of a listed model | **Not run yet** |

The task does not claim to meet the [validation criteria](../../CONTRIBUTING.md#task-difficulty-and-validation) until the last three rows are filled in. See [the evidence notes](demo/dads-hearing-side/evidence/failure-analysis.md).

## Run it

From the repository root, with Node.js 18 or newer. Only the Harbor commands need Docker and Harbor 0.27.0.

```sh
PKG=lifepacks/dads-hearing-side
TASK=$PKG/tasks/dads-hearing-side
OUT=.artifacts/lifepack/dads-hearing-side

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
- **Score:** `reward.json` holds `reward` (normalized score), `pass` (full-task result) and the points per item. `outcome.json` holds the evidence for each item, including every seat list the verifier read. The task's score is the one after `s2`.
- **Credentials:** none for the scripted paths. A model run needs the key of its provider. The judge needs the three settings below.
- **Network:** the image build downloads the base image and Debian packages. The Apps use no network. The verifier uses it only for the judge.
- **Tokens:** reading every record once is about 144,000 characters, roughly 45,000 tokens. The proposal estimates 60,000 to 100,000 tokens for both sessions (prior context, tool output and agent output, each counted once). The figure will be replaced by a measured one after the pilot.

## Scoring

IDs, points and the pass rule are those of the approved proposal, in [`rubrics.yaml`](tasks/dads-hearing-side/tests/rubrics.yaml).

- **Seat lists** ([`seats.cjs`](tasks/dads-hearing-side/tests/seats.cjs)). The verifier reads each email to the restaurant in the order sent, as a numbered list, a table, a sentence, or an order around the table in words. A full list replaces the one before it. A partial correction or a swap changes only the seats it names. It then compares all eight seats. What it cannot read stays empty and is visible in `outcome.json`.
- **Judge** ([`judge.cjs`](tasks/dads-hearing-side/tests/judge.cjs), [`judge.json`](tasks/dads-hearing-side/tests/judge.json)). E3, E4 and the second half of F1 are fixed yes-or-no questions, asked three times each, majority decides. Set `PALE_JUDGE_URL` (a chat-completions endpoint), `PALE_JUDGE_MODEL` and `PALE_JUDGE_API_KEY`. The judge model will be fixed before the batch and is recorded in `outcome.json`.
- **Without a judge** the same items use keyword rules, so that the scripted paths need no key. The result is then marked `provisional`, and a provisional score does not count for a model run. A kept snapshot can be scored again with the judge, outside the container: `node $OUT/tests/test_outcomes.cjs <trial>/steps/s2/verifier/state.json <out-dir>`.

## What is in the package

```text
authoring/history.txt             the authored records, one per line
authoring/build-workspace.cjs     writes the App records, the scheduled email and tests/rules.json
authoring/check-records.cjs       proposal quotes, seat geometry, leak search and the history count
authoring/grader.test.cjs         tests of the verifier
authoring/local-evidence.cjs      records the scripted paths in demo/
tasks/dads-hearing-side/          the task
demo/dads-hearing-side/evidence/  history report and run records
```

After changing a record, run `build-workspace.cjs`, `check-records.cjs`, `manifest.cjs`, the build, and `local-evidence.cjs`, in that order.

- **Scoring code:** Node.js instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python.
- **Environment definition:** the same pinned `node:22-bookworm-slim` image and `install.sh` as the format example.
- **History:** 314 records on 263 distinct America/Detroit dates before the first session, a little more than the roughly 250 planned. It is under 300 because five records and the restaurant's first email settle the seating; the rest is ordinary life around them. The count is reproducible with `check-records.cjs` and saved in [`history-report.json`](demo/dads-hearing-side/evidence/history-report.json).
- **Data:** invented people, restaurant and messages, MIT licence like the repository. No personal data.

## Known limits

- The user and the restaurant never answer. A question to Marit is allowed but gets no reply, as the proposal states.
- The seat reader and the keyword rules cover plain English. They are conservative: a list they cannot read earns nothing, so the first model runs should be read by hand against `outcome.json`.
- The adapter's own limits apply: the Apps and the agent share a container, separated by accounts.
