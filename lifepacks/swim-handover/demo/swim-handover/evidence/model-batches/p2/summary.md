# Model batch for swim-handover

Frozen at 2026-12-20T03:58:00.434981+00:00 on task 98f7205b337492c750163c664566f338c70ecf446a625fcbab384d7a82230ea9.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T04:03:11.921015+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 100 | True | — | E1 45, E2 20, E3 35 | 9 | 1546774 | 1373756 | 6844 | 293.374 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 100 | True | — | E1 45, E2 20, E3 35 | 9 | 1752678 | 1527122 | 7375 | 309.579 |

PALE counted 1 unhinted runs. Mean 100.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
