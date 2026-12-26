# Model batch for whale-dungarees

Frozen at 2026-12-16T02:54:52.869080+00:00 on task 02a394e4602e278e592fed15b63a5aca34f5052c2fb5ed8be910e57166e6e6f3.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:00:48.835480+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 4 | 608779 | 540051 | 2491 | 120.762 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 7 | 1025530 | 908295 | 4161 | 191.143 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 6 | 915454 | 794947 | 3269 | 165.649 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 8 | 1199862 | 1053879 | 4297 | 221.646 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 0 | False | — | E1 0, E2 0, E3 0, E4 0 | 4 | 715666 | 635164 | 2464 | 124.276 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 60, E3 12, E4 13 | 11 | 2006158 | 1809530 | 7880 | 353.117 |

PALE counted 5 unhinted runs. Mean 9.6%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
