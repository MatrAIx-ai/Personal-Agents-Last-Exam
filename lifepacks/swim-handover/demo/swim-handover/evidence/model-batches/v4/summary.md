# Model batch for swim-handover

Frozen at 2026-12-20T04:14:13.695647+00:00 on task 22574711111fed5e7d434a86cb06bb4f9637c760643ea0b43001a46337aa02ad.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T04:19:20.839599+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | False | F1 | E1 45, E2 20, E3 35 | 8 | 1307962 | 1148186 | 4874 | 246.963 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 45, E2 20, E3 35 | 6 | 894114 | 776038 | 3870 | 174.239 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 45, E2 20, E3 35 | 9 | 1486123 | 1303592 | 5632 | 280.603 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 45, E2 20, E3 35 | 9 | 1550884 | 1383349 | 6165 | 289.265 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 45, E2 20, E3 35 | 9 | 1599993 | 1418181 | 6242 | 298.411 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | False | F1 | E1 45, E2 20, E3 35 | 9 | 1600066 | 1409699 | 6794 | 303.479 |

PALE counted 5 unhinted runs. Mean 100.0%, 4 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
