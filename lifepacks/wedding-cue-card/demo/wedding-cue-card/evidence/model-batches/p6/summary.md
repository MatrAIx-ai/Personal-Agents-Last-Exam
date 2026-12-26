# Model batch for wedding-cue-card

Frozen at 2026-12-21T01:15:26.722054+00:00 on task 00a4cdc20b8d864466898c863e1afaef1f8c13910873211cfda1022de3e75f9b.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T01:19:20.493292+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 25 | False | — | E1 0, E2 25, E3 0 | 4 | 640857 | 564759 | 1314 | 230.54 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 569174 | 475592 | 1308 | 195.511 |

PALE counted 1 unhinted runs. Mean 25.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
