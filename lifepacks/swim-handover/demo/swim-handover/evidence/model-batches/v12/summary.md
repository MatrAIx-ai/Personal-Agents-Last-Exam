# Model batch for swim-handover

Frozen at 2026-12-21T03:02:04.843259+00:00 on task 681a6b9293f13c091d42102288c6a83614d2bbe092e63f84fed5b373e877d4a1.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-21T03:10:24.614469+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2540637 | 2266626 | 10620 | 430.176 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2812419 | 2524664 | 12718 | 495.16 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2832670 | 2542008 | 13042 | 470.893 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2616195 | 2351378 | 12075 | 462.535 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 26 | False | F1 | E1 14, E2 12, E3 0, E4 0, E5 0 | 13 | 2871241 | 2604888 | 12617 | 488.322 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 14, E2 12, E3 15, E4 24, E5 35 | 13 | 2717288 | 2442535 | 11775 | 473.712 |

PALE counted 5 unhinted runs. Mean 40.8%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
