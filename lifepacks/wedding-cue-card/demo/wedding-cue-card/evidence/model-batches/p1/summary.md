# Model batch for wedding-cue-card

Frozen at 2026-12-20T03:52:17.555546+00:00 on task ed6680c6ad5e3514d62de41f76254ca5ab8ceb3b3c18a1452c6dd15b26ed630d.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T03:53:38.390003+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 472061 | 393677 | 895 | 65.585 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 537565 | 467212 | 1400 | 79.12 |

PALE counted 1 unhinted runs. Mean 100.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
