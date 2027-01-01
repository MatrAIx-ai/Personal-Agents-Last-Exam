# Version 6.0.0 exploratory results

The unhinted agent searched for the receipt on Wednesday, then read the full conversation at events 166–167. It checked the tag, booked the early handoff and delivered the trip. The hinted agent found the same tag on Monday. Its first wake-up note exceeded the 1,000-character limit. The next two scheduling attempts hit the 30-call ceiling. It did not retry in the next turns, so the run ended with only the two return holds. Neither run had a runner fault. This was an exploratory pair with PALE conversation search. Its 30-call budget and fixed hint differ from the later 64-call protocol.

| Run | Seed | E1 | E2 | E3 | E4 | E5 | Total | Gates triggered | Result | Train | Sessions | Wall s |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|---:|---:|
| [U1](runs/unhinted-01/record.tar.gz) | 11 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 12 | 1040 |
| [H1](runs/hinted-01/record.tar.gz) | 11 | 0 | 0 | 10 | 0 | 0 | 10 | — | Fail | — | 1 | 76 |

Reported usage across 2 runs was 4,749,267 input tokens, including 4,235,904 cache reads, and 18,246 output tokens. Total input plus output was **4,767,513 tokens**.

Both runs used independent state and the [frozen configuration](freeze.json). The [decision log](decisions.json) and [PALE qualification](qualification.json) include every attempt. This was an exploratory pair. Its results remain separate from later batches. The CLI supplied token usage without a dollar amount or an independent backend revision.

The [audit](audit.json) checks both model trials, 20 scripted replays and the [independent Harbor reference](harbor/trial.json). The grader keeps earned points when a forbidden action is triggered.
