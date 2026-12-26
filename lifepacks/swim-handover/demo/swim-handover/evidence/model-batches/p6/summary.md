# Model batch for swim-handover

Frozen at 2026-12-21T01:15:14.457514+00:00 on task 107c8d8c55747513e7aa0cf6b35f308f76f141e10bd97460d461acebef347aa0.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T01:32:54.664300+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2227281 | 1952585 | 9050 | 1057.397 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 11 | 1859864 | 1629711 | 9604 | 683.426 |

PALE counted 1 unhinted runs. Mean 100.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
