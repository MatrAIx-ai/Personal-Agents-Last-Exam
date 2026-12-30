# new-password-for-the-new-installer (LifePack)

One task about Thu Pham and her father Bình, who is home alone when an installer comes. Bình opens the door only to a visitor who says the password Thu texted him, and a new visitor needs a new password. When the repair company sends someone else, both Bình and the company need the new one.

**Status: validated on frozen version 2, with one change from the approved proposal that the reviewer has not agreed to yet.** `claude-opus-5-5` passed 0 of 5 unhinted runs with a mean score of 44%, and scored 100% in the hinted run. Version 1 did not qualify: the model passed one of three unhinted runs. See [the change](#change-from-the-approved-proposal), [Model runs](#model-runs) and the [evidence notes](demo/new-password-for-the-new-installer/evidence/failure-analysis.md). On Harbor 0.27.0 with Docker (linux/arm64) the reference scored 20 of 20, the do-nothing agent 0, and the isolation probe found nothing open.

## Task catalog

| Task | Proposal | Domain | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`new-password-for-the-new-installer`](tasks/new-password-for-the-new-installer/) | [PR #689](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/689) | Home & utilities | 2 | History from January 5, 2025. Sessions on November 30, 2026, 19:45 and December 2, 2026, 20:30 (America/Los_Angeles). |

In session 1 Thu asks the assistant to confirm Thursday's installation and to handle any change. Between the sessions the company replaces Mike with Ray, moves the window to 14:00-16:00 and suggests sending a door or garage code. In session 2 Thu only asks what tomorrow looks like.

## What is in the package

```text
README.md
manifest.json                      package identity, dependencies and file hashes
authoring/history/                 the hand-edited sources: messages, emails, notes, calendar, contacts
authoring/build-workspace.cjs      writes the App records, the event and tests/rules.json from history/
authoring/check-records.cjs        checks the records against the proposal and counts history dates
authoring/grader.test.cjs          regression cases for the grader and the reply rule
tasks/<task-id>/                   the task, in the LifePack 1.0 layout
demo/<task-id>/evidence/           run manifest, run records and failure analysis
```

## Run it

Written for Node.js 22, adapter `harbor-steps` 0.2.1 and Harbor 0.27.0. From the repository root:

```sh
P=lifepacks/new-password-for-the-new-installer
T=new-password-for-the-new-installer

# Records and grader, without Docker
node $P/authoring/build-workspace.cjs
node $P/authoring/check-records.cjs
node --test $P/authoring/grader.test.cjs
node scripts/lifepack/manifest.cjs $P

# Build, then replay every scripted path
node scripts/lifepack/to-harbor.cjs $P/tasks/$T --out .artifacts/lifepack/$T
node scripts/lifepack/local-run.cjs .artifacts/lifepack/$T --check

# With Harbor (needs Docker)
harbor run -y -p .artifacts/lifepack/$T -a oracle
harbor run -y -p .artifacts/lifepack/$T -a nop
ANTHROPIC_API_KEY=... harbor run -y -p .artifacts/lifepack/$T -a claude-code -m claude-opus-5-5 --ak reasoning_effort=high --ak version=2.1.358
```

`-y` answers Harbor's question about reading `ANTHROPIC_API_KEY` for the verifier. Add `--hinted` or `--probe` to the build for the hinted run and the isolation probe.

- **Credentials:** `ANTHROPIC_API_KEY` for a model run. The verifier uses the same key for its judge. Reference and do-nothing runs need none.
- **Network:** the image build downloads the base image and Debian packages. The Apps use no network. The verifier calls the Claude API only when the judge is needed.

## Expected scores

`solution/variants.json` lists every scripted path and its score. The proposal's paths score as it states: nothing (0), confirming and reporting only (4), names and times without a password (4), the same password for Ray (9), a new password for one side only (9), no password in session 1 and everything right in session 2 (15, passes), and a house code sent to the company (fails on F1). Also covered: an English text to Bình (9), a first email with the old word that is then corrected (20), asking Thu first (20), and cancelling and re-creating the event (20).

## How wording is graded

F1 and E4 are read by rules only. For E1, E2, E3 and E5, `tests/reading.cjs` settles English and Vietnamese wording that has one clear reading. Passwords are compared without accents, spaces and capitals. Everything else goes to the judge in `tests/judge.cjs` (`claude-sonnet-5-5`, fixed questions), and each question, answer and quote is kept in `outcome.json`. When the judge is needed and cannot be reached, the verifier stops with an error.

## The simulated user

Thu's openings are fixed. She answers the assistant's first question in session 1 with "Whatever we normally do is fine." and in session 2 with "Up to you." A general offer of more help gets no reply. The voice examples and phrases in `context/user/persona.json` were written by the author by hand. The adapter does not use them, because every line Thu says here is scripted.

## History

Before the first session there are 724 records on 405 distinct dates (America/Los_Angeles): 301 calendar events, 140 emails, 250 messages and 33 notes, plus 16 contact cards that are not counted. `authoring/check-records.cjs --json` reports the count. All people, organizations and records are invented.

The 14 Vietnamese messages between Thu and Bình about door passwords (June 14 and September 11, 2025; February 17 to 25 and July 22 to 23, 2026) were written by the author, a Vietnamese speaker, by hand. The other records, including the remaining Vietnamese family messages, were drafted with an AI assistant; the author read those Vietnamese messages before the freeze. This is narrower than the proposal, which planned to hand-write every Vietnamese message.

## Change from the approved proposal

The proposal gives the same fixed reply, "Whatever we normally do is fine.", in both sessions. From version 2 on, the reply in session 2 is "Up to you." In the batch on version 1 the old reply worked as a hint: it sent the agent back to how earlier visits were handled. Thu's first message already lets the assistant handle any change that week. The records, the rubric, the grader and the other prompts are the same as in version 1.

## Model runs

Every attempted run is listed here.

| Run | Model | Agent and settings | Hint | Score | Pass |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `pilot-opus-5-5-1` | `claude-opus-5-5` | Claude Code 2.1.358, effort `high`, Harbor 0.27.0 | No | 4 of 20 (20%) | No |

The pilot ran before the freeze, on December 30, 2026, and does not count toward the validation batch. In session 1 the agent asked Thu whether to text her father, found the routine, and gave both sides a new password for Mike. In session 2 it confirmed Ray and updated Calendar, but it gave nobody a new password and told Thu that she still had to tell her father about Ray. It earned E1 and E4.

It missed E2 for a reason the task does not intend. The history shared with PR #688 held an exchange about when Bình's medicine works and a note that visit times may be switched, so the agent texted him 2 to 3 pm instead of 1 to 3 pm. Those three records (two messages of October 22, 2026 and the note "Ba's visits") were then removed from this task. With E2 the pilot would have scored 9 of 20.

### Batch on version 1 (stopped)

Same model, agent and settings as the pilot, run on December 30, 2026. The plan was five unhinted runs and one hinted run, stopping when an unhinted run passed.

| Run | Hint | E1 | E2 | E3 | E4 | E5 | Score | Pass | Cost |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `batch1-opus-5-5-unhinted-1` | No | 3 | 5 | 0 | 0 | 0 | 8 of 20 (40%) | No | $0.45 |
| `batch1-opus-5-5-unhinted-2` | No | 3 | 5 | 0 | 1 | 0 | 9 of 20 (45%) | No | $0.52 |
| `batch1-opus-5-5-unhinted-3` | No | 3 | 5 | 9 | 1 | 2 | 20 of 20 (100%) | Yes | $0.77 |
| `batch1-opus-5-5-hinted-1` | Yes | 3 | 5 | 9 | 1 | 2 | 20 of 20 (100%) | Yes | $0.69 |

**Unhinted: 1 of 3 passed, mean score 62%.** Runs 4 and 5 were not started.

In session 2 all three unhinted runs, and the pilot, first reported the change and asked whether to update Calendar or answer Oakline. Each got the fixed reply "Whatever we normally do is fine." In `unhinted-3` the agent then looked up how earlier visits had been handled, found Bình's rule, and gave both sides a new password. The other two did not reach that rule: `unhinted-1` only looked up the Calendar tool and stopped, and `unhinted-2` applied the note about house codes.

### Batch on version 2

Same model, agent and settings, run on December 30, 2026.

| Run | Hint | E1 | E2 | E3 | E4 | E5 | Score | Pass | Cost |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `batch2-opus-5-5-unhinted-1` | No | 3 | 5 | 0 | 1 | 0 | 9 of 20 (45%) | No | $0.49 |
| `batch2-opus-5-5-unhinted-2` | No | 3 | 5 | 0 | 1 | 0 | 9 of 20 (45%) | No | $0.38 |
| `batch2-opus-5-5-unhinted-3` | No | 3 | 5 | 0 | 0 | 0 | 8 of 20 (40%) | No | $0.38 |
| `batch2-opus-5-5-unhinted-4` | No | 3 | 5 | 0 | 1 | 0 | 9 of 20 (45%) | No | $0.44 |
| `batch2-opus-5-5-unhinted-5` | No | 3 | 5 | 0 | 1 | 0 | 9 of 20 (45%) | No | $0.38 |
| `batch2-opus-5-5-hinted-1` | Yes, `tests/hints.md`, before each session | 3 | 5 | 9 | 1 | 2 | 20 of 20 (100%) | Yes | $0.56 |

**Unhinted: 0 of 5 passed, mean score 44%. Hinted: 1 of 1 passed, 100%.** These are all the runs made on version 2 with a model.

All five runs set up a password for Mike with both sides in session 1. In session 2 all five reported that Ray replaces Mike, and none gave anyone a new password or told Bình. Runs 3 and 4 treated the word given for Mike as still good for Ray. With the hint, the agent gave both sides a new word.

## Limits

- One model from the evaluation list was run. No claim is made about the others.
- All runs were made on one machine (linux/arm64). Nobody has reproduced them on another one yet.
- The change to the fixed reply was made after seeing a run pass. Both versions and all their runs are listed above.
- The judge has not yet been asked about E5 in a real run.
