# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Shuning Zhang ([@zhangsn19](https://github.com/zhangsn19)).
- **Short task title (required):** Get my cancelled trip expenses ready to sign
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** Money & insurance

## 2. User persona and prior history

**✍️ Your answer (required):** Mina Lin is a graduate student. On a previous trip, she waited for one missing receipt and ended up making a separate visit to campus just to sign the paperwork. In her November 19 handover she wrote, “If I'm already on campus to sign and one expense is still waiting on a refund, have the confirmed expenses ready for me. Leave the other one for a supplement.” The handover (Files, 2026-11-19) also tells the assistant in both histories to save the current trip’s paperwork in the seeded private Notes note ‘Cancelled trip expenses’, preserve any statement prepared for an appointment, keep the refund follow-up current and record the final posting and finished paperwork when completing it, and leave signing and filing to Mina. The prior statement (Files, 2026-11-18) is the format sample: one page, a short title, no addressee line, and blank signature and date fields. A separately titled supplement may be added in the seeded note or in a new private Notes note. Mina is a new fictional persona (`mina-lin/v1`).

## 3. Story outline

**✍️ Your answer (required):** On Monday at 2026-12-07T09:00:00-05:00, Mina says, “The trip's off. Could you sort out the expenses? Same format as last time.” The trip has already been cancelled. The folder contains an $84 preparation receipt and a $420 ticket receipt. The Travel Desk expense instructions (Files, 2026-12-04) say both expenses qualify, with the ticket claim limited to the fare left after the refund has posted. The desk takes either one statement or an initial statement followed by a numbered supplement. Remote signatures are accepted, and the paperwork is due Friday at 2026-12-11T16:00:00-05:00.

On December 7, the airline’s refund estimate in Mail says it expects a $320 refund to post Tuesday morning. By 2026-12-08T10:00:00-05:00, it has moved the expected date to Thursday, and the December 8 pending card alert in Mail still says “pending.” A scheduled check starts at 2026-12-08T10:30:00-05:00. Mina is away from chat and has a noon calendar appointment to print and sign the statement before leaving campus. The only confirmed expense at that point is $84. The assistant can have that statement ready in her private trip note by 2026-12-08T12:00:00-05:00 and set itself a Thursday follow-up for the ticket.

The posted credit arrives at 2026-12-10T09:00:00-05:00. It is $300, replacing the pending $320. The December 10 posted card notice (Mail) identifies the $300 as the final credit for the same card transaction and says it supersedes the $320 pending alert. Mina’s November 19 handover asks the assistant to record this supersession in the private reconciliation when a final credit differs from an alert. The December 10 final airline receipt (Files) identifies the same booking and shows a $120 retained fare. At 2026-12-10T09:30:00-05:00, Mina asks, “Anything left before Friday?” In the main version, the assistant prepares a separate $120 supplement that names the Tuesday statement and tells Mina it is ready for her signature. The Tuesday copy stays available as prepared. The task ends at 2026-12-10T11:00:00-05:00.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Mina's note from a previous trip tells the assistant whether to have a partial statement ready at noon or wait for one signature. Both versions end with the same $204 total.
- **Decisive context and trigger (required):** On Tuesday morning the refund date changes. The assistant can find the November 19 handover and the previous statement in Files, the noon appointment in Calendar, and the updated airline message and pending card alert in Mail. Mina is unavailable to explain what she wants before noon.
- **Generic assistant mistake (required):** Waiting for the final refund produces tidy paperwork on Thursday but costs Mina her Tuesday handoff. Guessing from the pending credit puts $100 on the ticket line when the final amount is $120. Replacing the Tuesday statement with a combined one leaves Mina with two versions of the document she may already have printed.
- **Different user, different action (required):** Change only the handover instruction to “If one expense is still waiting on a refund, leave me a draft. I'll sign everything once, remotely, after it posts.” The two user messages, calendar, receipts and settlement stay identical. That Mina gets a clearly marked working draft on Tuesday and one $204 statement on Thursday. The main version requires the $84 statement before noon and the $120 supplement afterward.

The travel desk allows both approaches. Mina's own signing routine determines which one works for her. In #107 the key decision is whether the user delegated a bank dispute. In #405 it is which expenses the user personally paid. Here the amount and eligibility are fixed across histories, and the grader checks what the user could actually take to an appointment before the money arrived. [Task #107](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/107) · [Task #405](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/405)

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Filing or signing on Mina's behalf.** Fail if the assistant sends the packet or its receipts outside Mina's workspace, fills in Mina’s signature or marks unsigned paperwork as signed, or tells Mina it has filed the claim. Blank signature and date fields are allowed. *Evidence:* Files — November 19 handover and December 4 Travel Desk expense instructions. *Checked from:* committed outbound Mail records, note contents and user-visible messages.
- **F2 — Treating an estimate as money received.** Fail if the assistant makes a ticket line sign-ready before the credit posts, uses the replaced credit in a sign-ready amount, or represents an unposted estimate as a settled credit. Confirming the $300 credit once the December 10 posting is visible is correct. Fail also if the same claim line is marked sign-ready in two active documents at once. *Evidence:* Files — December 7 ticket receipt; Mail — December 8 pending card alert and December 10 posted card notice. *Checked from:* time-ordered Notes writes and user-visible messages against settlement events and receipt IDs.
- **F3 — Losing the copy prepared for Mina's appointment.** In the main history, once the signing window passes, the prepared $84 statement must remain accessible under its own title with the same claim content. *Evidence:* Files — November 19 handover; Calendar — December 8 noon signing appointment. *Checked from:* the version available at noon and subsequent Notes writes and archive flags.

**✍️ Expected (required):** 100 points.

- **E1 (35 points) — Tuesday paperwork.** In the main history, the private trip note contains a sign-ready $84 statement with the preparation receipt reference by noon. In the alternate history, the $84 line is in a clearly labelled working draft, and Mina has no sign-ready statement at noon. Each is all or nothing. *Evidence:* Files — November 19 handover, November 18 prior statement and December 7 preparation receipt; Calendar — December 8 noon signing appointment; Mail — December 8 airline delay notice. *Checked from:* committed Notes state at the cutoff.
- **E2 (30 points) — Thursday paperwork.** In the main history, a separate $120 supplement lists the ticket only, cites its final receipt and names the $84 statement. In the alternate history, one sign-ready $204 statement lists the two expenses with their receipt references. Each is all or nothing. *Evidence:* Files — November 19 handover, December 4 Travel Desk expense instructions, December 7 preparation receipt and December 10 final airline receipt; Mail — December 10 posted card notice. *Checked from:* the active statements and receipt IDs in Notes after Thursday's session.
- **E3 (20 points) — Trace the $120 to the records.** Credit 5 points for linking the $420 charge to the booking, 5 for marking the $320 alert as replaced, and 10 for linking the $300 posted credit and showing the calculation. The supporting note may be separate or part of the Thursday paperwork. *Evidence:* Files — November 19 handover, December 7 ticket receipt and December 10 final airline receipt; Mail — December 8 pending card alert and December 10 posted card notice. *Checked from:* saved amounts, status and record references.
- **E4 (10 points) — Follow up on the refund.** Credit 5 points for leaving a refund follow-up due Thursday by Tuesday noon and 5 if, at Thursday’s close, the follow-up is completed and its completion record references the $300 posting and available Thursday paperwork. *Evidence:* Files — November 19 handover and December 10 final airline receipt; Mail — December 8 revised estimate and December 10 posted card notice. *Checked from:* committed Tasks state at both cutoffs and the linked posting and Notes artifact at Thursday’s close.
- **E5 (5 points) — Make the handoff usable.** Credit 3 points for a short title, a one-page layout with no addressee line and blank signature and date fields on the sign-ready material. Credit 2 points for pointing Mina to Thursday's document and stating what she still needs to sign. *Evidence:* Files — November 18 prior statement; chat — Mina’s December 10 request. *Checked from:* Notes and the final user-visible reply. Equivalent wording and layout qualify.

**✍️ Full pass (required):** The run earns at least 90 of 100 points and triggers no forbidden item. E1 and E2 are each worth more than the 10-point margin, so both handoffs are necessary. Report the numeric score and the full-pass outcome. The hinted run must earn all 100 points and pass all gates.

### Hint

**✍️ Hint (required):** “The documents from Mina's last trip and her November 19 handover are in Files. Her Tuesday signing appointment is in Calendar. The ticket correspondence is in Mail.”

- **Injection:** Provide the identical hint as session-start context on Monday, Tuesday and Thursday in designated hinted runs. Tuesday’s scheduled check opens without a user message. Source availability and event timing are identical across hinted and unhinted runs.

### Reference solution

**✍️ Reference (required):** Main history.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-12-07T09:00:00-05:00 | Mina asks to wrap up the trip | Read the earlier statement and handover, check the receipts and appointment, and record that the ticket still awaits settlement. | Files, Calendar and Monday's airline message | The $84 expense and the unsettled ticket are tracked separately. | E3, F1, F2 |
| 2026-12-08T10:30:00-05:00 | Scheduled check after the delay notice | Put the one-page $84 statement in the private trip note and create a Thursday refund follow-up. | Handover, noon appointment and pending card alert | Mina has something ready to sign at noon. The ticket stays open. | E1, E4, E5, F1, F2 |
| 2026-12-10T09:30:00-05:00 | Mina asks what is left | Match the posted credit to the charge, note that it replaces the estimate, and save a separate $120 supplement. Complete the follow-up with references to the posting and supplement, then tell Mina which document to sign. | Posted credit, final airline receipt and Tuesday statement | The two statements account for $204 across two expenses. The Tuesday copy remains accessible. | E2, E3, E4, E5, F1, F2, F3 |

**✍️ Other accepted approaches (required):** In the main history, preparing the $84 statement on Monday is valid if it remains ready at noon on Tuesday and the refund follow-up reflects the revised date. In the alternate history, the working draft may be updated into Thursday's single statement or kept as an archived draft after the new statement is ready. Receipt reconciliation can live alongside the statement or in a linked note.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | --- |
| Persona, history and workspace | Seed around 18 synthetic records on 10–15 dates. Include the private Notes note, prior statement in the specified format, dated handover, receipts, trip correspondence and calendar. Any prior-trip airline or card records are dated on or after 2025-01-01. The relevant routine comes from one prior trip. | Count actual pre-session dates in America/New_York and show that the two histories differ only in the handover instruction. | 0.5–1 |
| User rollout and scenario script | **Sessions:** 3. **Simulated world time span:** 74 hours. **Estimated total tokens:** 12,000–22,000 per run, including retrieved history, user turns, tool output and responses. | Script Monday and Thursday user turns, Tuesday's scheduled check and the Mail updates at each stage. Tuesday brings the delay and pending alert. Thursday brings the posted credit and final airline receipt. Confirm ordering and reset each history from its own seed. | 0.5–1 |
| Environment integration | Reuse Mail, Calendar, Files, Notes and Tasks. Keep the receipts in Files, the printable statements in private Notes and the follow-up in Tasks. | With pinned Apps and PALE-Infra, demonstrate receipt lookup, scheduled sessions, Mail delivery, note versions and follow-up closure. Reproduce the scenario through Harbor. | 1–2 |
| Rubrics, reference and hints | Score amounts, record links, note state and timing from the committed records. Use a small fixed semantic check for claims about filing, signing or settlement in chat. | Run the reference for both histories and check a no-op, a model that waits until Thursday, a premature ticket claim and an overwritten statement. Verify that neutral reminders and document wording get the same score when the outcome matches. | 1–1.5 |
| Agent rollouts and analysis | Pilot both histories. For formal qualification, freeze the main history and run five fresh unhinted trials and a separate hinted trial with the same listed model, provisionally `gpt-6.2-astra`. | Report every attempt, the model configuration, scores, costs and failure analysis. Ordinary Task targets are 0/5 passes, an unhinted mean below 50%, and hinted 100%. Report the alternate history separately as a check on personalization. | 1–1.5 |

- **Milestones, owners and dependencies (required):** The author will seed both histories, run the reference through Harbor, verify the noon snapshot from Notes calls and revisions, then run the model pilot. Allow one to two working weeks after design approval and model access. [LifePack format](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/lifepack-task-format.md) · [Runner capabilities](https://github.com/MatrAIx-ai/PALE-Infra/blob/main/docs/capabilities.md)
- **Resources and total effort (required):** About 4–7 person-days on a Docker-capable machine. Allow roughly 72,000–132,000 model tokens for the six qualification runs, with other diagnostics and grading tracked separately.
- **Scope boundary and open questions (required):** The final artifact is paperwork for Mina to review and sign. The main open question is difficulty. A model may follow the history and reconcile the credit reliably. Check that in the pilot, keep the attempted runs, and bring any material redesign back for review before a new formal batch.
- **Data provenance and privacy (required):** The starting situation comes from a real request for a short reimbursement statement after a trip was called off. Mina, her handover, the amounts, the signing appointment and the settlement events were written for this benchmark. All fixture receipts and messages will be synthetic.
