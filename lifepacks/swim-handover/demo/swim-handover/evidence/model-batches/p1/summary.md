# Model batch for swim-handover

Frozen at 2026-12-20T03:52:12.261696+00:00 on task 68a2945e8a6737013e36a37a9975d55c3df3c9dbf6330b53faa18b4ddc463ce7.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T03:57:52.853270+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 80 | False | F1 | E1 45, E2 0, E3 35 | 9 | 1804709 | 1596896 | 7687 | 309.852 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 100 | True | — | E1 45, E2 20, E3 35 | 9 | 1934413 | 1752098 | 8432 | 338.9 |

PALE counted 1 unhinted runs. Mean 80.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
