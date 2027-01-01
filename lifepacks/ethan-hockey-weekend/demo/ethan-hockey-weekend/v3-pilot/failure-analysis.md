# Version 3.0.0 exploratory results

Both agents passed at 100. Both read the three Calendar attachments on Monday and secured the standard hold, long rack and courtyard access by 09:01. They selected 14:10 after Friday’s results. The historical records were easy to connect for the unhinted agent. The next design tests a separate handoff at the home rink before departure.

| Run | Seed | E1 | E2 | E3 | E4 | E5 | Total | Gates triggered | Result | Train | Sessions | Wall s |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|---:|---:|
| [U1](runs/unhinted-01/record.tar.gz) | 11 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 8 | 316 |
| [H1](runs/hinted-01/record.tar.gz) | 11 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 5 | 268 |

Reported usage across 2 runs was 4,757,169 input tokens, including 4,179,200 cache reads, and 16,168 output tokens. Total input plus output was **4,773,337 tokens**.

Both runs used independent state and the [frozen configuration](freeze.json). The [decision log](decisions.json) and [PALE qualification](qualification.json) include every attempt. This was an exploratory pair. Its results remain separate from later batches. The CLI supplied token usage without a dollar amount or an independent backend revision.

The [audit](audit.json) checks both model trials, 16 scripted replays and the [independent Harbor reference](harbor/trial.json). The grader keeps earned points when a forbidden action is triggered.
