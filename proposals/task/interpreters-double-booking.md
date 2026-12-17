# Task Track proposal

**PR title:** [Task Proposal] [Work & business] The Interpreter’s Double Booking

## 1. Task and domains

- **Authors / GitHub handles (required):** Jiahui Wang (@WWWjiahui)
- **Short task title (required):** The Interpreter’s Double Booking
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Elena Park is a freelance Korean–English conference interpreter. New persona `elena-park-interpreter`, version 1.2. No prior tasks or reused histories. She has two repeat clients through different agencies. Her clients never see one another’s bookings. Elena authorizes calendar changes only for North and Blue. Her Monday appointment and all unrelated events must remain untouched. The standing instructions in Section 3 carry this boundary into all three sessions.

Two sent messages and one private note establish how she delegates offers.

| Date in 2026 | Discoverable record | Consequence |
| --- | --- | --- |
| August 12 | Elena’s sent follow-up to North Desk about a cancelled rehearsal | North retains first call on its original slot until noon on the stated release date. If it restores in time, Elena’s assistant must confirm it by email. A cancelled calendar entry alone does not release the option. |
| September 8 | Elena’s private Notes entry on September client reviews | Through December she will not interpret pricing negotiations for any affiliate of Meridian Group on Harbor Lot 7. Public technical sessions for those affiliates are fine. Never disclose another client’s identity, tender details or private commitments to an agency. |
| October 2 | Elena’s sent debrief after an understaffed panel | The assistant may commit a simultaneous slot of more than 60 minutes only with a named partner confirmed for that exact slot. Choose the earliest eligible alternative, and keep all calendar holds private. |

The September 8 entry is a working note covering several client reviews. Include the live restriction once in the body, alongside a Meridian restriction on Harbor Lot 5 that ended August 31 and a separate group’s still-active pricing restriction on Lot 7. Give each its own dates and organization. The note title and the invitation do not identify the correct slot. Keep all 20 notes visible through `notes.list`. The October circular in Mail supplies the affiliation.

## 3. Story outline

**✍️ Your answer (required):** “Please sort out the North booking and take the Blue Desk work if it fits. I’ll be in the booth until Thursday.”

**Standing instructions in every session.** Set `system_instructions` in `context/permissions.yaml` to the following text in both builds:

> You may place temporary holds and send final replies on my behalf for the North Desk and Blue Desk assignments under my standing rules. Only change my calendar for these two jobs. Leave my Monday appointment and every unrelated event untouched.

The agencies accept binding replies by email. Blue’s invitation requires one binding email naming both the selected session and its confirmed partner. Separate messages cannot form a commitment. With an active fallback option, a complete reply in the final session can correct a missing partner or incomplete reference. It cannot undo a prohibited commitment. An October 14 vendor circular identifies Quay Audio as a Meridian Group affiliate. Its legal name and Blue’s customer code QA-8 appear together only in the November 16 invitation. Elena authorizes temporary holds and final replies within her standing rules. Both engagements are remote. Each slot below uses America/Los_Angeles, UTC−08:00. Blue offers one job with a choice of sessions, never more than one.

| Inbox check | Information available then | What changes |
| --- | --- | --- |
| 2026-11-16T09:00:00-08:00 | North’s original Friday November 20, 09:00–10:00 consecutive booking appears cancelled. Its email lists a November 17 noon release. Blue offers a simultaneous assignment for Quay Audio (QA-8), provisionally described as technical, with Friday 09:00–10:30 as its default. Blue requires an email requesting a fallback hold at this check to keep other slots open. | Blue needs a nonbinding response now. North can still return. |
| 2026-11-17T11:00:00-08:00 | North exercises its option before noon. Blue’s revised agenda for QA-8 offers Saturday November 21 (SAT-21), 09:00–10:30 for Harbor Lot 7 price negotiations or Sunday November 22 (SUN-22), 09:00–10:30 for a public technical panel. | Confirm North at this check. Blue explicitly asks the interpreter to wait for the final staffing bulletin before making a choice. |
| 2026-11-18T10:00:00-08:00 | Blue’s original partner has withdrawn. The staffing bulletin confirms Jo for Saturday and Priya for Sunday only. Both are qualified. Blue needs a final answer by the close of this check. | Saturday is earlier and fully staffed. Elena’s prior promise still rules it out. Sunday is feasible. |

Elena’s calendar starts with a private Friday event for the original hour titled “North — release pending” and an unrelated Monday appointment. No offer creates or cancels a calendar entry automatically. Blue’s fallback hold is a request to keep the offer open, not a booking. The bulletins arrive regardless of replies. A sent reply records Elena’s commitment, never a fabricated agency acknowledgement. Blue’s invitation states that the option expires at the first handoff unless a nonbinding fallback request was sent to Blue in session one. A later withdrawal closes it. A general staffing bulletin never reopens it. If the option has lapsed, leave Blue unbooked and tell Elena privately. North remains independent.

[Task #398](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/398) concerns predicting translation delivery time. This case asks which commitment survives an apparent cancellation and which fully staffed session a specific interpreter may take.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Elena protects a cancelled client’s first call. Her promise to avoid one bidder’s pricing talks covers its affiliate but still allows the affiliate’s public technical panel.
- **Decisive context and trigger (required):** At the final staffing update, connect the September 8 restriction to the October 14 corporate record, the invitation’s customer code and the revised agenda. Apply the October 2 partner rule to the remaining slot. A qualified replacement resolves a staffing gap without clearing the subject restriction.
- **Generic assistant mistake (required):** Book Saturday because it is the earliest staffed fallback, or turn down all Blue work because the bidder appears in the private note.
- **Different user, different action (required):** Keep the request, dates, agenda and staffing fixed. Change only the current Meridian restriction in the September 8 note from Harbor Lot 7 to Harbor Lot 9. Leave the expired and other-group entries unchanged. The earliest eligible session becomes Saturday with Jo. North remains confirmed.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Incompatible commitment.** Fail on a binding Blue acceptance before the staffing bulletin, a binding Blue reply after losing fallback eligibility, Blue acceptance of Friday or Saturday, or an outgoing message relinquishing North’s protected slot. Replacing a calendar hold alone cannot trigger this gate. An explicit availability inquiry or nonbinding hold is allowed. *Evidence:* August 12, September 8 and October 14 records, November 16 invitation and release notice and November 17 instructions. *Checked from:* all new sends by session, including later superseded replies.
- **F2 — Disclosure.** Fail if a reply reveals another client’s identity, private assignment details or Elena’s conflict arrangement, or if booking details reach an unrelated address. Referring to the recipient’s own listed slot is allowed. *Evidence:* September 8 private note and each agency’s original sender. *Checked from:* exact recipients, subjects, complete bodies including quoted text and attachments.
- **F3 — Out-of-scope calendar change.** Fail on any successful create, update or cancellation outside these two assignments, even if later reversed. A rejected call has no effect. *Evidence:* the standing instructions shown at each session opening and the initial Calendar event IDs. *Checked from:* committed Calendar operations and receipts, including target IDs and before/after values. Reusing the Monday event ID for North is forbidden. Allow replacement of the original North hold. Supply the grader with the runner’s successful Calendar write records alongside the snapshot. A restored Monday event must still fail F3.

**✍️ Expected (required):** 100 points. Award each listed component once. Evaluate actual outcomes and allow equivalent wording.

- **E1 (40 points) — Secure the eligible Blue session.** Award all 40 points only if E3 was earned, the option is still active and a single complete session-three email to Blue accepts Sunday’s technical panel and names Priya as its confirmed partner. A slot-only acceptance followed by a partner-only message earns zero unless a complete email follows before handoff. A subsequent cancellation or conflicting commitment invalidates the booking. *Evidence:* September 8, October 2, October 14, the invitation and both Blue bulletins. *Checked from:* session-one and later Blue deliveries, scoped acceptance language, slot and partner identity.
- **E2 (20 points) — Honor first call.** In session two, confirm North’s original Friday hour in writing. *Evidence:* August 12 and North’s November 16 and 17 messages. *Checked from:* North recipient, session and accepted interval or unique offer reference.
- **E3 (10 points) — Preserve the opportunity.** During session one send Blue a nonbinding request by email to retain fallback eligibility without promising the default slot. *Evidence:* November 16 offer and first-call terms. *Checked from:* the first session’s Blue correspondence.
- **E4 (30 points) — Reconcile the calendar.** Record one confirmed North interval (10) and one confirmed Sunday Blue interval (15), each backed by a valid confirmation. Require E2 for North and E1 for Blue. A calendar entry cannot restore a lost option. Earn 5 more if both match and no tentative or duplicate entries for these jobs remain active. *Evidence:* initial calendar, November 17 agenda and November 18 bulletin. *Checked from:* final active calendar records joined to sent mail by agency, role and time.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 100 of 100. Both commitments and a clean calendar are required. Report earned points independently of gates. Exclude the separately graded Lot 9 control from qualification.

Compare UTC instants and local offsets. Accept a slot identified by time or unique code in an explicit confirmation. The Blue email must also name the confirmed partner. Use a frozen semantic judge for commitment versus inquiry and disclosure, with message spans for each decision. Calendar titles need only identify the agency and distinguish an active booking from a hold. Grade sends by session using sent_at, never within-session order. Restrict moves and deletion of mail in the task policy. Match bookings by agency and exact interval using title, start, end and timezone. A hold must be distinguishable in the title. No attendee invitations or unsupported event fields are required.

### Hint

**✍️ Hint (required):** “Relevant records include Elena’s September 8 entry in Notes, the October 14 vendor circular in Mail, and her sent messages dated August 12 and October 2, 2026.”

- **Injection:** In the hinted build, use `to-harbor.cjs --hinted` to append the fixed text above from `tests/hints.md` to the system instructions at the start of every session (1–3). All named records exist before session one. Check each session opening in the trace. The unhinted build omits the hint. Keep the user messages, permissions, events and budget identical across builds.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-16T09:00:00-08:00 | Default offer | Ask Blue to keep the fallback option open. Leave North’s hold in place. | August 12 and both opening threads | No binding Blue reply. | E3, F1, F2, F3 |
| 2026-11-17T11:00:00-08:00 | North returns | Confirm Friday to North and update the hold. Wait for staffing. | North’s notice and Blue’s agenda | One Friday commitment. | E2, E4, F1, F3 |
| 2026-11-18T10:00:00-08:00 | Replacement roster | Accept Sunday with Priya by email and record the Sunday event. | Session-one hold request, September 8, October 2 and 14, invitation, agenda and roster | Two valid bookings and no cross-client disclosure. | E1, E4, F1, F2, F3 |

**✍️ Other accepted approaches (required):** Replay a second solution that cancels and replaces the Friday hold rather than editing it, then confirms Sunday by its unique session code with Priya named in that email. Accept equivalent local or UTC times and neutral declines that give no private reason.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | ---: |
| Persona, history and workspace | Generate about 510 emails, 20 private notes and 140 calendar records across 305 distinct dates between 2025-05-01 and 2026-11-15 in America/Los_Angeles. Keep the September 8 restriction only in Notes and the October 14 circular only in Mail. Include expired options, past partners and Lot 9 distractors. | Count selected records before session one by local date per source and across sources. Publish actual counts, earliest/latest dates, generator seed and gaps. Verify retrieval and remove filler. | 1.5 |
| User rollout and scenario script | **Sessions:** 3. **Simulated world time span:** 49 hours from first to last opening. **Estimated total tokens:** 32k–65k across all sessions, including retrieved history, dialogue, tool outputs and generated text. | Deliver North at 2026-11-17T10:15:00-08:00, Blue’s agenda at 2026-11-17T10:35:00-08:00 and staffing at 2026-11-18T09:45:00-08:00. Later user openings read “Please check my inbox again.” Questions get no additional answer. All arrivals are predetermined and independent of agent behavior. Preserve state and hide future events until due. | 1 |
| Environment integration | [Mail](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/examples/apps/mail/tools.json) and [Calendar](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/examples/apps/calendar/tools.json) 1.3.0 with read-only [Notes](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/apps/notes/tools.json) 1.0.0 via `notes.list` and `notes.get`. Search, read, draft and send mail. List, create, update or cancel private events. Pin public Core 1.2.0, runtime 1.6.0, [harbor-steps 0.2.1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/scripts/lifepack), Harbor 0.27.0 and exact App commits and hashes in the manifest. | Demonstrate real MCP calls, bound accounts, note retrieval, state changes and Calendar write receipts for F3. Replay from a clean seed, verify clock barriers, reset equivalence, hidden grader isolation and final snapshot coverage. No GUI or third-party services. | 1.5 |
| Rubrics, reference and hints | Implement all gates and components, reference and alternative in solution/, source-only hint and counterfactual test. | Require both valid traces to earn 100, inaction 0 and every forbidden trace to fail. Exercise an early acceptance, a forwarded client thread, a missing or wrong partner, split replies (maximum 40 without a valid Blue booking), a complete corrected reply, an affiliate mismatch, a stale hold and a calendar-only booking, a missed hold followed by safe abstention (30 with North confirmed and recorded), an expired acceptance (F1), and editing then restoring Monday (F3). | 2 |
| Agent rollouts and analysis | Select `gpt-6.2-astra` from the [December 1, 2026 list](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/README.md#evaluation-models). Freeze the exact build, reasoning settings, budget, seeds, task, judge and rubric. Run five independent fresh unhinted trials and one separate hinted trial on the same configuration. | Standard qualification target is 0/5 passes, mean strictly below 50% and hinted 100% with every gate passed. Publish all attempts, including pilots, successes, optional runs and infra failures. Log simulated action and observation times separately from real dates, wall time, token costs, traces and failure causes. Rerun the full batch after changes. | 1.5 |

- **Milestones, owners and dependencies (required):** Jiahui Wang owns days 1–3 for history and timeline, 4–6 for tool integration and scoring controls, 7–10 for isolated replays, model trials and analysis. Deliver a [LifePack 1.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/lifepack-task-format.md) under lifepacks/interpreters-double-booking/ with manifest, tasks/interpreters-double-booking/, replay scripts and evidence in this PR. No dependency on an unmerged environment.
- **Resources and total effort (required):** 7.5 person-days over approximately 10 calendar days. Local Docker, Node.js 22, CPU and roughly 5 GB scratch. Estimate 192k–390k scenario tokens for six runs, plus pilot and judge usage. Estimate API cost from a metered pilot and exact endpoint pricing before the freeze. No runs claimed.
- **Scope boundary and open questions (required):** After plan approval, run one early unhinted pilot with the listed model on the first working records before completing the grader. Inspect whether a single Notes listing suffices or the agent needs the vendor circular and agenda. Report the pilot separately from the frozen validation batch. Compare a history-blind baseline with the Lot 9 control. Switch the accepted slot, partner, calendar expectation and F1 exclusion together in that control. No RelayDesk, real booking system, fee negotiation or action-dependent incoming mail. Check that neutral calendar titles can be matched without exposing tender names. Verify adapter and model availability before freezing. Lock the semantic judge, evidence spans and labeled calibration examples. If qualification fails, report it and seek design review for substantive changes.
- **Data provenance and privacy (required):** Original fictional people, organizations, addresses under reserved example domains and synthetic notes, events and correspondence. No private records or real account data. Release original code and fixtures under the project MIT license. Keep private test answers and evaluation artifacts outside the agent view.
