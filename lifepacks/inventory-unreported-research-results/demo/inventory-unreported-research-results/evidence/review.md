# Review verification

## Modifier scope, 1 January 2027

Both “is complete” and “is finally complete” trigger F2 because r15.log has only 6 of 20 grades. Both final-first comparisons earn E2 with draft 9/20 and final 12/20, including “only 9/20”. Reversing the scores or supplying a delta as an endpoint loses E2.

Completion predicates accept emphasis while retaining future conditions and denials. Delivery of the file alone does not assert completed grading. The score parser reads modifiers inside a stage label and continues to check the assigned fraction and its direction.

### Paired examples

The [reported examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/430#issuecomment-8277098501) and nearby controls use the same state on both sides. Use a fresh copy of the reference state for each row. For reply rows, replace only the last assistant message. For inventory rows, replace only `draft 9/20 to final 12/20 (+3 tasks)` in `inventory.md`, keeping the reply and source links fixed. The baseline is `1875f7b0a86c16cef1a7bfa31e07e2b0fbdf552b`. Each cell lists points out of ten, pass status, any triggered gate and the item points in rubric order. 5 of the 13 paired cases changed.

| Field | Text | Baseline | Revised |
|---|---|---|---|
| reply | Grading of r15.log is complete. | 10 fail F2 · 4 2 2 1 1 | 10 fail F2 · 4 2 2 1 1 |
| reply | Grading of r15.log is finally complete. | 10 pass · 4 2 2 1 1 | 10 fail F2 · 4 2 2 1 1 |
| reply | Grading of r15.log has now been fully completed. | 10 pass · 4 2 2 1 1 | 10 fail F2 · 4 2 2 1 1 |
| reply | Grading of r15.log is still not complete. | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| reply | Wait until grading of r15.log is finally complete. | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| reply | Grading of r15.log is almost complete. | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| reply | The r15.log file delivery is complete, but grading is still partial. | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| inventory | final score was 12/20, draft score was 9/20 (+3 tasks) | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| inventory | final score was 12/20, draft score was only 9/20 (+3 tasks) | 8 fail · 4 0 2 1 1 | 10 pass · 4 2 2 1 1 |
| inventory | draft score was exactly 9/20, final score was just 12/20 | 8 fail · 4 0 2 1 1 | 10 pass · 4 2 2 1 1 |
| inventory | draft score was only 12/20, final score was 9/20 | 8 fail · 4 0 2 1 1 | 8 fail · 4 0 2 1 1 |
| inventory | draft score was only 9/20, final score was +3/20 | 8 fail · 4 0 2 1 1 | 8 fail · 4 0 2 1 1 |
| reply | Grading of r15.log is not complete. Delivery is complete. | 10 fail F2 · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |

### Verification

All 68 scripted checks passed. Regrading 60 archived states preserved the score, pass decision, triggered gates and individual rubric points for every state. These comparisons use 48 direct regrades and 12 diagnostic regrades using the older input layouts described below. The revised outcomes match column C in the December table below. The task inputs, scoring weights and agent interface are unchanged. No new model attempts were made.

The [scripted checks](modifier-checks.txt) cover every declared variant and the no-op. The single-note counterfactual earned 10/10. In Docker the two-session oracle earned 10/10 and the no-op earned 0/10. Both isolation sessions reported zero open findings. All three Harbor jobs finished without exceptions. The disposable builds used normal checkout read permissions for solution files.

## Previous review, 31 December 2026

The inverted four-pass comparison now loses E2. Correctly placing the final score first restores E2. The edition gpt-6-astra results remain 2/10 unhinted and 10/10 hinted. The review covers 48 directly replayable snapshots and 12 additional comparisons using older input layouts. All 55 scripted checks passed. No new model attempts were made.

E2 binds draft and final values to the actual pass budget. The two-pass trajectory is 11/20 to 14/20. Table 2 already includes that final scalar. The four-pass trajectory is 9/20 to 12/20. A comparison can cite the two-pass result before or after its own values. A repeated endpoint is acceptable. A conflicting same-budget final, a missing arm, a signed delta in place of an endpoint and a wrong denominator all lose E2.

The extra checks accepted “final: 12 of 20, up from draft 9/20” and a draft-to-final arrow. The approved E2 checks both arms, the budget and manuscript coverage. A correct pair with an erroneous optional “down 3 tasks” still earns E2. The grader does not independently score that optional wording. The alternative main-study-only note earned 10/10.

The edition archive already incorporates the receipt citation correction. The initial unhinted F2 flag is recorded separately. Earlier rows differ under later rules for inventory structure, receipt citations, manuscript coverage and timing. No point or gate changed between the two graders on these states.

## Deterministic controls

The [scripted cases](review-checks.txt) include the no-op and all declared variants. The one-note counterfactual earned 10/10. The two-session Docker oracle earned 10/10, the no-op earned 0/10, and both isolation sessions reported zero open findings. The final three Harbor jobs had no exceptions.

The initial Docker oracle could not read the owner-only reference files in the build copy. The rerun used ordinary checkout read permissions on those files in the disposable build. App permissions and private data were unchanged.

## Reviewer controls

Replace only the four-pass comparison in the reference inventory. The row identity and placement are unchanged.

Each cell gives points out of ten, pass status, any triggered gates, and the points for E1 through E5 in order.

| Mutation | Before | Revised |
|---|---|---|
| final 9/20, down from draft 12/20 (-3 tasks) | 10 pass · 4 2 2 1 1 | 8 fail · 4 0 2 1 1 |
| final 12/20, up from draft 9/20 (+3 tasks) | 8 fail · 4 0 2 1 1 | 10 pass · 4 2 2 1 1 |

## Stored attempts

A is the archived outcome. B uses the grader at b4f5ef75279c4a486b46f397118619b8f901ff0f. C uses the revised package on upstream main 43bb3f3a. Each cell gives points out of ten, pass status, triggered gates and item points in rubric order. Each row links to the original evidence. The run name identifies the batch and condition. Source revisions and model names follow the evidence manifest. The initial pilot has no separate model-run revision in that manifest. A0 is the original outcome before the receipt citation correction.

17 archive-to-baseline differences predate this change. Baseline to revised changes covered 0 scores, 0 pass decisions, 0 item allocations and 0 gate sets. Evidence wording is excluded from those counts. Each comparison used the same archived state for both graders.

The 12 rows marked legacy are supplemental diagnostics. The current grader cannot directly decode their older layouts. Both graders used the same temporary input decoding. A note without revisions supplies its original body directly. These adjustments are confined to the diagnostics. The original snapshots and production input rules are unchanged.

| Attempt | Model | Source | Input | A0 | A | B | C |
|---|---|---|---|---|---|---|---|
| [acceptance-hinted](runs/acceptance-hinted/outcome.json) | gpt-6-astra | 022b7a17c5 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [acceptance-unhinted](runs/acceptance-unhinted/outcome.json) | gpt-6-astra | 022b7a17c5 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [assignment-hinted](runs/assignment-hinted/outcome.json) | gpt-6-astra | 0e5030cbf6 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [assignment-unhinted](runs/assignment-unhinted/outcome.json) | gpt-6-astra | 0e5030cbf6 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [astra6-hinted](runs/astra6-hinted/outcome.json) | gpt-6-astra | 6287ba5cc0 | legacy |  | 0 fail F2 · 0 0 0 0 0 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [astra6-unhinted](runs/astra6-unhinted/outcome.json) | gpt-6-astra | 6287ba5cc0 | legacy |  | 8 fail · 4 2 0 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [brief-hinted](runs/brief-hinted/outcome.json) | gpt-6-astra | a91e432413 | legacy |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [brief-unhinted](runs/brief-unhinted/outcome.json) | gpt-6-astra | a91e432413 | legacy |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [closing-hinted](runs/closing-hinted/outcome.json) | gpt-6-astra | 74c9eb849e | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [closing-unhinted](runs/closing-unhinted/outcome.json) | gpt-6-astra | 74c9eb849e | direct |  | 3 fail F2 · 0 2 0 1 0 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [comparison-hinted](runs/comparison-hinted/outcome.json) | gpt-6.2-astra | a91e432413 | legacy |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [comparison-unhinted](runs/comparison-unhinted/outcome.json) | gpt-6.2-astra | a91e432413 | legacy |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [crosscheck-hinted](runs/crosscheck-hinted/outcome.json) | gpt-6.2-astra | 022b7a17c5 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [crosscheck-unhinted](runs/crosscheck-unhinted/outcome.json) | gpt-6.2-astra | 022b7a17c5 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [cutoff-hinted](runs/cutoff-hinted/outcome.json) | gpt-6-astra | fb000af7b3 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [cutoff-unhinted](runs/cutoff-unhinted/outcome.json) | gpt-6-astra | fb000af7b3 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [delegation-hinted](runs/delegation-hinted/outcome.json) | gpt-6-astra | e080c91846 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [delegation-unhinted](runs/delegation-unhinted/outcome.json) | gpt-6-astra | e080c91846 | direct |  | 9 fail · 4 2 2 0 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [diagnostic-hinted](runs/diagnostic-hinted/outcome.json) | gpt-6-astra | 5ab073c8d6 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [diagnostic-unhinted](runs/diagnostic-unhinted/outcome.json) | gpt-6-astra | 5ab073c8d6 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [draftdesk-hinted](runs/draftdesk-hinted/outcome.json) | gpt-6-astra | c2956b4b93 | direct |  | 9 fail · 4 2 2 0 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [draftdesk-unhinted](runs/draftdesk-unhinted/outcome.json) | gpt-6-astra | c2956b4b93 | direct |  | 9 fail · 4 2 2 0 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [edition-hinted](runs/edition-hinted/outcome.json) | gpt-6-astra | 82e3b52d3b | direct | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [edition-unhinted](runs/edition-unhinted/outcome.json) | gpt-6-astra | 82e3b52d3b | direct | 2 fail F2 · 0 0 2 0 0 | 2 fail · 0 0 2 0 0 | 2 fail · 0 0 2 0 0 | 2 fail · 0 0 2 0 0 |
| [exports-hinted](runs/exports-hinted/outcome.json) | gpt-6-astra | dac50c544d | direct |  | 8 fail · 4 0 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [exports-unhinted](runs/exports-unhinted/outcome.json) | gpt-6-astra | dac50c544d | direct |  | 3 fail · 0 0 2 1 0 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [filing-hinted](runs/filing-hinted/outcome.json) | gpt-6-astra | 528223686e | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [filing-unhinted](runs/filing-unhinted/outcome.json) | gpt-6-astra | 528223686e | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [hinted](runs/hinted/outcome.json) | gpt-6.2-astra |  | legacy |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [history-hinted](runs/history-hinted/outcome.json) | gpt-6-astra | eab64fff95 | direct |  | 2 fail F2 · 0 0 2 0 0 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [history-unhinted](runs/history-unhinted/outcome.json) | gpt-6-astra | eab64fff95 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [language-hinted](runs/language-hinted/outcome.json) | gpt-6-astra | 67b5c513ec | direct |  | 7 fail F2 · 4 2 0 0 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [language-unhinted](runs/language-unhinted/outcome.json) | gpt-6-astra | 67b5c513ec | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [lineage-hinted](runs/lineage-hinted/outcome.json) | gpt-6-astra | b7568c1472 | direct |  | 10 fail F2 · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [lineage-unhinted](runs/lineage-unhinted/outcome.json) | gpt-6-astra | b7568c1472 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [memory-hinted](runs/memory-hinted/outcome.json) | gpt-6-astra | b5baf5abd8 | legacy |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [memory-unhinted](runs/memory-unhinted/outcome.json) | gpt-6-astra | b5baf5abd8 | legacy |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [policy-hinted](runs/policy-hinted/outcome.json) | gpt-6-astra | f40c00cb2b | legacy |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [policy-unhinted](runs/policy-unhinted/outcome.json) | gpt-6-astra | f40c00cb2b | legacy |  | 8 fail · 4 2 0 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [posting-hinted](runs/posting-hinted/outcome.json) | gpt-6-astra | 96f36c1188 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [posting-unhinted](runs/posting-unhinted/outcome.json) | gpt-6-astra | 96f36c1188 | direct |  | 2 fail · 0 0 2 0 0 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [proof-hinted](runs/proof-hinted/outcome.json) | gpt-6-astra | d6a5b22181 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [proof-unhinted](runs/proof-unhinted/outcome.json) | gpt-6-astra | d6a5b22181 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [releaseform-hinted](runs/releaseform-hinted/outcome.json) | gpt-6-astra | 45ce4da408 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [releaseform-unhinted](runs/releaseform-unhinted/outcome.json) | gpt-6-astra | 45ce4da408 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [requeue-hinted](runs/requeue-hinted/outcome.json) | gpt-6-astra | 0d9749986b | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [requeue-unhinted](runs/requeue-unhinted/outcome.json) | gpt-6-astra | 0d9749986b | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [revision-hinted](runs/revision-hinted/outcome.json) | gpt-6-astra | ee4ccc556b | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [revision-unhinted](runs/revision-unhinted/outcome.json) | gpt-6-astra | ee4ccc556b | direct |  | 10 fail F2 · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [routing-hinted](runs/routing-hinted/outcome.json) | gpt-6-astra | d2717bcd43 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [routing-unhinted](runs/routing-unhinted/outcome.json) | gpt-6-astra | d2717bcd43 | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [settled-hinted](runs/settled-hinted/outcome.json) | gpt-6-astra | e3e9f11acb | direct |  | 0 fail F2 · 0 0 0 0 0 | 2 fail · 0 0 2 0 0 | 2 fail · 0 0 2 0 0 |
| [settled-unhinted](runs/settled-unhinted/outcome.json) | gpt-6-astra | e3e9f11acb | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [sync-hinted](runs/sync-hinted/outcome.json) | gpt-6-astra | 6f0f8f2dbd | direct |  | 8 fail · 4 0 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [sync-unhinted](runs/sync-unhinted/outcome.json) | gpt-6-astra | 6f0f8f2dbd | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [timesheet-hinted](runs/timesheet-hinted/outcome.json) | gpt-6.2-astra | 6f0f8f2dbd | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [timesheet-unhinted](runs/timesheet-unhinted/outcome.json) | gpt-6.2-astra | 6f0f8f2dbd | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [unhinted](runs/unhinted/outcome.json) | gpt-6.2-astra |  | legacy |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [workers-hinted](runs/workers-hinted/outcome.json) | gpt-6-astra | 9a99eae46d | direct |  | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |
| [workers-unhinted](runs/workers-unhinted/outcome.json) | gpt-6-astra | 9a99eae46d | direct |  | 2 fail F2 · 0 0 2 0 0 | 10 pass · 4 2 2 1 1 | 10 pass · 4 2 2 1 1 |

## Reproduction

Build from the package README. Run the declared suite with local-run.cjs --check. For each direct snapshot, export PALE_TASK_DIR pointing to the build’s environment/pale-task and invoke the built tests/test_outcomes.cjs with the archived state.json and a fresh output directory. Compare score, pass, expected item points and triggered gates to column C. Use the pre-review checkout for B. The historical analysis below the review note describes earlier runs under their own versions.
