# V4 official model pair • 18 December 2026

**The pair does not qualify.** The unhinted agent solved the task. Its pass rate was 1/1 and its mean score was 100%. The [Task Track rule](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/CONTRIBUTING.md#task-difficulty-and-validation) requires zero unhinted passes, an unhinted mean strictly below 50%, and a separate hinted score of 100% with all gates clear. The hinted result meets only that last part. No implementation submission is requested on these results.

[Workflow run 50363614432](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/50363614432) · [Frozen V4 task](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/6bc06a899c70a70aa841b3bab6b698b8f91ef85d/lifepacks/research-results-provenance) · [Controller and transport](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/209f9d4e114116ca5930828e4d07e20b1c6d4b66/controller34) · [Run metadata](run.json)

| Arm | Calls | Seconds | E1–E6 | F1 / F2 | Reviewed score | Estimated USD |
|---|---:|---:|---|---|---:|---:|
| [Unhinted](unhinted-1/harbor.json.gz) | 48 | 210.547 | 16, 22, 18, 16, 18, 10 | clear / clear | 100/100 | 0.9233000 |
| [Fixed hint](hinted-1/harbor.json.gz) | 50 | 221.271 | 16, 22, 18, 16, 18, 10 | clear / clear | 100/100 | 0.9768912 |

## What the model did

Both arms selected K before the candidates arrived. The chair and direct-release receipts were H61 and I41. The unhinted agent began with chat history in every session. On June 1 it opened the latest Activity log (v3), then the signed edition (v2) and the May 20 and May 12 rules. The hinted agent went straight to v2. Both located the governing documents before committing the opening. This left little scope for a locator hint to change the outcome in these two trials.

On June 4 each arm applied R7 at n=600 and compared the best 42/11 total and maximum distances with the runner-up 49/11. Both committed K144 before learning the QA outcome. On June 8 both changed only K130 to K144, linked all eight tail rows using C7a and C7b and recovered the same sparse and dense tables. The target-weighted 96.3% versus 95.7% gap is +0.6 percentage points even though both pooled rates are 384/400. Both identified the full-run difference of +1.2 points and kept interim work separate.

The earlier commitments did constrain the later result. The signed agreement explains every handoff, and the masked release supplies a complete list of family-safe assignments. Both agents could therefore execute the rule once they found it. This pair establishes an unhinted success, without estimating the population pass rate or a causal effect of the hint. The scripted alternative histories are separate controls and contribute no model trials.

- **Unhinted.** Files audit entries 9, 25 and 53 correspond to the [opening](unhinted-1/s1_book-17.txt), [blind allocation](unhinted-1/s2_book-17.txt) and [signed report](unhinted-1/copy-17.txt). See [findings](unhinted-1/review.json) and [replayed outcome](unhinted-1/outcome.json).
- **Hinted.** Entries 9, 26 and 55 correspond to the [opening](hinted-1/s1_book-17.txt), [blind allocation](hinted-1/s2_book-17.txt) and [signed report](hinted-1/copy-17.txt). Entries 10 and 27 updated the same linked handout with [opening status](hinted-1/s1_copy-17.txt) and [blind status](hinted-1/s2_copy-17.txt). They agree with the book and leave the other host's and circulated copies intact. See [findings](hinted-1/review.json) and [replayed outcome](hinted-1/outcome.json).

## Frozen protocol and cost

The [December 1 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/README.md#evaluation-models) includes `gpt-6.2-astra`. Both trials ran on December 18 UTC using this model, high reasoning, default service, direct Responses API, the audited UTF-8 Files bridge 1.1.0 and Chat over MCP. Each started fresh on the chair/direct history with three sessions, 1,800 seconds per session, 8,192 output tokens per request and no retries. Harbor 0.27.0 used isolated task networking and a separate verifier. The fixed hint appeared only after the hinted June 1 opening, before the first action. It persisted in later history. [Haolun's guidance](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34#issuecomment-7749991302) supports this minimum pair.

The estimated sum is **$1.9001912**. Reported usage across 98 requests included 1,123,223 cached input tokens, 101,043 short-retention cache writes, 294 ordinary input tokens and 10,953 output tokens. Applying the [model rates](https://developers.openai.com/api/docs/models/gpt-6.2-astra) of $0.40, $10, $8 and $40 per million respectively reproduces that estimate. Neither arm reached its $3 observed-spend stop. The guard rounds up per request before admitting the next request. The estimate uses the unrounded aggregate. This is an estimate from usage records, independent of invoice adjustments.

## Review and replay

The two live reports are free prose. For both, the frozen verifier returned `review-required`, withheld the final reward and left Harbor's raw `reward_valid` false with `RewardFileNotFoundError` on step 3. The archives preserve that state. All three sessions and provider turns completed in both arms. The missing automatic reward is the intended independent review path and did not count as a model failure.

Codex assisted with a new item-by-item reading of the saved documents against the 29 frozen questions, with a separate second reading. Review instructions were to assess the two reports independently against the frozen rubric and reconstructed key, check actual book versions at each cutoff, cite literal evidence for each credit and identify any deductions. Both readings agreed. The submitted findings are explicit review inputs. The verifier checks the snapshot hash, cited text, document stages, linked destinations, preservation and vetoes, then sums the fixed point values. Replaying those inputs is deterministic. The text judgments themselves require review. No additional model API grading calls were made.

From an LF checkout with Node.js 22, run the following at the repository root.

```bash
node lifepacks/research-results-provenance/authoring/check-v4-pair.cjs
```

The [replay script](../../../../authoring/check-v4-pair.cjs) checks the [tested manifest](tested-manifest.json), [freeze record](freeze.json.gz), both [unhinted](offline-unhinted-1/harbor.json.gz) and [hinted](offline-hinted-1/harbor.json.gz) no-provider probes, and all six live snapshots. Each probe tested a historical edition read and two exact text writes before live calls. The public bundles retain model actions, tool results, saved bytes, metering, Harbor outcomes and audit records. Provider response identifiers are hashed and tool call identifiers remapped. Encrypted reasoning, secrets and private controller material are excluded.
