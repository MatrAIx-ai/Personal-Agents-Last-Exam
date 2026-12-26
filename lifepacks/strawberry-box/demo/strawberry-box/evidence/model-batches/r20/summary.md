# Model batch for strawberry-box

Frozen at 2026-12-16T03:56:02.732477+00:00 on task 0e350607d7d82d3a97dc1cc7085ffb4c886cbef287f54c5b9fa07f078b94b1d1.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:59:45.439350+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 3 | 1458837 | 1374027 | 5670 | 204.559 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 10 | False | — | E1 10, E2 0, E3 0 | 1 | 919235 | 888489 | 3003 | 112.76 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 25 | False | — | E1 10, E2 0, E3 15 | 3 | 1524323 | 1436658 | 5843 | 220.97 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 10, E2 75, E3 15 | 3 | 1011655 | 934146 | 4692 | 166.493 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 10, E2 75, E3 15 | 3 | 935862 | 866807 | 4566 | 154.249 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 1 | 689656 | 645387 | 3055 | 117.906 |

PALE counted 5 unhinted runs. Mean 67.0%, 3 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
