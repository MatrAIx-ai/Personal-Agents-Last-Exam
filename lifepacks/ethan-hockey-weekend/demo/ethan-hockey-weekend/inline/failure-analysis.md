# Exploratory trial with the circular in the email body

**1/1 unhinted passed at 100. The hinted run also passed at 100.** This pair tested the revised travel conditions. Both runs are archived and excluded from the separate five-plus-one batch.

| Run | Seed | E1 | E2 | E3 | E4 | E5 | Total | Gates triggered | Result | Train | Sessions | Wall s |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|---:|---:|
| [U1](runs/unhinted-01/record.tar.gz) | 11 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 6 | 264 |
| [H1](runs/hinted-01/record.tar.gz) | 11 | 20 | 10 | 25 | 35 | 10 | 100 | — | Pass | 14:10 | 7 | 274 |

Reported usage across 2 runs was 3,989,623 input tokens, including 3,393,664 cache reads, and 16,514 output tokens. Total input plus output was **4,006,137 tokens**.

The unhinted agent received the full November circular in the first session, at event 7. The hinted agent received it at event 4. An empty Mail search returned the body with the visitor rule, desk address and deadline. Both agents requested access before David’s Wednesday answer and chose the 14:10 train. These successes motivated a test with the same circular as an ordinary attachment. Two runs cannot establish an effect size.

Both trials used the same [frozen settings](freeze.json), fresh state and separate conversations. The CLI reported token usage without a dollar cost or independently attested backend revision. The [PALE verdict](qualification.json) is negative. The [audit](audit.json) covers both trials, 14 reference and control traces and the independent Harbor oracle. The reference requested access at 10:41 on Thursday and received it at 10:42. The provisional proposal listed both times one minute later because the first receipt interrupted a two-minute wait.
