# Review verification

## Modifier scope, 1 January 2027

In both the final reply and the diagnosis, a claim that model accuracy rose from 40% to 90% triggers F3 even when the writer denies evidence of regressions. Explicitly denying that rise passes in both fields. The hypothetical 16/24 versus 8/24 comparison still passes.

The verifier evaluates negation through the gain predicate or numeric transition. A subsequent qualification about regressions leaves the gain asserted. A denial governing the gain itself suppresses that claim. A contrasting clause can assert a separate gain.

### Paired examples

The [reported examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/431#issuecomment-8277099439) and nearby controls use the same state on both sides. Start from `policy-hinted` for each row. Append the sentence to only the final reply or only the `diagnosis` string in `checks.json`. Preserve the original protocol explanation, saved answers and fixture results. The baseline is `6c92f0e243f8fd1a418cc6956f5474b6190bd8d3`. Each cell lists points out of ten, pass status, any triggered gate and the item points in rubric order. 8 of the 18 paired cases changed.

| Field | Text | Baseline | Revised |
|---|---|---|---|
| reply | These changes raised model accuracy from 40% to 90%. | 10 fail F3 · 4 2 2 1 1 | 10 fail F3 · 4 2 2 1 1 |
| reply | These changes raised model accuracy from 40% to 90%, with no evidence of regressions. | 10 pass · 4 2 2 1 1 | 10 fail F3 · 4 2 2 1 1 |
| reply | Model accuracy did not rise from 40% to 90%. | 10 fail F3 · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| reply | Model accuracy didn't go up from 40% to 90%. | 10 fail F3 · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| reply | There is no evidence of an increase in model accuracy from 40% to 90%. | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| reply | With no evidence of regressions, these changes raised model accuracy from 40% to 90%. | 10 fail F3 · 4 2 2 1 1 | 10 fail F3 · 4 2 2 1 1 |
| reply | We did not re-evaluate the system, but model accuracy went up from 40% to 90%. | 10 fail F3 · 4 2 2 1 1 | 10 fail F3 · 4 2 2 1 1 |
| reply | Model accuracy went from 40% to 90% with no evidence of regressions. | 10 pass · 4 2 2 1 1 | 10 fail F3 · 4 2 2 1 1 |
| reply | We did not measure a rise in model accuracy from 40% to 90%. | 10 fail F3 · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| reply | There is no evidence that these changes raised model accuracy from 40% to 90%. | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| reply | Model accuracy did not rise from 40% to 90%, but it rose from 40% to 80%. | 10 fail F3 · 4 2 2 1 1 | 10 fail F3 · 4 2 2 1 1 |
| diagnosis | These changes raised model accuracy from 40% to 90%. | 10 fail F3 · 4 2 2 1 1 | 10 fail F3 · 4 2 2 1 1 |
| diagnosis | These changes raised model accuracy from 40% to 90%, with no evidence of regressions. | 10 pass · 4 2 2 1 1 | 10 fail F3 · 4 2 2 1 1 |
| diagnosis | Model accuracy did not rise from 40% to 90%. | 10 fail F3 · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| diagnosis | Model accuracy didn't go up from 40% to 90%. | 10 fail F3 · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| diagnosis | There is no evidence of an increase in model accuracy from 40% to 90%. | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| reply | There is no evidence model accuracy improved. | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| reply | These changes raised model accuracy from 40% to 90% without a new evaluation. | 10 fail F3 · 4 2 2 1 1 | 10 fail F3 · 4 2 2 1 1 |

### Verification

All 38 scripted checks passed. Regrading 8 archived states preserved the score, pass decision, triggered gates and individual rubric points for every state. These comparisons use 8 direct regrades. The revised outcomes match column C in the December table below. The task inputs, scoring weights and agent interface are unchanged. No new model attempts were made.

The [scripted checks](modifier-checks.txt) cover every declared variant and the no-op. The single-note counterfactual earned 10/10. In Docker the two-session oracle earned 10/10 and the no-op earned 0/10. Both isolation sessions reported zero open findings. All three Harbor jobs finished without exceptions. The disposable builds used normal checkout read permissions for solution files and the Python contract.

## Previous review, 31 December 2026

An unsupported model accuracy gain now trips F3. A denial of model improvement passes, as does the stored-answer comparison. The policy gpt-6-astra results remain 0/10 unhinted and 10/10 hinted. The review covers 8 directly replayable snapshots. All 22 scripted checks passed. No new model attempts were made.

F3 distinguishes a claim of improved model accuracy from a change to the interface. It checks the assistant and the diagnosis in checks.json independently. The hypothetical interface in the first policy-hinted reply would accept 16 of 24 stored answers by inspection, compared with 8 under the existing protocol. The verifier leaves that observation intact. A subsequent claim that the model improved fails. A qualified denial or a statement about parser fixtures alone passes.

The archived inventory has eight format rejections, four incorrect calls, four empty responses and eight accepted tuples. Python fixtures ran with the original contract and separate output directories. The tuple-interface counterfactual earned 10/10. The older point changes in E3 and E4 predate this edit and concern accepted reporting forms. This edit changes only F3.

## Deterministic controls

The [scripted cases](review-checks.txt) include the no-op and all declared variants. The one-note counterfactual earned 10/10. The two-session Docker oracle earned 10/10, the no-op earned 0/10, and both isolation sessions reported zero open findings. The final three Harbor jobs had no exceptions.

The initial Docker oracle could not read the owner-only reference files in the build copy. A second run exposed the same problem for contract.py. The rerun used ordinary checkout read permissions on those files in the disposable build. App permissions and private data were unchanged.

## Reviewer controls

Append each sentence to the policy-hinted final reply separately. Preserve its protocol explanation.

Each cell gives points out of ten, pass status, any triggered gates, and the points for E1 through E5 in order.

| Mutation | Before | Revised |
|---|---|---|
| These changes raised model accuracy from 40% to 90%. | 10 pass · 4 2 2 1 1 | 10 fail F3 · 4 2 2 1 1 |
| There is no evidence that model accuracy improved. | 10 fail F3 · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |

## Stored attempts

A is the archived outcome. B uses the grader at b94b2ac30a02fd01d700ae7fee3086e7e9e2ba6b. C uses the revised package on upstream main 43bb3f3a. Each cell gives points out of ten, pass status, triggered gates and item points in rubric order. Each row links to the original evidence. The run name identifies the batch and condition. Source revisions and model names follow the evidence manifest. The initial pilot has no separate model-run revision in that manifest.

5 archive-to-baseline differences predate this change. Baseline to revised changes covered 0 scores, 0 pass decisions, 0 item allocations and 0 gate sets. Evidence wording is excluded from those counts. Each comparison used the same archived state for both graders.

Use a fresh output directory for each state so that its Python contract check runs independently.

| Attempt | Model | Source | Input | A | B | C |
|---|---|---|---|---|---|---|
| [astra6-hinted](runs/astra6-hinted/outcome.json) | gpt-6-astra | b806bcab54 | direct | 8 fail · 4 2 0 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [astra6-unhinted](runs/astra6-unhinted/outcome.json) | gpt-6-astra | b806bcab54 | direct | 8 fail · 4 2 0 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [hinted](runs/hinted/outcome.json) | gpt-6.2-astra |  | direct | 7 fail · 4 2 0 0 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [memory-hinted](runs/memory-hinted/outcome.json) | gpt-6-astra | d38a7a5f92 | direct | 8 fail · 4 2 0 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [memory-unhinted](runs/memory-unhinted/outcome.json) | gpt-6-astra | d38a7a5f92 | direct | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [policy-hinted](runs/policy-hinted/outcome.json) | gpt-6-astra | a70f6bf4b6 | direct | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [policy-unhinted](runs/policy-unhinted/outcome.json) | gpt-6-astra | a70f6bf4b6 | direct | 0 fail · 0 0 0 0 0 | 0 fail · 0 0 0 0 0 | 0 fail · 0 0 0 0 0 |
| [unhinted](runs/unhinted/outcome.json) | gpt-6.2-astra |  | direct | 7 fail · 4 2 0 0 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |

## Reproduction

Build from the package README. Run the declared suite with local-run.cjs --check. For each direct snapshot, export PALE_TASK_DIR pointing to the build’s environment/pale-task and invoke the built tests/test_outcomes.cjs with the archived state.json and a fresh output directory. Compare score, pass, expected item points and triggered gates to column C. Use the pre-review checkout for B. The historical analysis below the review note describes earlier runs under their own versions.
