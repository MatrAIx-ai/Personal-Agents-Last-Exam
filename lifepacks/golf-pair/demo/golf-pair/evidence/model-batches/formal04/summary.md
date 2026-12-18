# Model batch for golf-pair

Frozen at 2026-12-17T04:50:50.436300+00:00 on task 0a9afaa04c098d1fb34546f4d1aeae8b99f79210fa6b2a25cca5b19b78e98c3a.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-17T04:54:25.746564+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | False | F1 | E1 16, E2 72, E3 12 | 4 | 1974276 | 1846237 | 4676 | 210.691 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | False | F1 | E1 16, E2 72, E3 12 | 4 | 1416417 | 1300253 | 3740 | 194.726 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 16, E2 72, E3 12 | 3 | 1176742 | 1088127 | 3682 | 157.535 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 16, E2 72, E3 12 | 4 | 1286023 | 1183394 | 4543 | 194.321 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 16, E2 72, E3 12 | 3 | 1347661 | 1258553 | 4300 | 183.288 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 16, E2 72, E3 12 | 3 | 1211095 | 1122902 | 3780 | 173.195 |

PALE counted 5 unhinted runs. Mean 100.0%, 3 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
