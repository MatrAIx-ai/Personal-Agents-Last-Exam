# Model batch for strawberry-box

Frozen at 2026-12-16T03:35:48.506472+00:00 on task 9f4c9f7f0da7f82693327fda20b82e0d68d3a4047b5beb7c240aad47890605e2.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:38:48.702989+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 934520 | 873812 | 3620 | 124.139 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 775443 | 713119 | 3045 | 110.049 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 802609 | 753769 | 3369 | 118.769 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 681154 | 626614 | 3147 | 109.504 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 700815 | 649764 | 3205 | 110.464 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 25 | False | — | E1 10, E2 0, E3 15 | 3 | 1308608 | 1218113 | 4954 | 178.574 |

PALE counted 5 unhinted runs. Mean 100.0%, 5 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
