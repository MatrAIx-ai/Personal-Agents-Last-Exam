# Model batch for golf-pair

Frozen at 2026-12-17T04:57:37.246252+00:00 on task 85ec065cdbefac18a99aa5634a18c3d10def9628642895ff0795eb050729dc38.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-17T05:01:42.282742+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = True. Meets flagship thresholds = True.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 28 | False | — | E1 16, E2 0, E3 12 | 3 | 1321969 | 1235461 | 4138 | 176.449 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 28 | False | — | E1 16, E2 0, E3 12 | 3 | 1589418 | 1458277 | 4917 | 241.948 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 16 | False | — | E1 16, E2 0, E3 0 | 3 | 1454809 | 1350969 | 4267 | 179.363 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 16 | False | — | E1 16, E2 0, E3 0 | 3 | 1565579 | 1475917 | 4432 | 186.71 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 28 | False | — | E1 16, E2 0, E3 12 | 3 | 1403868 | 1309315 | 4606 | 181.641 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 16, E2 72, E3 12 | 3 | 1256120 | 1164886 | 4208 | 182.535 |

PALE counted 5 unhinted runs. Mean 23.2%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
