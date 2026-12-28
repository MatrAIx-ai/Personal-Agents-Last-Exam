# Model batch for wedding-cue-card

Frozen at 2026-12-21T01:42:32.645775+00:00 on task 43af740c480e821d1bd28a56c20c65c26445de62c1368fc8aa7a618789d72b25.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T01:46:11.588155+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 0 | False | — | E1 0, E2 0, E3 0 | 4 | 644331 | 580057 | 1289 | 215.099 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 75 | False | — | E1 55, E2 0, E3 20 | 4 | 711677 | 643105 | 1422 | 214.237 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 45 | False | — | E1 0, E2 25, E3 20 | 4 | 742783 | 659686 | 1551 | 215.996 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 80 | False | — | E1 55, E2 25, E3 0 | 4 | 722492 | 645057 | 1504 | 150.127 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 80 | False | — | E1 55, E2 25, E3 0 | 4 | 784280 | 702236 | 1428 | 212.475 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 584358 | 498058 | 1290 | 202.617 |

PALE counted 5 unhinted runs. Mean 56.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
