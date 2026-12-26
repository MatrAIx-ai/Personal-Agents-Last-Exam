# Model batch for strawberry-box

Frozen at 2026-12-16T03:09:23.457206+00:00 on task a1d383ce92d38e37204ded60c0c1ffce09840aa91b937c481a59e1878e11d26e.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:12:21.729997+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 25 | False | — | E1 10, E2 0, E3 15 | 3 | 1362645 | 1281775 | 4735 | 176.577 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 10 | False | — | E1 10, E2 0, E3 0 | 3 | 1225283 | 1139146 | 4535 | 166.439 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 702995 | 646103 | 2498 | 99.256 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 919353 | 868849 | 3272 | 128.146 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 725920 | 669800 | 3399 | 121.305 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 616779 | 567809 | 2788 | 102.608 |

PALE counted 5 unhinted runs. Mean 49.0%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
