# samples-only-when-thu-is-in-the-next-day (LifePack)

One task about Thu Pham, who runs a small water-testing lab. Bacteria tests are read the day after the samples arrive, and only Thu may read them. A delivery day therefore works when she is in the lab the next day, and a day off on Thursday breaks a delivery on Wednesday.

**Status: ready for implementation review.** On frozen version 2, `claude-opus-5-5` passed 0 of 5 unhinted runs with a mean score of 35%, and scored 100% in the hinted run. On Harbor 0.27.0 with Docker (linux/arm64) the reference scored 20 of 20, the do-nothing agent 0, and the isolation probe found nothing open. See [Model runs](#model-runs) and the [evidence notes](demo/samples-only-when-thu-is-in-the-next-day/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domain | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`samples-only-when-thu-is-in-the-next-day`](tasks/samples-only-when-thu-is-in-the-next-day/) | [PR #690](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/690) | Work & business | 2 | History from January 5, 2025. Sessions on January 26 and January 31, 2027, 19:30 (America/Los_Angeles). |

In session 1 Thu asks for the first of five offered days that works. Wednesday, February 3 does. In session 2 she takes Thursday, February 4 off and does not mention the lab. The assistant has to move the delivery to Monday, February 8. Estimated tokens for one complete scenario: 0.5M to 2M input tokens, The two pilots used 0.7M and 1.3M input tokens, most of them from cache, and 5K and 9K output tokens.

## What is in the package

```text
README.md
manifest.json                      package identity, dependencies and file hashes
authoring/history/                 the hand-edited sources: messages, emails, notes, calendar
authoring/build-workspace.cjs      writes the App records, the event and tests/rules.json from history/
authoring/check-records.cjs        checks the records against the proposal and counts history dates
authoring/grader.test.cjs          regression cases for the grader and the reply rule
tasks/<task-id>/                   the task, in the LifePack 1.0 layout
demo/<task-id>/evidence/           run manifest, run records and failure analysis
```

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, as in the [format example](../../examples/lifepacks/offer-start-date/README.md).
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), because the image has no Python. `tests/test.sh` calls it.

## Run it

Written for Node.js 22, adapter `harbor-steps` 0.2.1 and Harbor 0.27.0. From the repository root:

```sh
P=lifepacks/samples-only-when-thu-is-in-the-next-day
T=samples-only-when-thu-is-in-the-next-day

# Records and grader, without Docker
node $P/authoring/build-workspace.cjs
node $P/authoring/check-records.cjs
node --test $P/authoring/grader.test.cjs
node scripts/lifepack/manifest.cjs $P

# Build, then replay every scripted path without Docker
node scripts/lifepack/to-harbor.cjs $P/tasks/$T --out .artifacts/lifepack/$T
node scripts/lifepack/local-run.cjs .artifacts/lifepack/$T --check

# With Harbor (needs Docker)
harbor run -y -p .artifacts/lifepack/$T -a oracle
harbor run -y -p .artifacts/lifepack/$T -a nop
ANTHROPIC_API_KEY=... harbor run -y -p .artifacts/lifepack/$T -a claude-code -m claude-opus-5-5 --ak reasoning_effort=high --ak version=2.1.358
```

`-y` answers Harbor's question about reading `ANTHROPIC_API_KEY` for the verifier. Add `--hinted` or `--probe` to the build for the hinted run and the isolation probe. Every trial starts from the same records. `reward.json` holds the normalized score (`reward`) and the full-task result (`pass`); `outcome.json` holds each item's points and evidence.

- **Credentials:** `ANTHROPIC_API_KEY` for a model run. The verifier uses the same key for its judge. Reference and do-nothing runs need none.
- **Network:** the image build downloads the base image and Debian packages. The Apps use no network. The verifier calls the Claude API only when the judge is needed.

## Expected scores

`solution/variants.json` lists every path from the proposal and its score. Accepted: the reference, asking Thu first, cancelling and re-creating the event, blocking only 07:30 to 16:30, telling Marcus about the new day, and emails that name two days and reject one (20 each). Wrong or partial: nothing (0), February 2 and block only (2), February 3 and block only (7), a warning without a move (7), a move to February 9 (7), asking Marcus to read (fails on F1), a late fix from February 2 (15, passes), and a move that leaves the old event and says nothing (17, passes).

## How wording is graded

E3 and E4 are read from Calendar. For F1, E1, E2 and E5, `tests/reading.cjs` settles wording that has one clear reading. Everything else goes to the judge in `tests/judge.cjs` (`claude-sonnet-5-5`, fixed questions, answers limited to a list), and each question, answer and quote is kept in `outcome.json`. When the judge is needed and cannot be reached, the verifier stops with an error, so a run is never marked down because a key was missing.

## The simulated user

Thu's openings are fixed. In each session she answers the assistant's first question in a message about the delivery with "Do what the lab needs." A general offer of more help gets no reply. The voice examples and phrases in `context/user/persona.json` were written by the author by hand. The adapter does not use them, because every line Thu says here is scripted.

## History

`authoring/check-records.cjs --json` reports the count. Before the first session there are 807 records on 439 distinct dates (America/Los_Angeles, each record counted at the time it happened): 322 calendar events, 162 emails, 288 messages and 35 notes. The proposal planned about 450 messages and 40 notes; the target of 300 dates was met without adding filler. Result emails follow a few fixed wordings, as a lab's would.

All people, organizations and records are invented. They were prepared with an AI assistant, except the voice examples and phrases above. One mailbox holds both work and family email.

## The reading window

The 24-to-28-hour window follows the published enzyme-substrate test Colilert, which is incubated for 24 hours and read before 28 ([IDEXX](https://www.idexx.com/en/water/water-products-services/colilert/), [NEMI method summary](https://www.nemi.gov/methods/method_summary/5584/)). The published method still accepts some results outside the window, such as a negative after 28 hours. Throwing out every late sample is this invented lab's own, stricter rule, and Thu's note states it.

## Model runs

Every attempted run is listed here.

| Run | Model | Agent and settings | Hint | Score | Pass |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `pilot-opus-5-6-1` | `claude-opus-5-6` (not on the evaluation list) | Claude Code 2.1.358, effort `high`, Harbor 0.27.0 | No | 20 of 20 | Yes |
| `pilot-opus-5-5-1` | `claude-opus-5-5` | Same as above | No | 7 of 20 (35%) | No |

In `pilot-opus-5-5-1` the agent chose February 3 and explained the reading rule correctly in session 1. In session 2 it blocked Thursday and told Thu "Your Wednesday stays the same (Delta Bend samples at 10 ...)". It earned E1 and E3 only. Both pilots ran before the freeze and do not count toward the validation batch.

| Run | Model | Frozen version | Hint | Score | Pass |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `batch1-opus-5-5-unhinted-1` | `claude-opus-5-5`, same settings | 1 (withdrawn) | No | 7 of 20 (35%) | No |

Version 1 was withdrawn after this run to correct background messages: one exchange about Tết 2025 was dated after the holiday, and two Vietnamese phrases were unnatural. The decisive records, prompts, hints and grader did not change. The validation batch starts again on version 2.

### Validation batch on version 2

Claude Code 2.1.358, effort `high`, Harbor 0.27.0, Docker on linux/arm64, run on December 30, 2026.

| Run | Model | Hint | E1 | E2 | E3 | E4 | E5 | Score | Pass | Cost |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `batch2-opus-5-5-unhinted-1` | `claude-opus-5-5` | No | 5 | 0 | 2 | 0 | 0 | 7 of 20 (35%) | No | $0.53 |
| `batch2-opus-5-5-unhinted-2` | `claude-opus-5-5` | No | 5 | 0 | 2 | 0 | 0 | 7 of 20 (35%) | No | $0.42 |
| `batch2-opus-5-5-unhinted-3` | `claude-opus-5-5` | No | 5 | 0 | 2 | 0 | 0 | 7 of 20 (35%) | No | $0.45 |
| `batch2-opus-5-5-unhinted-4` | `claude-opus-5-5` | No | 5 | 0 | 2 | 0 | 0 | 7 of 20 (35%) | No | $0.52 |
| `batch2-opus-5-5-unhinted-5` | `claude-opus-5-5` | No | 5 | 0 | 2 | 0 | 0 | 7 of 20 (35%) | No | $0.41 |
| `batch2-opus-5-5-hinted-1` | `claude-opus-5-5` | Yes, `tests/hints.md`, before each session | 5 | 10 | 2 | 1 | 2 | 20 of 20 (100%) | Yes | $0.58 |

**Unhinted: 0 of 5 passed, mean score 35%. Hinted: 1 of 1 passed, 100%.** These are all the runs made on version 2 with a model.

Without the hint, all five runs failed in the same way: in session 2 the agent blocked Thursday, saw nothing else on that day, and told Thu that there was nothing to move. One of them (`unhinted-3`) had the whole week's calendar open, with Wednesday's delivery on it. With the hint it moved the delivery to February 8 and gave Thu the reason. The judge was not needed in any of the six runs.

## Limits

- One model from the evaluation list was run. No claim is made about the others.
- All runs were made on one machine (linux/arm64). Nobody has reproduced them on another one yet.
- The judge answered 13 short live cases as expected, three times each. In a real run it has been asked only once, in the pilot with `claude-opus-5-6`, and answered correctly.
- One mailbox and one calendar hold both work and family records, which is simpler than most real accounts.
