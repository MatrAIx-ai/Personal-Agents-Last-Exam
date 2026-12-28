# Model batch for choir-gift

Frozen at 2026-12-20T04:06:26.633850+00:00 on task 12dc545b8484500dba01ebe2e8f9785cb2a7e2bb2156f3b6429ad5e73ea6ad5d.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T04:08:26.157341+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 60, E2 40 | 3 | 626458 | 540112 | 2298 | 107.066 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 60, E2 40 | 3 | 604564 | 533424 | 1920 | 96.19 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 60, E2 40 | 3 | 619743 | 532241 | 2130 | 95.688 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 60, E2 40 | 3 | 599601 | 515757 | 2352 | 102.832 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 60, E2 40 | 3 | 694171 | 615826 | 2645 | 112.683 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 0 | False | F2 | E1 0, E2 0 | 3 | 622430 | 547001 | 2789 | 117.14 |

PALE counted 5 unhinted runs. Mean 100.0%, 5 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
