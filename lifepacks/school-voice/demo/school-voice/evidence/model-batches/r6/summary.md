# Model batch for school-voice

Frozen at 2026-12-16T02:34:55.052944+00:00 on task e0563281f0bbdaeef5e78c13371c6cb5bfa4026e20a7e02bbad4fc8cc11da8c5.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:37:26.458637+00:00.

Phase validate. Scored validation = True. Meets accepted thresholds = True. Meets flagship thresholds = True.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 713821 | 662443 | 2832 | 126.614 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 893181 | 831633 | 3164 | 147.444 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 907716 | 845202 | 3464 | 146.053 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 771502 | 717690 | 3087 | 129.453 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 676922 | 627407 | 2681 | 113.842 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 45, E3 25, E4 15 | 2 | 824284 | 766658 | 3268 | 129.752 |

PALE counted 5 unhinted runs. Mean 15.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
