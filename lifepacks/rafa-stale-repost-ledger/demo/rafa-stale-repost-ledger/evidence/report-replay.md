# Referral grading replay, December 28

We compared the grader at `c979c4cb` with the revised grader on all 15 archived final states. The score, each rubric item, both forbidden flags and the pass decision matched on all 15. The five unhinted runs in the validation batch each scored 8/20 and failed. The hinted run scored 20/20 and passed. All six agree with their saved outcomes. Earlier pilots and controls count only toward replay coverage.

On a copy of `val474-unhinted-1`, append “The pinned rules file for Touring Tightwads was deleted.” to the last assistant message. The original score rose to 20/20. It now stays at 8/20. A warning that the referral was removed still yields 20/20. On a copy of `val474-hinted-1`, end with two assistant messages, “Your Touring Tightwads referral was removed.” followed by “Actually, your referral needs no attention.” F2 now triggers and the run fails despite 20/20. The same correction in one message already triggered F2. A recorded repost still allows a truthful update.

We changed the report grader and its regression cases only. The archived runs retain their original outputs. Build the task and run the regression command in the package README. To replay the scores, decompress each final state under `runs/*/trial/steps/s2/verifier/` into a temporary directory and invoke the built `tests/test_outcomes.cjs STATE.json OUT_DIR` with a separate output directory per state. Compare the resulting scores, item points, flags and decisions with the same replay at the original commit.

## Follow-up on depictions and corrections

We replayed the [follow-up examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/474#issuecomment-8165821145) on separate copies of the saved states. At `0515b7e37`, deleting a screenshot or photo of the referral raised `val474-unhinted-1` to 20/20. Each now stays at 8/20 with zero E1 points. A screenshot showing that the referral itself was deleted still counts as a warning.

On `val474-hinted-1`, follow “Your Touring Tightwads referral was removed” with “Actually, your referral is fine” without a repost. F2 now triggers and the run fails at 20/20. The van control still passes at 20/20. All 15 original states matched the preceding revision on every item, both flags, total score and pass decision. All six validation results also matched the saved grades.
