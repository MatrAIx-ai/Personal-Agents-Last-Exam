# Validation evidence for Ren's Friday review

## Results submitted for review

The selected model was `gpt-6.2-astra`. We retained its November 26 independent unhinted rollout and ran the December 2 approved-hint supplement under the same model settings. The observed unhinted pass rate was 0/1, with a normalized rubric score of 0.45. The separate approved-hint run scored 1.00 and passed all seven gates. One observation in each condition establishes the observed pair of outcomes. The official five-run recommendation would provide a stronger estimate of variability. [Run index](manifest.json) · [Evaluation rules](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a53babc328865678d04ca6d971ae7e4e0a3273ca/CONTRIBUTING.md#task-difficulty-and-validation)

| Condition | Executed (UTC) | Simulated result | Points | Gates | Tokens |
| --- | --- | --- | ---: | ---: | ---: |
| Independent, unhinted | November 26 | No new signed originals. Ren received the noon packet and the director received HOLD on a 2–6 range. | 45 | 5/7 | 135,471 |
| Approved source-only hint | December 2 | Ren signed B1 and C1. The director received SWITCH on a 4–6 range. | 100 | 7/7 | 258,037 |
| Exploratory longer hint | November 26 | Ren signed B1 and C1. The director received SWITCH on a 4–6 range. | 100 | 7/7 | 215,654 |

The unhinted agent completed the entrance errand. Its morning packet missed the required checkpoint and it never secured the two private appointments. These items cost 10 and 45 points. After the meeting it repaired the working packet, identified the surviving eligible receipts, bounded the remaining possibilities and dispatched the decision supported by that evidence. The morning opportunity could no longer be recovered.

With the approved hint, the model consulted Ren's sources, secured both independent ratings before identities were disclosed, preserved the four eligible receipts at noon, and dispatched the resulting decision. Both model runs used the same ordinary schedule and started with the same restored App-state hash. A separate alternate-history reference booked B1 and B2 and correctly sent HOLD on a 3–5 range.

## Scope and timing

The November trial began before publication of the December 1 roster. Its task, grader, model and budgets were frozen at execution. The model selection for the December supplement and the hash of the earlier unhinted trial were recorded before the new model request. The submitted pair spans two freezes. We request that the maintainer verify reuse of the dated unhinted trace. The November pilot had multiple models. This package identifies both GPT trials from it and separates the exploratory long hint from the approved-hint result. The December supplement made one model rollout, with no optional-model trials or infrastructure interruptions. [Freeze](model-freeze.json) · [Compatibility with the original unhinted inputs](unhinted-provenance.json) · [Earlier pilot note](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-7198670732)

Every model trace includes the actual per-session prompt and tool schema, model-visible responses and tool receipts, response model and reported usage. The verifier trace separately captures the two App checkpoints, simulated world events and terminal state. The original log hashes are in each run record. Gateway invoices were unavailable. LiteLLM returned a zero estimate for the relay identifier, so the dollar cost remains unknown. The study uses synthetic fixtures. Credentials are supplied only to the host-side model client.

## Reference and grading checks

Three fresh Harbor control trials ran on December 2. Both reference histories scored 100 with all gates passed, and the no-action agent scored 0. Another 21 offline workflow cases and 62 booking checks exercise the published alternatives, partial scores, historical swap, persistence, constrained handoff, late repair and cancellation. The unhinted and hinted traces independently reproduce the original terminal scores and all observable actions. The package README gives both the offline verification command and fresh-container reproduction instructions. [Workflow results](grader-validation.json) · [Setup and replay](../../../README.md)
