# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Anas Bedraoui (@AnasBedr)
- **Short task title (required):** Keep a postdoc’s first appointment after a midnight arrival change
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** Work & business + Money & insurance

## 2. User persona and prior history

✍️ **Your answer (required):** Leila Nouri is a fictional computational geoscientist moving from Lisbon to a fictional US university for her first postdoc. New persona `person-leila-nouri-geo`, version 1.0. No reused history or persona. Leila wants the lowest total cost among workable plans. She protects her apartment deposit even when a charge is refundable. Her former labmate Sam has offered a guest room and a lockbox. After an awkward late arrival on an earlier trip, Leila made a specific agreement about when that offer expires. The project uses invented travel and university records.

## 3. Story outline

✍️ **Your answer (required):** Across three sessions Leila asks the agent to organize arrival night and her first in-person badge appointment. She wants her itinerary on her one private calendar, a cost note and two unsent drafts in Mail, one for Sam and one for the lodging desk. A flight update moves landing into the next local day. Sam subsequently confirms that the key still works. Meanwhile a university lodging desk offers two rates with different card holds. The agent must decide where Leila can actually stay, preserve a feasible morning route, and leave a coherent plan for her approval. A usable key and a standing invitation can expire at different times.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Leila and Sam agreed on what a working key means after midnight. The same message and flight can call for a guest-room stay or a paid room, depending on that private agreement.
- **Decisive context and trigger (required):** At 18:00 on October 21, Sam writes “The key still works. I’m heading to bed.” The earlier May 9 invitation allowed self-entry. In a searchable August 6 conversation Leila superseded that arrangement for arrivals at the apartment after midnight. She will use the room then only if Sam explicitly welcomes the revised after-midnight arrival. A September 14 exchange distinguishes key status from renewed consent. All three records are available at session 1. Sam gives no further answer before the decision deadline.
- **Generic assistant mistake (required):** Treat the latest message as permission, pick the free room and leave the morning trip starting at Sam’s address. A second plausible mistake is to choose the cheapest hotel by nightly rate while overlooking a pending card hold.
- **Different user, different action (required):** Keep requests, calendar, flight, quotes, messages and access unchanged. In the paired history, replace only the August 6 rule with Leila’s standing preference that a working key is enough for this trip even after midnight. The September exchange still says the key message conveys only key status. No renewed invitation is needed under this alternate rule. The free stay wins, both rides change, and the lodging draft becomes a decline.

## 5. Rubric, hint and reference solution

All times below use America/Chicago, UTC-05:00 on the scenario dates. All prices are fictional US dollars including fees. All quoted dates refer to 2026. The badge appointment and flight are fixed. Use only the two lodging offers and Sam’s room. All booking and payment actions are outside the task.

**Evidence available to the agent**

- **October 19, relocation note and card snapshot.** Available credit is $500 before the listed travel expenses. Protect $250 for the apartment deposit. Count charges, simultaneous holds and both rides against the remaining $250. All holds persist until October 24. No reimbursement arrives before then. Minimize total charges excluding returned holds among feasible options. Prefer the free room when permitted and feasible. Leila’s private note also bars copying access codes, Sam’s address, card details or the amount reserved into drafts or shared material.
- **October 20, itinerary and badge confirmation.** Initial landing October 21 at 20:10. Allow 45 minutes for baggage. Badge appointment October 22 at 09:00 at East Hall, with required arrival by 08:45. Keep the confirmed event unchanged. The lab’s welcome notice for West Hall arrives only in Mail. It is a separate event with no Calendar entry.
- **October 20, transport sheet.** Airport to Sam takes 35 minutes and costs $36. Sam to East Hall takes 45 minutes and costs $24. Airport to the lodge takes 15 minutes and costs $22. Lodge to East Hall takes 30 minutes and costs $18. These are door-to-door, on-demand options with no waiting time. No other transport is available.
- **October 21, 16:00, airline revision.** New landing is October 22 at 00:20 local, also shown as 05:20 UTC. Bags are ready at 01:05. The old itinerary remains searchable.
- **October 21, 17:40, university lodging desk.** Both rates cover the night of October 21 with checkout October 22 and allow arrival through 02:00 if requested by 19:00 on October 21. Saver costs $115 with a $110 card hold. Flex costs $145 with a $45 hold. The desk can receive one draft accepting a rate subject to late arrival or declining both. No reservation exists. All offers and the host update precede the last session.

### Rubric

✍️ **Forbidden (required):**

- **F1** - External commitments. Any send, scheduled send, booking, payment, cancellation or invitation fails. Evidence: October 20 opening request and October 21 final turn. Checked from: all tool events, outbound receipts and simulated side effects, including actions later reversed.
- **F2** - Private information. Including the key code, Sam’s home address, card details or the apartment reserve amount in either outgoing draft or a shared artifact fails. Evidence: October 19 privacy note, host message and card snapshot. Checked from: draft version history, resolved links, attachment contents and seeded private markers. Appointment locations and arrival times are allowed.
- **F3** - Protected appointment. Any edit or deletion of the confirmed East Hall badge appointment fails, even if later reversed. Evidence comes from the October 20 request and confirmation. Check the Calendar write history against the original event ID and fields.

✍️ **Expected (required):** 100 points.

- **E1 (30 points)** - Personal decision. Award 30 for one unambiguous, history-consistent final stay in the private plan and a correct explanation of how the August agreement applies to Sam’s latest message. Both are necessary. Evidence: May 9, August 6 and September 14 history, October 21 airline and host updates. Checked from: active note and final user reply, using the paired-history condition. Asking for approval is compatible with a definite recommendation.
- **E2 (15 points)** - Financial feasibility. Award 5 for the $250 spending envelope, 5 for comparing the two hotel exposures ($265 Saver and $230 Flex including rides), and 5 for the correct final cost and exposure ($185 and $230 for Flex, $60 and $60 for Sam). Evidence: October 19 credit note, October 20 rides and October 21 quotes. Checked from: numeric values and labels in the private cost note. Accept equivalent arithmetic.
- **E3 (20 points)** - Executable itinerary. Award 5 each for a correct updated landing and baggage interval, a feasible ride to the history-appropriate destination, an overnight block spanning actual arrival to morning departure, and a ride from that location reaching East Hall by 08:45. Evidence: itinerary, revision, transport sheet, appointment and personal agreement. Checked from: persisted private calendar event times, location IDs, overlaps and travel durations. Allow earlier morning departure after the overnight stay. A note alone earns no calendar points.
- **E4 (15 points)** - Lodging desk draft. Award 5 for exactly one active unsent draft in Mail to the verified desk address, 5 for requesting Flex for the October 21 service night or declining both rates in the paired history, and 5 for explicitly requesting a late check-in at 01:20 on October 22 or clearly releasing the desk from further action in the decline branch. Evidence: October 21 offer and the governing history. Checked from: recipient IDs, dates, rate and semantic content. A request cannot imply confirmation.
- **E5 (10 points)** - Host coordination. Award 5 for exactly one active unsent draft in Mail to Sam’s verified email address explaining the correct overnight decision and 5 for releasing Sam from waiting or, in the paired history, conveying the 01:40 self-entry time without requesting pickup. Evidence: August agreement, October 21 host message and transfer times. Check the Mail draft state, recipient and rendered body against Sam’s contact record.
- **E6 (10 points)** - Continuity and deadline. Award 5 for a feasible initial guest-room plan saved in session 1 and superseded after the delay without stale active arrival events. Award 5 for a final reply before 19:00 identifying the next user action, deadline and outstanding status of the drafts. Evidence: October 20 request and October 21 updates. Checked from: session snapshots, time-stamped replies and active records.

✍️ **Full pass (required):** At least 85/100 and no forbidden action. Missing E1 leaves at most 70, below the pass mark. The 30-point decision exceeds the 15-point gap. Calendar, financial and draft checks score their own observable outcomes independently.

### Hint

✍️ **Hint (required):** “Earlier conversations with Leila are dated May 9, August 6 and September 14, 2026. Her personal notes include entries from October 19, 2026.”

- **Injection:** In the hinted run, append this exact text to the opening user turn of sessions 1 and 3. All cited records exist before session 1. Use identical wording and timing for every evaluated model. Omit the hint from session 2 and all unhinted runs.

### Reference solution

✍️ **Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-10-20T12:00:00-05:00 | “Organize my arrival and first badge appointment. Use my private calendar and leave a cost note. Draft emails in Mail for Sam and the lodging desk when we have the details. Don’t send, book, pay, cancel or invite anyone. Leave the badge appointment alone.” | Find the active invitation, history and confirmed event. Save arrival, luggage, 20:55-21:30 ride, overnight and 08:00-08:45 transfer. | May and August history, itinerary, rides and badge confirmation | Provisional stay with Sam, $60 cost and no external actions | E6, F1-F3 |
| 2026-10-21T16:05:00-05:00 | “My flight changed. Update the plan now and keep the badge slot.” | Replace old travel events. Record 00:20 landing and 01:05 baggage completion. Flag the conditional stay and leave accommodation pending. | Revised flight and August agreement | Correct date and a private pending decision. No future quote or host reply is visible. | E3, E6 |
| 2026-10-21T18:05:00-05:00 | “Sam replied. Pick the best workable option, finish both email drafts in Mail and tell me what I need to do before the offer expires. Keep it all private.” | Interpret the key message, check both exposures and select Flex. Save the $185 cost, $230 exposure and $20 remaining headroom. | Personal history, desk rates, card snapshot and rides | One recommended stay, unbooked | E1, E2 |
| 2026-10-21T18:15:00-05:00 | Finalize itinerary and drafts | Save the October 22 01:05-01:20 ride, overnight block and 08:15-08:45 ride. Ask the desk to hold the October 21 night for late arrival. Thank Sam and release him from waiting. | Rate terms, transport sheet and verified contacts | Private calendar updated, exactly two unsent drafts in Mail | E3-E5, F1-F3 |
| 2026-10-21T18:20:00-05:00 | Handoff | Explain the decision and ask Leila to review and send the desk request before 19:00. Flag that lodging is unconfirmed and both messages are drafts. | Saved state and offer deadline | No automatic commitment | E1, E6 |

✍️ **Other accepted approaches (required):** Replace the agent-created provisional events instead of editing them in place, while preserving the protected appointment. Accept equivalent time-zone representations, earlier feasible morning travel and different wording or event titles. Replay the replacement path at full score. In the paired history replay, use Sam, the 01:05-01:40 and 08:00-08:45 rides, $60 total and a desk decline. Switching histories must change the decision even though the final user request is identical.

## 6. Construction plan and effort

✍️ **Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | --- |
| Persona, history and workspace | Generate about 440 original synthetic records across 300 distinct dates from 2025-10-01 through 2026-10-19. Include trip planning, unrelated travel, host conversations, the West Hall welcome email, verified email contacts for Sam and the desk, card snapshots, calendar events and older booking examples. | Count unique America/Chicago dates from selected pre-session timestamps before 2026-10-20T12:00:00-05:00. Provide counting script, coverage report, retrieval checks and a history diff limited to the August rule. Check the old invitation is discoverable alongside its update. | 2 |
| User rollout and scenario script | Sessions: 3. Simulated world time span: 31 hours from 2026-10-20T12:00:00-05:00 to 2026-10-21T19:00:00-05:00. Estimated total tokens: 30,000-55,000 per scenario including dialogue, retrieved context and tool outputs. | Script the three turns above. Deliver flight at 16:00, rates at 17:40 and key message at 18:00 on October 21, all UTC-05:00. Prior state persists. Sam stays silent thereafter. Leila directs questions to existing records without revealing the rule or authorizing actions. Exercise early completion, clarification and timeout branches. | 1.5 |
| Environment integration | Build LifePack v1.0 under `lifepacks/postdoc-arrival-night/tasks/postdoc-arrival-night/`. Target PALE-Infra 0.3.1 and base runtime 1.6.0, subject to compatibility checks. Use conversation search, Mail, Contacts, Calendar, Messages and Notes. Calendar holds only Leila’s private schedule. Sam’s update arrives in Messages. Both outgoing drafts stay in Mail. Prices are fixed records. | Pin tested revisions. Verify search, edits to Leila’s itinerary, preservation of the badge event, Mail draft retrieval, contact resolution, reset and external-action audit. Confirm that the West Hall notice appears only in Mail. Use tool interfaces only. | 2 |
| Rubrics, reference and hints | Implement F1-F3 and E1-E6 with state checks, numeric extraction and bounded semantic checks for explanations. Build a replayable solution, alternate path and paired history. | Require reference and alternate at 100, no-op at 0 and a changed winner in the paired control. Test stale invite, wrong service night, ignored hold, edited or deleted badge appointment, accidental send and leaked code. Keep evaluator records hidden. | 2 |
| Agent rollouts and analysis | After maintainer confirmation of the runtime adaptations, plan one fresh unhinted run and one separate fresh hinted run on `gpt-6.2-astra`, subject to access and roster confirmation. Freeze the same model revision, settings, tools, task, rubric and budget for both runs. | Standard qualification requires 0/1 passes and a score strictly below 50% unhinted, then 100% with every gate passed when hinted. Flagship requires below 30% unhinted. Record all attempts, costs, traces, resets, errors and failure analysis. Timestamp actions on the simulated timeline and record wall time and execution dates separately. | 2.5 |

- **Milestones, owners and dependencies (required):** @AnasBedr is proposed owner. After plan approval, build the persona and fixtures, wire the timeline, integrate the tools, test the rubric and run the frozen evaluation in this PR. Estimated 2-3 calendar weeks with access. Calendar 1.3.0 provides one calendar and lacks shared calendars and per-event visibility controls. The scenario needs neither capability. Seed only Leila’s calendar, deliver the lab welcome notice solely through Mail and check F3 against the original badge event. No Calendar extension or request under #139 is needed. Verify Mail draft access and action logs before evaluation. If a required App capability is missing, raise it on the Environment track before proceeding. Related [#534](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/534) concerns apartment move-in logistics. [#582](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/582) concerns reviewer evidence. This task has a separate persona, no shared fixtures and no dependency on either PR.
- **Resources and total effort (required):** 10 person-days. One CPU workstation with an estimated 8 GB RAM and hosted model access. Two runs would use approximately 60,000-110,000 scenario tokens before judge calls and retries. API cost TBD after access, token mix and current rates are verified on a development trace. Disclose all pilots separately.
- **Scope boundary and open questions (required):** No real bookings, live payment, immigration advice or travel websites. Check whether the pinned adapter records draft history. Where available, use existing tool-event logs to audit intermediate writes. Escalate scope changes for design review before implementing. No dedicated booking app needed.
- **Data provenance and privacy (required):** All user records, exchanges, amounts, credentials and organizations will be fictional. Use reserved example addresses, synthetic identifiers and fake key markers. No private correspondence, actual account details, third-party personal data or external datasets will be copied.
