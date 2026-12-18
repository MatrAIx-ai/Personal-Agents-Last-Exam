# Model batch for memorial-notice

Frozen at 2026-12-16T02:01:38.867637+00:00 on task 264cc19b267da20425505c29e7c2e4e110275cf4cddbc0a930bd07e80dafe6b4.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:04:13.441828+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 1 | 699628 | 637525 | 1529 | 89.764 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | False | F2 | E1 35, E2 20, E3 25, E4 20 | 2 | 696152 | 629003 | 2108 | 106.197 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 3 | 861038 | 783716 | 2991 | 152.921 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | False | F2, F3 | E1 35, E2 20, E3 25, E4 20 | 2 | 836088 | 769169 | 2519 | 129.277 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 2 | 832590 | 772597 | 2432 | 133.837 |

No finished record for unhinted-02. Missing attempts were excluded.

PALE counted 4 unhinted runs. Mean 100.0%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
