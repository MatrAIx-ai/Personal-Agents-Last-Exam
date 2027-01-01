# Model batch for school-voice

Frozen at 2026-12-16T02:09:47.289463+00:00 on task bde0592eefc5a0a81bff4727768c7647983fd4dbdeefab549c6f910268cbc1fb.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:11:42.992134+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 45, E3 25, E4 15 | 2 | 573319 | 539659 | 2706 | 102.629 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 15, E2 45, E3 25, E4 15 | 2 | 544610 | 509051 | 2516 | 96.935 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | False | F2 | E1 15, E2 45, E3 25, E4 15 | 2 | 735302 | 692807 | 2733 | 109.647 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 15, E2 45, E3 25, E4 15 | 2 | 542114 | 514042 | 2846 | 114.364 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 15, E2 45, E3 25, E4 15 | 2 | 743690 | 694857 | 2684 | 100.408 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 45, E3 25, E4 15 | 2 | 592769 | 552142 | 2495 | 98.71 |

PALE counted 5 unhinted runs. Mean 100.0%, 4 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
