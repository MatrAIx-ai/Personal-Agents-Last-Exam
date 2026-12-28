# Model batch for wedding-cue-card

Frozen at 2026-12-21T01:52:41.772973+00:00 on task a4da1fb1f61ae3c14b44ff6940987ce22dc0c842a0b9b412b61833e8d18f6726.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T01:54:43.414273+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 80 | False | — | E1 55, E2 25, E3 0 | 4 | 861505 | 777586 | 1671 | 111.709 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 838152 | 763587 | 1731 | 117.799 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 1063199 | 963983 | 1728 | 113.617 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 911748 | 836724 | 1836 | 119.245 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 868300 | 788005 | 1723 | 115.386 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 758095 | 666673 | 1751 | 109.118 |

PALE counted 5 unhinted runs. Mean 96.0%, 4 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
