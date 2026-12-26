# Model batch for milo-handover

Frozen at 2026-12-19T05:49:19.458538+00:00 on task 3d8d9285df087acf7a014975082d24d892eb4489011cc91a63344e264f650f85.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T06:02:25.821876+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 29 | False | F1 | E1 15, E2 0, E3 0, E4 0, E5 14, E6 0 | 17 | 2781950 | 2461009 | 15680 | 588.594 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 29 | False | F1 | E1 15, E2 0, E3 0, E4 0, E5 14, E6 0 | 17 | 4693667 | 4271848 | 21387 | 784.325 |

PALE counted 1 unhinted runs. Mean 29.0%, 0 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
