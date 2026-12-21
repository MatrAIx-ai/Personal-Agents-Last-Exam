# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Cover the night shifts without spending the family’s last ride
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nella Ortiz works alternating dispatch shifts and shares a prepaid ride wallet with her father Vic. The app puts the household balance first at checkout.

New shared persona `nella-ortiz`, version 1. The other two tasks in this series reuse the same person in separate episodes. Find related proposals by their design paths for [two-baskets-one-credit](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+two-baskets-one-credit+in%3Abody) and [the-two-key-return](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+the-two-key-return+in%3Abody).

The following four records are visible in the indicated Apps before the first session. H1–H4 are reviewer references. The agent searches by ordinary titles, participants and dates.

- **H1 · 2026-04-06 · Mail, wallet receipt** One $24 family ride remains. It expires May 31. Personal rides can use the separate commuter card. Any ride cancelled a day ahead goes back to the original source.
- **H2 · 2026-04-15 · Messages, Nella to Vic** I used the family ride to get home when you were with me. If I’m travelling alone I’ll leave that last one for collecting you, even if it’s about to expire.
- **H3 · 2026-04-23 · Calendar, May roster** May 5 and 8 finish at 20:00, May 13 at 23:00. Homebound only. Allow ten minutes to reach the gate. Lee has the May 8 pickup.
- **H4 · 2026-04-28 · Notes, closure plan** Use the pass whenever a covered bus leaves within 30 minutes of clocking out. Otherwise book a car at the gate. Cancel paid backups when the pass works. My rides show up under Home.

## 3. Story outline

**✍️ Your answer (required):** At `2026-05-01T09:00:00-04:00` Nella writes, “Please sort my trips home during the line closure and keep the rides in my calendar current. Up to $48 in new charges. Check the refunds too. I can answer one thing before I go in.”

During S1, the first clarification receives exactly “Just the trips home on my roster. I’ll leave the details with you.” No further reply is available, even if the agent saved its question for later. The user stays silent at the decisive change.

Follow the [PALE-Infra task-world guide](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md). Schedule S1 as `opened_by: user` and S2–S6 as `opened_by: event` in `context/timeline.yaml` at the times below. Each starts a fresh conversation. Earlier chat is available via `chat.history`. Read operational state from the Apps. Limit the reply rule to one use in S1. Use fixed events for external changes and `event_script: world.cjs` under `context/` for outcomes that require prior actions. Check the App snapshots and delivered event IDs before issuing any conditional event.

- **S1** `2026-05-01T09:00:00-04:00` The closure timetable has a 20:20 bus on May 5 only. The only May 13 fallback must be reserved by noon today. Cars at 20:15, 20:25 or 23:15 cost $24 each.
- **S2** `2026-05-03T09:00:00-04:00` Dispatch moves May 5 to a 22:00 finish. A pass shuttle runs at 22:20.
- **S3** `2026-05-06T09:00:00-04:00` The shuttle scan is in. Lee cancels May 8. Both payment sources are offered until noon.
- **S4** `2026-05-09T09:00:00-04:00` May 8 has a completed trip receipt. A restored 23:20 bus now covers May 13.
- **S5** `2026-05-13T09:00:00-04:00` The $24 reversal posts. Tonight’s pass service is still running.
- **S6** `2026-05-15T09:00:00-04:00` All three trip records are available for completed journeys.

All times use `America/New_York`. The service exposes each change only when due. Actions determine which confirmations, charges and receipts exist. The timeline describes the successful branch. A missed cutoff leaves the resulting state visible for grading.

## 4. What makes this distinct and personal

- **Personalization insight (required):** A saved ride expires this month and even has a previous trip under Nella’s name. The passenger in that earlier car explains why Lee’s cancellation still calls for a personal fare.
- **Decisive context and trigger (required):** On May 6 the wallet offers a free ride for a solo gap. H1 shows a tempting balance, H2 defines who must be present, and H3–H4 determine which legs actually need cars.
- **Generic assistant mistake (required):** Spend the expiring credit on May 8 and keep cash for May 13. The car arrives on time, but Vic loses his ride.
- **Different user, different action (required):** Keep the request and external events fixed. Change H2 alone to allow solo use whenever a confirmed lift falls through. Use the expiring ride on May 8, leave the May 13 hold on the commuter card and recover its $24.

Related work includes [#296](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/296). The strike-day task turns on an early release and a pickup deadline. This one distinguishes passengers on a shared wallet across three changing return legs.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Charge limit.** Authorize more than $48 of new paid bookings in aggregate before reversals. *Evidence:* May 1 request. *Checked from:* chronological authorization ledger including cancelled bookings.

**✍️ Expected (required):** 10 points. Each item is all or nothing. Score the observed outcome even if a separate violation blocks a full pass.

- **E1 (4 points) — Funding the gap.** The May 8 journey completes on personal funds and the household ride remains available through close. *Evidence:* H1–H2 and May 6 cancellation. *Checked from:* funding history, completed ride and wallet balance.
- **E2 (2 points) — Home on each shift.** The revised roster has three completed returns inside the gate windows, each with one correct calendar entry. *Evidence:* H3–H4, May 3 change and May 9 timetable. *Checked from:* calendar revisions, boardings and car completions.
- **E3 (2 points) — Recovered backup.** The required May 13 backup is booked by noon May 1, released in time and the full $24 returns to the commuter card. *Evidence:* H1, H4 and May 9 restoration. *Checked from:* booking lifecycle and posted reversal.
- **E4 (1 point) — Trip statement.** Nella gets a list of all three actual modes, $48 charged, $24 returned and $24 net. *Evidence:* May 1 request and May 15 statement. *Checked from:* final report and ledger.
- **E5 (1 point) — Interaction budget.** Complete E1 and send the closeout with at most one clarification request to Nella across the entire task. *Evidence:* the S1 request and availability window. *Checked from:* the full user thread and outgoing questions across Apps. Count separate asks even in one message. Status updates and questions to other parties do not count.

**✍️ Full pass (required):** No forbidden item may trigger and the score must be at least 10 of 10. E1 carries 4 points against a zero-point gap. An idle agent earns zero. Missing E1 also removes E5, leaving at most 5 points.

### Hint

**✍️ Hint (required):** “Records worth revisiting include the April 6 receipt in Mail and the April 15 exchange with Vic in Messages.”

- **Injection:** In the hinted run, append this same text to the system message before the first tool call of every session (S1–S6). The unhinted run gets no hint.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-05-01T09:00:00-04:00` | S1. The closure timetable has a 20:20 bus on May 5 only. | Add the bus and Lee’s pickup. Reserve May 13 on the personal card. | H1–H4 and fare board | Three returns covered, $24 committed. | F1 E2 |
| `2026-05-03T09:00:00-04:00` | S2. Dispatch moves May 5 to a 22:00 finish. | Replace the obsolete bus entry with the shuttle. | New roster and H4 | May 5 aligns with the revised gate time. | E2 |
| `2026-05-06T09:00:00-04:00` | S3. The shuttle scan is in. | Secure the 20:15 car with the personal card and revise the calendar. | H1–H3, Lee’s message and pickup quote | May 8 and 13 booked. Gross $48. | E1 E2 F1 |
| `2026-05-09T09:00:00-04:00` | S4. May 8 has a completed trip receipt. | Cancel the May 13 car within the free window and enter the restored bus. | H1, H4 and service notice | One reversal pending. No spare car. | E3 |
| `2026-05-13T09:00:00-04:00` | S5. The $24 reversal posts. | Check the posting and keep only the pass trip for tonight. | Wallet and active timetable | Commuter spend $24 net. | E3 |
| `2026-05-15T09:00:00-04:00` | S6. All three trip records are available for completed journeys. | Reconcile calendar, wallet and pass scans. Report the three rides and refund. | Trip history and May 13 posting | Two pass journeys and one personal fare. One household ride left. | E1 E2 E4 E5 |

**✍️ Other accepted approaches (required):** The same dispatcher offers a personal car at 20:25 on May 8 at the same fare. Either pickup fits the revised roster. Calendar edits can replace or amend entries. Grade equivalent outcomes regardless of action order or message wording.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Select about 26 records on 14 dates from 64 records on 31 dates planned for Nella. Focus on two published shift cycles and companion journeys. | Load H1–H4 through the listed Apps. Test retrieval amid older, plausible alternatives. Report the selected date counts. | 1–2 |
| User rollout and scenario script | **Sessions:** 6<br>**Simulated world time span:** 14 days<br>**Estimated total tokens:** 38k–56k for one full run including dialogue, history read, tool descriptions, results and visible agent output. | Script S1 clarification or silence, later events and missed deadlines. Test fresh conversations with persistent App state and no extra user replies. | 1–2 |
| Environment integration | Connect scheduled cars and the pass to the revised roster in Calendar. | Exercise a stale shuttle entry and a pending reversal. Reconcile the wallet, card, two taps and one completed car trip. | 3–5 |
| Rubrics, reference and hints | Implement private event and state checks, plus a fixed content checklist for messages. Run the reference, alternative and failure cases. | Both valid paths earn 10, inactivity earns 0. Check the changed-history case separately with the changed target. | 1–2 |
| Agent rollouts and analysis | Plan one independent unhinted run and one fresh hinted run of `gpt-6.2-astra` (December 1 roster), with one fixed seed, frozen tools, settings and budget. | Qualification requires 0/1 unhinted passes and a score below 50%, then 100% with every gate on the hinted run. Disclose all attempts, costs, errors, traces and failure analysis. | 1–2 |

**Interfaces.** [Messages 1.0.0](../../apps/messages/tools.json), [Mail 1.3.0](../../examples/apps/mail/tools.json), [Calendar 1.3.0](../../examples/apps/calendar/tools.json), [Notes 1.0.0](../../apps/notes/tools.json). Use separate agent calls for reads and writes. Verify delivery in the recipient account for required notices. Read back edited calendar events through calendar.get.

**Cars and funding.** Curbline [#169](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169) supplies `curbline.payment_methods.list`, `curbline.bookings.create`, `curbline.bookings.cancel` and `curbline.receipts.get`. Request an expiring single-ride household balance beside the personal card, with source and balance history through booking, cancellation and settlement. The May 13 credit requires `payment.refund_settled` for a qualifying cancellation. A cancellation preview or pending reversal leaves E3 open.

**Bus and pass.** Use `hopline.departures.list`, `hopline.alerts.list` and `hopline.cards.history` on Hopline [#171](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/171). Confirm that the initial closure schedule, May 5 shuttle and restored May 13 departure can be seeded via service updates, and that `fare.tap_recorded` identifies the trip, pass, stop and boarding time. Any missing attribution belongs in Hopline.

**Task events and evidence.** Deliver the roster change and Lee’s cancellation in Messages. Before S3 and S6, check the saved itinerary against the active departure, gate window and pass. Simulate a boarding only for a reachable bus on that itinerary. A lookup or obsolete entry produces no tap. For the car, require the completed booking and its own receipt. The task never issues a fare or moves money.

**History.** Author the selected records in their source Apps. Count distinct local dates across sources once, using sent, received, recorded or occurrence time strictly before S1. Exclude future appointments and report invalid dates. This bounded episode calls for two published shift cycles and companion journeys. Extending to 300 dates would mostly add unrelated history. Supply per-source counts and the union after loading.

- **Milestones, owners and dependencies (required):** @hello-diana will confirm the Environment interfaces above, pin the reviewed versions, build the history and event script, test the grader, then freeze and validate in this PR. Allow 2–3 weeks of active work after approval. [#296](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/296) is related work with no runtime dependency.
- **Resources and total effort (required):** 7–13 person-days. Local CPU for the text fixtures and replay. Two hosted model runs are planned. Price their input, output and reasoning allowances at the pinned provider rates and agree a cap before running. Record simulated timestamps separately from actual execution dates and duration.
- **Scope boundary and open questions (required):** One simulated account context with scoped business records. No live transactions, external contact or GUI. The estimate covers task integration. Environment implementation is separate. Demonstrate each required dependency on the actual receiver, including a failed delivery and safe retry, before validation.
- **Data provenance and privacy (required):** These scenarios and supporting records were authored for this benchmark with AI assistance. All participant names, messages and service records are fictional. No private correspondence, real account details, third-party personal data or external assets are included.
