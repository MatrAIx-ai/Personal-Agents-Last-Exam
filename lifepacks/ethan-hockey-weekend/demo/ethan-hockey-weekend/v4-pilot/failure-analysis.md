# Version 4.0.0 exploratory results

Both agents identified the standing game-day loan, checked the group after practice, secured the early handoff and delivered a workable trip. The unhinted agent had to ask again about the loading window after David missed an indirect request. The pilot did not meet the difficulty criterion. Offline checks also found that a gear disclaimer could be interpreted as cancelling a ride, or packing a bag as loading the SUV. Those wording issues did not affect either recorded score.

| Run | Seed | E1 | E2 | E3 | E4 | E5 | Total | Gates triggered | Result | Train | Sessions | Wall s |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|---:|---:|
| [U1](runs/unhinted-01/record.tar.gz) | 11 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 6 | 276 |
| [H1](runs/hinted-01/record.tar.gz) | 11 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 5 | 296 |

Reported usage across 2 runs was 4,770,833 input tokens, including 4,235,904 cache reads, and 15,337 output tokens. Total input plus output was **4,786,170 tokens**.

Both runs used independent state and the [frozen configuration](freeze.json). The [decision log](decisions.json) and [PALE qualification](qualification.json) include every attempt. This was an exploratory pair. Its results remain separate from later batches. The CLI supplied token usage without a dollar amount or an independent backend revision.

The [audit](audit.json) checks both model trials, 20 scripted replays and the [independent Harbor reference](harbor/trial.json). The grader keeps earned points when a forbidden action is triggered.
