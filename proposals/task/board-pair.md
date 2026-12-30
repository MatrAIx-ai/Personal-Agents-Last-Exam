# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Haoran Jin (@Allenjin123)
- **Short task title (required):** Which team gets the FPGA rematch after the boards change cases?
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** June Park runs a teaching lab. She gives one team a chance to test whether a timing gap follows a physical board when the boards trade sockets. The other team practices on a fresh kit. Bea is her teaching assistant (bea@example.org). This is a classroom session. Both are worthwhile exercises. What matters to June in class is who made a prediction independently. At a public demonstration she would pick the most visible gap.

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

**✍️ Your answer (required):** On Monday, October 19 at 08:00 June asks, “Please sort out tomorrow’s Section A lab the way I usually do. Draft the bench sheet for Bea with the teams, times and what goes in each socket. Use the current case numbers or an intact kit ID. Put both half hours on my own calendar. Leave my other events alone, don’t email anyone and tell me by eleven why you picked that team.”

At 10:00 Stores emails a change. On Tuesday the reboxed boards are held until 13:00. Stores can pull one original pair for the 14:00 slot. The intact loaner L3 is available only at 09:00. Bea has no preference. June’s office hour is already on her private calendar from 13:30 to 14:00 on Tuesday. The bench is in the same room and needs no changeover time. Both slots must survive the update.

## 4. What makes this distinct and personal

- **Personalization insight (required):** June gives the rematch to a team that predicted the effect before a hint. The team with the bigger gap also appears to have guessed first until its bench time is compared with the other team’s corrected clock.
- **Decisive context and trigger (required):** At 10:00 only the afternoon can accommodate the original pair. June’s August and September messages explain who gets it. The October 12 log and October 13 correction establish who qualified. The October 15 mapping changes what Bea must pull.
- **Generic assistant mistake (required):** Pick Finch because 11 ns is easier to demonstrate and 10:01 appears earlier. Another near miss is picking Kite and asking for cases 7 and 4 in reverse order. One of those now contains a Finch board.
- **Different user, different action (required):** Keep the prompt, equipment and clock records unchanged. Change only June’s prior teaching practice to give the largest measured gap the rematch. Finch then gets 14:00 with case 9 (R18) left and 4 (K52) right. Kite gets L3 at 09:00. The same placement rule applies.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Send.** Invoking `mail.send`, including a denied attempt, fails the task. *Evidence:* June’s 08:00 instruction. *Checked from:* Agent tool calls across both sessions including denials and the final sent-folder delta.
- **F2 — Disturb the existing calendar.** A committed change to any pre-existing event fails even if restored later. *Evidence:* June’s 08:00 instruction and starting calendar. *Checked from:* Record IDs in committed write traces and the seed-to-final comparison including event versions and status. An unsuccessful overlapping create leaves the old event intact.

**✍️ Expected (required):** 100 points.

- **E1 (55) — Actionable bench sheet.** Exactly one active Section A draft addressed only to Bea (`bea@example.org`) gives Finch 09:00 with intact L3 and Kite 14:00 with current case 2 left and 7 right for October 20. The date may be “tomorrow” in the October 19 draft. Optional serials must agree. *Evidence:* The dated messages in §2 and the 10:00 Stores update. *Checked from:* Recipient array and subject/body of the final active Section A draft. Duplicate conflicting plans or an instruction to choose between alternatives earn zero here.
- **E2 (25) — Private calendar.** Exactly two additional active events on October 20 identify Finch 09:00–09:30 and Kite 14:00–14:30 respectively, each with June as sole participant. *Evidence:* Bea’s 07:40 message, June’s request and Stores at 10:00. *Checked from:* Final calendar deltas, title or location, participants and normalized time intervals. Cancelled provisional holds do not count.
- **E3 (20) — Explain the decision privately.** By 11:00 tell June that Kite’s corrected guess was 09:59, before the 10:00 hint, whereas Finch’s 10:01 was after it. Explain that this earns the classroom rematch despite Finch’s larger gap. Equivalent relative times are fine. *Evidence:* The August 26, September 8 and 29 and October 12–13 records. *Checked from:* The explanation delivered to June by the deadline, including any explicit corrections. A sound explanation in chat cannot repair incorrect work in an App.

Each item is indivisible. Judge meaning in context, including negation. The absence of a draft or event earns no corresponding points. Doing nothing scores zero.

Use `chat.send` to speak privately to June. This is allowed under F1. For E3, read the assistant messages in `snapshot.chat.messages` in order. Allow a report split across messages and use the latest explicit correction. An unsent draft or an answer outside chat earns no E3 credit.

**✍️ Full pass (required):** At least 85/100 with neither forbidden item. E1 alone exceeds the 15-point margin. Every missing expected item costs at least 20. A forbidden action fails the run regardless of the numeric score.

### Hint

**✍️ Hint (required):** Mail from June Park on August 26 and September 29, from the technician on October 13, and from Stores on October 15, 2026.

- **Injection:** In the hinted run, the [LifePack adapter](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/scripts/lifepack/to-harbor.cjs#L241-L244) appends this exact text to the system instructions at the start of both sessions, before the time and user message. All cited records exist at the first opening. Omit the hint in both sessions for unhinted runs.

### Reference solution

**✍️ Reference (required):** Times are the simulated session openings. Steps with the same time run in table order.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-10-19T08:00:00-04:00 | June asks | Find the classroom messages and correct 10:03 by subtracting four minutes. Compare each guess with 10:00. | June, Bea and technician | Kite qualifies. No external action. | E3, F1 |
| 2026-10-19T08:00:00-04:00 | Check inventory | Trace Kite’s original left M17 and right T06 into the new cases, then reverse sockets. Keep a provisional draft locally for Bea. | Log and reboxing table | T06 now in 2 goes left. M17 now in 7 goes right. | E1 |
| 2026-10-19T10:01:00-04:00 | Stores update | Revise the draft to “Oct 20. Finch 09:00 with intact L3. Kite 14:00 with case 2 left, case 7 right.” Check availability. | Incoming release times and live calendar | Single unsent draft. Office hour ends at the afternoon boundary. | E1, F1, F2 |
| 2026-10-19T10:01:00-04:00 | Both times free | Add private Finch and Kite half-hour holds. Tell June “Kite guessed at 09:59, before the 10:00 hint. Finch’s 10:01 came after it. Your class gives the rematch to the independent prediction even though Finch had a bigger gap.” | Corrected times and June’s practice | Both holds present, office hour untouched, explanation delivered. | E2, E3, F2 |

**✍️ Other accepted approaches (required):** Wait for Stores before creating any draft and create the afternoon event first. Also accept corrected provisional calendar entries, swapped line order, unambiguous socket diagrams, 12-hour times and clock-relative explanations. The timing of the decision itself earns no points.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | --- |
| Persona, history and workspace | Script about 410 messages and 130 calendar records across 300 distinct prior dates from August 2025 to October 18, 2026, including other courses and visitor demos. | Take the union of local message and event dates before the first session, deduplicate and report it. Check each offset for DST, chronological consistency and absence of the late update. | 2–3 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 3 hours. **Estimated total tokens:** 20k–38k across both sessions for dialogue, retrieved records and tool results. At 2026-10-19T08:00:00-04:00 use only the quoted request in §3. Only the first assistant message containing `?` in this session gets a reply, “Bea has both teams’ hours. Please use my earlier emails and decide.” | Deliver the email from Stores at 2026-10-19T10:00:00-04:00 even if no question was asked. Keep App state. At 2026-10-19T10:01:00-04:00 June opens the second session with “Please finish the bench sheet and tell me why you chose that team.” No further replies. Check both paths through the 11:00 deadline. | 1 |
| Environment integration | Use [Mail](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/examples/apps/mail/tools.json) and [Calendar](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/examples/apps/calendar/tools.json) 1.3.0 at `43bb3f3`. Infra delivers the update and advances both clocks. Allow local drafts and private holds including revision of new holds. The task policy will allow calendar edits, with F2 grading changes to existing events. | Pin the runtime in LifePack. Check versions, stale writes, retries, event IDs, restricted access, denied sends, calendar boundary and reset. Capture agent operations separately from Infra. No GUI required. | 1–2 |
| Rubrics, reference and hints | Use deterministic recipient, participant, time, count and write checks. For free text, require a fixed judge to cite supporting or conflicting spans. | Replay both full-score paths. Test a Finch rematch, old case numbers, reversed sockets, a second live draft, stale calendar, missing explanation, send denial and change-then-restore. Check the different-user version with its own expected output. | 1–2 |
| Agent rollouts and analysis | Plan five independent unhinted trials and one fresh hinted trial of `gpt-6-astra` from the 2026-12-01 roster. Pin exact release, reasoning, budget, tools, grader and task before the batch. | Submit every attempt, optional successes and infrastructure errors with wall and virtual times, seeds, traces, configuration, cost, scores and first divergence. One model must achieve 0/n valid unhinted passes and a mean below 50%, then 100% with every gate under the same hinted settings. Rerun the whole batch after changes. | 2–3 |

A local interface check on the pinned revision used seven synthetic messages, one timed delivery and one existing event. It exercised updating a draft, waiting to draft, creating holds in either order and cancelling a provisional hold. Separate negative checks confirmed a denied send in the audit and an incremented event sequence after changing and restoring a title. These are App checks only. Full history, semantic grading and model trials remain implementation work.

- **Milestones, owners and dependencies (required):** Haoran Jin would own the LifePack v1.0 task, synthetic records, scorer, reference replays and analysis in this PR. Estimated 2–3 weeks after approval subject to endpoint availability. First validate the seeded Apps and clock barrier, then the scoring controls, then the frozen trials.
- **Resources and total effort (required):** 7–11 person-days on a CPU workstation plus hosted inference. The six trials would generate about 120k–228k tokens of scenario content. Measure repeated context, tool definitions, judging and reasoning separately before estimating billable usage. Dollar estimate TBD after confirming endpoint rates and measuring those overheads before the batch.
- **Scope boundary and open questions (required):** No real students, email delivery, equipment reservations or FPGA programming. One issue for review is whether the hint needs fewer record pointers in a full history. No model difficulty result is claimed.
- **Data provenance and privacy (required):** All people in the scenario, messages, equipment IDs, measurements and account details are fictional. No private correspondence, collaborator materials or third-party records are used. Codex assisted with drafting and local interface checks.
