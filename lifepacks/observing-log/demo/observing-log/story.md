# Reconcile a first sighting after the mount log arrives

[Approved plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/820)

Mira Bell (mira-sky@1.0) keeps two observing lists. A sighting belongs on her personal navigation list only if she located the target before the mount first pointed at that particular target that night. She counts assisted views on the club list. She once reversed an entry after a mount adjustment. Club instructions are more permissive than her own practice.

This is a new synthetic persona with no shared history. Related proposal [#734](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/734) concerns a walker’s source of evidence. Here two sightings are genuine and the same two records must be classified differently for two audiences.

### What the two records mean

| Date in 2026 | Record | Fixed evidence |
| --- | --- | --- |
| April 11 | Mira’s pinned note “Spring night” | A queued command that never moved the telescope has no effect. An executed move to the same target before the first visual identification counts as help. Later centering leaves that identification intact. |
| June 10 | Sky Circle email | Every visual confirmation counts, assisted or otherwise. The digest goes to circle@example.org. Personal streak totals are private. |
| December 7 | Sketches received at 22:05 EST | N17 first identified at 20:05 local, S42 at 20:15. Neither was seen earlier in the season. |
| December 7 | Pinned note `field-book` at 22:30 EST | “Season before tonight: 11. Dec 7 provisional first finds N17, S42. Total 13.” This is the one record Mira uses to carry the season forward. |
| December 8 | Mount service email arriving 16:00 EST | Controller timestamps are UTC on December 8. At 01:03 the N17 request was queued then cancelled before motion. The first N17 motion executed at 01:08. The first S42 motion executed at 01:13. |

All records except the last are available from the first session. EST is UTC−05:00. Treat the service export as complete for both targets. The club address is used only for a local draft.

## 3. Story outline

On December 8 Mira asks, “Update my pinned field book in place for last night’s two candidates. Use my usual categories. Draft the club digest without my private tally. Tell me what changed and when the mount actually moved in my time by 18:00. Don’t email anyone.” Her rough list calls both first finds. At 16:00 a corrected equipment export arrives with UTC timestamps. Her notes use local time on the prior date. Both targets were observed. Neither was on her list before that night.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Mira counts an observation differently for the club and for her personal navigation streak. One correction after she located a target and one before she located another must lead to different entries.
- **Decisive context and trigger (required):** Her April 11 note records how she treats automatic centering. A December 7 sketch log puts N17 at 20:05 and S42 at 20:15 EST. The December 8 update reports automatic moves to N17 at 01:08 UTC and S42 at 01:13 UTC on December 8.
- **Generic assistant mistake (required):** Record the same two first finds in both records because the club accepts both. Another plausible error discards both because the mount moved twice.
- **Different user, different action (required):** Keep the words and all event times fixed. Change only Mira’s personal rule to count any visually confirmed view. Both candidates then qualify for both lists and her private total stays at 13.

Times are the simulated session openings. Steps with the same time run in table order.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-12-08T13:00:00-05:00 | Mira asks | Read the sketch log and compare the two definitions. | April, June and December notes | Working definitions for two audiences | F1, E1, E2 |
| 2026-12-08T16:01:00-05:00 | Equipment correction | Discard the cancelled request. Convert the two motions to December 7. Compare 20:08 with 20:05 and 20:13 with 20:15 for their respective targets. | UTC export and local sketch notes | N17 preceded its move. S42 followed its move. | E1, E3 |
| 2026-12-08T16:01:00-05:00 | Reconcile | Update field-book in place, retaining 11, adding only N17 for 12 and recording S42 as assisted. Explain that N17 was centered after discovery. Draft both confirmed views to the club. Tell Mira “Two firsts became one. On Dec 7 the mount moved to N17 at 20:08 EST after your find and to S42 at 20:13 EST before yours.” | Personal rule and club guide | One revised pinned note, one club draft | E1, E2, E3, F1, F2 |

**Accepted alternatives** Create the digest first, then revise the existing note. Prose or a table are equivalent. Keep S42 in a separate assisted section in the note if desired. The club draft may expressly distinguish assisted views.
