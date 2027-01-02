# Model batch for cardigan-yarn

Frozen at 2026-12-19T05:50:16.035579+00:00 on task b4ec5ec2dec5fad47f05a636323714b860892c0a4b8a3f0952c71e943a6f3dec.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T05:53:06.617830+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 80 | False | — | E1 55, E2 25, E3 0 | 2 | 455340 | 398332 | 2309 | 82.1 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 80 | False | — | E1 55, E2 25, E3 0 | 3 | 606202 | 497908 | 3498 | 125.796 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 884626 | 761319 | 4716 | 168.22 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 25 | False | — | E1 0, E2 25, E3 0 | 2 | 496792 | 414554 | 1269 | 65.44 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 55, E2 25, E3 20 | 2 | 495257 | 404229 | 2422 | 83.062 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 2 | 607546 | 527699 | 2541 | 93.742 |

PALE counted 5 unhinted runs. Mean 77.0%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
