# Model batch for wedding-cue-card

Frozen at 2026-12-21T02:16:28.658422+00:00 on task 7924a5fe5803917f67b76f8238dfb0f4e303c842524c6350576322f5c83255ff.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T02:18:40.354399+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 75 | False | — | E1 55, E2 0, E3 20 | 4 | 992631 | 912707 | 2081 | 122.647 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 55 | False | — | E1 55, E2 0, E3 0 | 4 | 929601 | 861906 | 1977 | 128.784 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 1005292 | 939236 | 2203 | 128.307 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 1097299 | 1009209 | 2241 | 126.482 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 818243 | 749407 | 1915 | 118.064 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 714305 | 633167 | 1461 | 98.505 |

PALE counted 5 unhinted runs. Mean 86.0%, 3 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
