# Model batch for choir-gift

Frozen at 2026-12-20T04:12:40.073045+00:00 on task ffe225be018421f62d3166b8b9f3b9f596e8ad56141224df24d619dfccfc1e51.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T04:15:07.849250+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 100 | True | — | E1 60, E2 40 | 3 | 568981 | 493744 | 1972 | 95.113 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 100 | True | — | E1 60, E2 40 | 3 | 833187 | 747935 | 3537 | 145.637 |

PALE counted 1 unhinted runs. Mean 100.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
