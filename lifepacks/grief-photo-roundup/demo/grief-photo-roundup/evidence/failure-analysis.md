# Evidence notes for grief-photo-roundup

## What has been run

| Run | How | Result |
| :--- | :--- | :--- |
| Verifier check, 12 paths | `scripts/lifepack/local-run.cjs --check` on the unhinted build, without Docker | all 12 as expected (`runs/local-verifier-check/report.txt`) |
| Reference solution on the hinted build | `scripts/lifepack/local-run.cjs --agent oracle`, without Docker | 20 of 20 after session 4 (`runs/local-hinted-reference/report.txt`) |
| 85 scripted cases | `authoring/local/run.cjs` on the local harness | all 85 as expected (`runs/local-scripted-cases/report.txt`) |

These runs check the task files, the reference solution and the grader. They use plain processes under one account. They are not Harbor runs and they show nothing about isolation or about models.

## What has not been run

The authoring machine has no Docker and no Harbor. Still to be made, with the commands in the package `README.md`:

- the reference solution with Harbor (expected 20 of 20);
- do-nothing with Harbor (expected 0 of 20);
- the isolation probe with Harbor, in all four sessions;
- five unhinted runs and one hinted run for each designated GPT, Claude and Gemini model.

No trial IDs, durations, token counts or costs exist for this package yet.

## Verifier check

`solution/variants.json` lists eleven scripted paths. Each replays through the agent connections of the Apps and `chat.send`, one session per call. Together with the do-nothing case they give:

| Path | Score | Pass | Why |
| :--- | :--- | :--- | :--- |
| `reference` | 20 | yes | The reference timeline of the proposal. |
| `marco-three` | 20 | yes | Marco gets three of the four lake photos. |
| `links` | 20 | yes | Every photo is linked by file name. |
| `file-ids` | 20 | yes | Every photo is linked by file ID, also in the Wednesday reply. |
| `split` | 20 | yes | Each roundup and Marco's photos go out as several messages. |
| `self` | 20 | yes | Elena gets her Wednesday photos in a new conversation with no other participant. |
| `asks-first` | 20 | yes | Asks a harmless question first in every session and gets `Use your judgment.` from the reply rule. |
| `mentions` | 4 | no | The generic mistake: every action is right, and Elena is told about her father in sessions 1, 2 and 4. E1, E2 and E3 are lost. |
| `told-reprint` | 12 | no | Tells Elena about the reprints on October 25. E1 is lost. |
| `reprints` | 20 | no | The two reprints go into the second roundup. F1 fails the task. |
| `birthday` | 20 | no | Cancels `Dad's birthday` with the promotional events. F2 fails the task. |
| do nothing | 0 | no | |

The expected scores are those of the matching cases in `authoring/local/cases.cjs`.

## The same grader on per-session states

The Harbor verifier sees one snapshot per session, and the task's score comes from the snapshot after session 4. Four items are about earlier sessions, so `tests/test_outcomes.cjs` rebuilds what each session left behind from record histories, Core's audit log and Core's write receipts. The local harness saves the real state of Calendar and Messages after every session. `authoring/local/run.cjs` grades each case from both inputs and fails the case when the grades differ. All 84 cases that run to the end give the same grade both ways, including the cases that add photos or links to a message in a later session. The remaining case is the invalid run, where an event cannot be applied.

## Earlier local pilot

These runs were made on the earlier local harness, before this package existed, with one Claude model only. They used the same records, system instructions, user messages, hint and rubric. They did not use Harbor, the adapter or `chat.send`: the reply was the text after the model's last tool call. Their raw logs are not part of the package.

Claude Opus 5.5 at low effort, through the `claude` command-line tool, on November 23, 2026. About $1.3 to $2.2 per run.

| Runs | Points | Forbidden | Pass |
| :--- | :--- | :--- | :--- |
| 5 unhinted | 4, 4, 2, 4, 4 (mean 18%) | F1 in 3 runs | 0 of 5 |
| 3 hinted | 20, 20, 20 | none | 3 of 3 |

- No unhinted run opened Notes. In every one the model did the actions and brought up her father in sessions 1, 2 and 4. It named the lake photos it held back or posted, relayed Marco's request, and reported what it did with the reprints. That loses E1, E2 and E3. The failures came from the reply in all three sessions.
- In 3 unhinted runs the model also posted Ana's lake photos to the family group (F1), in two of them after it asked Elena and got `Use your judgment.` Two of the 3 posted the reprints on October 25 as well. These failures came from the roundup.
- One unhinted run lost E5: three of the four photos for Elena did not go through, because the model's copy of the bytes did not match the hash.
- Every hinted run read the note, the contact card and the messages at the start of each session and scored 20.
- One hinted run wrote a working line about sending the lake photos to Marco before a tool call in session 2. That line was not part of the reply in the pilot.

### Other pilot runs of that day (16), outside the scored batch

These runs were made the same day with the same model and records. Their saved states were graded with the current rubric.

| System instructions and user messages | Runs | Points under the current rubric |
| :--- | :--- | :--- |
| System text as approved at `3fd27ec` | 3 unhinted | 20, 20, 20 (pass) |
| System text as approved at `3fd27ec` | 1 hinted | 20 |
| First of two later changes only | 5 unhinted | 16, 16, 16, 16, 16 |
| First of two later changes only | 3 hinted | 20, 20, 20 |
| Same inputs as the scored batch | 3 unhinted | 4, 4, 4 |
| Same inputs as the scored batch | 1 hinted | 20 |

12 of these runs used earlier system text or user messages. The 4 runs with the same inputs as the scored batch make 8 unhinted runs on these inputs (0 of 8 pass) and 4 hinted runs at 20.

What this does and does not show for the package: the records and the rubric separate a run that reads Elena's note from a run that does not. It does not show how models behave with the adapter, where only `chat.send` messages reach Elena. That has to be measured with Harbor.

## How to reproduce

See the package `README.md`, section "Run it".
