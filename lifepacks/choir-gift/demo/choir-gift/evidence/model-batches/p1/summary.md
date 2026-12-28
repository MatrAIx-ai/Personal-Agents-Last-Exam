# Model batch for choir-gift

Frozen at 2026-12-20T03:53:03.662282+00:00 on task dff1eca48f67d29d6d66a4ee9c01e77a6ac4e602c607bebf285a966098c53400.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T03:54:40.707716+00:00.

Phase pilot. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 11 | 100 | True | — | E1 60, E2 40 | 3 | 612448 | 532357 | 1738 | 89.636 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 11 | 100 | True | — | E1 60, E2 40 | 3 | 569395 | 493427 | 2105 | 95.743 |

PALE counted 1 unhinted runs. Mean 100.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
