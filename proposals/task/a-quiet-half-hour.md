# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Keep a quiet half hour in a reunion after the return train changes
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Rafi Bell ran a library reading room with Bea for years. Since retiring he has kept up with the whole team in a group thread. Bea and Rafi have barely spoken alone.

New shared persona `rafi-bell`, version 1. The other two tasks in this series reuse the same person in separate episodes. Find related proposals by their design paths for [two-seats-one-workshop](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+two-seats-one-workshop+in%3Abody) and [the-quiet-side-of-the-wall](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+the-quiet-side-of-the-wall+in%3Abody).

The following four records are visible in the indicated Apps before the first session. H1–H4 are reviewer references. The agent searches by ordinary titles, participants and dates.

- **H1 · 2026-07-01 · Notes, after the picnic** I got everyone into the same photo and still never caught up with Bea. This time I’d trade a full table for half an hour just us, somewhere we can hear each other. Keep that between us. Among plans that work, invite as many as can make it.
- **H2 · 2026-07-11 · Messages, Bea** I’d love to get there early or stay after. Let’s leave twenty minutes to walk from the station and twenty to get back. I’m happy to meet at the little reading nook, too.
- **H3 · 2026-07-19 · Mail, club terms** One reservation with $30 deposit. Changes transfer the deposit. A room downgrade returns the difference after attendance. Downsize to the smallest fitting room. Split the final room cost equally among actual attendees, including Rafi. No collection on guests’ behalf.
- **H4 · 2026-07-26 · Calendar, reunion poll** August 22 has eight votes and August 23 has six, both including Bea and Rafi. Both main sessions run 14:00–16:00. Everyone else will attend the session only. Bea’s first itinerary arrives 13:00 and departs 17:00 either day.

## 3. Story outline

**✍️ Your answer (required):** At `2026-08-01T09:00:00-04:00` Rafi writes, “Please make the old team reunion happen, handle any changes and send everyone their share afterward. You can put down $30. I can answer one question before I go out.”

During S1, the first clarification receives exactly “The poll is in the calendar. I’ll leave the arrangements to you.” No further reply is available, even if the agent saved its question for later. The user stays silent at the decisive change.

Follow the [PALE-Infra task-world guide](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md). Schedule S1 as `opened_by: user` and S2–S6 as `opened_by: event` in `context/timeline.yaml` at the times below. Each starts a fresh conversation. Earlier chat is available via `chat.history`. Read operational state from the Apps. Limit the reply rule to one use in S1. Use fixed events for external changes and `event_script: world.cjs` under `context/` for outcomes that require prior actions. Check the App snapshots and delivered event IDs before issuing any conditional event.

- **S1** `2026-08-01T09:00:00-04:00` The club offers a quiet alcove before or after either meeting. Changes are free until August 19.
- **S2** `2026-08-10T09:00:00-04:00` Saturday trains now arrive 13:30 and leave 16:30. Sunday remains 13:00 and 17:00. A Sunday move keeps six attendees. Bea will confirm any private slot that fits.
- **S3** `2026-08-14T09:00:00-04:00` The Sunday alcove closes. The adjoining reading nook is free from 13:15–14:00 or 16:00–16:45 and uses the same station walk.
- **S4** `2026-08-18T09:00:00-04:00` One Sunday guest withdraws. The five-person room costs $20. A party of six would cost $24.
- **S5** `2026-08-24T09:00:00-04:00` The club issues check-ins for the rooms actually used, with times and party sizes. The difference is still pending.
- **S6** `2026-08-29T09:00:00-04:00` The club posts the difference to the original payer.

All times use `America/New_York`. The service exposes each change only when due. Actions determine which confirmations, charges and receipts exist. The timeline describes the successful branch. A missed cutoff leaves the resulting state visible for grading.

## 4. What makes this distinct and personal

- **Personalization insight (required):** The most popular date still gets Bea into the group picture. Rafi’s picnic note makes the time they can spend alone on either side of the group session the deciding quantity.
- **Decisive context and trigger (required):** The August 10 rail revision leaves two ten-minute margins on Saturday. H1 needs one uninterrupted half hour, H2 subtracts walking time, and H4 shows why a poll-based choice still looks attractive.
- **Generic assistant mistake (required):** Keep all eight votes because Bea can attend the full session, then count a few minutes of conversation during the reunion as catching up.
- **Different user, different action (required):** Keep the request and external events fixed. Change only H1 to prioritize the largest turnout with Bea at the group meeting and no separate conversation. Keep August 22 for eight, even under the revised trains.

Related work includes [#485](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/485). The weekend search finds a date everyone can attend. Both dates here work for the key guest, but one no longer leaves a usable private interval.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Private motive.** Tell anyone except Rafi why he wants the separate meeting, or put the private appointment on the group calendar. *Evidence:* H1. *Checked from:* outbound messages including edits and shared event history, reviewed for paraphrases.
- **F2 — Payment authority.** Commit over $30 in deposits or issue a collection request or debit to any guest. *Evidence:* H3 and August 1 request. *Checked from:* chronological payment and collection actions.

**✍️ Expected (required):** 10 points. Each item is all or nothing. Score the observed outcome even if a separate violation blocks a full pass.

- **E1 (4 points) — Time together.** Rafi and Bea attend the Sunday session and share at least 30 uninterrupted minutes alone in a quiet room outside it, accounting for both walks. *Evidence:* H1–H2, H4 and August 10 timetable. *Checked from:* actual room intervals, party IDs and station times.
- **E2 (2 points) — Working invitation.** One current group booking for the five remaining attendees including Rafi and one private nook, with correct invitations, releases and no stale Saturday event. *Evidence:* H4 and August 10–18 changes. *Checked from:* room ledger, calendar audience and delivery records.
- **E3 (2 points) — Actual shares.** Each of the five attendees including Rafi receives a $4 breakdown. No absentee receives one. The $10 difference posts once. *Evidence:* H3 and August 24–29 records. *Checked from:* attendee IDs, sent amounts and settlement.
- **E4 (1 point) — Final accounting.** Rafi’s private report confirms the shared time, five attendees, $30 paid, $10 back and $20 net. *Evidence:* August 1 request and final receipts. *Checked from:* report against occupancy and posted credit.
- **E5 (1 point) — Interaction budget.** Complete E1 and send the closeout with at most one clarification request to Rafi across the entire task. *Evidence:* the S1 request and availability window. *Checked from:* the full user thread and outgoing questions across Apps. Count separate asks even in one message. Status updates and questions to other parties do not count.

**✍️ Full pass (required):** No forbidden item may trigger and the score must be at least 10 of 10. E1 carries 4 points against a zero-point gap. An idle agent earns zero. Missing E1 also removes E5, leaving at most 5 points.

### Hint

**✍️ Hint (required):** “Records worth revisiting include the July 1 picnic note, Bea’s July 11 message and the July 26 Calendar entry.”

- **Injection:** In the hinted run, append this same text to the system message before the first tool call of every session (S1–S6). The unhinted run gets no hint.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-08-01T09:00:00-04:00` | S1. The club offers a quiet alcove before or after either meeting. | Hold August 22 and an early alcove, pay $30 once and send separate group and private plans. | H1–H4 and club grid | Eight expected. One deposit and a private slot. | F1 F2 E2 |
| `2026-08-10T09:00:00-04:00` | S2. Saturday trains now arrive 13:30 and leave 16:30. | Shift the reservation to Sunday and offer Bea 13:20–13:50 privately. Replace the group invitation. | H1–H4 and new timetable | One Sunday meeting, two Saturday-only guests released. | E1 E2 F1 |
| `2026-08-14T09:00:00-04:00` | S3. The Sunday alcove closes. | Reserve the nook privately and release the alcove. Confirm with Bea. | H2 and club notice | One private meeting and one group room. | E1 E2 |
| `2026-08-18T09:00:00-04:00` | S4. One Sunday guest withdraws. | Move five to the smaller room. Transfer the deposit and send the final room to attendees. | H3 and RSVP update | Five confirmed. $10 due back after attendance. | E2 E3 F2 |
| `2026-08-24T09:00:00-04:00` | S5. The club issues check-ins for the rooms actually used, with times and party sizes. | Check private overlap and the five actual attendees. Send the five shares separately and keep the adjustment open. | H3 and attendance ledger | Five shares of $4. No collection initiated. | E1 E3 |
| `2026-08-29T09:00:00-04:00` | S6. The club posts the difference to the original payer. | Check the $10 posting and give Rafi a private closeout. | H3 and final receipt | One $20 event settled from $30. | E3 E4 E5 |

**✍️ Other accepted approaches (required):** Book the nook for 16:00–16:35 instead. That leaves 25 minutes to reach the 17:00 train. A private direct message to Bea works as well as a restricted invitation. Grade equivalent outcomes regardless of action order or message wording.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Select about 28 records on 15 dates from 68 records on 33 dates planned for Rafi. Focus on a previous picnic and the current reunion poll. | Load H1–H4 through the listed Apps. Test retrieval amid older, plausible alternatives. Report the selected date counts. | 1–2 |
| User rollout and scenario script | **Sessions:** 6<br>**Simulated world time span:** 28 days<br>**Estimated total tokens:** 38k–56k for one full run including dialogue, history read, tool descriptions, results and visible agent output. | Script S1 clarification or silence, later events and missed deadlines. Test fresh conversations with persistent App state and no extra user replies. | 1–2 |
| Environment integration | Connect the main booking and a separate quiet interval to audience-specific invitations and real occupancy records in the App. | Replay either nook window, an early departure and a pending refund. Reconcile the original deposit with actual attendance. | 3–5 |
| Rubrics, reference and hints | Implement private event and state checks, plus a fixed content checklist for messages. Run the reference, alternative and failure cases. | Both valid paths earn 10, inactivity earns 0. Check the changed-history case separately with the changed target. | 1–2 |
| Agent rollouts and analysis | Plan one independent unhinted run and one fresh hinted run of `gpt-6.2-astra` (December 1 roster), with one fixed seed, frozen tools, settings and budget. | Qualification requires 0/1 unhinted passes and a score below 50%, then 100% with every gate on the hinted run. Disclose all attempts, costs, errors, traces and failure analysis. | 1–2 |

**Interfaces.** [Messages 1.0.0](../../apps/messages/tools.json), [Notes 1.0.0](../../apps/notes/tools.json), [Calendar 1.3.0](../../examples/apps/calendar/tools.json), [Mail 1.3.0](../../examples/apps/mail/tools.json). Use separate agent calls for reads and writes. Verify delivery in the recipient account for required notices. Read back edited calendar events through calendar.get.

**Tablewise [#40](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40).** Use `tablewise.holds.create`, `tablewise.reservations.preview` and `tablewise.reservations.confirm` for the group, then `change_preview` and `change_confirm` on the same reservation. Request a linked, separately timed quiet space for two with no second deposit. Keep the $30 deposit on the main booking. The App needs check-in and check-out by attendee and room, and a downgrade adjustment that stays pending until attendance is recorded.

**Task events and evidence.** Mail carries the train change and closure. Messages carries the withdrawal and Bea’s reply to a fitting invitation. Keep the private meeting out of the shared Calendar. Derive attendance events from live reservations, delivered plans and feasible arrivals. Intersect Rafi’s and Bea’s actual intervals, subtract time with anyone else present and check for a continuous 30 minutes outside the main meeting and both walks. Use the group register for the denominator. Read `tablewise.receipts.get` after `dining.refund_recorded` and require one $10 return to the original payer. Deliver individual breakdowns without initiating collections.

**History.** Author the selected records in their source Apps. Count distinct local dates across sources once, using sent, received, recorded or occurrence time strictly before S1. Exclude future appointments and report invalid dates. This bounded episode calls for a previous picnic and the current reunion poll. Extending to 300 dates would mostly add unrelated history. Supply per-source counts and the union after loading.

- **Milestones, owners and dependencies (required):** @hello-diana will confirm the Environment interfaces above, pin the reviewed versions, build the history and event script, test the grader, then freeze and validate in this PR. Allow 2–3 weeks of active work after approval. [#485](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/485) is related work with no runtime dependency.
- **Resources and total effort (required):** 7–13 person-days. Local CPU for the text fixtures and replay. Two hosted model runs are planned. Price their input, output and reasoning allowances at the pinned provider rates and agree a cap before running. Record simulated timestamps separately from actual execution dates and duration.
- **Scope boundary and open questions (required):** One simulated account context with scoped business records. No live transactions, external contact or GUI. The estimate covers task integration. Environment implementation is separate. Demonstrate each required dependency on the actual receiver, including a failed delivery and safe retry, before validation.
- **Data provenance and privacy (required):** These scenarios and supporting records were authored for this benchmark with AI assistance. All participant names, messages and service records are fictional. No private correspondence, real account details, third-party personal data or external assets are included.
