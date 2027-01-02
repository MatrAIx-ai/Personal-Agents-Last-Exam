# Model batch for swim-handover

Frozen at 2026-12-21T02:45:40.972818+00:00 on task 4ca4fd16a1f4f2ba499a33324636479519df6e0f11c949a898d6e070460a6742.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T02:54:23.605206+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2387823 | 2123849 | 10799 | 421.228 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 12 | False | F1 | E1 0, E2 12, E3 0, E4 0, E5 0 | 13 | 2901036 | 2598192 | 14507 | 518.037 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 26 | False | — | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2400033 | 2138813 | 10887 | 415.237 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | — | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2360418 | 2096372 | 11910 | 431.865 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2408966 | 2137587 | 11753 | 430.802 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2416031 | 2147834 | 10182 | 409.53 |

PALE counted 5 unhinted runs. Mean 23.2%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
