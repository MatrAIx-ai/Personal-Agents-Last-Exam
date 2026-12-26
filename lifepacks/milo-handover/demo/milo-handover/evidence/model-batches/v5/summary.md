# Model batch for milo-handover

Frozen at 2026-12-19T06:18:32.350947+00:00 on task ae7a7fa19633df0c95c7bca42541cb2bab6dd18c2e243fca22fd0a4f60f807cb.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T06:34:33.046981+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 13 | 2599916 | 2337536 | 12237 | 594.424 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | False | F1 | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 14 | 2633325 | 2373652 | 15646 | 716.157 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 16 | 3127736 | 2828525 | 15799 | 797.089 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | False | F1 | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 14 | 2775352 | 2500598 | 13643 | 686.014 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 15 | 2917824 | 2622527 | 16443 | 754.619 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 16 | 3727413 | 3345199 | 20348 | 957.792 |

PALE counted 5 unhinted runs. Mean 100.0%, 3 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
