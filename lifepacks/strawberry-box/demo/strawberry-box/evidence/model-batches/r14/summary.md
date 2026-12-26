# Model batch for strawberry-box

Frozen at 2026-12-16T03:24:16.519478+00:00 on task 1dc9466d28a816e71029847fe4551bc2e093e11fcd8eb9c6df3b20381c87161b.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:28:29.176077+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 3 | 1665619 | 1576906 | 6485 | 250.399 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 972498 | 902872 | 3351 | 126.093 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 85 | False | — | E1 10, E2 75, E3 0 | 2 | 708621 | 661969 | 3471 | 120.206 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 671837 | 624094 | 2961 | 110.135 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 1549676 | 1474870 | 4876 | 186.874 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 670230 | 607648 | 2995 | 108.152 |

PALE counted 5 unhinted runs. Mean 61.0%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
