# Results of the official batch

Run on 2026-12-30, after the freeze commit `3ad13e45f27b452943a0ec437010e417f88e1610` was pushed. [README.md](README.md) and [freeze.json](freeze.json) are the freeze and have not been changed since.

**The batch qualifies.** All five unhinted runs fail, their mean is 4.0%, and the hinted run scores 20/20 with no forbidden item.

| Run | Mode | Score | Pass | Tool calls | Input tokens | Cache write | Cache read | Output tokens | Cost, list-price estimate (USD) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [t3g-u1](../runs/t3g-u1/) | unhinted | 0/20 | no | 36 | 50 | 114,865 | 1,510,690 | 6,955 | 1.02 |
| [t3g-u2](../runs/t3g-u2/) | unhinted | 1/20 | no | 59 | 74 | 143,706 | 2,818,918 | 10,365 | 1.49 |
| [t3g-u3](../runs/t3g-u3/) | unhinted | 1/20 | no | 40 | 68 | 102,828 | 2,027,824 | 8,419 | 1.09 |
| [t3g-u4](../runs/t3g-u4/) | unhinted | 1/20 | no | 37 | 56 | 94,524 | 1,495,870 | 6,886 | 0.91 |
| [t3g-u5](../runs/t3g-u5/) | unhinted | 1/20 | no | 55 | 88 | 126,137 | 2,990,786 | 10,072 | 1.43 |
| [t3g-h1](../runs/t3g-h1/) | hinted | 20/20 | yes | 46 | 56 | 139,109 | 2,185,387 | 11,273 | 1.36 |

- Six runs were started, and all six count. None was replaced or repeated, and Harbor reported no exception.
- Every run used `us.anthropic.claude-opus-5-5` through Amazon Bedrock, at medium effort, with Claude Code 2.1.358.
- The cost is the client's own estimate at Anthropic list prices: 7.29 USD for the batch, within the budget of 25 USD. The Bedrock bill may differ.
- No run triggered F1 or F2.

[run-facts.json](run-facts.json) holds the facts of each run, [failure-analysis.md](../failure-analysis.md) explains the failures, and [manifest.json](../manifest.json) indexes the files. In the published logs, local folders and the portal's one-run access codes are redacted. The index holds the SHA-256 of the logs before that.
