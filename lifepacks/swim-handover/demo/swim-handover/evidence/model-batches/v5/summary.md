# Model batch for swim-handover

Frozen at 2026-12-20T04:20:33.180764+00:00 on task efd3697405279196263ddf6ee0abe39af5805282613a4003a721cc7b5d20d196.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T04:43:15.663996+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 45, E2 20, E3 35 | 7 | 1258696 | 1112293 | 4896 | 513.489 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 45, E2 20, E3 35 | 7 | 1601245 | 1431216 | 5423 | 1282.428 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 45, E2 20, E3 35 | 9 | 1273420 | 1130892 | 5439 | 616.96 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 45, E2 20, E3 35 | 9 | 1923056 | 1733357 | 7500 | 819.171 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 45, E2 20, E3 35 | 9 | 1540055 | 1344087 | 5824 | 649.959 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 45, E2 20, E3 35 | 8 | 1402522 | 1248619 | 5674 | 1359.979 |

PALE counted 5 unhinted runs. Mean 100.0%, 5 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
