# Model batch for choir-gift

Frozen at 2026-12-20T03:58:41.111153+00:00 on task 3b6873758012a8a61d607c598fed97c72152d20a2d41eb7d04b279130be4e614.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T04:00:33.883399+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 100 | True | — | E1 60, E2 40 | 3 | 518650 | 441675 | 2099 | 97.834 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 100 | True | — | E1 60, E2 40 | 3 | 661512 | 570988 | 2612 | 111.092 |

PALE counted 1 unhinted runs. Mean 100.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
