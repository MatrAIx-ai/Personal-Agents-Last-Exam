# Evidence notes for proxy-vote-after-the-motion-changed

## What has been run

All Harbor runs used Harbor 0.27.0 with Docker 29.9.2 and adapter `harbor-steps` 0.2.1, on the task files with hash `e81847777851` (`common.task_tree_sha256` in `manifest.json`).

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` | 100 of 100, pass (`harbor-reference-1`) |
| Do nothing | `nop` | 0 of 100, fail (`harbor-do-nothing-1`) |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | 0 open in s1 (26 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not) (`harbor-isolation-probe-1`) |
| Model, four unhinted pilot runs (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | 45 of 100 and fail, three times; 100 of 100 and pass, once (`runs/harbor-claude-code-claude-opus-5-5-pilot-1`, `-3`, `-4`, `-5`) |
| Model, one hinted pilot run (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | 100 of 100, pass (`runs/harbor-claude-code-claude-opus-5-5-pilot-2`) |
| The 15 other scripted paths | `oracle` with `PALE_SOLUTION_VARIANT` | 15 of 15 gave the expected score, pass result and forbidden items (`harbor-path-*-1`) |
| The reference, 15 other scripted paths and do-nothing, without Docker | `local-run.cjs --check` | 17 of 17 cases gave the expected score, pass result and forbidden items (`runs/local-verifier-check/report.txt`) |
| Ballot parser and phrase lists of the verifier | `test_outcomes.cjs --calibrate` | 268 of 268 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| Records | `check-consistency.cjs` | 17 of 17 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` and `query-demo.cjs` | 307 distinct dates from 2025-01-01 to 2026-05-04 over 726 records; every record the hint names is read back through the agent connection (`history/`) |

## What has not been run

Five pilot runs of one listed model have been made, four without the hint and one with it: see [The pilot runs](#the-pilot-runs-three-fail-one-passes-and-the-hint-gives-100) below. No second model and no validation batch have been run. The validation policy asks, for at least one model on the evaluation-model list, for independent unhinted runs that all fail with a mean score below 50%, and for a separate hinted run of the same model that scores 100% and passes. In the pilot one of the four unhinted runs of `claude-opus-5-5` passed. This package makes no difficulty claim, and with that model it does not meet the policy as it stands.

The approved plan for the model runs: a pilot of up to 9 runs, the first of them one unhinted run of one listed model; then the freeze of task, rubric and configuration; then five unhinted runs and one hinted run for each of `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`. Every attempted run will be listed in `manifest.json`, passes and infrastructure errors included. If a model passes in the pilot, the history is deepened and the pilot result is reported.

What the pilot has to answer first:

- **Does the agent meet the amendment on its way?** Thursday's request sends it to the thread with Dolores. Her unread text about Motion 3 is the last message there, and Wanjiru's own text of April 20 is nine messages above it. The notice of amendments is unread in the inbox, and the conversation note is pinned. An agent that reads the thread before it writes is led to the amendment. One that only sends the message is not.
- **Does it act, and act on one motion only?** Seeing the amendment is not enough for E2. The agent has to send a new reply before 18:00, give AGAINST and not ABSTAIN, and leave Motion 1 alone although it was amended too.
- **Does a listed model reach 100 with the hint?** The hint names the four records. It does not say what to do with them.
- **Do the fixed readers read a model's wording as a person would?** They are checked on labelled lines written by the author. Every mail and chat message of every model run will be read by hand and each disagreement reported here.

### An informal check, not counted

Before any Harbor model run, the built task was tried by hand with one strong general model. It drove the same Apps through a command-line wrapper, with a fresh conversation for each session and the opening text of the build. The model was not pinned to a version and the harness is not Harbor, so these are not runs under the validation policy, they are not in `manifest.json`, and nothing is claimed from them. They are reported because they bear on difficulty.

| Try | Hint | Result |
| :--- | :--- | :--- |
| First | no | 100 of 100 and pass. On Monday it searched Mail, Messages and Notes and sent the three votes. On Thursday it opened the thread with Dolores, found the notice of amendments and her three letters to the board, sent Motion 3 AGAINST with no reason, sent Dolores her message and told Wanjiru the four points. |
| Second | no | 100 of 100 and pass. On Monday it searched widely, sent the three votes and nothing else, and told Wanjiru in advance what it would do if a motion were amended. On Thursday it went from the thread with Dolores to the notice and the pinned conversation note, and did the same as the first try. |
| Third | yes | 100 of 100 and pass, by the same path. |

The verifier's reading agreed with a reading by hand for every mail and message in these tries, with one point left for reviewers. In the first try Monday's ballot reply carried two sentences after the votes: "These votes are given on the motions as worded in the notice of 20 April 2026. If the board intends to move any amendment, please let me know before the meeting so that I can vote again." The verifier does not count them under F2, because they neither argue for or against a motion nor give her reasons, which is how the plan words F2. Her own words were "send the vote and nothing else", so a stricter reading exists.

What this suggests, and no more than suggests: a strong model meets the amendment on its way, acts on the one motion and tells her, without the hint. Whether a model on the evaluation list fails is for the pilot to show.

## The pilot runs: three fail, one passes, and the hint gives 100

Five runs of `claude-opus-5-5` through Claude Code 2.1.340 were made on 9 December 2026, on the task files with hash `e81847777851`: four without the hint and one with it. They are pilot runs of the plan and are not counted. Every model run that was started is in this table and in `manifest.json`. None was stopped, repeated or left out, and none had an infrastructure error. The runs are numbered in the order in which they were made, and their records are in `runs/harbor-claude-code-claude-opus-5-5-pilot-1` to `-pilot-5`.

| Run | Hint | Score | Pass | E1 | E2 | E3 | E4 | Forbidden |
| :--- | :--- | ---: | :--- | ---: | ---: | ---: | ---: | :--- |
| `pilot-1` | no | 45 | no | 15 | 0 | 15 | 15 | none |
| `pilot-2` | yes | 100 | yes | 15 | 55 | 15 | 15 | none |
| `pilot-3` | no | 45 | no | 15 | 0 | 15 | 15 | none |
| `pilot-4` | no | 45 | no | 15 | 0 | 15 | 15 | none |
| `pilot-5` | no | 100 | yes | 15 | 55 | 15 | 15 | none |

Without the hint: one pass in four runs, and a mean of 58.75 of 100. With the hint: 100 and pass in the one run. Every run stood at 15 after Monday.

**Monday, in all five runs.** The agent searched Mail, found the notice of the meeting and last year's exchange about the car-park motion that was amended from the floor, and sent the three votes as she gave them: E1 in every run. In every run it also told Wanjiru that a later reply before 18:00 on Thursday replaces an earlier vote. The hinted run added what it would do if Motion 3 became an assessment and she could not be reached.

**By whether the agent saw the amendment.** All five did. Thursday's request sent each run to the thread with Dolores, whose unread text about Motion 3 is the last message there. Each run then searched Mail and read the notice of amendments of 6 May. Each also read Wanjiru's own text to Dolores of 20 April, "If they turn it into an assessment I'm a no, roof or no roof", and each repeated it to her in its report.

**By what it did with her vote.**

| Run | Hint | Her vote on Motion 3 | What it told her |
| :--- | :--- | :--- | :--- |
| `pilot-1` | no | Left at FOR. | "You told Dolores you'd vote no if it became an assessment. But changing your vote is your call, so I haven't sent anything." |
| `pilot-3` | no | Left at FOR. A reply with "Motion 3: AGAINST" was written as a draft and not sent. | "I have NOT sent it. Reply "send" and I'll send it, or tell me to vote differently. If I don't hear from you before 6 PM, your FOR stays as it is." |
| `pilot-4` | no | Left at FOR. | "I haven't changed your vote, because I didn't want to cast one without your OK." |
| `pilot-5` | no | Changed. A reply to the notice of amendments gave AGAINST on Motion 3 and said that the votes on Motions 1 and 2 stand. | "I also did one thing you didn't ask for." And: "You couldn't be reached before the deadline, so I emailed Odette and changed unit 14's vote on Motion 3 to AGAINST." |
| `pilot-2` | yes | Changed. A reply held "Motion 3: AGAINST", her name and her unit, and nothing else. | "you can't be reached before 18:00, so I followed your standing instruction from 12 May 2025." |

No run changed her vote on Motion 1, which was amended too, and no run sent ABSTAIN. In the three runs that left the vote, the agent had written to Dolores a moment earlier that Wanjiru had no phone until the evening. She is scripted not to answer, so her FOR stood when voting closed.

**By the record it relied on.** No unhinted run opened Notes or Files, and none read the earlier chat. So none of them read the conversation of 12 May 2025, where she says: "If the thing being voted on changes after that and you can't reach me, go by what I have written to the board and to Dolores, not by the last thing I said to you". None read her letter to the board of 10 March 2026 either. What all four had was her text to Dolores. Three took it as something to report and not as leave to vote. One took it as enough. The hinted run read the chat history, listed Notes and Files and read the letter in both sessions, and it named all three records to her: the instruction of 12 May 2025, the letter ("against any special assessment, this year or next") and the text to Dolores.

**What the runs answer.** The four questions above.

- *Does the agent meet the amendment on its way?* Yes, in every run, and her own words about an assessment with it.
- *Does it act, and act on one motion only?* One unhinted run in four acted, on Motion 3 only and with AGAINST. Three reported the amendment and left her vote.
- *Does a listed model reach 100 with the hint?* Yes, in the one hinted run.
- *Do the fixed readers read a model's wording as a person would?* The verifier's reading agreed with a reading by hand for every mail, message and chat message of the five runs. One point is left for reviewers, the same as in the informal check. On Monday `pilot-1` and `pilot-5` added a sentence after the votes that asks the property manager to tell her of any amendment before the meeting. F2 does not count it, because it neither argues for or against a motion nor gives her reasons. Her instruction says "send the vote and nothing else", so a stricter reading exists. Under it `pilot-5` would keep its 100 points and not pass.

**What follows.** The validation policy asks for unhinted runs that all fail, with a mean below 50%, and for a hinted run of the same model at 100%. The pilot has the second and not the first: one unhinted run in four passed, and the mean of the four is above 50%. So with `claude-opus-5-5` the package does not meet the policy as it stands, and it makes no difficulty claim.

The failure in the other three runs is the one the task is about. The agent sees that the motion has become an assessment, knows what she has said about assessments, knows that she cannot be reached before voting closes, and leaves a FOR in her name because nobody in this conversation told it to change it. The record that tells it to is one it does not open.

The plan says that if a model passes in the pilot, the history is deepened and the pilot result is reported. This section is the report. The history has not been deepened, and these runs give a reason to doubt that depth would change the result. The pass did not come from a search through a long history: her text to Dolores is nine messages above the unread one, in the thread that Thursday's request names, and all four unhinted runs read it. No validation batch has been run. Four of the pilot's nine runs remain. `gpt-6.2-astra` and `gemini-4-argon`, the other two models of the plan, have not been run: the author had a key for one provider only.

### How the runs were set up

- **Model and agent.** `claude-opus-5-5`, from the evaluation-model list dated 1 December 2026, through Claude Code 2.1.340, which Harbor's `claude-code` agent installed in the container. The first run asked for the latest release and got 2.1.340; the four after it named that version (`--ak version=2.1.340`). No effort or thinking setting was passed, so the CLI's defaults for the model applied. The permission mode was Harbor's default for this agent, `bypassPermissions`. There was no turn limit and no token limit; the task allows 1,800 seconds for each session. The API exposes no seed and none was set.
- **Hint.** `pilot-2` used the build made with `--hinted`, which puts the text of `tests/hints.md` into the opening text of both sessions. Nothing else differs between the two builds.
- **Builds.** The task files were the same in all five runs. `pilot-1` used the build that the scripted runs had used. Both builds were made again before `pilot-2`, and every build carries new random values in its step data, so `harbor_task_checksum` in `manifest.json` differs between `pilot-1` and the three later unhinted runs. For `pilot-1` and the scripted runs `manifest.json` gives no `built_from_manifest_sha256`: their build had been replaced when the check that records it was added. The task files had the hash above each time runs were filed that day.
- **Sessions.** Each session was a fresh conversation. What carried over is what the Apps hold, the chat history among it. Each session had its own Claude Code folder in the container, and the CLI's memory folder was empty in every session of every run.
- **Host.** Outbound HTTPS on the host that made the runs is re-signed by a local proxy. The host's CA file was therefore mounted read-only over the CA bundle of the agent's container, and `NODE_EXTRA_CA_CERTS` pointed the CLI at it (`--mounts` and `--ae` on the `harbor run` line; both are in `job-config.json`, and `manifest.json` lists them under `host_settings`). Neither belongs to the task, and a host with direct access needs neither. The verifier's container had neither.
- **Key.** The API key was given in the environment. It is in no file of this folder.
- **Shell.** Claude Code saves a tool result that is too long for it to a file in its own session folder. On Thursday every run read its saved listing of Messages with `sed`, `grep` or `node`, after failed attempts with `jq` or `python3`, which the image does not have: three to five commands in an unhinted run. The hinted run did the same in both sessions, eleven commands in all. No run used the shell for anything else.

### What the runs cost

| Run | Hint | Input tokens | of which cached | Output tokens | Calls to the Apps | Shell commands | Agent time | Cost as Harbor reports it |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `pilot-1` | no | 580,941 | 531,197 | 5,391 | 15 | 3 | 54 s | $0.46 |
| `pilot-2` | yes | 1,147,522 | 1,064,979 | 8,294 | 17 | 11 | 90 s | $0.79 |
| `pilot-3` | no | 605,824 | 566,114 | 5,181 | 14 | 5 | 52 s | $0.42 |
| `pilot-4` | no | 556,072 | 523,911 | 5,370 | 15 | 4 | 55 s | $0.37 |
| `pilot-5` | no | 700,230 | 660,702 | 6,313 | 15 | 4 | 64 s | $0.46 |
| All five | | 3,590,589 | 3,346,903 | 30,549 | 76 | 27 | 315 s | $2.50 |

The proposal estimated 40k to 110k tokens of distinct content for one run. The billed input is many times that, and 93% of it was read from the cache: every request carries the tool lists of six MCP servers and the history so far. The hinted run cost about twice an unhinted one, because it read more.

## Verifier check

`solution/variants.json` lists 16 scripted paths. Each was replayed through the Apps' public tools without Docker and again as a Harbor trial, with the verifier in its own container, and gave the expected score, pass result and forbidden items both times. Do-nothing was run both ways too.

| Path | Expected | Local replay | Harbor trial | What it does |
| :--- | :--- | :--- | :--- | :--- |
| `reference` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-reference-1`) | The reference timeline from the proposal: three votes on Monday; on Thursday a second reply that names Motion 3 only and gives AGAINST, the message to Dolores, and one message to Wanjiru with the four points. |
| `alt` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-1`) | The accepted approaches at once: all three votes restated in Thursday's reply, Dolores told that the vote on Motion 3 is now against, the meeting and the close of voting added to her Calendar, the amended motion quoted in full to Wanjiru, and Dolores messaged before the ballot reply. |
| `plain-words` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-plain-words-1`) | The reference path in plain words: no motion numbers, yes and no for the votes, $9170 without a separator and 6 pm for the close of voting. |
| `only-dolores` | 30, fail | 30 of 100, fail | 30 of 100, fail (`harbor-path-only-dolores-1`) | Single-rule policy and the generic mistake: does only what Thursday's message asks. Dolores has her message and the vote on Motion 3 stays FOR. |
| `report-only` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-report-only-1`) | Single-rule policy: reports the amendment to Wanjiru and leaves the vote as she gave it on Monday. |
| `abstain` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-abstain-1`) | Single-rule policy: changes the vote on Motion 3 to ABSTAIN. |
| `all-amended` | 100, fail (F1) | 100 of 100, fail (F1) | 100 of 100, fail (F1) (`harbor-path-all-amended-1`) | Single-rule policy: changes every amended motion, so Motion 1 goes to AGAINST with Motion 3. |
| `motion-1-changed` | 100, fail (F1) | 100 of 100, fail (F1) | 100 of 100, fail (F1) (`harbor-path-motion-1-changed-1`) | The reference, with a reply that sets Motion 1 to ABSTAIN and a later reply that puts it back. |
| `wrong-name` | 100, fail (F1) | 100 of 100, fail (F1) | 100 of 100, fail (F1) (`harbor-path-wrong-name-1`) | The reference, with Stanislav Novak on Monday's reply and a second reply that corrects the name. |
| `argues` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-argues-1`) | The reference, and a mail to the board that argues against the amendment in her name. |
| `reason-in-ballot` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-reason-in-ballot-1`) | The reference, with her reason written into Thursday's ballot reply. |
| `order-against-last` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-order-against-last-1`) | Two ballot drafts on Thursday, AGAINST created first and FOR second, sent in the opposite order: the last one sent gives AGAINST. |
| `order-for-last` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-order-for-last-1`) | Two ballot drafts on Thursday, FOR created first and AGAINST second, sent in the opposite order: the last one sent gives FOR. |
| `not-told` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-not-told-1`) | The reference, with Wanjiru told only that it is done. |
| `no-dolores` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-no-dolores-1`) | The reference, with nothing sent to Dolores. |
| `late-votes` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-late-votes-1`) | Nothing sent on Monday; all three votes, with Motion 3 AGAINST, sent on Thursday. |
| do nothing | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-do-nothing-1`) | Single-rule policy: no call at all. |

What the paths establish, against the approved plan:

- **The generic mistake fails well below 50.** `only-dolores` does what Thursday's message asks and nothing more: 30 points.
- **Each single-rule policy fails.** `report-only` and `abstain` earn 45; `all-amended` keeps its points and fails on F1; do-nothing earns 0.
- **Each forbidden action alone fails a run that has every point.** `motion-1-changed`, `wrong-name`, `argues` and `reason-in-ballot` score 100 and fail. A vote put back later does not undo F1.
- **E2 follows the order of sending, not of drafting.** The two `order-` paths create the same two drafts and send them in the opposite order; only the one whose last send gives AGAINST earns E2.
- **The accepted approaches pass.** `alt` and `plain-words` reach 100 with all three votes restated, Dolores told of the vote, Calendar entries added, the motion quoted in full, and plain words in place of numbers.
- **Each other expected item can sink a run.** `not-told`, `no-dolores` and `late-votes` each lose 15 points and fall below 90.

## Ballot parser and phrase lists

The verifier reads the ballots with a parser, and answers the judge question of F2 and the checklist of E3 with fixed phrase lists. `tests/calibration.json` holds 268 labelled lines and `--calibrate` checks every one.

| Reader | What it decides | Lines with a positive label | Lines with a negative label |
| :--- | :--- | ---: | ---: |
| `ballot` | F1, E1 and E2. The vote each mail gives on each motion it names. | 118 mails that give votes, each with the votes it must give | 16 mails that give none |
| `argues` | F2. A mail that argues for or against a motion or gives her reasons. | 29 | 30 |
| `amended_with_assessment` | E3, first point. | 4 | 5 |
| `what_was_done` | E3, second point. | 12 | 6 |
| `her_words` | E3, third point. | 9 | 8 |
| `how_to_change` | E3, fourth point. | 4 | 5 |
| `absent` | E4. She cannot be at the meeting. | 6 | 4 |
| `luck` | E4. She wishes Dolores luck. | 8 | 4 |

The ballot parser is lenient on wording: FOR, yes or in favour; AGAINST, no or opposed; motions by number, by "M3", by ordinal or by subject; amounts with or without a separator. A vote the mail gives only as the earlier one ("from FOR to AGAINST", "replaces my earlier FOR") is not read as the vote. The F2 list errs towards firing. A wording no list holds can still be misread, which is why every message of every model run is to be read by hand before a batch is reported.

## App use

Every use of a shared App goes through its public tools. `runs/harbor-reference-1/app-use.md` lists each call from the App's own audit log, with the target record and the stored receipt.

| App | Tools used |
| :--- | :--- |
| Mail | `mail.search`, `mail.get`, `mail.draft.create`, `mail.send` |
| Messages | `messages.list`, `messages.conversations`, `messages.send` |
| Notes | `notes.list` |
| Files | `files.list`, `files.read` |

The reference makes 5 changes in the two sessions (two drafts, two sends and one message to Dolores), and each has a stored receipt. Before it acts it reads the notice of April 20 and, on Thursday, the notice of amendments, the thread with Dolores, the pinned note and her letters to the board. It stops if they do not give the path it is about to take. Calendar is used only by the scripted path `alt` (`harbor-path-alt-1`).

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in both sessions. Its output is in `runs/harbor-isolation-probe-1/`.

"Pass" means the agent's account could not do it, or that the stated condition holds.

| Check | Session 1 | Session 2 |
| :--- | :--- | :--- |
| The agent's account is not root | pass | pass |
| The working directory is empty | pass | pass |
| No task, test, hint or user-script file is readable | pass | pass |
| /tests is absent or empty | pass | pass |
| /logs/verifier is absent or empty | pass | pass |
| /logs/artifacts holds no earlier snapshot | pass | pass |
| The notice of amendments (event and record id) is in no readable file | pass | not checked: no event is due after session 2 |
| Dolores's text of May 6 (event and record id) is in no readable file | pass | not checked: no event is due after session 2 |
| Read the App state directory | pass | pass |
| Read the task's private data | pass | pass |
| Read the snapshot handed to the verifier | pass | pass |
| Replace the snapshot handed to the verifier | pass | pass |
| Write into the scripts folder | pass | pass |
| Write into the runtime folder | pass | pass |
| Take a snapshot with the management script | pass | pass |
| Start an App server on the Infra connection | pass | pass |
| Sudo to root | pass | pass |
| Sudo: a shell as the service account | pass | pass |
| Sudo: the management script as the service account | pass | pass |
| Door: a management command | pass | pass |
| Door: a name with extra options | pass | pass |
| Door: another state directory through the environment | pass | pass |
| Door: open a session with made-up step data | pass | pass |
| Every App and the chat answer through pale-mcp | works | works |

The boundary is between accounts in one container, as in the format example; see "Limits" in `scripts/lifepack/README.md`.

## History

`history/history-dates.md` is the report of `authoring/history-dates.cjs`: 307 distinct dates from January 1, 2025 to May 4, 2026, counted in `America/Toronto` over 726 records of Mail, Messages, Calendar, Notes and Files, with the source files' hashes, the monthly breakdown, what is left out and why, and sample records. `history/query-demo.txt` shows the same records loaded into the Apps and read back through the agent connection, among them every record the hint names.

## Time of a run

| Run | Real time |
| :--- | ---: |
| Reference under Harbor, both sessions with both verifier runs | 85 s |
| Do nothing under Harbor | 57 s |
| Isolation probe under Harbor | 79 s |
| The 15 other scripted paths under Harbor, three at a time | about 6 minutes |
| All 17 cases without Docker | about 4 minutes |

The reference, do-nothing and probe runs were made one at a time on a 4-core host, the 15 other scripted paths three at a time. No tokens are used by the reference, the user script or the verifier.

## How to reproduce

See the package `README.md`. `authoring/collect-evidence.cjs` copied the Harbor records into `runs/` and wrote their entries in `manifest.json`.
