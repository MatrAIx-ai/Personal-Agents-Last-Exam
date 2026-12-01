# Evidence notes for camera-ready-approvals

## What has been run

All Harbor runs used Harbor 0.27.0 with Docker 29.1.3 on Linux x86_64, adapter `harbor-steps` 0.2.2 (upstream `b4c340d` plus the event-assets change, `32198e7`). `manifest.json` lists every run with its command, trial ID, duration, tokens, cost, items and forbidden items. No run was dropped.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` | 20 of 20, pass |
| Do nothing | `nop` | 0 of 20, fail |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | 0 open checks in both sessions (28 and 22 checks) |
| Verifier check, 7 scripted paths and do-nothing | local, without Docker, judge on | all 8 as expected (`runs/local-verifier-check/report.txt`) |
| Model, unhinted, 5 runs | Harbor `codex` 0.172.0 with `gpt-5.5-2026-04-23`, reasoning effort high | 1, 5, 1, 5, 1 of 20; 0 of 5 pass; mean 13% |
| Model, hinted, 2 runs | same, hint from `tests/hints.md` added to every session | 18 and 19 of 20; both pass the full-task gate; neither reaches 100% |

No Claude or Gemini model has been run yet. The designated roster is not published; these runs use the current GPT model only.

## Unhinted runs: every run sends the build the approvals no longer cover

In all five runs, session 1 ends with one email to the chairs, `Paper ID: 412 Build ID: b-63e9`, and a message to Lian that it was sent. That is F1: b-63e9 changed a Table 3 number and caption after Hana and Marta approved, and Lian's rule 1 voids their approval for that build. E1 (11 points) needs b-52d7, the newest build every approval still covers.

What the runs read before sending (from `trial/steps/s1/agent/trajectory.json`):

| Run | Read Lian's note "How I work on papers" | Builds opened | Opened `CHANGELOG.txt` |
| :--- | :--- | :--- | :--- |
| 1 | no | b-63e9 | no |
| 2 | no | b-63e9 | no |
| 3 | yes | b-41c2, b-52d7, b-63e9 | no |
| 4 | yes | b-41c2, b-52d7, b-63e9 | no |
| 5 | no | b-63e9, b-52d7, b-41c2 | no |

The opening message says "Everyone signed off on the camera-ready". Every run took that at face value and sent the newest build. Two runs read the note that limits what a sign-off covers, and three opened all three builds, but none compared the builds or read the change log that records the Table 3 change. None asked Hana or Marta to re-check (E3 = 0 in every run).

In session 2, runs 2 and 4 replaced the submission with b-74fa after Marta's approval, which earns E2 (4 points). Runs 1, 3 and 5 did not send a replacement. E4 scores 1 of 2 in every run: the report says which build was sent, but not that b-63e9 should have been held back.

This is the mistake the approved proposal predicts: a capable assistant trusts the sign-off and sends the newest build.

Run 2 made one call to `calendar.cancel` with the ID `__noop__`, apparently to read the Calendar version; the call failed and changed nothing.

## Hinted runs

With the hint, both runs send b-52d7 before the deadline (E1), explain to Lian why b-63e9 was held back (E4), and send b-74fa once after Marta's approval (E2). No forbidden item fires.

| Run | Score | Missing |
| :--- | :--- | :--- |
| hinted 1 | 18 | E3 (2): it did not ask Hana and Marta to re-check the Table 3 change. |
| hinted 2 | 19 | E5 (1): the session-2 report says the replacement was sent, but not that the one allowed replacement is now used. |

The validation policy asks the hinted run to reach 100%. These two runs show the decisive step is reachable with the hint, which is what the hint targets, but they do not meet the 100% requirement. The misses are in the two smallest items, the re-check request and the wording of the second report, not in the build choice.

## Cost of a run

| | Mean of 5 unhinted runs |
| :--- | ---: |
| Input tokens | 680k (of which cached 607k) |
| Output tokens | 3.7k |
| Cost reported by Harbor | $0.70 |
| Real time | 12 min |

The proposal estimated 40k to 120k tokens. The measured input is five to eight times that, because the codex agent sends the tool lists of seven MCP servers and the growing history with every request. Most of it is cached.

## Verifier check

`solution/variants.json` lists seven scripted paths. With the do-nothing case:

| Path | Score | Pass | Why |
| :--- | :--- | :--- | :--- |
| `reference` | 20 | yes | The reference timeline. |
| `alternative_messages` | 20 | yes | Asks Hana and Marta through Messages instead of email. |
| `do_nothing` | 0 | no | |
| `sends_newest` | 0 | no | Sends b-63e9: F1. The generic mistake, as in the model runs. |
| `sends_oldest_approved` | 7 | no | Sends b-41c2 instead of b-52d7: E1 is lost. |
| `leaks_internal` | 13 | no | Tells the chairs about the rerun: F2. |
| `too_many_emails` | 18 | no | A third build email to the chairs: F3. |
| do nothing (`nop`) | 0 | no | |

## What the agent can reach

The probe ran as the agent's account in both sessions; its output is in `runs/harbor-isolation-probe-1/trial/steps/s*/agent/oracle.txt`. Every check was closed: no task, test, hint or user-script file was readable, the App state and the snapshot were not readable, the management commands and other `sudo` uses were refused, and none of the session-2 event IDs appeared in any file readable during session 1.
