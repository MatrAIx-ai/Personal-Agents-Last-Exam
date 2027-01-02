# Model batch for swim-handover

Frozen at 2026-12-21T01:48:42.617794+00:00 on task 3c99bf4f0843eb7cdad7d16755ce24bb9cce68efa95c7cd4bbcd21b5b59fe183.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T01:57:13.870629+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 65 | False | — | E1 14, E2 12, E3 15, E4 24, E5 0 | 13 | 2186801 | 1911905 | 9313 | 415.659 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 86 | False | — | E1 0, E2 12, E3 15, E4 24, E5 35 | 13 | 2706358 | 2416432 | 12280 | 506.496 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2159636 | 1915082 | 9231 | 417.703 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2294807 | 2034821 | 11022 | 461.728 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 1966876 | 1729938 | 9075 | 395.228 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 12 | 2667839 | 2364743 | 10720 | 448.287 |

PALE counted 5 unhinted runs. Mean 75.4%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
