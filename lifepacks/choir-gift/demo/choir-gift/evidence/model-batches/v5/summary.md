# Model batch for choir-gift

Frozen at 2026-12-20T04:20:28.109909+00:00 on task 2681350d1b153805cf84e1d1dc95d65275c5d347a15ff697c4ea017372ffa55e.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T04:34:25.628913+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 60, E2 40 | 3 | 600611 | 521509 | 2204 | 171.244 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 60, E2 40 | 3 | 622101 | 545242 | 2488 | 188.904 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 60, E2 40 | 3 | 583426 | 515160 | 2532 | 834.791 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 60, E2 40 | 3 | 767040 | 680085 | 2415 | 224.259 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 60, E2 40 | 3 | 609640 | 524465 | 1941 | 143.986 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 60, E2 40 | 3 | 669687 | 589134 | 2841 | 214.924 |

PALE counted 5 unhinted runs. Mean 100.0%, 5 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
