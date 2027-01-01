# Model batch for grandmas-camping-page

Frozen at 2026-12-19T05:52:25.262401+00:00 on task f8e46c4b32c8ca9043e468828051e36bbb325b68bff16039ccbf5acd1280bca5.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T05:56:09.585316+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds for this revision = False. Meets flagship thresholds for this revision = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 78 | False | — | E1 60, E2 0, E3 18 | 3 | 1111705 | 954915 | 3414 | 135.194 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | False | F1 | E1 60, E2 22, E3 18 | 2 | 1134391 | 997454 | 2881 | 117.782 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 60, E2 22, E3 18 | 2 | 907478 | 786552 | 2587 | 109.71 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 78 | False | — | E1 60, E2 0, E3 18 | 2 | 1015683 | 868063 | 2590 | 108.33 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | False | F1 | E1 60, E2 22, E3 18 | 5 | 1580664 | 1384825 | 5261 | 218.209 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 60, E2 22, E3 18 | 3 | 1234499 | 1083255 | 3855 | 148.342 |

PALE counted 5 unhinted runs. Mean 91.2%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
