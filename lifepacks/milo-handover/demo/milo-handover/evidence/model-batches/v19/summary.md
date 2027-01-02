# Model batch for milo-handover

Frozen at 2026-12-20T01:04:27.289902+00:00 on task eee9cffdb48bece79c904cf8350e0709d25369d29bf8ac5b4a69af6470c70b5c.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T01:17:26.022911+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 26 | False | F1 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 15 | 3342991 | 3054841 | 20523 | 648.226 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 26 | False | F2 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 17 | 3591633 | 3219153 | 22193 | 700.703 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 26 | False | F2 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 14 | 3172635 | 2853748 | 17434 | 566.735 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | F2 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 14 | 3011349 | 2695370 | 17506 | 571.299 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 16 | 3376418 | 3045744 | 18257 | 622.505 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 17 | 4697622 | 4283460 | 23342 | 775.206 |

PALE counted 5 unhinted runs. Mean 40.8%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
