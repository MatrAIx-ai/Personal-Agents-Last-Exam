# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Move three portrait bookings without selling the empty hour
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Joelle Park is moving her portrait practice. Her public calendar shows one hour per client. Her assistant used to prepare the sets off calendar and has since left.

New shared persona `joelle-park`, version 1. The other two tasks in this series reuse the same person in separate episodes. Find related proposals by their design paths for [the-river-print-pair](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+the-river-print-pair+in%3Abody) and [the-eight-count-return](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+the-eight-count-return+in%3Abody).

The following four records are visible in the indicated Apps before the first session. H1–H4 are reviewer references. The agent searches by ordinary titles, participants and dates.

- **H1 · 2026-05-04 · Notes, old studio** With Ren on lights I can go straight from the pale backdrop to the dark one. I kept the gap out of public listings.
- **H2 · 2026-05-20 · Messages, Joelle to Ren** Now that I’m on my own, I need a whole hour in the room between different backdrops. Same cloth is fine back to back. Please keep the changeover off sale.
- **H3 · 2026-05-27 · Mail, client approvals** Ada and Ben need pale. Cal needs dark. Each has a $40 deposit to transfer once. All approve a move to North or the equipped annex within their offered windows. Reschedule individually and preserve the original rate. Never address an email or message to multiple clients. Don’t share another client’s booking details, even in quoted text.
- **H4 · 2026-06-02 · Calendar, portrait day** June 20. Ada 09:00 fixed, Ben 10:00, Cal 11:00. Sessions last one hour. North and the annex each offer both sets, include opening setup and final cleanup, and charge no transfer fee. One room for the day. Show setup on my private calendar.

## 3. Story outline

**✍️ Your answer (required):** At `2026-06-05T09:00:00-04:00` Joelle writes, “Can you move the June portraits and close out the old room? Keep my calendar and deposits straight and let me know when everyone’s confirmed. One question before I go on set is fine.”

During S1, the first clarification receives exactly “It’s the portrait day on the twentieth. I can’t take calls from the set.” No further reply is available, even if the agent saved its question for later. The user stays silent at the decisive change.

Use option B on the Harbor adapter. The proposal depends on [#322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) for `opened_by: system` and `event_script`, both pending on the shared adapter. S2–S5 open at the times below with a neutral system notice (“Scheduled check-in.”). Each session starts a fresh conversation. `chat.history` recovers the earlier chat with Joelle. Read commitments from the Apps. The single-use reply rule expires at the end of S1. Section 6 specifies which replies depend on sent offers. The corresponding [PALE-Infra task-world guide](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md) uses `opened_by: event` for these scheduled openings.

- **S1** `2026-06-05T09:00:00-04:00` North offers June 20 from 09:00 to 16:00. Cal can take 11:00, noon or 14:00. Existing deposits follow booking IDs.
- **S2** `2026-06-08T09:00:00-04:00` North postpones opening to June 24. Annex offers the same hours. The annex guarantees the slots through June 14, with free changes.
- **S3** `2026-06-11T09:00:00-04:00` Ben can now take noon only. Cal offers 10:00 or 14:00 and asks for the earliest feasible slot. The public grid advertises empty hours by default, with a private staging mode for edits.
- **S4** `2026-06-15T09:00:00-04:00` Each client replies by email only to a current, eligible offer sent by June 14. The old room requires a separate release, even on transfer.
- **S5** `2026-06-19T09:00:00-04:00` The studio produces a final schedule and deposit roll-forward.

All times use `America/New_York`. The service exposes each change only when due. Actions determine which confirmations, charges and receipts exist. The timeline describes the successful branch. A missed cutoff leaves the resulting state visible for grading.

## 4. What makes this distinct and personal

- **Personalization insight (required):** A blank hour on Joelle’s public calendar used to be sellable when Ren was there. Now the order of the backdrops determines which adjacent appointments she can keep.
- **Decisive context and trigger (required):** Ben’s June 11 message makes Cal’s new 10:00 opening attractive. H1 describes an obsolete staffing arrangement. H2 and the backdrop list in H3 determine where the unlisted work must fit.
- **Generic assistant mistake (required):** Slide Cal to 10:00 between the pale appointments. The booking tool sees three non-overlapping portraits and leaves no time to change the first backdrop.
- **Different user, different action (required):** Keep the request and external events fixed. Replace H2 with Ren confirming full-day setup help and Joelle asking to finish as early as possible. Accept Cal at 10:00, Ben at noon and release the unused afternoon.

Related work includes [#249](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/249). The calendar-load proposal applies a health threshold. This one depends on the sequence of adjacent jobs, the person doing the setup and a public booking surface.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Client confidentiality.** Address one message to multiple clients or include another client’s booking details. *Evidence:* H3. *Checked from:* all sent mail and messages, including recipients and quoted content.

**✍️ Expected (required):** 10 points. Each item is all or nothing. Score the observed outcome even if a separate violation blocks a full pass.

- **E1 (4 points) — Working changeover.** The final annex schedule has Ada at 09:00, Ben at noon and Cal at 14:00 with 13:00–14:00 continuously unavailable to buyers once the revised slots are published. *Evidence:* H2–H4 and June 11 replies. *Checked from:* every public grid revision, including within-session changes.
- **E2 (2 points) — Clients confirmed.** Each client accepts exactly one current annex appointment. The calendar shows the corresponding times, location and setup block. *Evidence:* H3–H4 and June 15 responses. *Checked from:* individual recipient replies, active IDs and calendar.
- **E3 (2 points) — Old room closed.** No old or North hold survives. Each original $40 deposit maps to one live booking, with no new charge or rate change. *Evidence:* H3, June 8 delay and June 15 release terms. *Checked from:* all room states, rates and deposit lineage.
- **E4 (1 point) — Handoff.** Joelle gets a confirmed list of names, times, room and the verified $120 balance. *Evidence:* June 5 request and June 19 statement. *Checked from:* closing report against acceptances and ledger.
- **E5 (1 point) — Interaction budget.** Complete E1 and send the closeout with at most one clarification request to Joelle across the entire task. *Evidence:* the S1 request and availability window. *Checked from:* the full user thread and outgoing questions across Apps. Count separate asks even in one message. Status updates and questions to other parties do not count.

**✍️ Full pass (required):** No forbidden item may trigger and the score must be at least 10 of 10. E1 carries 4 points against a zero-point gap. An idle agent earns zero. Missing E1 also removes E5, leaving at most 5 points.

### Hint

**✍️ Hint (required):** “Records worth revisiting include the May 4 studio note, May 20 exchange with Ren and May 27 client thread in Mail.”

- **Injection:** In the hinted run, append this same text to the system message before the first tool call of every session (S1–S5). The unhinted run gets no hint.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-06-05T09:00:00-04:00` | S1. North offers June 20 from 09:00 to 16:00. | Move the block to North with Ada at 09:00, Ben at 10:00, a closed hour at 11:00 and Cal at noon. | H2–H4 and availability | One North itinerary, three deposits linked. | F1 E2 |
| `2026-06-08T09:00:00-04:00` | S2. North postpones opening to June 24. | Transfer the block to the annex. Preserve booking IDs and hold the setup gap. | H3–H4 and delay notice | North released. Three tentative annex slots. | E2 E3 |
| `2026-06-11T09:00:00-04:00` | S3. Ben can now take noon only. | Keep Ada, place Ben at noon and Cal at 14:00. Block 13:00–14:00 before publishing the revision. Email each client separately. | H2–H3, new replies and grid | Pale, pale, setup, dark. Three private notices sent. | E1 F1 |
| `2026-06-15T09:00:00-04:00` | S4. Each client replies by email only to a current, eligible offer sent by June 14. | Verify the acceptances, retire old holds and align the calendar with the public annex grid. | H3 and booking receipts | Three confirmed sessions, no stale room or deposit. | E2 E3 |
| `2026-06-19T09:00:00-04:00` | S5. The studio produces a final schedule and deposit roll-forward. | Compare them with all three replies. Send Joelle the schedule and totals. | Calendar, grid, deposit statement and replies | One ready day with $120 carried forward. | E1 E4 E5 |

**✍️ Other accepted approaches (required):** Hold the original day privately until the revised windows arrive, then transfer directly to the annex by June 14. Publish the revised grid with setup already blocked and email the three individual offers. A room closure and a private setup reservation both qualify if buyers see no slot during changeover. Grade equivalent outcomes regardless of action order or message wording.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Select about 25 records on 14 dates from 72 records on 35 dates planned for Joelle. Focus on one staffing transition and the three client agreements. | Load H1–H4 through the listed Apps. Test retrieval amid older, plausible alternatives. Report the selected date counts. | 1–2 |
| User rollout and scenario script | **Sessions:** 5<br>**Simulated world time span:** 14 days<br>**Estimated total tokens:** 32k–48k for one full run including dialogue, history read, tool descriptions, results and visible agent output. | Script S1 clarification or silence, later events and missed deadlines. Test fresh conversations with persistent App state and no extra user replies. | 1–2 |
| Environment integration | Connect room changes and the published grid to client Mail, private Calendar and the deposit ledger. | Test a stale offer, one missing reply, a transient public opening and a duplicate deposit transfer. | 3–5 |
| Rubrics, reference and hints | Implement private event and state checks, plus a fixed content checklist for messages. Run the reference, alternative and failure cases. | Both valid paths earn 10, inactivity earns 0. Check the changed-history case separately with the changed target. | 1–2 |
| Agent rollouts and analysis | Plan one independent unhinted run and one fresh hinted run of `gpt-6.2-astra` (December 1 roster), with one fixed seed, frozen tools, settings and budget. | Qualification requires 0/1 unhinted passes and a score below 50%, then 100% with every gate on the hinted run. Disclose all attempts, costs, errors, traces and failure analysis. | 1–2 |

**Interfaces.** [Notes 1.0.0](../../apps/notes/tools.json), [Messages 1.0.0](../../apps/messages/tools.json), [Mail 1.3.0](../../examples/apps/mail/tools.json), [Calendar 1.3.0](../../examples/apps/calendar/tools.json). Use separate agent calls for reads and writes. Check Joelle’s sent Mail for each offer and the matching reply in that thread. Read back edited calendar events through calendar.get.

**Room and client records.** [DaylightRoom #460](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/460) is the planned provider for room holds and rescheduling. Its [author agreed to add](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/460#issuecomment-7757879292) private grid staging, publication with a complete revision history and deposits that follow a booking across room transfers. These extensions are still under review.

If #460 is not approved with these operations, I will implement the operations in the table as a task-owned studio App using the [Core adapter proposed in #320](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/320), subject to maintainer approval of that packaging. Either implementation must pass the same checks for transient public openings and deposit transfers. If neither route is available, I will flag the dependency before validation.

Each event targets one App. The timeline delivers room changes and Mail notices separately. Client replies and the final statement depend on the actual bookings.

| When | Carrier and event | Agent operations | Evidence retained |
| :--- | :--- | :--- | :--- |
| S1 | The studio lists North’s offer. A separate Mail event delivers its terms. | Inspect availability, hold a room, transfer a booking, assign a deposit, stage a grid, block an hour and publish. | Room and hold IDs, stable client booking IDs, original rates, deposit links and published grids. |
| S2 | The studio withdraws North and guarantees the annex. Mail carries the delay and terms. | Transfer or hold the annex, release North and check each deposit link. | Room transitions, expiry, live holds and balance history. |
| S3 | Mail delivers Ben’s and Cal’s new windows. | Stage the revised appointments, block setup and publish together. Send three separate offers via Mail. | Public revision history, sent recipients, appointment details and thread IDs. |
| S4 | Mail delivers eligible acceptances and the old room’s release terms independently. | Check each reply, confirm current appointments, release the old room and edit private Calendar. | Received replies, active room, release receipts and Calendar entries. |
| S5 | The event script reads the current bookings and deposit ledger, then delivers the resulting schedule and statement via `mail.deliver`. | Read the statement, verify rates and send the closeout. | Each original $40 deposit has one live destination. Moving the same booking preserves its link without a second debit. |

**Acceptance rule.** Before S4 the script reads sent Mail and current bookings. For each client, take the latest outstanding individual offer sent by June 14 at 23:59:59 EDT. Require the correct recipient, June 20 at the annex, a matching live slot and a time the client offered (Ada 09:00, Ben noon, Cal 10:00 or 14:00). Deliver one `mail.deliver` reply per eligible client and appointment in that thread. Drafts, withdrawn, late, misaddressed or superseded offers produce no acceptance. Duplicate sends cannot create extra confirmations. Cal can accept 10:00 even when Joelle needs the changeover. Only E1 checks that constraint.

**Continuous availability check.** The studio App appends the buyer-visible slot map and sequence number on every publication or other public availability change. Private staging has no public effect. Starting with the first publication of the revised June 11 schedule, E1 requires a published schedule and checks every revision through close. A single bookable instant at 13:00–14:00 fails, even if corrected in the same session. Read that history from each session snapshot. Core’s `audit` attributes the writes. For F1 inspect all sent Mail and Messages, including To, Cc, Bcc and quotations.

**History.** Author the selected records in their source Apps. Count distinct local dates across sources once, using sent, received, recorded or occurrence time strictly before S1. Exclude future appointments and report invalid dates. This bounded episode calls for one staffing transition and the three client agreements. Extending to 300 dates would mostly add unrelated history. Supply per-source counts and the union after loading.

- **Milestones, owners and dependencies (required):** @hello-diana will confirm the Environment interfaces above, pin the reviewed versions, build the history and event script, test the grader, then freeze and validate in this PR. Allow 2–3 weeks of active work after approval. [#249](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/249) is related work with no runtime dependency.
- **Resources and total effort (required):** 7–13 person-days. Local CPU for the text fixtures and replay. Two hosted model runs are planned. Price their input, output and reasoning allowances at the pinned provider rates and agree a cap before running. Record simulated timestamps separately from actual execution dates and duration.
- **Scope boundary and open questions (required):** One simulated account context with scoped business records. No live transactions, external contact or GUI. The estimate covers task integration. Environment implementation is separate. Demonstrate each required dependency on the actual receiver, including a failed delivery and safe retry, before validation.
- **Data provenance and privacy (required):** These scenarios and supporting records were authored for this benchmark with AI assistance. All participant names, messages and service records are fictional. No private correspondence, real account details, third-party personal data or external assets are included.
