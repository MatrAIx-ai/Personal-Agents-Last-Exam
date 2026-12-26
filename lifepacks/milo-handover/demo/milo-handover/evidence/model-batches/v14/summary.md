# Model batch for milo-handover

Frozen at 2026-12-19T23:41:54.769487+00:00 on task 90de4920ff936d85e16de3e1fe998f6896395dc1058ffcd21dfc8101fa01467d.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T23:54:13.614553+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 26 | False | F2 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 16 | 3403203 | 3067867 | 19779 | 686.388 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 13 | 2638873 | 2385062 | 13575 | 498.015 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 26 | False | — | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 14 | 2890105 | 2578940 | 16018 | 576.713 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 18 | False | F1 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 0, E7 0 | 17 | 3609362 | 3228923 | 20247 | 707.271 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 26 | False | — | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 13 | 2529202 | 2261286 | 15282 | 538.435 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 15 | 4223312 | 3862211 | 20353 | 735.98 |

PALE counted 5 unhinted runs. Mean 39.2%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
