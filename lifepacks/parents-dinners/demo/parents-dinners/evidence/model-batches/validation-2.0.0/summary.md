# Model batch for parents-dinners

Frozen at 2026-12-17T04:39:44.507649+00:00 on task 0eee6e9a6f10de7244d74c00df673be4d520921be505a9cb98a94bcabf51c09e.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-17T04:41:30.207503+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 92 | False | — | E1 8, E2 76, E3 0, E4 8 | 2 | 617473 | 572274 | 1774 | 93.564 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 8, E2 76, E3 8, E4 8 | 2 | 659517 | 614849 | 2302 | 97.805 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 8, E2 76, E3 8, E4 8 | 2 | 610265 | 567196 | 2142 | 103.568 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 24 | False | — | E1 8, E2 0, E3 8, E4 8 | 2 | 758038 | 685676 | 2213 | 90.467 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 8, E2 76, E3 8, E4 8 | 2 | 588642 | 532229 | 2055 | 93.55 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 8, E2 76, E3 8, E4 8 | 2 | 404634 | 365140 | 1724 | 74.952 |

PALE counted 5 unhinted runs. Mean 83.2%, 3 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
