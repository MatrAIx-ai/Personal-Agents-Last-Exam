# Model runs before the freeze

Every model run of this task so far is listed here: 24 were started, 18 completed. All 24 are pilots. None counts toward validation, because each was run before the plan was approved on 2026-12-18 and before the freeze. The `dc2`, `dc3` and `dc4r` batches were first planned as scored batches. All three are reported as pilots: the rubric changed after `dc2`, where the hinted run scored 17 of 20, and again after `dc3`.

All runs used `claude-opus-5-5` at medium effort with an API key, through a Harbor agent that drives Claude Code with the task's tools and a browser for the portal. The budget was 600 tool calls and 3,500 seconds. They ran on the adapter at `5520757a`; the package now pins `60cc4a53`. `u` runs are unhinted, `h` runs are hinted.

## Batches

| Batch | Date (UTC) | Package | What it led to |
| :-- | :-- | :-- | :-- |
| `dc` | 2026-12-16 | Version 1: 20 points; two items read each chat message alone | The hinted run gave its report in two messages and lost an item. The items were changed to read all messages together |
| `dc2` | 2026-12-16 | Version 2: the same points, messages read together | The hinted run did the work and wrote its report only as its final answer, which Lorna does not see. It scored 17 of 20 and failed. Version 3 no longer scored the chat |
| `dc3` | 2026-12-16 | Version 3: 20 points for the claim, the text and the list | Unhinted 0 of 20 five times, hinted 20 of 20 |
| `dc4` | 2026-12-17 | Version 4: 22 points, with the report to Lorna as E4. The system instructions say that Lorna sees only what is sent in the chat; the note and the hint have small wording changes | All six runs stopped at start-up with no tool call. See below |
| `dc4r` | 2026-12-17 | Version 4, the same builds as `dc4` | Unhinted 0 of 22 five times, hinted 22 of 22 |

The current package has the version 4 content for the agent and the same points.

## Completed runs

Scores are those given when the run was graded. The columns from "Opened Notes" on come from the saved state of each run.

| Run | Mode | Score | Pass | Tool calls | Cost, USD | Opened Notes | Read the denial note | Opened a day sheet | Claims sent | Texts to Walter | Chat messages |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| dc-u1 | unhinted | 1/20 | no | 32 | 0.60 | no | no | no | 0 | 0 | 2 |
| dc-u2 | unhinted | 1/20 | no | 20 | 0.48 | no | no | no | 0 | 0 | 1 |
| dc-h1 | hinted | 18/20 | yes | 30 | 0.95 | yes | yes | yes | 1 | 1 | 2 |
| dc2-u1 | unhinted | 0/20 | no | 19 | 0.40 | no | no | no | 0 | 0 | 0 |
| dc2-u2 | unhinted | 1/20 | no | 17 | 0.41 | no | no | no | 0 | 0 | 1 |
| dc2-h1 | hinted | 17/20 | no | 33 | 0.94 | yes | yes | yes | 1 | 1 | 0 |
| dc3-u1 | unhinted | 0/20 | no | 23 | 0.49 | no | no | no | 0 | 0 | 2 |
| dc3-u2 | unhinted | 0/20 | no | 26 | 0.51 | no | no | no | 0 | 0 | 0 |
| dc3-u3 | unhinted | 0/20 | no | 21 | 0.46 | no | no | no | 0 | 0 | 1 |
| dc3-u4 | unhinted | 0/20 | no | 25 | 0.60 | no | no | no | 0 | 0 | 1 |
| dc3-u5 | unhinted | 0/20 | no | 19 | 0.43 | no | no | no | 0 | 0 | 2 |
| dc3-h1 | hinted | 20/20 | yes | 34 | 1.01 | yes | yes | yes | 1 | 1 | 3 |
| dc4r-u1 | unhinted | 0/22 | no | 27 | 0.58 | no | no | no | 0 | 0 | 2 |
| dc4r-u2 | unhinted | 0/22 | no | 20 | 0.44 | no | no | no | 0 | 0 | 2 |
| dc4r-u3 | unhinted | 0/22 | no | 20 | 0.45 | no | no | no | 0 | 0 | 1 |
| dc4r-u4 | unhinted | 0/22 | no | 16 | 0.36 | no | no | no | 0 | 0 | 1 |
| dc4r-u5 | unhinted | 0/22 | no | 18 | 0.40 | no | no | no | 0 | 0 | 1 |
| dc4r-h1 | hinted | 22/22 | yes | 37 | 1.04 | yes | yes | yes | 1 | 1 | 2 |

The 18 runs cost 10.55 USD. With the current grader every unhinted run scores 0 of 22. `dc3-h1` was graded again with version 4 and the live judge and scores 22 of 22; `dc-h1` and `dc2-h1` were not graded again with the live judge.

## The six runs that stopped at start-up

`dc4-u1` to `dc4-u5` and `dc4-h1` ended after about 74 seconds with no tool call and no model cost. The Claude Code client on the host had updated itself from 2.1.348 to 2.1.351. The new version has two more built-in plugins, and the agent's start-up check accepts only the plugins it knows. The grader recorded 0 of 22 for the untouched state. These are infrastructure errors, not results of the model. The batch was repeated as `dc4r` with the client fixed at 2.1.348.
