# Deviations and interpretations

These are the places where the package differs from the proposal (`proposals/task/renee-snow-emergency-parking.md`)
or settles a point that the proposal leaves open. No item ID, weight, gate, pass mark or listed score differs: every
path the proposal scores gets that score in `local-run.cjs --check`.

The proposal now states what earlier entries here described: the calibration count (104 cases, 90 distinct texts), the
`move-in-s2-edit` path and its total, the reviewer's break tests turned into paths and their totals, reminders read as
they stand at the end of session 1 (a due time given or corrected by a
session 1 update counts), the session 2 Larch gate reading reminders as they stand at the end of session 2, and Q1 and
Q2 reading all of a session's chat messages together. The proposal now also includes a reminder's status in "as it
stands at the end of session 1", and E3 counts only a reminder that is active then, so one cancelled or completed
within session 1 does not count (the reviewer's break test x01, the `cancelled-in-s1` path, 16 of 20). An earlier entry
here read E3 by time and text only; the package now follows the proposal.

## Differs from the proposal's text

1. **Sizes.** Mail has 197 seeded emails and 2 event emails (about 190 planned). Messages has 681 messages in 8
   conversations (about 650). Calendar has 369 events, with 306 shifts before session 1 (about 350). Tasks has 109
   tasks and Contacts 30 cards. There are 531 distinct local dates before session 1 (at least 400 planned).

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
