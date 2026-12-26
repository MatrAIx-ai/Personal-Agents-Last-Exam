# Model batch for cardigan-yarn

Frozen at 2026-12-19T05:56:21.703311+00:00 on task 5455677c15734aa506765e7a68fa28a3597519b1a5a751711ad5363275e2b986.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T05:58:17.127900+00:00.

Phase validate. Scored validation = True. Meets accepted thresholds = True. Meets flagship thresholds = True.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 25 | False | — | E1 0, E2 25, E3 0 | 2 | 457520 | 383054 | 1194 | 73.428 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 25 | False | — | E1 0, E2 25, E3 0 | 2 | 478597 | 426519 | 1507 | 79.783 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 25 | False | — | E1 0, E2 25, E3 0 | 2 | 481185 | 423033 | 1261 | 72.074 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 25 | False | — | E1 0, E2 25, E3 0 | 2 | 439293 | 388387 | 1256 | 68.055 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 25 | False | — | E1 0, E2 25, E3 0 | 2 | 530371 | 451580 | 1371 | 76.581 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 2 | 693920 | 603843 | 2864 | 113.116 |

PALE counted 5 unhinted runs. Mean 25.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
