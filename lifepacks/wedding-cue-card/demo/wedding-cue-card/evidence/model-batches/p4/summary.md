# Model batch for wedding-cue-card

Frozen at 2026-12-20T04:09:16.632525+00:00 on task f83ac4c94f86db584b23f19387c4229a47db59c1af843e6862d18ddfc0d4d288.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T04:10:42.082350+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 55 | False | F1 | E1 55, E2 0, E3 0 | 4 | 405773 | 356973 | 992 | 68.247 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 607028 | 529840 | 1451 | 83.693 |

PALE counted 1 unhinted runs. Mean 55.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
