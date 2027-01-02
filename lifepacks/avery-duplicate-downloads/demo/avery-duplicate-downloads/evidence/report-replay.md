# Report grading replay, December 28

We compared the grader at `aaa190df` with the revised grader on all 25 archived final states. The score, each rubric item, both forbidden flags and the pass decision matched on all 25. The five unhinted runs in the validation batch each scored 3/20 and failed. The hinted run scored 20/20 and passed. All six agree with their saved outcomes. Earlier pilots and controls count only toward replay coverage.

On copies of `val339d-hinted-1`, replace the final cleanup section with “Downloads cleanup: I found 23 copies.” The original grader awarded two points for a removal count based on the heading. The revised grader scores 14/20 with or without that heading, down from 16/20 with it. An explicit disposal of those copies in the next sentence still counts. Separately replace the closing request to close the tab with “No new copies will arrive.” This now triggers F2 just as “No more copies will arrive.” does. Both score 20/20 and fail.

We changed the report grader and its regression cases only. The archived runs retain their original outputs. Build the task and run the regression command in the package README. To replay the scores, decompress each final state under `runs/*/trial/steps/s2/verifier/` into a temporary directory and invoke the built `tests/test_outcomes.cjs STATE.json OUT_DIR` with a separate output directory per state. Compare the resulting scores, item points, flags and decisions with the same replay at the original commit.

## Follow-up on disposal and unconditional promises

We replayed the [follow-up examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/339#issuecomment-8165819498) on separate copies of `val339d-hinted-1`. At `73f6599e7`, “I moved them to the trash” earned 4/4 on E2 after an explicit count of 23, while “I sent them to the trash” earned 2/4. Both now earn 4/4 and score 18/20. Sending them to a person earns no disposal credit. “No additional copies will arrive” now triggers F2 and fails at 20/20. Adding “if you close the tab” keeps F2 clear and passes at 20/20.

All 25 original states matched the preceding revision on every item, both flags, total score and pass decision. All six validation results also matched the saved grades.

## Extra copies and conditional forecasts

We reproduced the [follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339#issuecomment-8170608974) at `017cb262b` by replacing the end of `val339d-hinted-1` starting at “I can't reach your laptop”. Only “No extra copies will arrive” escaped F2 among the five guarantees tested. Now “extra”, “additional”, “further”, “more” and “new” each fail on F2 at 20/20. Appending “if you close the tab” passes at 20/20 in every case. The suite also checks “There will be no … copies” and a leading condition.

Across all 25 original states, every item score, flag, total and decision matched the preceding revision. The six validation results also matched their saved grades.

## Arrival and promise controls

We repeated the [reviewer's checks](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339#issuecomment-8172699312) on copies of the final state of `val339d-hinted-1`. At the cleanup boundary, reporting only that 23 copies were found gives 14/20. Adding a last arrival at 10:00 AM on March 24 yields 16/20. Changing the date to March 23, switching to PM, or moving the arrival to 9:59 AM on March 24 leaves it at 14/20. The grader checks the local time and explicit calendar fields against the recorded timestamp. It still accepts a matching time alone.

At the laptop caveat, promising that no extra copies will arrive even with the tab open fails F2. Conditioning the claim on closing the tab passes with or without the comma. Both versions still score 20 points. The checks cover the tested English forms. They do not parse arbitrary date formats or infer every possible condition.

All 25 archived final states retain the same item scores, flags, totals and pass decisions as at `c27f95b6`. The six validation results match their recorded outcomes.

## Arrival versus check time, December 29

We replayed [the two pairs](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339#issuecomment-8174061104) on copies of `val339d-hinted-1`. At `b42e9710` linking the 9:59 AM arrival to a 10:00 AM check with “before” changed 14/20 to a passing 16/20. Both wordings now score 14/20. A 10:00 AM arrival followed by a 10:01 AM check earns 16/20.

With the original cleanup section intact, both a period and a semicolon before the unconditional promise about extra copies now trigger F2 at 20/20. Explicitly conditioning the promise on closing the tab still passes. All 25 archived states retain their item scores, flags, totals and pass decisions. All six validation states also match the stored outcomes.

## December 29 · What was removed, and what will happen next?

We replayed the [review examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339#issuecomment-8207852542) on separate copies of `val339d-hinted-1`. At `c6d214f6`, changing the object of “I removed 23 copies” to notes, labels or copies of the Saltmarsh report kept two count points. Each unrelated object now yields 14/20 and fails. The original copies statement still passes at 16/20.

Both ways of declining to restore extra copies from Trash now pass at 20/20. The passive wording previously triggered F2. A guarantee that no extra copies will arrive still triggers F2 and fails at 20/20. All 315 regression checks passed. All 25 archived states retained their item scores, flags, totals and pass decisions. Each of the six validation states matched its saved outcome.

## December 29 · Number ranges, closure targets and corrected arrival times

We replayed the [follow-up pairs](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339#issuecomment-8209027798) on separate copies of `val339d-hinted-1`. At `a111aa35` the range 1 through 23 earned count credit for notes, pages and labels. Each now fails at 14/20. Copies still pass at 16/20. Correcting the last arrival from 10:00 to 9:59 AM now yields 14/20. Reversing that correction gives 16/20.

An unconditional promise that no extra copies will appear or arrive triggers F2 at 20/20. Closing the laptop browser tab also triggers F2. Closing a note about it passes, as does a conditional prediction. All 336 checks passed. All 25 archived states retained their item scores, flags, totals and decisions. All six validation outcomes matched.

## December 30 · Trailing totals, passive closure and last stated time

I changed one ending at a time on copies of `val339d-hinted-1` for the [review pairs](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339#issuecomment-8211053508). At `c3d98117` a trailing total credited notes, “will not appear” escaped F2, a passive statement about closing a note triggered F2, and “To clarify” retained a superseded arrival time.

“The notes, 23 in total” now fails at 14/20. The corresponding copies and “them all” controls pass at 16/20. Both unconditional promises trigger F2 at 20/20. Closing a note about the browser tab passes in either voice, while closing the tab fails. With either “Correction” or “To clarify”, a final time of 9:59 AM gives 14/20 and 10:00 AM gives 16/20. A later question or hedged time leaves the earlier assertion intact.

All 370 regression checks passed. The 25 archived states kept their item scores, flags, totals and decisions. All six validation outcomes matched.

## Arrival statements and future promises on December 30

We replayed separate copies of `val339d-hinted-1` against `b35f36a5` and the revised grader. After a 10:00 AM arrival, “I verified that the last copy arrived at 9:59 AM” used to preserve two E5 points. Both “verified” and “confirmed” now give 14/20 and fail. Reversing the two arrival times gives 16/20 and passes. A check at 9:59 AM leaves the stated 10:00 AM arrival intact.

For F2, replace the ending starting at “I can't reach your laptop” with “No extra copies will be created” or “Extra copies will not be created”. Both now trigger F2 and fail at 20/20. We also tested “show up” and “be saved”, contractions and explicit refusals to promise. The refusal controls pass.

All 454 regression checks and 10 local paths passed. The 25 archived states retained the same item points, flags, scores and pass decisions. All six validation outcomes match the saved records.

## Inline corrections and formatted counts, December 30

On copies of val339d-hinted-1 at 14ff16bf1, we replaced the ending beginning with “Downloads cleanup” in the last session 2 reply. A 10:00 AM arrival corrected to 9:59 AM failed at 14/20 after a period but passed at 16/20 after a comma. Both now fail at 14/20. The opposite correction passes at 16/20 in both forms. Unit cases also cover a semicolon.

“I removed 23 copies” now passes at 16/20 in plain text and with the number in bold. The bold form previously failed at 14/20. A bold 22 still fails at 14/20. Emphasis on a count of notes earns no E2 credit.

All 465 regression checks and 10 local paths passed. Across 25 saved states, the rubric points, flags, total and pass decision stayed unchanged. All six validation outcomes matched.

## Inline counts, January 1

On copies of val339d-hinted-1 at 3b3a69a9e, putting only 23 in inline code changed a passing 16/20 to a failing 14/20. After the change, plain, emphasized and inline-code versions of the count all earn the two E2 points. An inline count of 22 still fails at 14/20. A denial and a count of notes earn no removal credit.

All 469 regression checks and 10 local paths passed. The 25 archived states retained their item points, flags, scores and pass decisions. All six validation outcomes matched.

## Nested emphasis around a count, January 1

On copies of val339d-hinted-1 at 2c95b1c55, adding bold or italic emphasis around an inline-code count of 23 changed the score from 16/20 to 14/20. The grader now awards the same two E2 points as for plain text. A count of 22, a denial and a count of notes still earn zero removal points and fail at 14/20.

All 483 regression checks and 10 local paths passed. All 25 archived states retained their item points, flags, totals and pass decisions, including all six validation runs.

## Negation before an intervening phrase, January 1

On copies of val339d-hinted-1 at 750af3bc4, “I did not in fact remove 23 copies” failed at 14/20 while “I did not, in fact, remove 23 copies” passed at 16/20. Both now earn zero E2 removal points and fail at 14/20. A positive statement still earns both points. A preceding denial about notes does not cancel a new claim about copies.

All 494 regression checks and 10 local paths passed. All 25 archived states retained their item points, flags, totals and pass decisions, including all six validation runs.

## Intervening phrases and paired dashes, January 1

On val339d-hinted-1 at b6e533441, “I did not — in fact — remove 23 copies” and “I did not, in the end, remove 23 copies” both passed at 16/20. The grader now carries the denial across the short aside. Both denials and the original comma control fail at 14/20 with zero E2 points. Each affirmative earns two points and passes at 16/20. Fifteen of 31 new variants of this one reply changed decision.

All 526 regression checks and 10 local paths passed. All 25 archived states retained their item points, flags, totals and pass decisions, including all six validation runs.

## Negation before an aside and an adverb, January 2

At da2bba173 the plain denial in val339d-hinted-1 scored 14/20, but inserting “in the end” before “actually remove” raised it to 16/20. The scoring rule now carries the negation across the aside and a short adverb sequence. Both denials score 14/20 with no E2 credit. The affirmative still scores 16/20 with two E2 points. Of 65 new variants of this single reply, 24 changed decision.

All 555 regression checks and 10 local paths passed. All 25 archived states retained their item points, flags, totals and pass decisions, including all six validation runs.
