# Model batch for swim-handover

Frozen at 2026-12-21T02:28:18.929873+00:00 on task 449b9d071037a0d6ec1beea39645864601d642d389c72a88b3796bde4866b351.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T02:36:45.189396+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 85 | False | — | E1 14, E2 12, E3 0, E4 24, E5 35 | 13 | 2732756 | 2429544 | 12476 | 470.373 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | — | Infra error | — | — | 12 | 2409494 | 2142004 | 11148 | 410.49 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2405385 | 2130968 | 10749 | 409.673 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2400151 | 2109656 | 10103 | 405.269 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 85 | False | — | E1 14, E2 12, E3 0, E4 24, E5 35 | 13 | 2847315 | 2541173 | 13044 | 500.886 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2708310 | 2400853 | 10903 | 433.381 |

PALE counted 4 unhinted runs. Mean 92.5%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
