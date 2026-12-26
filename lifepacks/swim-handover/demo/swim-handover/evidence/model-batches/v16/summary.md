# Model batch for swim-handover

Frozen at 2026-12-21T03:56:11.185221+00:00 on task 1810718518b76c7c831d6f7633c11da2ae58bcb7d6eab3894b191b7127dc77b2.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T04:04:23.666520+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2205052 | 1942663 | 9910 | 414.49 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 26 | False | — | E1 14, E2 12, E3 0, E4 0, E5 0 | 12 | 1986694 | 1761227 | 9468 | 405.45 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 12 | 2253284 | 2038324 | 10513 | 426.571 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2333092 | 2056323 | 9424 | 397.509 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2414160 | 2197056 | 13282 | 488.144 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2260659 | 2031663 | 10591 | 425.975 |

PALE counted 5 unhinted runs. Mean 26.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
