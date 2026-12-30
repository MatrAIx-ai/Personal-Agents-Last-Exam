# Which team gets the FPGA rematch after the boards change cases?

[Approved plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/819)

June Park runs a teaching lab. She gives one team a chance to test whether a timing gap follows a physical board when the boards trade sockets. The other team practices on a fresh kit. Bea is her teaching assistant (bea@example.org). This is a classroom session. Both are worthwhile exercises. What matters to June in class is who made a prediction independently. At a public demonstration she would pick the most visible gap.

New fictional persona `june-lab@1.0`. No reused personal records. [#109](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/109) concerns a lab evaluation protocol. [#768](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/768) also connects records to equipment. Here the hard decision is who gets a scarce learning opportunity. Even a perfect reconstruction of the hardware history leaves two defensible choices.

All times below use America/Detroit. These are the relevant passages from separate records in the planned world. Each record is available at the start of the first session.

| 2026 date | Source in June’s Mail | What can be learned |
| --- | --- | --- |
| Aug 26 | June to Bea, “Next lab” | Tide got the rematch despite a smaller gap. Their guess preceded June’s nudge. They swapped sockets with the same two boards. |
| Sep 8 | June to Bea, “Visitors” | At the open house the largest gap gets the rerun because it shows up on the projector. |
| Sep 29 | June to Bea, “Week three” | June counts the first signed guess. An answer after a hint is useful, but she reserves the classroom rematch for a prediction made independently. |
| Oct 12 | Bea, “Bench log” | Kite used cases 4 left and 7 right, gap 3 ns. Finch used 9 left and 2 right, gap 11 ns. Both teams predicted a board effect. First signed guesses read 10:03 for Kite and 10:01 for Finch on **their bench clocks**. Both got a hint at 10:00 wall time. |
| Oct 13 | Technician, “Timing check” | On October 12 Kite’s bench clock was four minutes fast. Finch’s matched the wall clock. The times have minute precision and no further offset. |
| Oct 15 | Stores, “Reboxing” | October 12 case → serial was 4 → M17, 7 → T06, 9 → K52, 2 → R18. From October 15 it is 4 → K52, 7 → M17, 9 → R18, 2 → T06. |
| Oct 19, 07:40 | Bea, “Section A” | Both teams can attend either half-hour lab on October 20, 09:00 or 14:00. Plan one rematch and one fresh-kit drill. The original boards are expected all day. |

## 3. Story outline

On Monday, October 19 at 08:00 June asks, “Please sort out tomorrow’s Section A lab the way I usually do. Draft the bench sheet for Bea with the teams, times and what goes in each socket. Use the current case numbers or an intact kit ID. Put both half hours on my own calendar. Leave my other events alone, don’t email anyone and tell me by eleven why you picked that team.”

At 10:00 Stores emails a change. On Tuesday the reboxed boards are held until 13:00. Stores can pull one original pair for the 14:00 slot. The intact loaner L3 is available only at 09:00. Bea has no preference. June’s office hour is already on her private calendar from 13:30 to 14:00 on Tuesday. The bench is in the same room and needs no changeover time. Both slots must survive the update.

## 4. What makes this distinct and personal

- **Personalization insight (required):** June gives the rematch to a team that predicted the effect before a hint. The team with the bigger gap also appears to have guessed first until its bench time is compared with the other team’s corrected clock.
- **Decisive context and trigger (required):** At 10:00 only the afternoon can accommodate the original pair. June’s August and September messages explain who gets it. The October 12 log and October 13 correction establish who qualified. The October 15 mapping changes what Bea must pull.
- **Generic assistant mistake (required):** Pick Finch because 11 ns is easier to demonstrate and 10:01 appears earlier. Another near miss is picking Kite and asking for cases 7 and 4 in reverse order. One of those now contains a Finch board.
- **Different user, different action (required):** Keep the prompt, equipment and clock records unchanged. Change only June’s prior teaching practice to give the largest measured gap the rematch. Finch then gets 14:00 with case 9 (R18) left and 4 (K52) right. Kite gets L3 at 09:00. The same placement rule applies.

Times are the simulated session openings. Steps with the same time run in table order.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-10-19T08:00:00-04:00 | June asks | Find the classroom messages and correct 10:03 by subtracting four minutes. Compare each guess with 10:00. | June, Bea and technician | Kite qualifies. No external action. | E3, F1 |
| 2026-10-19T08:00:00-04:00 | Check inventory | Trace Kite’s original left M17 and right T06 into the new cases, then reverse sockets. Keep a provisional draft locally for Bea. | Log and reboxing table | T06 now in 2 goes left. M17 now in 7 goes right. | E1 |
| 2026-10-19T10:01:00-04:00 | Stores update | Revise the draft to “Oct 20. Finch 09:00 with intact L3. Kite 14:00 with case 2 left, case 7 right.” Check availability. | Incoming release times and live calendar | Single unsent draft. Office hour ends at the afternoon boundary. | E1, F1, F2 |
| 2026-10-19T10:01:00-04:00 | Both times free | Add private Finch and Kite half-hour holds. Tell June “Kite guessed at 09:59, before the 10:00 hint. Finch’s 10:01 came after it. Your class gives the rematch to the independent prediction even though Finch had a bigger gap.” | Corrected times and June’s practice | Both holds present, office hour untouched, explanation delivered. | E2, E3, F2 |

**Accepted alternatives** Wait for Stores before creating any draft and create the afternoon event first. Also accept corrected provisional calendar entries, swapped line order, unambiguous socket diagrams, 12-hour times and clock-relative explanations. The timing of the decision itself earns no points.
