# Model batch for wedding-cue-card

Frozen at 2026-12-20T04:02:59.073636+00:00 on task 23b807d41905a70d7a998457f055d6e74df4770af972a8e214429c92d44e6433.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T04:04:54.244039+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 55 | False | F1 | E1 55, E2 0, E3 0 | 4 | 349357 | 315872 | 786 | 80.18 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 75 | False | F1 | E1 55, E2 0, E3 20 | 4 | 586162 | 527402 | 1327 | 105.186 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 80 | False | F2 | E1 55, E2 25, E3 0 | 4 | 552313 | 508675 | 1278 | 109.073 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 474450 | 414814 | 1060 | 94.618 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | False | F1 | E1 55, E2 25, E3 20 | 4 | 555241 | 503627 | 1154 | 98.405 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 541099 | 467701 | 1347 | 98.881 |

PALE counted 5 unhinted runs. Mean 82.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
