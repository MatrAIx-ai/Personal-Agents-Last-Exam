# Model batch for swim-handover

Frozen at 2026-12-21T03:17:14.025761+00:00 on task 62543dc21441656678d5c457c1621743142fb9c2c9c2247f11f422fe94495f59.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T03:26:09.386225+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2395879 | 2186485 | 10781 | 458.259 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2497556 | 2231421 | 11839 | 475.514 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 26 | False | — | E1 14, E2 12, E3 0, E4 0, E5 0 | 9 | 1643221 | 1456139 | 8191 | 345.073 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2233160 | 2019986 | 11121 | 463.364 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 26 | False | — | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2794419 | 2499744 | 13402 | 530.333 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 14 | False | — | E1 14, E2 0, E3 0, E4 0, E5 0 | 3 | 983071 | 886986 | 4990 | 194.544 |

PALE counted 5 unhinted runs. Mean 40.8%, 1 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
