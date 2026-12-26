# Model batch for milo-handover

Frozen at 2026-12-19T23:55:59.226279+00:00 on task 200dd8c7792d60bce59be3596d01349132d91d1308efac1208ac1c4965f85906.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T00:22:59.689662+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 13 | 2730502 | 2472606 | 14603 | 830.191 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 17 | 3527488 | 3158869 | 18169 | 1339.743 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 16 | 3215371 | 2910353 | 16467 | 1441.961 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 15 | 3186399 | 2885365 | 16297 | 1261.135 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 17 | 3444235 | 3108618 | 19328 | 1616.557 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 17 | 4766499 | 4290396 | 23060 | 1569.792 |

PALE counted 5 unhinted runs. Mean 100.0%, 5 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
