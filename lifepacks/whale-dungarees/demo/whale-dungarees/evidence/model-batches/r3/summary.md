# Model batch for whale-dungarees

Frozen at 2026-12-16T02:18:48.241195+00:00 on task 966ef728320deb8874675005a410d7177c1938cd4a922a30c94a9ca24073a210.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:25:05.957777+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 10 | 1307062 | 1157390 | 5169 | 253.715 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 0 | False | F1 | E1 0, E2 0, E3 0, E4 0 | 6 | 941804 | 835645 | 3324 | 170.058 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 40 | False | — | E1 15, E2 0, E3 12, E4 13 | 7 | 1026263 | 891248 | 3893 | 178.14 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 60 | False | — | E1 0, E2 60, E3 0, E4 0 | 14 | 2106300 | 1868236 | 7720 | 373.74 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 40 | False | — | E1 15, E2 0, E3 12, E4 13 | 6 | 975999 | 856856 | 3514 | 165.162 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 60, E3 12, E4 13 | 8 | 1420104 | 1257552 | 5028 | 231.244 |

PALE counted 5 unhinted runs. Mean 30.4%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
