# Model batch for wedding-cue-card

Frozen at 2026-12-20T04:17:35.516114+00:00 on task d5e5618b9c431109ef72f3b341b6c6b95abf2bb5cb1d27835a4570c8c549c961.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T04:19:31.267794+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 55 | False | F1 | E1 55, E2 0, E3 0 | 4 | 510610 | 459721 | 1013 | 87.789 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | False | F1 | E1 55, E2 25, E3 20 | 4 | 417513 | 376958 | 1032 | 84.805 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | False | F1 | E1 55, E2 25, E3 20 | 4 | 506308 | 450349 | 1212 | 97.981 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | False | F1 | E1 55, E2 25, E3 20 | 4 | 521901 | 470891 | 1112 | 91.023 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 75 | False | F1 | E1 55, E2 0, E3 20 | 4 | 611611 | 553573 | 1463 | 109.764 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | False | F1 | E1 55, E2 25, E3 20 | 4 | 569028 | 487906 | 1367 | 100.154 |

PALE counted 5 unhinted runs. Mean 86.0%, 0 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
