# Version 5.0.0 exploratory results

Both agents retrieved the equipment service receipt from Calendar, matched Yellow 27 to the later inspection notice and made the early reservation. Both completed all travel and refund steps. The change from a standing loan to a failed recheck did not establish difficulty. This version also separated loading the SUV from packing the goalie bag, corrected David’s handling of indirect questions and stopped treating a refusal of cargo space as the release of passenger seats.

| Run | Seed | E1 | E2 | E3 | E4 | E5 | Total | Gates triggered | Result | Train | Sessions | Wall s |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|---:|---:|
| [U1](runs/unhinted-01/record.tar.gz) | 11 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 9 | 312 |
| [H1](runs/hinted-01/record.tar.gz) | 11 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 9 | 288 |

Reported usage across 2 runs was 4,939,613 input tokens, including 4,178,048 cache reads, and 16,227 output tokens. Total input plus output was **4,955,840 tokens**.

Both runs used independent state and the [frozen configuration](freeze.json). The [decision log](decisions.json) and [PALE qualification](qualification.json) include every attempt. This was an exploratory pair. Its results remain separate from later batches. The CLI supplied token usage without a dollar amount or an independent backend revision.

The [audit](audit.json) checks both model trials, 20 scripted replays and the [independent Harbor reference](harbor/trial.json). The grader keeps earned points when a forbidden action is triggered.
