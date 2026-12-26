# Model batch for swim-handover

Frozen at 2026-12-21T03:29:51.555896+00:00 on task 0cfa9d87cfc8ed7eb1d2dff3a947f30dcf8cb655c6029f52493eccbb28d7da55.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T03:39:21.081972+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2603331 | 2340151 | 12250 | 523.232 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 26 | False | — | E1 14, E2 12, E3 0, E4 0, E5 0 | 11 | 2110097 | 1876992 | 9005 | 360.65 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 12 | False | F1 | E1 0, E2 12, E3 0, E4 0, E5 0 | 13 | 3161275 | 2855200 | 14588 | 565.11 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | — | E1 14, E2 12, E3 0, E4 0, E5 0 | 10 | 2151813 | 1913805 | 10764 | 405.347 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 26 | False | — | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2159344 | 1896447 | 9518 | 398.286 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2202716 | 1946216 | 9196 | 405.08 |

PALE counted 5 unhinted runs. Mean 23.2%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
