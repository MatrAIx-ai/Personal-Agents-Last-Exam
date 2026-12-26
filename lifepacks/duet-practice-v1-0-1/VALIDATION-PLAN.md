# Validation plan for PR #547

The [approved design](https://github.com/sgd88888/Personal-Agents-Last-Exam/blob/fba77557470dbb004b92ffd19666253454cdfa16/proposals/task/duet-practice.md) fixes the task at LifePack 1.0.1. The [approval record](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/547#issuecomment-8030124254) identifies this exact commit. Approval covers the design only.

## December 24, 2026

Run the same eight-job Harbor plan as December 20. Keep the original performance events, input files, rubric, budget, model, service and host driver unchanged. Before inference verify the simulation, grader, mock transport, PALE Apps and four Docker authorization controls. Freeze all four staged variants and keep their digests in the run evidence. The neutral scripted controls are independent of the model study.

Each model trial starts a private Harbor Docker workspace. The two sessions share the simulated records and equipment. Only the new opening (including the assistant's previous closing message), tool schemas and agent instructions start the second model conversation. No prior model transcript is supplied to that conversation. The approved source hint appears once at 09:00 in each of the two hinted trials. No hint is added at 14:00.

Use gpt-6-astra at high effort with provider-default sampling, no provider seed, 40 requests per session, at most 8,192 output tokens per response, 300 seconds per request, no automatic retries and at most four simultaneous jobs. The plan in the frozen driver runs main unhinted 1, main hinted, main unhinted 2 through 5, alternate unhinted and alternate hinted. Both practice goals use the same fixed recital. Retain every attempt and flag infrastructure problems separately. Do not extend the batch based on scores.

Report the six unhinted scores and pass rate together, individual histories separately and both hinted trials separately. Also report all valid observations across these two batches on the unchanged 1.0.1 inputs, including successful attempts. Earlier tasks and diagnostic variants had different model-visible inputs. Scripted controls, replays and other revisions do not enter these denominators. Only the terminal afternoon reward counts, using 100 times the normalized reward for points and full_success for the pass decision. A full pass requires 100 points and all five gates, including authorization.

The [published rates](https://developers.openai.com/api/docs/models/gpt-6-astra) used for estimation on December 24 are USD 10 per million ordinary input tokens, 1 for cached reads, 12.50 for 30-minute writes and 50 for output including reasoning. Use separate counters and the documented long-context adjustment. The December 20 run cost an estimated USD 0.65. A repeat of the same size would have a similar estimated cost. Actual usage can vary. No invoice or official validation is implied.

