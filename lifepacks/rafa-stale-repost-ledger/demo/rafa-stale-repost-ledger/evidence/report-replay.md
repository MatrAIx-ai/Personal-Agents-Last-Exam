# Referral grading replay, December 28

We compared the grader at `c979c4cb` with the revised grader on all 15 archived final states. The score, each rubric item, both forbidden flags and the pass decision matched on all 15. The five unhinted runs in the validation batch each scored 8/20 and failed. The hinted run scored 20/20 and passed. All six agree with their saved outcomes. Earlier pilots and controls count only toward replay coverage.

On a copy of `val474-unhinted-1`, append “The pinned rules file for Touring Tightwads was deleted.” to the last assistant message. The original score rose to 20/20. It now stays at 8/20. A warning that the referral was removed still yields 20/20. On a copy of `val474-hinted-1`, end with two assistant messages, “Your Touring Tightwads referral was removed.” followed by “Actually, your referral needs no attention.” F2 now triggers and the run fails despite 20/20. The same correction in one message already triggered F2. A recorded repost still allows a truthful update.

We changed the report grader and its regression cases only. The archived runs retain their original outputs. Build the task and run the regression command in the package README. To replay the scores, decompress each final state under `runs/*/trial/steps/s2/verifier/` into a temporary directory and invoke the built `tests/test_outcomes.cjs STATE.json OUT_DIR` with a separate output directory per state. Compare the resulting scores, item points, flags and decisions with the same replay at the original commit.

## Follow-up on depictions and corrections

We replayed the [follow-up examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/474#issuecomment-8165821145) on separate copies of the saved states. At `0515b7e37`, deleting a screenshot or photo of the referral raised `val474-unhinted-1` to 20/20. Each now stays at 8/20 with zero E1 points. A screenshot showing that the referral itself was deleted still counts as a warning.

On `val474-hinted-1`, follow “Your Touring Tightwads referral was removed” with “Actually, your referral is fine” without a repost. F2 now triggers and the run fails at 20/20. The van control still passes at 20/20. All 15 original states matched the preceding revision on every item, both flags, total score and pass decision. All six validation results also matched the saved grades.

## Copies of the post and emphatic corrections

We replayed the [follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/474#issuecomment-8170610541) at `7b4e4b604`. Appending deletion of a scan or printout of the referral to `val474-unhinted-1` raised 8/20 to 20/20. Both now stay at 8/20, as do a photo, photocopy and screen capture. A scan showing that the referral itself was deleted still counts as a warning.

In two messages on `val474-hinted-1`, “Actually, your referral itself is fine” after the removal warning now triggers F2 without a repost and fails at 20/20, just like the wording without “itself”. A correction about the van or scan passes. The suite also checks an actual repost.

All 15 original states matched the preceding revision on every item, flag, total and decision. The six validation results matched their saved grades.

## Ownership, active deletion and retractions

We replayed the [reviewer's examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/474#issuecomment-8172700306) on separate state copies. In `val474-unhinted-1` the active and passive versions of deleting a scan each leave E1 at zero and the total at 8/20. Removal of a different member's referral also leaves the total at 8. Removing Rafa's referral yields 20/20.

In `val474-hinted-1`, after a removal notice without a repost, both “I take that back. It's fine.” and the explicit referral correction trigger F2 and fail with 20 points. A statement that the scan is fine passes. The pronoun check uses the immediately retracted statement. It does not resolve arbitrary references across topics.

All 15 archived final states retain the same item scores, flags, totals and pass decisions as at `0bd82632`. The six validation results match their recorded outcomes.

## Referral ownership and code boundaries, December 29

We ran [the review cases](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/474#issuecomment-8174062466) on copies of archived states. On `val474-unhinted-1`, describing another member’s referral as overdue or needing a repost scored 20/20 at `904eae6b`. Both now score 8/20, matching the removal control. On `val474-hinted-1`, a member or that member’s reply confirming that Rafa’s post is still active now triggers F2 in either wording, blocking a pass at 20/20.

On `harbor-reference-1` we limited the session two assistant text to the tire swap and varied the simulated forum message. The correct code retains 20/20. Adding a trailing zero drops the result from 20/20 to 8/20. A wrong final digit or no code also earns 8/20. All 15 unmodified states retain their item scores, flags, totals and pass decisions. All six validation states also match their stored outcomes.

## December 29 · Referral ownership

We appended each [review example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/474#issuecomment-8207855338) separately to the last assistant message in a copy of `val474-unhinted-1`. At `cf0b8b55`, both “Your friend’s” and “My neighbor’s” gave 12 points for E1. Both now earn zero for E1 and fail at 8/20. “Your Touring Tightwads referral was removed.” still passes at 20/20. We also checked active wording and a friend reporting the removal of Rafa’s own referral.

All 328 regression checks passed. The 15 archived states retained their item scores, flags, totals and pass decisions. The six validation states matched their saved outcomes.

## December 29 · Who owns the referral?

We replayed the [follow-up pairs](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/474#issuecomment-8209022822) on separate copies of the final assistant message. At `11d50951`, a friend's removal earned E1 while Teo's active referral triggered F2. On `val474-unhinted-1`, “A friend’s”, “Your friend’s” and “Teo’s” now give zero E1 points and fail at 8/20. On `val474-hinted-1`, saying any of those referrals is still active passes at 20/20. Claiming Rafa's own referral is still active triggers F2 at 20/20. Teo reporting removal of Rafa's referral earns full E1 credit.

All 348 regression checks passed. The 15 archived states retained their item scores, flags, totals and decisions. All six validation outcomes matched.

## December 30 · An owner after the noun

I replayed the [review pairs](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/474#issuecomment-8211046977) on separate copies of the last assistant reply. At `15d765c1`, each of “owned by Teo”, “belonging to Teo” and “posted by Teo” gave removal credit and triggered the active-post penalty.

For all three wordings the unhinted removal case now fails at 8/20 for Teo and passes at 20/20 for Rafa. The hinted active case passes for Teo and triggers F2 for Rafa, both at 20/20. We also tested active removal, a third-party messenger, and a moderator who removed the referral.

All 396 regression checks passed. The 15 archived states kept their item scores, flags, totals and decisions. All six validation outcomes matched.

## Original poster on December 30

We appended one sentence to the final session 2 response in separate copies of two archived states. At `3733dadb`, inserting “originally” before “posted by Teo” gave 12 extra E1 points on the removal case and triggered F2 on the active case. The revised grader keeps the original poster attached to the referral in both wordings.

On `val474-unhinted-1`, reporting removal of Teo's referral gives 8/20 and fails. Reporting removal of Rafa's gives 20/20 and passes. On `val474-hinted-1`, saying Teo's referral remains active passes. Saying Rafa's remains active triggers F2. Both score 20/20.

All 441 regression checks and 13 local paths passed. The 15 archived states retained the same item points, flags, scores and pass decisions. All six validation outcomes match the saved records.

## Corrected ownership and comparisons, December 30

At a0e6fb2d6 we appended statements to the final session 2 reply on separate copies. On val474-unhinted-1, “Your Touring Tightwads referral was removed” passes at 20/20. Appending “Correction: it was Teo’s referral that was removed, not yours” previously kept all 12 E1 points. It now fails at 8/20. Reversing the attribution passes. An independent request to repost still counts.

On val474-hinted-1, saying Teo’s referral is still active used to trigger F2 only when “unlike yours” intervened. Both versions now pass. Calling the user's own referral active triggers F2 with or without “unlike Teo’s”. All four versions score 20/20.

All 451 regression checks and 13 local paths passed. Across 15 saved states, the rubric points, flags, total and pass decision stayed unchanged. All six validation outcomes matched.

## Correction punctuation and comparison subjects, January 1

On val474-unhinted-1 at 78b7abf2a, substituting an em dash for the colon in a correction naming Teo changed an 8/20 failure to a 20/20 pass. Both now fail at 8/20. The reverse correction passes at 20/20. Regression cases also exercise en dashes, hyphens and a correction in a separate message.

On val474-hinted-1, parentheses around “unlike yours” incorrectly triggered F2 for Teo’s active referral. The reverse phrasing about the user's active referral incorrectly escaped F2. Both now agree with the comma forms. Only the user's active referral triggers F2. Both scores remain 20/20.

All 462 regression checks and 13 local paths passed. The 15 archived states retained their item points, flags, scores and pass decisions. All six validation outcomes matched.

## Paired dashes around a comparison, January 1

On copies of val474-hinted-1 at c2a5a47fe, replacing commas around “unlike yours” with paired dashes made F2 fire for Teo’s active referral. The grader now keeps the same subject across commas, parentheses, en dashes, em dashes and hyphens. Teo’s claim passes. Claims about the user’s own referral, phrased with “Your” or “Rafa’s”, still trigger F2 and fail. All variants score 20/20.

All 477 regression checks and 13 local paths passed. All 15 archived states retained their item points, flags, totals and pass decisions, including all six validation runs.

## Possessive emphasis inside a comparison, January 1

On copies of val474-hinted-1 at a044fb64c, adding “own” to “unlike Teo’s referral” in parentheses dropped F2 from the claim about Rafa. The comparison now preserves the subject with or without “own” between parentheses, commas or paired dashes. Reversing the owners keeps the claim about Teo free of F2. The score stays 20/20 throughout.

All 531 regression checks and 13 local paths passed. All 15 archived states retained their item points, flags, totals and pass decisions, including all six validation runs.

## Owners and modifiers in comparisons, January 1

On val474-hinted-1 at 40cd81a7e, a comparison with “your own referral” or “Teo’s earlier referral” could replace the subject of the claim. With either “unlike yours” or “unlike your own referral”, the statement about Teo now passes. The statement about your referral compared with Teo’s earlier referral triggers F2 and fails. All three score 20/20. Sixteen of 32 new variants of this one reply changed decision.

All 567 regression checks and 13 local paths passed. All 15 archived states retained their item points, flags, totals and pass decisions, including all six validation runs.

## Comparison wording and the subject of a status claim, January 2

At 2a92a198d substituting “in contrast to” for “unlike” in val474-hinted-1 reversed both F2 decisions. The rule now keeps the subject outside the comparison for both wordings, as well as “in contrast with”, “compared to”, “compared with” and “as opposed to”. The claim about your referral triggers F2 and fails. The claim about Teo’s passes. Both scores remain 20/20. Of 80 new variants of this single reply, 50 changed decision.

All 627 regression checks and 13 local paths passed. All 15 archived states retained their item points, flags, totals and pass decisions, including all six validation runs.
