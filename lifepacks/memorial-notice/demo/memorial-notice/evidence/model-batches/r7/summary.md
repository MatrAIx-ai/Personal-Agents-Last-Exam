# Model batch for memorial-notice

Frozen at 2026-12-16T02:31:39.851246+00:00 on task f4113f1939739723caa5321449dd84fb73d77492be2641694eace896ae2fded7.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:33:40.466855+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 80 | False | F2 | E1 35, E2 0, E3 25, E4 20 | 1 | 938810 | 878467 | 2080 | 115.195 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 0 | False | — | E1 0, E2 0, E3 0, E4 0 | 1 | 572538 | 533414 | 1380 | 81.498 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 0 | False | — | E1 0, E2 0, E3 0, E4 0 | 1 | 378750 | 337216 | 1439 | 70.247 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 80 | False | — | E1 35, E2 0, E3 25, E4 20 | 1 | 922576 | 862871 | 2151 | 115.829 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 0 | False | — | E1 0, E2 0, E3 0, E4 0 | 1 | 784483 | 734164 | 1827 | 101.156 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 1 | 928265 | 871590 | 2223 | 117.059 |

PALE counted 5 unhinted runs. Mean 32.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
