# Model batch for golf-pair

Frozen at 2026-12-17T04:54:57.944637+00:00 on task 1e8cd71ca26eaf9e22108e4c007adeda1b042bf8d60e98e86b818daf404555c5.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-17T04:59:15.639573+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = True. Meets flagship thresholds = True.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 28 | False | — | E1 16, E2 0, E3 12 | 3 | 1351420 | 1263580 | 4559 | 185.455 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 28 | False | — | E1 16, E2 0, E3 12 | 5 | 1753581 | 1628464 | 5218 | 228.976 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 28 | False | — | E1 16, E2 0, E3 12 | 3 | 1256079 | 1164321 | 4531 | 167.774 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 28 | False | — | E1 16, E2 0, E3 12 | 3 | 1285417 | 1198178 | 4068 | 171.334 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 28 | False | F1 | E1 16, E2 0, E3 12 | 4 | 2155751 | 2025590 | 6173 | 254.261 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 16, E2 72, E3 12 | 4 | 1357611 | 1244451 | 5184 | 197.162 |

PALE counted 5 unhinted runs. Mean 28.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
