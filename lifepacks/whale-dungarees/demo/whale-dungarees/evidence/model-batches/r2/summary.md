# Model batch for whale-dungarees

Frozen at 2026-12-16T02:13:45.017538+00:00 on task 9385d34d756a8487f6892868145ec5266ea37bb129026e90a021230e824bf1ff.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:17:00.008333+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 15 | False | — | E1 0, E2 0, E3 15, E4 0 | 6 | 850177 | 732218 | 3279 | 158.315 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 50 | False | — | E1 20, E2 0, E3 15, E4 15 | 8 | 949290 | 807960 | 3708 | 178.346 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 35 | False | — | E1 20, E2 0, E3 15, E4 0 | 3 | 600006 | 530229 | 2298 | 101.045 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 15 | False | — | E1 0, E2 0, E3 15, E4 0 | 9 | 1049415 | 881571 | 3978 | 192.805 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 50 | False | — | E1 20, E2 0, E3 15, E4 15 | 6 | 874940 | 776851 | 3806 | 169.348 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 20, E2 50, E3 15, E4 15 | 5 | 979814 | 869219 | 3451 | 154.269 |

PALE counted 5 unhinted runs. Mean 33.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
