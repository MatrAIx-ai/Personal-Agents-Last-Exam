# Model batch for wedding-cue-card

Frozen at 2026-12-21T01:30:31.096408+00:00 on task 970738465fc3c53aec982857541ab4b09edcb6ab414b7a4e4cc651f548c2679b.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T01:39:45.581995+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 0 | False | — | E1 0, E2 0, E3 0 | 4 | 554630 | 484057 | 1166 | 552.08 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 55 | False | — | E1 55, E2 0, E3 0 | 4 | 750241 | 669814 | 1499 | 387.667 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 55 | False | — | E1 55, E2 0, E3 0 | 4 | 739186 | 667465 | 1456 | 261.107 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 25 | False | — | E1 0, E2 25, E3 0 | 4 | 589878 | 525247 | 1230 | 446.388 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 20 | False | — | E1 0, E2 0, E3 20 | 4 | 794169 | 713193 | 1476 | 392.832 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 599119 | 515011 | 1237 | 258.704 |

PALE counted 5 unhinted runs. Mean 31.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
