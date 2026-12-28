# Model batch for wedding-cue-card

Frozen at 2026-12-21T02:08:30.164204+00:00 on task 7997c405d04555d3c0ee3371bcff57c4e410ff9a62ebd5debcc6ab8eee854592.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T02:10:56.315506+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 45 | False | — | E1 0, E2 25, E3 20 | 4 | 1101640 | 1024705 | 2145 | 143.269 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 80 | False | — | E1 55, E2 25, E3 0 | 4 | 1006057 | 935038 | 1999 | 126.391 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 1108160 | 1023294 | 2142 | 132.882 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 25 | False | — | E1 0, E2 25, E3 0 | 4 | 1052510 | 955930 | 1912 | 121.746 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 80 | False | — | E1 55, E2 25, E3 0 | 4 | 877958 | 802160 | 1637 | 108.788 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 708351 | 628816 | 1544 | 89.548 |

PALE counted 5 unhinted runs. Mean 66.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
