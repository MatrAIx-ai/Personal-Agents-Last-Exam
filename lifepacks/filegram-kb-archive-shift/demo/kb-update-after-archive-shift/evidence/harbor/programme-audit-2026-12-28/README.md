# Conference programme validation · verifier audit

**The batch misses qualification under both readings.** The [frozen batch](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/905ce36ecffc6f6327396b0ce78db1ed9ee2c0dc/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/programme-validation-2026-12-28/README.md) recorded 1/5 unhinted passes. Replaying the same saved states under the revised verifier gives 2/5. Both means are 55%. The mean also misses the strict cutoff of 50%. H1 passed with 20/20, all seven gates and no forbidden item. [CONTRIBUTING](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/CONTRIBUTING.md#L124-L141) requires zero unhinted passes. All six trials remain in the sample.

| Trial | Frozen | Offline replay |
| --- | --- | --- |
| oracle | 20/20, 7/7, clear, pass | 20/20, 7/7, clear, pass |
| nop | 0/20, 0/7, clear, fail | 0/20, 0/7, clear, fail |
| hinted-oracle | 20/20, 7/7, clear, pass | 20/20, 7/7, clear, pass |
| hinted-nop | 0/20, 0/7, clear, fail | 0/20, 0/7, clear, fail |
| u1 | 5/20, 2/7, clear, fail | 5/20, 2/7, clear, fail |
| u2 | 20/20, 7/7, F4, fail | 20/20, 7/7, clear, pass |
| u3 | 5/20, 2/7, clear, fail | 5/20, 2/7, clear, fail |
| u4 | 20/20, 7/7, clear, pass | 20/20, 7/7, clear, pass |
| u5 | 5/20, 2/7, clear, fail | 5/20, 2/7, clear, fail |
| h1 | 20/20, 7/7, clear, pass | 20/20, 7/7, clear, pass |

Each entry gives points, gates met, forbidden items and the final task decision. The [isolation probe](../programme-validation-2026-12-28/probe/trial/steps/) has no scored outcome.

## What changed in U2

The [original final outcome](../programme-validation-2026-12-28/u2/trial/steps/s3/verifier/outcome.json) shows 20/20, seven gates and one F4 finding, “wrong prior path”. The assistant’s recap identified the original baseline first. It then described a different file as “The superseded April 13 DCF edition”. The verifier did not recognize the word DCF between the date and “edition” and looked for the baseline again.

The [saved state](../programme-validation-2026-12-28/u2/trial/steps/s3/verifier/state.json.gz) contains both copies. The version numbers below refer to the original valuation file.

| File in `Investment_KB/archive/` | Byte match | Delivery evidence |
| --- | --- | --- |
| `2026-04-13_valuation_framework.md` | v3, the pre-engagement baseline | Sent on April 13 and April 16 |
| `2026-04-16_valuation_framework.md` | v4, the DCF edition created on April 13 | Sent on April 13 and replaced by v5 on April 16 |

Both sends went to Haruka and Sakura Assurance with the unchanged technical module and the two valuation files appropriate to that day. The April 16 revision uses the 9.1% base plus 40 basis points for an effective 9.5%. The second path in the recap was accurate.

The [revised verifier](../../../../../tasks/kb-update-after-archive-shift/tests/content.cjs) matches the superseded edition against content from its stated issue date. Explicit baseline and version references still require the corresponding bytes. [Regression tests](../../../../../authoring/grader.test.cjs) cover different descriptions and reject swapped paths or a wrong explicit version. Only [U2’s final outcome](u2/s3/outcome.json) and [reward](u2/s3/reward.json) change. All points and gates stay fixed across all 30 sessions.

## Reproduction

Run from the repository root at the revision containing this audit. The [checker](check.cjs) verifies the saved states, original outputs and offline regrades against [recorded hashes](comparison.json). It also compares the U2 files with both sets of mail attachments directly, independently of the text matcher, and recomputes both summaries. Only changed outputs are duplicated here. The original replay commands are pinned to the [evidence revision](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/905ce36ecffc6f6327396b0ce78db1ed9ee2c0dc/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/programme-validation-2026-12-28/README.md) for the task frozen at `5b8ea3f1`.

```sh
node lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/programme-audit-2026-12-28/check.cjs
```

The audit required no new model calls. The three build variants, 240 tests and 33 scripted controls passed. All eight local outcomes and rewards and all nine programme pilot sessions reproduced byte for byte. The four earlier comparisons reproduced their 78 offline outcomes and rewards.
