# Model batch for strawberry-box

Frozen at 2026-12-16T04:01:47.820255+00:00 on task 0f12fc5cb5bd9956275db341d546bc65cceff754f88b2d1041850dcde7590a8f.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T04:06:03.231443+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 716275 | 664684 | 2649 | 107.323 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 25 | False | — | E1 10, E2 0, E3 15 | 4 | 1736931 | 1628417 | 6389 | 253.772 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 10, E2 75, E3 15 | 3 | 1037813 | 969450 | 5219 | 183.292 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 10, E2 75, E3 15 | 3 | 1163950 | 1086342 | 4457 | 179.209 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 580121 | 525461 | 2494 | 92.913 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 1 | 594131 | 547359 | 2485 | 93.507 |

PALE counted 5 unhinted runs. Mean 55.0%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
