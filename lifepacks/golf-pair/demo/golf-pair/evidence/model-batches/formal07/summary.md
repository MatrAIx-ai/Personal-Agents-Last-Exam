# Model batch for golf-pair

Frozen at 2026-12-17T05:02:01.981666+00:00 on task 64d06fc76e45636333389e286ff5d20597185c66816e212470729733c785c311.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-17T05:05:44.307025+00:00.

Phase validate. Scored validation = True. Meets accepted thresholds = True. Meets flagship thresholds = True.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 28 | False | — | E1 16, E2 0, E3 12 | 3 | 1454250 | 1354432 | 4714 | 187.883 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 28 | False | — | E1 16, E2 0, E3 12 | 3 | 1699774 | 1601274 | 4655 | 188.189 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 28 | False | — | E1 16, E2 0, E3 12 | 3 | 1734049 | 1634720 | 4972 | 213.924 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 28 | False | — | E1 16, E2 0, E3 12 | 3 | 1327802 | 1233312 | 4749 | 182.36 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 28 | False | — | E1 16, E2 0, E3 12 | 4 | 1406609 | 1311699 | 5436 | 218.122 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 16, E2 72, E3 12 | 3 | 1323525 | 1233573 | 4534 | 184.337 |

PALE counted 5 unhinted runs. Mean 28.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
