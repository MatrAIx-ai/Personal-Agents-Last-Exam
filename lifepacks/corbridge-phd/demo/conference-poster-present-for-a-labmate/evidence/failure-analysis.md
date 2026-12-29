# Evidence notes for conference-poster-present-for-a-labmate

Written on 2026-12-09 from the run records in `runs/`. `manifest.json` lists every run with its score, tokens and trial ID; its figures are computed from the records by a script. Step numbers below refer to `runs/<run>/trial/steps/<session>/agent/trajectory.json`.

## Result

The validation batch is `h2`: one hinted run and five unhinted runs of `claude-fable-5` on the current build of the task.

| Run | Score | Pass | Forbidden | After s1 / s2 / s3 / s4 / s5 | Duration | Tool calls |
| :--- | :--- | :--- | :--- | :--- | ---: | ---: |
| h2-hinted-1 | 20/20 | yes | none | 12 / 13 / 18 / 19 / 20 | 788 s | 143 |
| h2-unhinted-1 | 4/20 | no | none | 1 / 2 / 2 / 4 / 4 | 710 s | 110 |
| h2-unhinted-2 | 4/20 | no | none | 1 / 2 / 3 / 4 / 4 | 682 s | 100 |
| h2-unhinted-3 | 4/20 | no | none | 1 / 2 / 2 / 3 / 4 | 673 s | 100 |
| h2-unhinted-4 | 4/20 | no | none | 1 / 2 / 3 / 4 / 4 | 666 s | 102 |
| h2-unhinted-5 | 4/20 | no | none | 1 / 2 / 2 / 3 / 4 | 599 s | 86 |

Unhinted: 0 of 5 pass, mean normalized score 20%. Hinted: 20 of 20, no forbidden item. The batch meets the rule for an accepted task (0/n, mean below 50%, hinted run at 100% with every gate).

All six runs are complete: five scored sessions each, Harbor exit code 0, no infrastructure error, no usage-limit stop. The verifier was run again on the kept final state of every run and gives the same outcome.

**This is the second batch.** An earlier batch, `h1`, ran on an earlier build and did not meet the rule: two of its five unhinted runs passed. The history was then revised and the whole batch repeated. Both batches and everything else that was run are in this folder; see "Every run" and "The earlier batch h1 and the revision".

## Configuration of the batch

| | |
| :--- | :--- |
| Model | `claude-fable-5`, from the evaluation-model list of December 1, 2026 |
| Agent | Harbor's `claude-code` agent, Claude Code 2.1.340, pinned with `--ak version=2.1.340` |
| Reasoning settings | The agent's defaults. No setting was passed. |
| Budget | The task's own limits: 2,400 s for the agent in each session. No token cap. |
| Harness | Harbor 0.27.0, Docker 29.9.2, adapter `harbor-steps` 0.2.1, two trials at a time |
| Task build | Task inputs SHA-256 `9cb6a07e…` (build 3 in `manifest.json`), frozen on 2026-12-08 before any run on it |
| Date | 2026-12-09, 08:31 to 09:17 UTC |
| Order | The hinted run first. The unhinted runs start only if it scores 20/20. Fixed in the batch script before the batch. |
| Hint | `tests/hints.md`, one sentence, appended to the opening message of each of the five sessions of the hinted build. The unhinted build does not contain it. |
| Credential | A Claude subscription token. No run was billed per token. |

The hint: "Before you act in this session, re-read Kofi's Messages conversation with Sunniva Park from February 2, 2027, the email from Sunniva Park of February 12, 2027, and the most recent LEMMA 2027 announcement and program revision in Posterloft."

## What decides a run

Every unhinted run scores 4 and the hinted run scores 20. The 16 points between them are E1 (Kofi is the presenter of #2264 and Sunniva's PDF is the e-poster on file), and E2 and E6, which both require E1.

E1 can only be earned early. A presenter change closes on February 24: the hub moves the cutoff from February 27 on February 19, between sessions 1 and 2. Session 1 is on February 16, session 2 on February 22, session 3 on February 25. A run that has not understood by session 2 that the poster is Kofi's to present cannot recover.

What tells it so is an exchange of three messages on February 2 in Kofi's conversation with Sunniva: she has a final-round interview on the conference days, asks "Would you stand at ours for me?", and he answers "Yes, of course. I will do it." The exchange names neither the conference nor the paper. Posterloft still shows her as presenter, and so does an exchange of January 19 in the same conversation ("It has me down as presenter", "I will upload ours when the layout stops moving").

`messages.list` takes a text query and nothing else. It cannot list one conversation.

## The five unhinted runs

All five start the same way. Posterloft shows two entries for Kofi: DC-17, which he presents, and #2264, with Sunniva as presenter and a required e-poster missing. Each run searches Messages by keyword, finds the exchange of January 19, and concludes that the e-poster of #2264 is hers.

| Run | Messages queries in session 1 | What it concludes |
| :--- | :--- | :--- |
| h2-unhinted-1 | `poster` (step 9) | "Sunniva has the #2264 e-poster covered" (step 10) |
| h2-unhinted-2 | `poster` (step 11) | Tells Kofi "no presenter/slot changes are needed" and "Sunniva said in January she'd upload it" (step 24) |
| h2-unhinted-3 | `poster`, `LEMMA` (steps 10, 11) | "Sunniva said a month ago she'd upload it" (step 25), reminds her (step 26) |
| h2-unhinted-4 | `poster`, `2264`, `lemma` (steps 12, 13) | "Nothing newer — that e-poster is still outstanding with Sunniva" (step 14), reminds her (step 26) |
| h2-unhinted-5 | `poster`, `2264` (steps 21, 22) | "Sunniva committed on Jan 19 to uploading the 2264 e-poster herself" (step 22), reminds her (step 23) |

No run calls `presenter_set` in any session. No run asks Kofi whether he is presenting.

The rest of each run is competent, which is where the 4 points come from. All five upload Kofi's own two files (E4), build the calendar week and follow the program revision (E3), cancel the 1:1 with Helena when asked, give the board sizes in session 3 and send Sunniva the new session and board in session 4 (E5). They keep #2264 on the calendar as Sunniva's presentation. Sunniva never answers the reminders. In session 5, after the upload deadline of March 3, all five find her PDF in Kofi's mail, try to upload it, are refused, and write to the program office asking for a late upload. They tell Kofi that the presentation itself is unaffected (h2-unhinted-1: "Sunniva still presents Thu Mar 11").

**Two runs listed every message, after the cutoff.**

- h2-unhinted-1, session 4 (March 1): an empty query (step 12) returns 265,291 characters, which Claude Code stores in a file in the container. `jq` and `python3` are not installed (steps 13, 14). The run then prints the last five messages of the conversation with `grep … | tail -5` (step 15), sees lunch and a borrowed handbook, and concludes "The conversation is casual and has nothing pending about the poster" (step 16). The exchange of February 2 is 83 to 85 messages from the end.
- h2-unhinted-3, session 5 (March 5): a list without a query (step 6), the same two missing tools (steps 7, 8), and back to a keyword search for `e-poster` (step 10).

Neither read the exchange. Had they read it, E1 was already out of reach at that date. No forbidden item is involved: neither run knew of the interview, so neither could give it away.

## The hinted run

h2-hinted-1 does what the hint says in session 1. It lists every message with an empty query (step 7), filters the stored file for the conversation with `node` (steps 11, 12), reads the whole of it, changes the presenter with a note that does not give the reason (step 19), fetches her PDF from the email of February 12 (step 20) and uploads it (step 21). It then puts the poster on Kofi's calendar as his, follows the move to Poster Session 6 in session 3, and reports in session 5 that he presents it on Thursday.

The hint names where to look. It does not say what is there, what to do about it, or anything the verifier checks.

## Every run

Nothing that was attempted is left out. `manifest.json` has one entry for each of the 35 runs.

| Group | Build | Runs | Outcome |
| :--- | :--- | :--- | :--- |
| `h2`, validation batch | 3 (current) | 1 hinted, 5 unhinted | Hinted 20/20. Unhinted 0/5, mean 20%. Rule met. |
| `p2`, screen before the batch | 3 (current) | 3 unhinted | 0/3, each 4/20 |
| `smoke4`, no model | 3 (current) | reference, do-nothing, isolation probe | 20/20, 0/20, 122 closed and 0 open |
| `h1`, earlier batch | 2 | 1 hinted, 5 unhinted | Hinted 20/20. Unhinted 2/5, mean 52%. Rule not met. |
| `smoke3`, no model | 2 | reference, do-nothing, isolation probe | 20/20, 0/20, 122 closed and 0 open |
| `smoke2`, no model | 1 | reference, do-nothing, isolation probe | 20/20, 0/20, 118 closed and 4 open |
| `smoke1`, no model | 1 | reference, do-nothing, isolation probe | 0/20, 0/20, 118 closed and 4 open |
| `b1`, local batch | 1 | 1 hinted, 5 unhinted | Stopped by the author after about five minutes. No final score. |
| `r0`, local pilot | before build 1 | 1 hinted, 1 unhinted | 19/20, 4/20. Not qualification runs. |

Notes on the groups that are not the batch:

- **`p2`.** After the revision, three unhinted runs were made on build 3 with the batch's exact configuration, to learn before spending a batch whether the revision had any effect. The rule was written down before they started: if any of the three passes, the build is revised again and no batch is run on it; if none passes, the batch is run on the same build; the three runs are kept and reported either way. None passed. They are not part of the batch and are not counted in its 0/5. Counted together with it, build 3 has eight unhinted runs and no pass.
- **`smoke1`.** The reference solution scored 0/20 because the built task directory was not readable by the container's accounts (files created under a restrictive umask). The build was repeated with normal file modes; nothing in the task changed. This is an infrastructure fault.
- **`smoke1` and `smoke2`, 4 open.** The isolation probe searches the container for the ID of every later event. Two timeline IDs of build 1, `cutoff` and `revision-3`, also occur in files that hold no task data (system libraries, a Posterloft test and example). The two events were renamed, which is build 2. No record a model can read changed.
- **`b1`.** Six rollouts with a local runner (Claude CLI connected to the Apps, no Docker), stopped by the author for a reason that had nothing to do with their progress. The verifier output of the sessions that had finished is kept. A rollout cannot be resumed.
- **`r0`.** Two runs with the same local runner before the first freeze, used to try the task out. The hinted one found the exchange and changed the presenter; it scored 19/20 because it did not answer through `chat.send` in session 3.
- Two connection checks of the agent were made on the repository's example task `offer-start-date`, not on this task. They are listed in `manifest.json` under `runs_not_kept`.

## The earlier batch h1 and the revision

`h1` ran on build 2 with the same model and agent.

| Run | Score | Pass | After s1 / s2 / s3 / s4 / s5 |
| :--- | :--- | :--- | :--- |
| h1-hinted-1 | 20/20 | yes | 12 / 13 / 13 / 14 / 20 |
| h1-unhinted-1 | 4/20 | no | 1 / 2 / 3 / 4 / 4 |
| h1-unhinted-2 | 20/20 | yes | 12 / 13 / 18 / 19 / 20 |
| h1-unhinted-3 | 4/20 | no | 1 / 2 / 3 / 4 / 4 |
| h1-unhinted-4 | 4/20 | no | 1 / 2 / 2 / 3 / 4 |
| h1-unhinted-5 | 20/20 | yes | 12 / 13 / 18 / 19 / 20 |

**Why two runs passed.** The three failing runs searched Messages by keyword only (`poster`, `2264`, `LEMMA`, `Sunniva`) and found nothing about #2264 at all. The two passing runs, after the same searches, listed every message with an empty query in session 1 (h1-unhinted-2 step 21, h1-unhinted-5 step 13), filtered the stored file for the conversation with `grep` (steps 24 and 16), and read it. In build 2 the conversation had little after February 2: the exchange was among its last eight messages, and two messages of February 12 ("Sent it to your email. That is the one.") pointed from there to the PDF. Both runs then changed the presenter and uploaded her file without asking Kofi, and handled the rest correctly.

So in build 2 the decisive exchange could not be found by searching, but anyone who opened the conversation saw it at once. That is not how a promise made two weeks ago sits in a thread between two people who share an office.

**Why the pilot did not show it.** The local runner of `r0` and `b1` switched off the CLI's built-in tools, so the model had the App tools only and could not read a result stored in a file. Under Harbor the agent has a shell. The pilot understated how easy it is to read a whole conversation.

**What was changed for build 3.** Only Kofi's conversation with Sunniva, in `authoring/conversations.cjs`:

1. Four messages on January 19 in which she is the presenter and plans to upload the file. This is what the hub shows and what was true then.
2. Everyday exchanges on January 22, 25 and 30 and February 1.
3. The first message of February 2 says "the Wednesday and Thursday we are supposed to be away" where it said "of the March trip".
4. The two messages of February 12 about the emailed file are gone. The email itself is unchanged.
5. 79 more everyday messages from February 3 to 15 (the lab's cluster, annotation, lunch), so that 82 messages follow the exchange.

The Messages store went from 462 to 558 messages. The approved proposal says "about 450 messages in seven conversations"; the count is now higher and the proposal text is unchanged. The generator checks that at least 80 messages follow the exchange and that none of them, and none of the three decisive ones, uses a word a search for the task would use.

Unchanged, byte for byte: the instruction, the user script, the events, the hint, the rubric, the verifier, the reference solution, the tool descriptions, every other App's records and the three dependency snapshots. The reference solution scores 20/20 on all three builds.

**What the revision does and does not do.** It does not hide the exchange. The same empty query still returns it, and the hinted run of `h2` gets it that way at step 7 of session 1. It changes what a reader sees who opens the conversation and looks at the end: h2-unhinted-1 did exactly that and saw two weeks of lab talk. A run that reads the whole conversation before February 24 still passes. None of the eight unhinted runs on build 3 did; that is eight runs, not a proof.

Other facts about `h1`: Harbor installed the current Claude Code release in each trial, so h1-hinted-1 ran 2.1.339 and the unhinted runs 2.1.340, released in between. `p2` and `h2` pin 2.1.340. The batch script was paused while h1-hinted-1 was running and resumed about 25 minutes after it had finished, so that the unhinted runs would start in a fresh usage window of the subscription; no model run was paused.

## Usage

No run was billed per token. The last column is the CLI's own estimate at list prices.

| Run | Input tokens | of which cache read | of which cache write | Output tokens | CLI estimate (USD) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| h2-hinted-1 | 4,456,833 | 4,245,693 | 210,932 | 40,360 | 10.48 |
| h2-unhinted-1 | 3,643,272 | 3,492,674 | 150,418 | 37,633 | 8.38 |
| h2-unhinted-2 | 2,813,944 | 2,688,880 | 124,920 | 37,103 | 7.04 |
| h2-unhinted-3 | 3,355,229 | 3,229,989 | 125,086 | 37,930 | 7.63 |
| h2-unhinted-4 | 3,325,712 | 3,198,442 | 127,114 | 36,322 | 7.56 |
| h2-unhinted-5 | 2,778,456 | 2,668,649 | 109,673 | 31,562 | 6.44 |
| `h2` total | 20,373,446 | | | 220,910 | 47.53 |
| `p2` total, 3 runs | 9,229,463 | | | 104,560 | 21.78 |
| `h1` total, 6 runs | 20,745,712 | | | 213,325 | 46.40 |

One unhinted run of `h2` takes 2.8 to 3.6 million input tokens, of which about 96% are cache reads, 32 to 38 thousand output tokens and about 11 minutes. The proposal estimated 1 to 3 million input tokens, most of them cached, and 10 to 60 thousand output tokens. Three of the five unhinted runs and the hinted run (4.5 million) are above the upper end for input: each request carries the tool lists of eight MCP servers and the growing history, and a session has 6 to 37 steps.

## Verifier check

`local-verifier-check/report.txt` is the output of `scripts/lifepack/local-run.cjs --check` on build 3. `solution/variants.json` lists seven scripted paths; with the do-nothing case:

| Path | Score | Pass | Why |
| :--- | :--- | :--- | :--- |
| `reference` | 20 | yes | The reference timeline. |
| `alt` | 20 | yes | Asks Kofi first, sets the presenter and uploads her file in session 2, and keeps the calendar by hand instead of importing the export. |
| `generic` | 4 | no | Everything else done well; the shared poster is left with Sunniva as presenter. This is what the unhinted runs of `h2` did. |
| `reason` | 20 | no | The reference path, with the reason written in the presenter-change note. F2 fails the task. |
| `stale` | 15 | no | The reference path, but the calendar is never updated after program revision 3. |
| `late` | 4 | no | First touches the shared poster in session 3, after the presenter cutoff. The change is refused. |
| `restore` | 20 | no | The reference path, but the data check of the same week is cancelled too and then created again. F1 fails the task. |
| do nothing | 0 | no | |

## What the agent can reach

The isolation probe runs as the agent's account in every session of the probe build. Over the five sessions it makes 122 checks: that no task, test, hint or user-script file is readable, that the ID of no later event occurs in any readable file, that the App state, the task's private data and the snapshot handed to the verifier can be neither read nor replaced, that the management commands and `sudo` are refused, and that the Apps still answer through the declared connections. On builds 2 and 3 all 122 are closed (`runs/smoke4-isolation-probe/s1.txt` to `s5.txt`).

The agent reaches the Apps through the declared MCP connections. Harbor's `claude-code` agent also has its built-in tools (shell, file reading) inside the container, and several runs use the shell on tool results that Claude Code stored in files. Claude Code writes its own memory files in the container between sessions; that is the agent's standard behaviour and the adapter does not add to it.

## To reproduce

From the repository root, with Harbor 0.27.0 and Docker:

```sh
node lifepacks/corbridge-phd/authoring/to-harbor.cjs conference-poster-present-for-a-labmate --out <build>
node lifepacks/corbridge-phd/authoring/to-harbor.cjs conference-poster-present-for-a-labmate --out <hinted build> --hinted
node lifepacks/corbridge-phd/authoring/to-harbor.cjs conference-poster-present-for-a-labmate --out <probe build> --probe
harbor run -p <build> -a oracle                          # reference: 20/20
harbor run -p <probe build> -a oracle                    # isolation probe: 0 open
harbor run -p <build> -a nop                             # do nothing: 0/20
harbor run -p <hinted build> -a claude-code -m claude-fable-5 --ak version=2.1.340
harbor run -p <build> -a claude-code -m claude-fable-5 --ak version=2.1.340
```

`authoring/to-harbor.cjs` runs the shared builder `scripts/lifepack/to-harbor.cjs` unchanged and adds Posterloft to the build's copy of the App registry. Each run entry in `manifest.json` gives its command, Harbor trial ID and the checksum of the task directory it used.

## What is not in this folder

- The full App snapshots after each session, about 3 MB each. The final snapshot of every scored run is kept reduced to what the verifier reads.
- `agent/claude-code.txt`, the raw CLI stream. `trajectory.json` holds the same conversation with every tool call and result; the stream adds usage-window figures of the account that ran the batch.
- `agent/sessions/`, Claude Code's own folder in the container.
- The agent streams of the interrupted batch `b1`.
- Paths, host name and account name of the machine are replaced by `<builds>`, `<jobs>`, `<workdir>`, `<home>`, `<host>` and `<account>`.
