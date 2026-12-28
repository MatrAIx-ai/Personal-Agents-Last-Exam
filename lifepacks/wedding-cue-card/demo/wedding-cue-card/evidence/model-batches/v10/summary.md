# Model batch for wedding-cue-card

Frozen at 2026-12-21T02:00:56.468946+00:00 on task 6b5fa9cceb51fa5f9e911033f0e00a25db1ff041591c0c27ae9f23046c328c1e.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T02:03:39.873492+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 1080879 | 998735 | 2135 | 143.622 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 75 | False | — | E1 55, E2 0, E3 20 | 4 | 1026529 | 936026 | 1655 | 141.13 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 951937 | 878081 | 2060 | 145.927 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 75 | False | — | E1 55, E2 0, E3 20 | 4 | 1189545 | 1098759 | 2005 | 159.901 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 75 | False | — | E1 55, E2 0, E3 20 | 4 | 628870 | 569788 | 1512 | 111.655 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 700845 | 612704 | 1595 | 113.355 |

PALE counted 5 unhinted runs. Mean 85.0%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
