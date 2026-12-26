# Model batch for milo-handover

Frozen at 2026-12-19T22:50:57.660699+00:00 on task 298e644d7daaa919a640e6c48a7b7f78f6e7433db3e8429941fc550ad663d2c2.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T23:04:06.771623+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 92 | False | F1, F2, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 13 | 2739919 | 2493907 | 15385 | 531.642 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 92 | False | F2, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 14 | 2845622 | 2539208 | 15326 | 533.732 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 92 | False | F1, F2, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 13 | 2603606 | 2326856 | 16484 | 539.606 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 92 | False | F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 17 | 3580402 | 3266958 | 19966 | 721.241 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | False | F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 15 | 3012398 | 2673184 | 16492 | 597.109 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 92 | False | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 17 | 4554312 | 4124283 | 21287 | 786.172 |

PALE counted 5 unhinted runs. Mean 93.6%, 0 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
