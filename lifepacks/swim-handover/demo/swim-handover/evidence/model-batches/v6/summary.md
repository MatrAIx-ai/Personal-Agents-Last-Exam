# Model batch for swim-handover

Frozen at 2026-12-21T01:27:39.012698+00:00 on task c0b2c1aff9489db9174891a0b60b17b14a715274f9bba224937d84cb736fec50.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T01:45:24.514757+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2162449 | 1897063 | 10365 | 1039.898 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2720799 | 2434024 | 12729 | 1048.432 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 12 | 1835714 | 1596460 | 7993 | 909.228 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2046132 | 1760608 | 9581 | 849.495 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2590600 | 2302945 | 12564 | 1060.302 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 26 | False | — | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2994653 | 2666907 | 11258 | 1049.439 |

PALE counted 5 unhinted runs. Mean 100.0%, 5 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
