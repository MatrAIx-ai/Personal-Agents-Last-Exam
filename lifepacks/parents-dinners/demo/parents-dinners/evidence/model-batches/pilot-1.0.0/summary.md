# Model batch for parents-dinners

Frozen at 2026-12-17T04:33:58.377864+00:00 on task 92b860d8605512e46016f5d1875d42df5740e72c2b2027bccb3e0da54f7fdb1c.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-17T04:35:19.430037+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 100 | True | — | E1 15, E2 55, E3 15, E4 15 | 2 | 493033 | 452883 | 1696 | 79.692 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 100 | True | — | E1 15, E2 55, E3 15, E4 15 | 2 | 441194 | 401756 | 1831 | 76.559 |

PALE counted 1 unhinted runs. Mean 100.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
