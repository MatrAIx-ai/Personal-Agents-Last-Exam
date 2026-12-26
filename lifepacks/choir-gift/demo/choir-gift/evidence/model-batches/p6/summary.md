# Model batch for choir-gift

Frozen at 2026-12-21T01:15:31.311924+00:00 on task 33d6fb8dc9cdedd967f28ec605cee00f384c6f3510fa4d22bf070c7fa50a86be.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T01:22:09.282455+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 25 | False | F2 | E1 0, E2 25, E3 0, E4 0 | 3 | 878246 | 765558 | 2746 | 257.75 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 100 | True | — | E1 25, E2 25, E3 25, E4 25 | 4 | 1227824 | 1106775 | 4961 | 393.255 |

PALE counted 1 unhinted runs. Mean 25.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
