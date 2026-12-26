# Model batch for golf-pair

Frozen at 2026-12-17T04:42:49.377206+00:00 on task 61c4cffbff67354d83434f3c1c95b4d2f445f63cf369b22b14426cd0424cb1bd.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-17T04:45:43.205653+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 80 | False | — | E1 25, E2 55, E3 0 | 3 | 1092852 | 1028483 | 3821 | 163.658 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 25, E2 55, E3 20 | 3 | 1429417 | 1326530 | 4182 | 163.235 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 25, E2 55, E3 20 | 3 | 1048689 | 982670 | 3889 | 149.773 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 80 | False | — | E1 25, E2 55, E3 0 | 3 | 1140376 | 1056219 | 3513 | 160.167 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | False | F3 | E1 25, E2 55, E3 20 | 3 | 1522472 | 1412713 | 4402 | 171.353 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 25, E2 55, E3 20 | 3 | 978808 | 910514 | 3664 | 144.499 |

PALE counted 5 unhinted runs. Mean 92.0%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
