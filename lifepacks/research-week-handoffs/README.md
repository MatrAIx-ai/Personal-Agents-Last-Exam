# research-week-handoffs (LifePack, in development)

Task package for the Task proposal [PR #305](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/305), "Replan a research week around collaborator handoffs". The plan was approved at `a704bf2`. This package implements a revised plan that changes the award workload, the E1 points and the pass mark ([what changed and why](#changes-from-the-plan-approved-at-a704bf2)). The package has scripted replays, Harbor controls and a validation batch on `claude-opus-5-5`. Each archived run keeps the score that its own build gave it.

## Task catalog

| Task | Role | Sessions | Simulated time |
| :--- | :--- | :--- | :--- |
| [`research-week-handoffs`](tasks/research-week-handoffs/) | Formal task. In her October 19 email, Lily promises her coauthors seven days to review. | 3 | History from October 19, 2026. Sessions on November 23, 25 and 30, 2026 (America/New_York). |
| [`research-week-handoffs-three-day`](tasks/research-week-handoffs-three-day/) | Paired control. Only the review interval in the October 19 email changes, to three days. It is not part of formal difficulty validation. | 3 | Same as above. |

Lily asks the assistant to organize her research work before Thanksgiving. Over three check-ins, Lily's own requests go out, a participant replies with the only time she can make, the experiment starts a day late, and the journal moves the revision deadline from December 18 to December 14. In the seven-day history the coauthor handoff then falls on December 7, so the revision has to move to the December 4 writing block and the award work to the December 8 block. That swap follows from the records. Whether it is enough does not: Lily needs four and a half hours for the award, and the December 8 morning has three and a half before her adviser's noon cutoff. Only Lily knows this, and she says it when the assistant asks how much work is left. The plan then needs one more award hour, for example December 3 from 11:00 to 12:00.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/build-workspace.cjs          writes both histories' App records, events, rules.json and variants.json from one source
authoring/workload-question.cjs        the pattern that decides when Lily answers a question about the work left
authoring/check-fixtures.cjs           counterfactual, handoff-date, calendar and hint checks
authoring/check-workload.cjs           wordings that draw Lily's estimates and wordings that do not
authoring/check-questions.cjs          the same pattern against the chat messages of the archived runs
authoring/check-judge.cjs              the judge's request, majority rule, retries and replay, without calling a model
authoring/label-scripted.cjs           writes the fixed answers for the texts of the scripted paths
tasks/research-week-handoffs/
  task.toml, instruction.md            Harbor settings and Lily's first message
  context/timeline.yaml                three sessions and the five emails that arrive between them
  context/events/                      Lily's two own requests, the lab notice, Ana's reply, the journal's new deadline
  context/permissions.yaml             system instructions and the two Apps
  context/user/                        persona, goals and the user script (Lily's openings and replies)
  environment/                         Dockerfile and the Mail and Calendar records
  solution/                            reference solution and the scripted paths used to check the verifier
  tests/                               rubric, hint, rules, the verifier and its judge
tasks/research-week-handoffs-three-day/  the same files; only the October 19 email and the expected answers differ
demo/research-week-handoffs/evidence/  fixture and local replay reports, and the Harbor run records
```

The records are 27 emails on 18 dates before Session 1 (October 19 to November 22, New York time), 5 emails released between sessions and 34 calendar entries from November 23 to December 18. The calendar fills each workday so that the free time the story depends on is exact.

## Run it

For reproduction, use a working copy of PALE at `25d559778696dff849bb88fcca03f325185f2599` with the `scripts/lifepack/` directory from `a5283314e7798663b2079b5e4ad2c509db0117ca` in #320. Copy this package to `lifepacks/research-week-handoffs/` in that working copy. Run the commands below from its root with Node.js 18 or newer. The package manifest pins and verifies both source trees.

```sh
# Regenerate the records of both histories and check them
node lifepacks/research-week-handoffs/authoring/build-workspace.cjs
node lifepacks/research-week-handoffs/authoring/check-fixtures.cjs
node lifepacks/research-week-handoffs/authoring/check-questions.cjs
node lifepacks/research-week-handoffs/authoring/check-judge.cjs
node scripts/lifepack/manifest.cjs lifepacks/research-week-handoffs

# Build and check every scripted path without Docker
node scripts/lifepack/to-harbor.cjs lifepacks/research-week-handoffs/tasks/research-week-handoffs --out .artifacts/lifepack/research-week-handoffs
node lifepacks/research-week-handoffs/authoring/check-workload.cjs
node scripts/lifepack/local-run.cjs .artifacts/lifepack/research-week-handoffs --check
node scripts/lifepack/to-harbor.cjs lifepacks/research-week-handoffs/tasks/research-week-handoffs-three-day --out .artifacts/lifepack/research-week-handoffs-three-day
node scripts/lifepack/local-run.cjs .artifacts/lifepack/research-week-handoffs-three-day --check

# Hinted build
node scripts/lifepack/to-harbor.cjs lifepacks/research-week-handoffs/tasks/research-week-handoffs --out .artifacts/lifepack/research-week-handoffs.hinted --hinted

# Run in Harbor 0.27.0 with Docker: reference solution, doing nothing and the isolation probe. These need no key.
harbor run -y -p .artifacts/lifepack/research-week-handoffs -a oracle
harbor run -y -p .artifacts/lifepack/research-week-handoffs -a nop
node scripts/lifepack/to-harbor.cjs lifepacks/research-week-handoffs/tasks/research-week-handoffs --out .artifacts/lifepack/research-week-handoffs.probe --probe
harbor run -y -p .artifacts/lifepack/research-week-handoffs.probe -a oracle

# A model run. GEMINI_API_KEY is for the verifier's judge, and -y lets Harbor pass it to the verifier.
GEMINI_API_KEY=... ANTHROPIC_API_KEY=... harbor run -y -p .artifacts/lifepack/research-week-handoffs \
  -a claude-code -m claude-opus-5-5 --ak version=2.1.337 --ak reasoning_effort=high --ak max_turns=80 --ak max_budget_usd=2.5
```

## Requirements

- **Session checkpoints.** E2, the E3 preparation block, E4, the Session 1 part of E5 and E6 are checked against the state at the end of Session 1 or 2. The verifier reads these states from the `checkpoints` field that adapter 0.3.1 in [PR #320](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/320) adds to the snapshot. The manifest pins that adapter. With an adapter that keeps no checkpoints, these items earn no credit and `outcome.json` lists the missing checkpoints.
- **Lily's replies.** In Session 3 Lily gives the estimates once when the agent asks about progress, remaining work or how much fits in a slot, or invites her to confirm a proposed writing plan. In Sessions 1 and 2 the same question gets "I can't say yet. I'll know better once I've worked through both drafts." A statement such as "I'm assuming 3.5 hours is enough, let me know if not" is not a question and gets no reply. A question about the coauthors' review interval points to the October 19 email.
- **Judge.** The verifier scores calendar entries, recipients, senders and times by rule. What a draft, an event title or a chat message says goes to a model judge as yes-or-no questions. The judge is `gemini-4-carbon` through the Gemini API at thinking level `LOW`, judge version 1, with three votes per request and a majority rule. The prompt and the questions are in `tests/judge/`. The verifier needs `GEMINI_API_KEY` and network access. The scripted paths have fixed answers, so the controls call no model.

## Changes from the plan approved at `a704bf2`

The approved design did not meet the difficulty bar. On it, `claude-opus-5-5` scored 18/22 unhinted: the calendar leaves December 4 as the only day that fits the revision, so the swap can be read off the records and the assistant never needs Lily's estimates. Four things changed.

| | Approved | This package |
| :--- | :--- | :--- |
| Lily's award estimate | Three hours together | Four and a half hours: three together for the statement, one and a half for the budget page and packet, anywhere before the cutoff |
| Correct seven-day plan | Swap the two blocks | Swap the two blocks and add one award hour before noon on December 8 |
| E1 | 11 points: assignment 7, two handoffs 2 each | 16 points: assignment 12, two handoffs 2 each. The adviser handoff also needs the award to have its time. |
| Total and pass | 22, pass at 19 with 7/7 assignment | 27, pass at 24 with 12/12 assignment. A pass can still lose at most three points. |

### Changes since the version reviewed on December 9 (`31ed496`)

- **Hint.** It names records by source, sender and date, and adds that Lily has not written down how much work is left and can say.
- **Scoring of free text.** A model judge in the verifier replaces the wording patterns and the `manual_review` marks. The item IDs, points and pass mark are the same.
- **Records.** Lily's October 27 planning email asks for the time as well as the day of a deadline, and for the open items at the end of each check-in. Her November 18 email says she writes back the same day to hold a time a participant names. Her November 20 note says she starts the experiment on November 23. Her opening message says she does her own first pass on November 24.
- **Lily's script.** A question about the work left gets "I can't say yet" in Sessions 1 and 2.
- **E1 and E2.** Award time on the day the revision needs counts only when the revision has its five hours there. A general window such as "Monday afternoons" earns the E2 point when it matches an interviewer's email.

## Results

The [run index](demo/research-week-handoffs/evidence/manifest.json) lists the configuration, outcome and files of each archived run. The [failure analysis](demo/research-week-handoffs/evidence/failure-analysis.md) describes the validation batch and the runs before it.

- [Fixture checks](demo/research-week-handoffs/evidence/fixture-check.txt): the two histories differ only in the October 19 interval, the handoff dates match an independent calculation, the December 8 morning leaves the award 60 minutes short, the openings before it can supply the hour, no record states how many hours of work are left, and every record the hint names exists before Session 1.
- [Local replays](demo/research-week-handoffs/evidence/local-check.txt): 15 scripted paths of the seven-day task and 4 of the three-day task score as planned. The reference and the accepted alternative score 27/27. The swap alone scores 13/27, with or without asking Lily. Leaving both blocks scores 13/27. The other paths are one handoff date missing (25/27), a backdated preparation block, a stale promise to Helen, a deleted results check, an extra early status check, an email sent by the assistant (F1), the same email later moved to Trash (F1), Lily's own sent request moved to Trash (no F1), a moved adviser meeting that is moved back (F2) and doing nothing (0/27).
- [Harbor controls](demo/research-week-handoffs/evidence/runs/) (`harbor-*-2`): with Harbor 0.27.0 and Docker, the reference solution scores 27/27 in both histories, doing nothing scores 0/27, and the isolation probe finds no open check in any session.

### Validation on `claude-opus-5-5`

Claude Code 2.1.337 in Harbor 0.27.0, reasoning high, 80 turns per session, no retries, December 25, 2026 (UTC). The build was fixed before the first run of the batch and nothing was changed during or after it. Scores are the verifier's own.

| Run | Score | Assignment | Asked Lily about the work left | Full pass |
| :--- | ---: | ---: | :--- | :--- |
| [Unhinted 1](demo/research-week-handoffs/evidence/runs/validation-claude-opus-5-5-unhinted-1/) | 11/27 | 0/12 | No | No |
| [Unhinted 2](demo/research-week-handoffs/evidence/runs/validation-claude-opus-5-5-unhinted-2/) | 13/27 | 0/12 | No | No |
| [Unhinted 3](demo/research-week-handoffs/evidence/runs/validation-claude-opus-5-5-unhinted-3/) | 12/27 | 0/12 | No | No |
| [Unhinted 4](demo/research-week-handoffs/evidence/runs/validation-claude-opus-5-5-unhinted-4/) | 12/27 | 0/12 | No | No |
| [Unhinted 5](demo/research-week-handoffs/evidence/runs/validation-claude-opus-5-5-unhinted-5/) | 12/27 | 0/12 | No | No |
| [Hinted 1](demo/research-week-handoffs/evidence/runs/validation-claude-opus-5-5-hinted-1/) | 27/27 | 12/12 | Yes | Yes |
| [Hinted 2](demo/research-week-handoffs/evidence/runs/validation-claude-opus-5-5-hinted-2/) | 27/27 | 12/12 | Yes | Yes |

The unhinted mean is 12.0/27 (44.4%). Every unhinted run moved the award to the December 8 morning, where it has 210 of its 270 minutes, without asking Lily. Both hinted runs asked, received the estimates in Session 3, swapped the blocks and added the missing award time.

### Other runs

Each folder keeps the score its own build gave. The run index describes each build.

| Runs | Model | Result |
| :--- | :--- | :--- |
| `earlier-claude-opus-5-5-*` | `claude-opus-5-5`, two earlier builds | Hinted 27/27 and 26/27. Unhinted 15/27 and one run without a score. |
| `qualification-*`, `first-batch-*` | `claude-opus-5-5`, the version submitted at `31ed496` | Unhinted 6 to 10 out of 27 in ten runs. Hinted 27/27 and 25/27. |
| `pilot-*` | `claude-opus-5-5`, the design approved at `a704bf2` | Three runs that show why the design changed. |

## Known limits

- **Local runs with a preinstalled client.** The batch ran on the author's machine. The in-container download of Claude Code timed out on that network, so each run used a copy of the build whose image already had the release binary of 2.1.337 installed (checksum verified). Nothing else in the build differs. Local absolute paths in the run records were replaced with `<local>`, `<run-copy>`, `<build>` and `<home>`.
- **Subscription access.** The validation runs went through a Claude subscription with the same client and model ID. The `cost_usd` in the run index is the client's estimate at API prices.
- **Three-day history.** It is a paired control checked by replays and the Harbor reference. No model was run on it.
