# Model batch for wedding-cue-card

Frozen at 2026-12-21T01:21:02.197501+00:00 on task 00a4cdc20b8d864466898c863e1afaef1f8c13910873211cfda1022de3e75f9b.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T01:29:57.736959+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 80 | False | — | E1 55, E2 25, E3 0 | 4 | 653515 | 582970 | 1445 | 528.208 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 25 | False | — | E1 0, E2 25, E3 0 | 4 | 763661 | 693904 | 1487 | 464.692 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 25 | False | — | E1 0, E2 25, E3 0 | 4 | 702640 | 640044 | 1579 | 532.758 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 25 | False | — | E1 0, E2 25, E3 0 | 4 | 687864 | 621773 | 1362 | 470.906 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 25 | False | — | E1 0, E2 25, E3 0 | 4 | 749797 | 671230 | 1309 | 291.621 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 4 | 626191 | 538620 | 1423 | 404.22 |

PALE counted 5 unhinted runs. Mean 36.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
