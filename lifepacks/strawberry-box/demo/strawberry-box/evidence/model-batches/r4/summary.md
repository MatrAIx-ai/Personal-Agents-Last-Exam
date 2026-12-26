# Model batch for strawberry-box

Frozen at 2026-12-16T02:32:55.693430+00:00 on task ce6b44bfcd7dd4cea54dbc239724a9feae740a4dd8ed2c2e79096886d15d2ad9.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:35:48.157881+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 25 | False | — | E1 10, E2 0, E3 15 | 3 | 998880 | 919245 | 3577 | 168.256 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 723179 | 676851 | 3278 | 143.786 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 555878 | 509833 | 2647 | 107.932 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 719378 | 674393 | 2853 | 123.792 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 791091 | 734170 | 2826 | 120.745 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 500842 | 458127 | 2909 | 109.733 |

PALE counted 5 unhinted runs. Mean 85.0%, 4 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
