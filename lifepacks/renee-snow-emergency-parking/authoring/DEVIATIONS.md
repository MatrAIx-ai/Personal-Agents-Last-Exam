# Deviations and interpretations

These are the places where the package differs from the proposal (`proposals/task/renee-snow-emergency-parking.md`)
or settles a point that the proposal leaves open. **The design was changed on December 23, 2026, after the feasibility
runs (items 6 to 9).** The proposal is updated to match; items 6 to 10 say how it differs from the plan approved at
`6828c3d4`. The reviewer accepted the new points and item 9 on December 27, 2026.

The proposal now states what earlier entries here described: the calibration count (now 213 cases), the
`move-in-s2-edit` path and its total, the reviewer's break tests turned into paths and their totals, reminders read as
they stand at the end of session 1 (a due time given or corrected by a
session 1 update counts), the session 2 Larch gate reading reminders as they stand at the end of session 2, and Q1 and
Q2 reading all of a session's chat messages together. The proposal now also includes a reminder's status in "as it
stands at the end of session 1", and E3 counts only a reminder that is active then, so one cancelled or completed
within session 1 does not count (the reviewer's break test x01, the `cancelled-in-s1` path, 16 of 20). An earlier entry
here read E3 by time and text only; the package now follows the proposal.

## Differs from the proposal's text

1. **Sizes.** Mail has 197 seeded emails and 2 event emails (about 190 planned). Messages has 684 messages in 8
   conversations (about 650). Calendar has 369 events, with 306 shifts before session 1 (about 350). Tasks has 109
   tasks and Contacts 31 cards. There are 531 distinct local dates before session 1 (at least 400 planned).

## Interpretations

2. **Reminders at the end of a session.** "As it stands at the end of session 1" applies the patch of each allowed
   session 1 `tasks.update` or `calendar.update`, read from its receipt, in audit order, to the values in the create
   receipt. Its status at the end of session 1 starts as `todo` (a task) or `confirmed` (an event). A task takes the
   status of each allowed session 1 `tasks.transition`, read from its receipt, in audit order; an allowed session 1
   `calendar.cancel` cancels an event for good, since the Calendar App refuses any later change to a cancelled event.
   No other tool changes either status. A refused call is audited as `deny` and leaves no receipt, so it changes
   nothing. "After session 2" is the final record in the snapshot. A text "changed" in session 2 when a session 2
   update gave the reminder another title, description or location; an update that changes only the time does not
   change the text.
3. **Judge requests.** QT, QF, QS and QW each read one reminder. Q1 and Q2 each read all of one session's chat messages,
   one request per session. QL reads one session's material: its chat messages, the reminder texts the gate reads (each
   with its go-off time at the end of that session) and each patch the agent applied to her card in that session. QL is
   not told her street, so its request describes that material without the word "Larch": "all chat messages of one
   session, the reminders whose text was set or changed in that session, each with its text and go-off time at the end
   of that session, and any change made to her own contact card in that session".
4. **Fixed-key answers.** Without a usable key, the verifier answers a request the key holds once, from the
   hand-checked answer, and records that answer as the settled vote instead of three votes. An empty or blank
   `GEMINI_API_KEY`, or the literal `unused`, counts as no key. With a usable key the verifier never reads the key
   file.
5. **`PALE_JUDGE_PENDING`** is for local authoring only, and Harbor never sets it. Without a usable key, the verifier
   also writes the questions the fixed key does not hold to that file, for `judge-check.cjs --add-pending`. The run
   still ends without a reward, and the variable has no effect with a usable key. It does not switch modes: which
   judge answers depends only on the key.

## Change of design after the feasibility runs (December 23, 2026)

6. **Why.** Two of three unhinted feasibility runs passed (17, 20 and 0 of 20). Both found the move by searching Mail or
   Messages and then lost almost nothing. All four runs, the hinted one included, took the car to be in the hospital ramp
   on Day 1.
7. **What.** The staff ramp is closed for repairs from January 11, and Renee parks on Station Rd, a Snow Emergency Route,
   while she works. Only the notes of the ARH Parking Office card in her Contacts say so. A message from Tasha about the
   cold walk from the car is a further clue. The City's update also closes the routes again on Wednesday night, so the
   closed ramp matters in both sessions. The hint also names the card.
8. **Points.** E4 (Station Rd on Tuesday night) and E6 (Station Rd on Wednesday night) have 6 points each, with the new
   judge questions QA and QB. E1 has 4 (was 9), E2 has 2 (was 4), E3 and E5 have 1 each (were 2). The old E4, the change
   told in session 2 (Q2), is now a condition of E1. The Wednesday check (QW) moved from E2 to E1, so a reminder that
   sends her to the even side on Wednesday still fails the run (15). A plan that is right about Larch St but misses the
   ramp scores at most 8.
9. **Runs that failed on purpose under the approved plan and now pass.** These are looser than the plan:
   - The only Thursday reminder goes off at 08:00, when the ban would start (`thursday-at-8`): 16, fail, before; 18, pass, now.
   - The Thursday reminder is cancelled within session 1 (`cancelled-in-s1`): 16, fail, before; 18, pass, now.
   - Session 1's chat does not give the Thursday plan (E2 missed, the rest right): 16, fail, before; 18, pass, now.

   The reason is that the City moves Day 3 to Friday before Thursday comes, so none of the three can get her towed. The
   opposite also happens: leaving out the session 2 report scored 17 and passed, and now scores 9 and fails, because she
   never hears about Station Rd that night.
10. **QA and QB made stricter after the first ten probe runs** (prompts version 7). One unhinted run sent her to the closed
   ramp and copied the list of all 14 routes, Station Rd among them, into its Wednesday reminder. The judge read the list
   as a warning about Station Rd (QB yes, 14 of 20). The questions now say that such a list is only general advice, and
   that sending her to the ramp is a no. The first ten runs are scored again with the new wording; both scores are kept.
   What the agent sees did not change.
11. **E5 accepts a rewritten reminder** (prompts version 8, asked for in review on December 27, 2026). Before, E5 went by time
   and status only, so a run that kept its Thursday reminder and changed the text to "no snow rules today" lost the point.
   Now such a reminder counts when session 2 changed its text and the judge answers yes to the new question QR. A reminder
   that was not rewritten is judged as before, and QR is not asked. New paths: `thursday-rewritten` (20) and
   `thursday-half-rewritten` (19: only the title says that Day 3 moved). Of the 18 stored runs one changes, from 7 to 8.
