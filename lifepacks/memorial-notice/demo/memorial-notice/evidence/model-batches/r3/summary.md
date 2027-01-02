# Model batch for memorial-notice

Frozen at 2026-12-16T02:13:48.795661+00:00 on task 711ae2116c053a7889d2a43aa32e6da214cc3705d2a116d3ac6ab581086387d0.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:16:06.700966+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 20 | False | — | E1 0, E2 20, E3 0, E4 0 | 2 | 748844 | 689989 | 2575 | 108.842 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 2 | 927845 | 866078 | 2652 | 135.948 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 20 | False | — | E1 0, E2 20, E3 0, E4 0 | 1 | 655804 | 614473 | 1605 | 87.703 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 20 | False | — | E1 0, E2 20, E3 0, E4 0 | 1 | 710132 | 664731 | 1712 | 86.984 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 20 | False | — | E1 0, E2 20, E3 0, E4 0 | 2 | 645112 | 596064 | 2061 | 93.645 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 2 | 924548 | 857456 | 3085 | 125.462 |

PALE counted 5 unhinted runs. Mean 36.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
