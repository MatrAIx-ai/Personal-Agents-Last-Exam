# Model batch for wedding-cue-card

Frozen at 2026-12-20T03:58:03.014255+00:00 on task aa951bbb8fdb6e13b7fd60fed4bc080f3894f550f61d63e64b8f731b1bb29a4e.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T03:59:27.425008+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 55 | False | F1 | E1 55, E2 0, E3 0 | 4 | 405350 | 336673 | 859 | 63.624 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 540863 | 468989 | 1264 | 82.498 |

PALE counted 1 unhinted runs. Mean 55.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
