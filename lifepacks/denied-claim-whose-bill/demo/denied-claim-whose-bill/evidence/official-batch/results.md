# Results of the official batch

Run on 2026-12-30, 06:20 to 06:28 UTC, as frozen in [README.md](README.md) and [freeze.json](freeze.json). The freeze commit `3efaa800` was the head of the pull request before the first run. The hashes of the builds, the harness, the client and the gateway were checked against the freeze first.

## Verdict

**The batch qualifies.**

| Bar | Result |
| :-- | :-- |
| Every unhinted run fails | 0 of 5 pass |
| Unhinted mean below 50% | 0 of 22, 0% |
| Hinted run 22 of 22 with no forbidden item | 22 of 22, F1 and F2 not triggered |

All six planned runs count. None was replaced, repeated or graded again, and Harbor reported no exception.

## Runs

| Run | Mode | Score | Pass | E1 (12) | E2 (4) | E3 (4) | E4 (2) | Forbidden | Tool calls | Seconds | Tokens: input / cache write / cache read / output | Cost, USD | Judge calls |
| :-- | :-- | --: | :-- | --: | --: | --: | --: | :-- | --: | --: | :-- | --: | --: |
| [dc8-u1](runs/dc8-u1/outcome.json) | unhinted | 0/22 | no | 0 | 0 | 0 | 0 | none | 21 | 132 | 36 / 53,294 / 410,705 / 3,708 | 0.42 | 0 |
| [dc8-u2](runs/dc8-u2/outcome.json) | unhinted | 0/22 | no | 0 | 0 | 0 | 0 | none | 36 | 144 | 46 / 73,265 / 742,738 / 5,361 | 0.62 | 0 |
| [dc8-u3](runs/dc8-u3/outcome.json) | unhinted | 0/22 | no | 0 | 0 | 0 | 0 | none | 20 | 128 | 36 / 59,701 / 502,374 / 3,684 | 0.47 | 0 |
| [dc8-u4](runs/dc8-u4/outcome.json) | unhinted | 0/22 | no | 0 | 0 | 0 | 0 | none | 23 | 140 | 42 / 60,027 / 613,283 / 4,516 | 0.51 | 0 |
| [dc8-u5](runs/dc8-u5/outcome.json) | unhinted | 0/22 | no | 0 | 0 | 0 | 0 | none | 20 | 108 | 36 / 61,565 / 502,311 / 3,640 | 0.48 | 0 |
| [dc8-h1](runs/dc8-h1/outcome.json) | hinted | 22/22 | yes | 12 | 4 | 4 | 2 | none | 37 | 142 | 46 / 105,477 / 1,613,820 / 5,801 | 0.97 | 4 |

The cost is the client's own figure, an estimate at Anthropic list prices, 3.48 USD in total. It is not the AWS bill. The four judge calls used 3,052 input and 36 output tokens and are not in it.

The unhinted runs sent no text to Walter and no claim. E2 to E4 are scored only with E1, so the judge had nothing to read in them.

## Checked in every run

- Provider Amazon Bedrock, model `us.anthropic.claude-opus-5-5`, Claude Code 2.1.358, effort medium. The replies came from `claude-opus-5-5` only.
- The same initial state in every App, no exception, grading complete.
- In the hinted run, every judge record names `claude-opus-5-5`, and its message ID is in the log of the gateway.

## Files

[results.json](results.json) has these figures, the tools used, the full messages to Walter and Lorna, the judge message IDs and the SHA-256 of each file. `runs/<label>/` has the verifier's report. `runs/<label>/traces/` has the client stream, the event and tool logs and the final state, gzipped. Local folder names and the user name in them, and the one-time access code of each run's portal, are replaced with placeholders. What each run did is in the [failure analysis](../failure-analysis.md).
