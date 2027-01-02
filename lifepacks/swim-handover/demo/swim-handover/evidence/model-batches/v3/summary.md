# Model batch for swim-handover

Frozen at 2026-12-20T04:06:50.258323+00:00 on task 781d4c79d7acac258355307c86b50dd3d39554c868113568cd396b44c18a1c44.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T04:11:33.280450+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 20 | False | — | E1 0, E2 20, E3 0 | 8 | 1263903 | 1098693 | 5214 | 231.239 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 45, E2 20, E3 35 | 8 | 1399243 | 1239931 | 6333 | 262.924 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 45, E2 20, E3 35 | 7 | 1292374 | 1137721 | 5044 | 219.08 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 20 | False | — | E1 0, E2 20, E3 0 | 9 | 1536952 | 1360175 | 6413 | 279.798 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 0 | False | — | E1 0, E2 0, E3 0 | 9 | 1427053 | 1229224 | 5760 | 251.95 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 45, E2 20, E3 35 | 6 | 1129702 | 998388 | 4077 | 189.868 |

PALE counted 5 unhinted runs. Mean 48.0%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
