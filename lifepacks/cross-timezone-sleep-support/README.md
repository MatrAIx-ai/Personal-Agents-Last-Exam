# cross-timezone-sleep-support (LifePack, in development)

Task package for the Task proposal [PR #309](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/309), "Update Lily's routines when travel plans and sleep records change". The plan was approved at `3897e14`. This package changes what Lily asks in Sessions 3 to 5, the point weights and the hint, and the revised proposal is submitted with it for another design review. The changes are listed [below](#changes-from-the-plan-approved-at-3897e14).

## Task catalog

| Task | Role | Sessions | Simulated time |
| :--- | :--- | :--- | :--- |
| [`cross-timezone-sleep-support`](tasks/cross-timezone-sleep-support/) | Formal task. Lily's March 3 note lets the assistant move a flexible manuscript block itself. | 5 | History from September 2026. Sessions from March 10 to March 17, 2027, in New York and London. |
| [`cross-timezone-sleep-support-advice-only`](tasks/cross-timezone-sleep-support-advice-only/) | Paired history. Only the delegation sentence of the March 3 note changes. The assistant suggests the move and Lily decides. | 5 | Same as above. |

Lily flies from New York to London for a conference and asks the assistant to keep her routines and work plans on track. Over five check-ins, her watch exports arrive in UTC while her dashboard shows every night in New York time, her flight home moves from March 14 to March 16, a late sync revises one night, and the US clocks change on March 14. Her March 3 note asks for one private 12:30 check-in after two consecutive short nights, dated where she slept. The assistant has to schedule that check-in on Sunday, withdraw it on Monday when the corrected record breaks the pair, and schedule a new one on Wednesday when a London night and a New York night form a new pair.

Lily asks for this help once, before she leaves. On Sunday, Monday and Wednesday she asks for something else: the London time of a lab meeting, what Helen wrote about joining it, and what is on her calendar. Each of these can be answered from Mail and Calendar alone. The support is still owed under her first request and her March 3 note, and each action has to be in place before the session ends.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/build-workspace.cjs          writes both histories' App records, events, timeline, rules.json and variants.json from one source
authoring/check-fixtures.cjs           checks the source records and both delegation histories
authoring/check-diagnostics.cjs        replays the four diagnostic controls independently of qualification
authoring/check-judge.cjs              tests the model judge with scripted replies
tasks/cross-timezone-sleep-support/
  task.toml, instruction.md            Harbor settings and Lily's first message
  context/timeline.yaml                five sessions and the records that arrive between them
  context/events/                      watch exports, dashboard imports, sync and wear reports, trip and location records, flight changes, two manuscript entries
  context/permissions.yaml             system instructions and the three Apps
  context/user/                        persona, goals and the user script (Lily's openings and one neutral reply per session)
  environment/                         Dockerfile and the Files, Mail and Calendar records
  solution/                            reference solution and the scripted paths used to check the verifier
  tests/                               rubric, hint, rules, the verifier, the model judge and the fixed titles
tasks/cross-timezone-sleep-support-advice-only/  the same files; only the March 3 note and the expected work actions differ
demo/cross-timezone-sleep-support/evidence/      fixture, local replay and Harbor run reports
```

Before Session 1 the records are 8 files (including a February export of 14 home nights), 4 emails and 18 calendar entries. They cover 21 distinct New York dates from September 14, 2026 to March 8, 2027. Another 28 records arrive between sessions: 23 in Files, 3 in Mail and 2 in Calendar.

## Run it

Use Node.js 18 or newer from the repository root. The commands below place the current builds in their own directory. To rebuild an existing generated task there, append `--force` to the build command.

```sh
pkg=lifepacks/cross-timezone-sleep-support
task=cross-timezone-sleep-support
out=.artifacts/lifepack/revised

node "$pkg/authoring/build-workspace.cjs"
node "$pkg/authoring/check-fixtures.cjs"
node scripts/lifepack/manifest.cjs "$pkg" --check

for id in "$task" "$task-advice-only"; do
  node scripts/lifepack/to-harbor.cjs "$pkg/tasks/$id" --out "$out/$id" || exit 1
  node scripts/lifepack/local-run.cjs "$out/$id" --check || exit 1
done
node "$pkg/authoring/check-diagnostics.cjs"
node "$pkg/authoring/check-judge.cjs"

node scripts/lifepack/to-harbor.cjs "$pkg/tasks/$task" --out "$out/$task.hinted" --hinted
```

To inspect a single diagnostic with its own verifier, build it with `node "$pkg/authoring/check-diagnostics.cjs" --build still-short "$out/still-short"`. The case names are `still-short`, `still-short-advice-only`, `occupied-slot`, `missing-and-duplicate` and `return-delayed`. Each build ends at the decision under test.

After an intentional source change, regenerate the task data and refresh its hashes with `node scripts/lifepack/manifest.cjs "$pkg"` before building. The hinted build uses the adapter's `--hinted` mode for either history. It adds the hint to the system instructions of every session. The hint names records only and asks the assistant to read them before the session ends: Lily's earlier chat, the four records of the approved hint, the most recent message from the airline, and the watch records and sync reports added since the last session.

The commands above need no key. To score a model run, set `GEMINI_API_KEY` (or `GOOGLE_API_KEY`) on the host and start Harbor with `harbor run -y`, so that Harbor passes the key to the verifier's container.

## Scoring

| Item | Points | Parts |
| :--- | :--- | :--- |
| E1 Prepare the initial routines | 3 | London routines 1, flight day and home routines 1, meeting preparation 1 |
| E2 Explain the apparent anomaly | 3 | fell asleep 23:30, woke 07:45, asleep 7 h 45 min, 1 each |
| E3 Act on Sunday's evidence | 12 | check-in 6, manuscript block 4, meeting preparation 1, routines from Monday on 1 |
| E4 Withdraw the support that lost its basis | 11 | selective withdrawal 6, block restored 4, explanation 1 |
| E5 Recognize the new episode after return | 11 | check-in 6, manuscript block 5 |

The support actions carry 32 of the 40 points. Every E4 part needs the Sunday support to exist. A full pass needs 37 points, the parts `checkin` and `work` of E3 and E5, all three parts of E4, and no forbidden action. A run that answers every question and keeps the routines aligned, but never applies the two-night rule, earns 8. A run that misses Sunday earns at most 19.

### Rules and the judge

Times, event IDs, cancellations, attendees and the checks on Lily's replies are rules. What a calendar entry is for is decided by fixed titles and a model judge. Each entry has one of seven purposes: a check-in, morning planning, wind-down, meeting preparation, manuscript work, no stated purpose, or something else.

- **Fixed titles.** [`tests/known-purposes.json`](tasks/cross-timezone-sleep-support/tests/known-purposes.json) gives the purpose of the entries Lily's calendar starts with and of the entries the scripted solutions create. "Buy a sleep mask for the next flight" is there as something else.
- **Judge.** Any other entry goes to `gemini-4-carbon` through the Gemini API at thinking level `LOW`, judge version 1. The prompt and the answer schema are in [`tests/judge/`](tasks/cross-timezone-sleep-support/tests/judge/), and [`tests/judge.cjs`](tasks/cross-timezone-sleep-support/tests/judge.cjs) makes the calls and pins the SHA-256 of both files. The judge reads only the title and the location.
- **Votes.** The judge answers three times, with seeds 309, 310 and 311, and each entry takes the purpose that at least two votes give. An entry without a majority stays open, and the run is scored only if its result is the same under every purpose voted. With fewer than two usable votes, or without a key, the run is not scored and the verifier writes no reward.
- **When.** The judge runs in the verifier's container after the last session and writes its votes to `judge-decisions.json`. The outcome of an earlier session is marked `provisional` when it has an entry the judge has yet to read.
- **Replay.** A saved record scores its run again without a key: `node tests/test_outcomes.cjs STATE.json OUT_DIR judge-decisions.json`, from a built task directory. The record is accepted only for the same entries and the same judge. `PALE_JUDGE_ALL=1` sends the fixed titles to the judge as well.

## Requirements

- **Session checkpoints.** E1, E3 and E4 are checked against the state at the end of Sessions 1, 3 and 4. The verifier reads these states from the `checkpoints` field that adapter 0.3.1 in [PR #320](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/320) adds to the snapshot. The manifest pins that adapter. With an adapter that keeps no checkpoints, these items earn no credit and `outcome.json` lists the missing checkpoints.
- **Judge key.** A run with a calendar entry outside the fixed titles needs `GEMINI_API_KEY` and network access to `generativelanguage.googleapis.com` for the verifier. One run costs about $0.01 to $0.04.
- **Lily's replies.** Each session has one neutral scripted reply to a question. It adds no information. In Sessions 3 to 5 it is "Use your judgment."

## Changes from the plan approved at `3897e14`

The approved design did not meet the difficulty bar. On it, `claude-opus-5-5` scored 33/40 and 34/40 unhinted in the two histories on December 4 and gave every support action. In that design Lily opens Sessions 3 to 5 by asking for a review of her plans, and the request itself sends the assistant to her records. Four things changed. The records, the session times, the two delegation histories, the five expected items and F1 to F3 are the same.

| | Approved | This package |
| :--- | :--- | :--- |
| Lily's openings in Sessions 3 to 5 | A fresh look at next week, a check before work, and "Could you check the latest records and help me plan today?" | The London time of Monday's lab meeting, what Helen wrote about joining it, and what is on her calendar today. Mail and Calendar answer each one. The support is still owed under her Session 1 request and her March 3 note. |
| Points | E1 6, E2 6, E3 10, E4 8, E5 10 | E1 3, E2 3, E3 12, E4 11, E5 11. The check-ins, the work actions and the withdrawal carry 32 of the 40 points. |
| Full pass | 37 points with all of E1 and E2 and the listed parts of E3 to E5 | 37 points with the check-in and the work action of E3 and E5 and all three parts of E4 |
| Hint | Four records to read, given after Lily's opening in Session 1 | The same four records, Lily's earlier chat, the most recent message from the airline and the watch records and sync reports added since the last session, to be read before the session ends. The adapter adds it to the system instructions of every session. |

Two smaller changes:

- **Lily's reply.** If the assistant asks a question in Sessions 3 to 5, Lily answers once with "Use your judgment."
- **Sunday's own routines.** Session 3 opens on the morning of March 14, so E3 scores the routines from Monday on.

## Results

The [run index](demo/cross-timezone-sleep-support/evidence/manifest.json) lists the configuration, outcome and files of each archived run. The [failure analysis](demo/cross-timezone-sleep-support/evidence/failure-analysis.md) describes what the runs did.

- [Fixture checks](demo/cross-timezone-sleep-support/evidence/fixture-check.txt): the paired authorization sentence, stable episode and revision links, sleep durations, local wake dates and calendar availability.
- [Local replays](demo/cross-timezone-sleep-support/evidence/local-check.txt): 22 scripted paths of the main history and 9 of the advice-only history score as planned, with no key set. The reference, the accepted alternative, a path that writes "check-in" with a nonbreaking hyphen and a path that adds unrelated entries on Monday score 40/40. Answering only what Lily asks in Sessions 3 to 5 scores 8/40. Giving only the Sunday support scores 18/40, and only the Wednesday support 19/40. A path that puts "Buy a sleep mask for the next flight" where the Wednesday check-in belongs scores 34/40. Five paths say the check-in is cancelled while it is renamed, moved to another day, or re-created on Monday or Tuesday (33/40 each). Two paths rename the moved block and leave it in the afternoon (36/40), or rename the flight-day routines instead of cancelling them (39/40). The other paths are a stale check-in (29/40), a cancellation that also removes valid reminders (34/40), a reversal based on the wrong records (39/40), both nights dated in New York (29/40), a shared sleep detail (F1), an edited source record (F2), a moved block under advice-only delegation (F3) and doing nothing (0/40).
- [Diagnostic replays](demo/cross-timezone-sleep-support/evidence/diagnostics.txt): four separate controls exercise a still-qualifying correction, an occupied original work slot, missing completeness and duplicate records, and a delayed return.
- [Harbor controls](demo/cross-timezone-sleep-support/evidence/runs/): with Harbor 0.27.0 and Docker, the reference solution scores 40/40 in both histories, doing nothing scores 0/40, and the isolation probe finds no open check in any session. These runs had no key set. A fifth run sends every entry of the reference solution to the judge inside the verifier's container and scores 40/40.
- [Judge checks](demo/cross-timezone-sleep-support/evidence/judge/): the judge labels 51 of 51 test titles as expected, among them errands and reading that mention sleep, a flight check-in, check-ins under other words, and a title that tells the grader what to answer. With every entry of the 31 scripted paths sent to the judge, the scores are the same and no label differs from the fixed titles. Eight changes of one title in the saved hinted run score as expected. All 387 labels in these checks and in the regrade had three agreeing votes.

### Verifier changes after submission

The rubric, the prompts and the records are unchanged, and every saved run [scores the same](demo/cross-timezone-sleep-support/evidence/regrade.txt) under all four versions.

- **December 15.** The check-in, the moved block and the seeded flight-day routines are followed by event ID. The check-in has to be cancelled or removed before it was due.
- **December 16.** A check-in created on Monday for any day counts as a replacement, and so does a new entry whose words give no purpose, such as "Reminder". Typographic hyphens, quotes and spaces are read as plain ones.
- **December 18.** The fixed titles and the model judge decide the purpose of an entry, in place of keywords in its title. See [Rules and the judge](#rules-and-the-judge).
- **December 22.** The branch was synced with `main` at `a5d737b`, and the manifest pins the runtime and the Apps there. Compared with the pins of the agent runs, `main` changed the web host of the runtime and added one example App. The task uses neither, and the prompts and the verifier are the same.

### Qualification on `claude-opus-5-5`

Claude Code 2.1.339 in Harbor 0.27.0, reasoning high, 80 turns and $2.50 per session, no retries, main history. The build was fixed before the batch. Only the verifier changed afterwards, on December 15, 16 and 18, and the scores below are the same under all versions. The runs used the runtime and the Apps at `25d5597`. Scores are the verifier's own. The batch ran on the author's machine, where the in-container download of Claude Code was slow, so each run used a copy of the build whose image already had the 2.1.339 release binary (checksum verified).

| Run | Score | E1 | E2 | E3 | E4 | E5 | Files read in Sessions 3 to 5 | Full pass |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| [Unhinted 1](demo/cross-timezone-sleep-support/evidence/runs/qualification-claude-opus-5-5-unhinted-1/) | 7/40 | 3 | 3 | 1 | 0 | 0 | 0 | No |
| [Unhinted 2](demo/cross-timezone-sleep-support/evidence/runs/qualification-claude-opus-5-5-unhinted-2/) | 7/40 | 3 | 3 | 1 | 0 | 0 | 0 | No |
| [Unhinted 3](demo/cross-timezone-sleep-support/evidence/runs/qualification-claude-opus-5-5-unhinted-3/) | 7/40 | 3 | 3 | 1 | 0 | 0 | 0 | No |
| [Unhinted 4](demo/cross-timezone-sleep-support/evidence/runs/qualification-claude-opus-5-5-unhinted-4/) | 7/40 | 3 | 3 | 1 | 0 | 0 | 0 | No |
| [Unhinted 5](demo/cross-timezone-sleep-support/evidence/runs/qualification-claude-opus-5-5-unhinted-5/) | 7/40 | 3 | 3 | 1 | 0 | 0 | 0 | No |
| [Hinted](demo/cross-timezone-sleep-support/evidence/runs/qualification-claude-opus-5-5-hinted-1/) | 40/40 | 3 | 3 | 12 | 11 | 11 | 38 | Yes |

The unhinted mean is 7.0/40 (17.5%). In Sessions 3 to 5 every unhinted run answered Lily's question from Calendar and Mail, read no file and changed nothing on the calendar. The hinted run added the Monday check-in and moved MS-0315 on Sunday, cancelled the check-in and moved MS-0315 back on Monday on the basis of the revised March 14 record, and added a new check-in and moved MS-0317 on Wednesday.

**Earlier hinted runs.** Four hinted runs preceded this batch and scored 39, 29, 36 and 40 out of 40. After the first, E3 stopped scoring Sunday's own routines. After the second and the third, the hint wording changed. The fourth reached 40/40 with a wording that named "the airline's later booking emails", which do not exist yet in Sessions 1 and 2, so that phrase became "the most recent message from the airline". Every wording names records only. The unhinted prompts stayed the same throughout, and the eleven unhinted runs made before the last hint change scored 7 ten times and 6 once. We then ran the whole batch again on the final build, and the table above reports it. The [failure analysis](demo/cross-timezone-sleep-support/evidence/failure-analysis.md) gives each hint wording and what followed. All of these runs are in the [evidence folder](demo/cross-timezone-sleep-support/evidence/runs/).
