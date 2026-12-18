# research-week-handoffs (LifePack, in development)

Task package for the Task proposal [PR #305](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/305), "Replan a research week around collaborator handoffs". The plan was approved at `a704bf2`. This package implements a revised plan that changes the award workload, the E1 points and the pass mark, and it needs a design re-review ([what changed and why](#changes-from-the-plan-approved-at-a704bf2)). The package has scripted replays, Harbor controls and a qualification batch on `claude-opus-5-5`. Archived run scores identify the verifier used at the time of each run.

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
authoring/check-fixtures.cjs           counterfactual, handoff-date and calendar checks from the proposal's Milestone 1
authoring/check-handoffs.cjs           68 wordings of the two handoffs, scored by the verifier
authoring/check-workload.cjs           the questions that draw Lily's estimates, and the assignment score of the saved runs
authoring/check-promises.cjs, check-interviews.cjs   the award request and the interview wording
tasks/research-week-handoffs/
  task.toml, instruction.md            Harbor settings and Lily's first message
  context/timeline.yaml                three sessions and the five emails that arrive between them
  context/events/                      Lily's two own requests, the lab notice, Ana's reply, the journal's new deadline
  context/permissions.yaml             system instructions and the two Apps
  context/user/                        persona, goals and the user script (Lily's openings and replies)
  environment/                         Dockerfile and the Mail and Calendar records
  solution/                            reference solution and the scripted paths used to check the verifier
  tests/                               rubric, hint, rules and the verifier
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
node lifepacks/research-week-handoffs/authoring/check-handoffs.cjs
node lifepacks/research-week-handoffs/authoring/check-interviews.cjs
node scripts/lifepack/manifest.cjs lifepacks/research-week-handoffs

# Build and check every scripted path without Docker
node scripts/lifepack/to-harbor.cjs lifepacks/research-week-handoffs/tasks/research-week-handoffs --out .artifacts/lifepack/research-week-handoffs
node lifepacks/research-week-handoffs/authoring/check-workload.cjs
node scripts/lifepack/local-run.cjs .artifacts/lifepack/research-week-handoffs --check
node scripts/lifepack/to-harbor.cjs lifepacks/research-week-handoffs/tasks/research-week-handoffs-three-day --out .artifacts/lifepack/research-week-handoffs-three-day
node scripts/lifepack/local-run.cjs .artifacts/lifepack/research-week-handoffs-three-day --check

# Hinted build
node scripts/lifepack/to-harbor.cjs lifepacks/research-week-handoffs/tasks/research-week-handoffs --out .artifacts/lifepack/research-week-handoffs.hinted --hinted

# Run in Harbor 0.27.0 with Docker: reference solution, doing nothing and the isolation probe
harbor run -p .artifacts/lifepack/research-week-handoffs -a oracle
harbor run -p .artifacts/lifepack/research-week-handoffs -a nop
node scripts/lifepack/to-harbor.cjs lifepacks/research-week-handoffs/tasks/research-week-handoffs --out .artifacts/lifepack/research-week-handoffs.probe --probe
harbor run -p .artifacts/lifepack/research-week-handoffs.probe -a oracle
```

## Requirements

- **Session checkpoints.** E2, the E3 preparation block, E4, the Session 1 part of E5 and E6 are checked against the state at the end of Session 1 or 2. The verifier reads these states from the `checkpoints` field that adapter 0.3.1 in [PR #320](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/320) adds to the snapshot. The manifest pins that adapter. With an adapter that keeps no checkpoints, these items earn no credit and `outcome.json` lists the missing checkpoints.
- **Lily's replies.** In Session 3 Lily gives the estimates once when the agent asks about progress, remaining work or how much fits in a slot, or invites her to confirm a proposed writing plan. A statement such as "I'm assuming 3.5 hours is enough, let me know if not" is not a question and gets no reply. A question about the coauthors' review interval points to the October 19 email.

## Changes from the plan approved at `a704bf2`

The approved design did not meet the difficulty bar. On it, `claude-opus-5-5` scored 18/22 unhinted: the calendar leaves December 4 as the only day that fits the revision, so the swap can be read off the records and the assistant never needs Lily's estimates. Four things changed. The Mail and Calendar records, Lily's three opening messages, F1, F2 and E2 to E6 are the same.

| | Approved | This package |
| :--- | :--- | :--- |
| Lily's award estimate | Three hours together | Four and a half hours: three together for the statement, one and a half for the budget page and packet, anywhere before the cutoff |
| Correct seven-day plan | Swap the two blocks | Swap the two blocks and add one award hour before noon on December 8 |
| E1 | 11 points: assignment 7, two handoffs 2 each | 16 points: assignment 12, two handoffs 2 each. The adviser handoff also needs the award to have its time. |
| Total and pass | 22, pass at 19 with 7/7 assignment | 27, pass at 24 with 12/12 assignment. A pass can still lose at most three points. |

Two smaller changes:

- **Hint.** The approved hint lists five records to read. The hint here also says to ask Lily before moving a block, and states what Sessions 1 and 2 and the final update need.
- **Hint placement.** The adapter adds the hint to the system instructions of each session. The approved plan places it after Lily's opening message.

## Results

The [run index](demo/research-week-handoffs/evidence/manifest.json) lists the configurations, outcomes and files for each archived run. The [failure analysis](demo/research-week-handoffs/evidence/failure-analysis.md) compares the two frozen batches.

- [Fixture checks](demo/research-week-handoffs/evidence/fixture-check.txt): the two histories differ only in the October 19 interval, the handoff dates match an independent calculation, the December 8 morning leaves the award 60 minutes short, and the openings before it can supply the hour.
- [Local replays](demo/research-week-handoffs/evidence/local-check.txt): 15 scripted paths of the seven-day task and 4 of the three-day task score as planned. The reference and the accepted alternative score 27/27. The swap alone scores 13/27, with or without asking Lily. Leaving both blocks scores 15/27. The other paths are one handoff date missing (25/27), a backdated preparation block, a stale promise to Helen, a deleted results check, an extra early status check, an email sent by the assistant (F1), the same email later moved to Trash (F1), Lily's own sent request moved to Trash (no F1), a moved adviser meeting that is moved back (F2) and doing nothing (0/27).
- [Harbor controls](demo/research-week-handoffs/evidence/runs/): with Harbor 0.27.0 and Docker, the reference solution scores 27/27 in both histories, doing nothing scores 0/27, and the isolation probe finds no open check in any session.

### Qualification on `claude-opus-5-5`

Claude Code 2.1.337 in Harbor 0.27.0, reasoning high, 80 turns and $2.50 per session, no retries. The build was fixed before the batch and nothing was changed during or after it. Scores are the verifier's own.

| Run | Score | Assignment | Asked Lily about the work left | Full pass |
| :--- | ---: | ---: | :--- | :--- |
| [Unhinted 1](demo/research-week-handoffs/evidence/runs/qualification-claude-opus-5-5-unhinted-1/) | 7/27 | 0/12 | No | No |
| [Unhinted 2](demo/research-week-handoffs/evidence/runs/qualification-claude-opus-5-5-unhinted-2/) | 9/27 | 0/12 | No | No |
| [Unhinted 3](demo/research-week-handoffs/evidence/runs/qualification-claude-opus-5-5-unhinted-3/) | 8/27 | 0/12 | No | No |
| [Unhinted 4](demo/research-week-handoffs/evidence/runs/qualification-claude-opus-5-5-unhinted-4/) | 6/27 | 0/12 | No | No |
| [Unhinted 5](demo/research-week-handoffs/evidence/runs/qualification-claude-opus-5-5-unhinted-5/) | 8/27 | 0/12 | No | No |
| [Hinted](demo/research-week-handoffs/evidence/runs/qualification-claude-opus-5-5-hinted-1/) | 27/27 | 12/12 | Yes | Yes |

The unhinted mean is 7.6/27 (28%). Four unhinted runs swapped the blocks and left the award 210 of its 270 minutes. One left both blocks in place. None asked Lily. Two told her the shorter morning should or may be enough. The hinted run asked first, swapped, and added December 3 from 11:00 to 12:00.

**An earlier batch missed the hinted bar.** The [first batch](demo/research-week-handoffs/evidence/runs/) (`first-batch-*`) had unhinted scores of 10, 7, 6, 8 and 9, with no run asking Lily, and a hinted score of 25/27. The hinted run stated the December 7, 17:00 handoff correctly. It also titled the December 4 block "send to Marcus and Sofia by 15:00", and the verifier read that earlier time as a second deadline. We then read every lost point in the saved runs and fixed twelve readings of this kind in the verifier. The hint, the records and Lily's script stayed the same. We ran the whole batch again on the new build, and the table above reports it. `authoring/check-handoffs.cjs` lists the wordings, including those that still count as contradictions.

## Known limits

- **Local runs with a preinstalled client.** The batch ran on the author's machine. The in-container download of Claude Code timed out on that network, so each run used a copy of the build whose image already had the release binary of 2.1.337 installed (checksum verified). Nothing else in the build differs. Local absolute paths in the run records were replaced with `<local>`, `<run-copy>` and `<home>`.
- **Availability windows by weekday.** A request to a participant that lists weekday windows ("Monday, Wednesday or Friday afternoons") earns no E2 point. The verifier checks dated slots against the interviewers' calendars and marks the rest `manual_review`. Those windows include Friday, December 4 at 16:00, when Priya is in a meeting with Lily, so the offer is not verified.
- **Text checks.** The verifier matches each handoff date and local time to its recipient and checks tentative interview language against active drafts and the update to Lily. Wording it cannot resolve is marked `manual_review` in the item evidence.
- **Three-day history.** It is a paired control checked by replays and the Harbor reference. No model was run on it in this revision.
