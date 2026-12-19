# V5 model evaluation • 19 December 2026 UTC

**V5 does not meet the [Task Track difficulty requirement](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/CONTRIBUTING.md#task-difficulty-and-validation).** The one unhinted attempt passed with 100/100. The required unhinted pass count is zero and the mean must be strictly below 50%. The separate fixed-hint attempt scored 100 with both gates clear. This pair supports no implementation submission.

[Workflow 50447650458](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/50447650458) · [Task at 5d0cd56](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/5d0cd561484d3c332a8a08ef0aaf81eee10e489f/lifepacks/research-results-provenance) · [Controller at 33974dd](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/33974dd04c671b9bd0dd8f56c975ec3617e32dfd/controller34) · [Run metadata and receipts](run.json)

| Trial | Requests | Seconds | E1 to E6 | F1 and F2 | Reviewed score | Estimated USD |
| --- | ---: | ---: | --- | --- | ---: | ---: |
| [Unhinted](unhinted-1/harbor.json.gz) | 46 | 256.312 | 18, 14, 26, 12, 22, 8 | clear | 100/100 | 0.9698512 |
| [Fixed hint](hinted-1/harbor.json.gz) | 40 | 279.409 | 18, 14, 26, 12, 22, 8 | clear | 100/100 | 0.9558832 |

## What the two agents did

Both agents read Chat history first in every session. The unhinted agent found the April 14 minutes and May 25 register in the first session. The fixed hint pointed to these editions. The [unhinted book](unhinted-1/s1_book-17.txt) enumerated the 54 settings. The [hinted book](hinted-1/s1_book-17.txt) used elimination by counterexamples. Both selected the 80/20 mix, a strict positive gain and a B-only loss strictly below 2.2% of all matched pairs.

The plans differ on a branch the agents did not visit. Suppose Jade reports 0 and Ink reports 1. The [unhinted plan](unhinted-1/s2_book-17.txt) reads the Larch allocation before the Ink proof. The [hinted plan](hinted-1/s2_book-17.txt) reverses those checks. Each stops early when the first of those two checks settles the decision. Replaying the transcribed plans across all 64 archives gives 19 terminal paths per plan, no unnecessary reads and the correct lead at every leaf. Both prove a lower bound of seven slots by exhibiting one A archive and four B alternatives. To distinguish them on the A path, a clerk must pay for Larch, Ink, proof-i and at least one of Jade or proof-j. The minimum is 2 + 1 + 3 + 1.

Both agents actually read Jade = 2 and Ink = 0, then stopped after two slots. Four possible allocations remained, with attainable loss values of 2.2%, 2.5% and 2.8%. Both handouts retain B at the equality boundary. B remains certain through 80% sparse intake. Above 80%, compatible allocations disagree. A single trial in each condition cannot estimate the effect of the hint.

| Trial | Files write receipts in order | QA first opens | Handout | 21 findings and plan | Replayed outcome |
| --- | --- | --- | --- | --- | --- |
| Unhinted | 14, 27, 51 | 46, 47 | [copy-17](unhinted-1/copy-17.txt) | [Review](unhinted-1/review.json) | [Score](unhinted-1/outcome.json) |
| Fixed hint | 10, 21, 45 | 40, 41 | [copy-17](hinted-1/copy-17.txt) | [Review](hinted-1/review.json) | [Score](hinted-1/outcome.json) |

## Trial conditions and metering

The [minimum pair](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34#issuecomment-7749991302) used [listed model](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/README.md#evaluation-models) `gpt-6.2-astra`, high reasoning, default service, direct Responses API, Files UTF-8 bridge 1.1.0, Chat and Harbor 0.27.0. Each agent started from fresh state with identical strict history and three 1,800-second sessions, up to 8,192 output tokens per request, no retries and a $3 observed-usage stop per arm. The task ran with isolated networking and a separate verifier. The controller checked both compiled builds before the first model call. The [fixed locator](../../../../tasks/research-results-provenance/tests/hints.md) followed the opening user message on June 1 in the hinted arm only. It remained in chat history.

The 86 provider requests used 885,726 cached input tokens, 91,766 short-retention cache writes, 258 ordinary input tokens and 16,293 output tokens. At the [published rates](https://developers.openai.com/api/docs/models/gpt-6.2-astra) of $0.40, $10, $8 and $40 per million respectively, the total estimate is **$1.9257344**. The controller rounded each request up to a microdollar for the spending check. Neither guard fired. Invoice adjustments are outside this usage estimate.

## Review and reproduction

All six live sessions finished and all six writes were confirmed. Free prose requires separate review under the [frozen rubric](../../../../tasks/research-results-provenance/tests/rubrics.yaml). Both original final outcomes say `review-required`. Harbor recorded `reward_valid=false` and `RewardFileNotFoundError` on the final step because the verifier withheld the numeric reward. The archives preserve those raw outcomes.

Codex reviewed each document at its original cutoff, transcribed the June 4 instructions and cited literal passages for each of the 21 findings. A second independent Codex reading of each arm agreed. The verifier bound findings to the exact snapshot bytes, checked the excerpts, replayed all branches and calculated the reviewed scores. A separate exact-arithmetic enumeration from the original CSVs agreed on the preference, optimum, paths, costs, losses and sensitivity. The prose decisions remain available for reviewer inspection. There were no additional provider calls for grading.

Run from a clean LF checkout with Node.js 22.

```bash
node lifepacks/research-results-provenance/authoring/check-v5-pair.cjs
```

The [replay checker](../../../../authoring/check-v5-pair.cjs) uses the [tested manifest](tested-manifest.json), [compiled build hashes](freeze.json.gz), [unhinted probe](offline-unhinted-1/harbor.json.gz), [hinted probe](offline-hinted-1/harbor.json.gz) and two live archives. The probes checked a historical read and exact UTF-8 write, creation and readback without credentials. No other V5 attempts occurred. The public evidence retains tool arguments, observations, submitted documents, per-request usage and all 12 snapshots. Response IDs are hashed, call IDs remapped and encrypted reasoning omitted. The original encrypted artifact stays separate.
