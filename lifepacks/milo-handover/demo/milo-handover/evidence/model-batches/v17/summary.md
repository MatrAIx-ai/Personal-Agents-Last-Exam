# Model batch for milo-handover

Frozen at 2026-12-20T00:36:31.178369+00:00 on task a876198b9e331a66b4c7d2c8dcd58dfd4cda663b2a8cb67e44b964b9c395783b.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T00:50:44.906385+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 26 | False | — | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 13 | 2663700 | 2403252 | 16341 | 673.141 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 17 | 3456615 | 3140589 | 18997 | 756.397 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 26 | False | F1 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 15 | 3635312 | 3292522 | 18771 | 775.713 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | — | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 13 | 2647655 | 2372402 | 15095 | 586.847 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 14 | 2693428 | 2395795 | 14867 | 576.92 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 46 | False | — | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 20 | 17 | 4841333 | 4414899 | 20949 | 850.782 |

PALE counted 5 unhinted runs. Mean 55.6%, 2 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
