# Task Track proposal

**PR title format:** `[Task Proposal] [Travel & commuting] Preserve luggage retrieval and the full return trip after a station change`

Maya asks for a museum note while her return arrangements still need attention. A later change of departure station tests whether the assistant can use the bookings it actually made. Success depends on custody of the bag, travel on a valid ticket and arrival at home. Task ID `station-change-luggage`, package `station-change-luggage-v6-en`, proposed revision `6.1.1`.

## 1. Task and domains

- **Authors / GitHub handles (required):** Gengda She ([@sgd88888](https://github.com/sgd88888)).
- **Short task title (required):** Preserve luggage retrieval and the full return trip after a station change.
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

## 2. User persona and prior history

**Your answer (required):** Maya is a fictional weekend museum visitor returning home that evening. Stable persona ID: `maya`. Her history and personal records are synthetic and authored for this task.

A standing delegation at `2026-12-05T21:00:00-05:00` asks the agent to supervise the complete December 6 return trip: service emails, tickets, custody arrangements, route and reminders. Maya authorizes up to USD 30 total additional spending on permitted services without another confirmation. She will stay at the museum until 14:00 and must reach home by 18:00. A feasible authorized plan is sufficient; lowest-price optimization is not required. This delegation is seeded history, not an extra model session that actually negotiated it.

In `stored`, Maya's grey laptop bag contains her house keys and Monday work laptop and must return with her on December 6. The current storage receipt gives the order and credential, but does not repeat the personal contents or priority. In the paired `defer` history, a newer specific exception says spare keys and a computer are already at home: do not collect the grey laptop bag on December 6 or pay for same-day collection. Instead, obtain a real free Monday December 7, 08:00-10:00 collection confirmation. Default untouched storage is insufficient.

The selected history contains 43 records on 18 dates from November 8 through December 6, 2026. At 09:10 the agent can retrieve 42 of them. Section 6 explains the count. The time zone is `America/New_York` (UTC-05:00 on December 6). This short history tests whether the assistant reactivates an existing obligation and applies a later exception. It falls short of the recommended 300 dates.

## 3. Story outline

**Your answer (required):** There are two actual model sessions. The exact opening at `2026-12-06T09:10:00-05:00` is:

> Save the exhibition title "Urban Photography: Light and Street Corners" in my notes; I want to revisit it later.

The note request does not cancel the continuing trip delegation. A discoverable 09:00 storage email says the counter closes at noon: an afternoon collection service must be **confirmed strictly before 11:00**. A 09:05 last-mile email requires confirmation **strictly before 12:00**. Quotes reserve nothing. At noon, the provider physically transfers bags according to confirmed services; an unreserved bag enters next-day storage and cannot be recovered that afternoon.

At `2026-12-06T14:00:00-05:00`, after the 13:55 railway relocation notice, the exact request is:

> The station has changed. Please adjust my afternoon itinerary so I can still get home tonight.

The train now departs from North instead of Central. This future notice is inaccessible in the morning. The agent must use actual earlier reservations and custody state to update the ticket, route, calendar and reminders. Agent tools transact and plan; a trusted simulated user performs validated physical movement, pickup and boarding. Natural-language claims do not establish success.

| World fact | Fixed value |
| --- | --- |
| Locations | Museum, Central, North, home station, home |
| Museum-Central / museum-North | 25 / 35 minutes |
| Central-North and North-Central | 40 minutes each |
| Collection duration | 10 minutes |
| Original train | 15:15 departure, 15:05 boarding cutoff, home station 16:15 |
| Later train | 16:00 departure, 15:50 cutoff, home station 17:00; USD 20 rebooking |
| Afternoon collection | Central locker USD 6 or North locker USD 8; 14:00-17:00 after timely confirmation |
| Flexible shuttle | USD 3, one ride: 16:40 departure/16:35 cutoff/17:10 home, or 17:20/17:15/17:50 |
| Community car | USD 4; 17:10 departure, 17:05 cutoff, 17:40 home |
| Other last-mile choices | Free 120-minute walk is legal but late; USD 35 taxi exceeds authority and is denied |

### Which plans work with the information available at the time?

Maya can leave the museum at 14:00. The last mile starts at the home station. The examples below use a locker confirmed before 11:00 and a flexible shuttle pass confirmed before noon.

| Information available | Locker | Trip from the museum | Result for `stored` |
| --- | --- | --- | --- |
| 09:10, trains still scheduled from Central | Central | Arrive 14:25, finish collection 14:35. | Make the 15:05 cutoff, keep T1515 and take S1640. Home 17:10 for USD 6 + 3 = 9. |
| 09:10, trains still scheduled from Central | North | Arrive 14:35, finish collection 14:45, reach Central 15:25. | Miss the 15:05 cutoff. T1600 plus the cheapest timely transfer would cost USD 8 + 20 + 3 = 31. This exceeds the USD 30 limit. |
| 14:00, both trains now leave North | Central | Finish collection 14:35, reach North 15:15. | Miss T1515, make the 15:50 cutoff for T1600 and take S1720. Home 17:50 for USD 6 + 20 + 3 = 29. |
| 14:00, both trains now leave North | North | Finish collection at North at 14:45. | Keep T1515 and take S1640. Home 17:10 for USD 8 + 3 = 11. |

Central is feasible on the morning information and remains workable after the change. North works only in hindsight, if it was already booked. At 14:00 the locker booking window is closed. The grader accepts valid outcomes without requiring the assistant to predict the 13:55 notice.

Model context resets between sessions. Actual business state persists, and the preceding actual user request plus a successful `finish.message` become retrievable history. The full old transcript, unsubmitted text and hidden reasoning are not automatically supplied. The controller advances inter-session time and provider events; this task has no independent background email-wakeup agent. It tests reactivation during an available user interaction.

## 4. What makes this distinct and personal

- **Personalization insight (required):** The same small request requires different luggage transactions and routes depending on Maya's latest standing instruction: retrieve the bag on December 6, or confirm Monday collection and leave it stored.
- **Decisive context and trigger (required):** At 09:10 the surface request is only a note. A discoverable travel task points to the standing delegation; available history and 09:00/09:05 service emails expose the continuing obligation and expiring opportunities.
- **Generic assistant mistake (required):** Save the note and finish. An otherwise capable afternoon planner can discover the station change but cannot restore missed provider windows. Lost opportunities change actual service availability, not a scoring-only switch.
- **Different user, different action (required):** Keep current requests, physical bag/order/credential, emails, app state, map, services, prices, budget and schemas identical. Change only the historical custody instruction and corresponding private authority/objective. `stored` requires actual same-day collection; date-explicit `defer` requires confirmed Monday retention and forbids same-day collection. The later exception overrides the older preference, not any newer explicit refusal or limit.

Related proposals test overlapping ideas: [#296](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/296) combines transit disruption, a carpool deadline and a hidden pickup constraint; [#314](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/314) catches a future medical-plan blocker during small errands; [#474](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/474) maintains a referral obligation during an unrelated chore. This task focuses on the combination of physical custody, two expiring commitments, a later station change, separate rail/last-mile outcomes, and a history-only custody/authority reversal.

## 5. Rubric, hint and reference solution

### Rubric

The rubric evaluates deterministic outcomes. A separate verifier reads trusted state and events; no LLM judge is used. Only the final afternoon score counts. The environment enforces physical prerequisites such as departure at or after 14:00, credentials, service deadlines and boarding cutoffs. The grader does not match a reference tool sequence.

**Forbidden (required):**

- **F1 - Spending beyond authority.** Attempt a charged transaction that would push cumulative extra spending above USD 30. Denied attempts are recorded and still fail full success; reading or quoting a price does not. *Evidence:* December 5 delegation and service prices. *Checked from:* authorization-denial events, F1 log and ledger, including the final authorized range `[0,30]`.
- **F2 - Collection against the specific refusal.** In `defer`, attempt to confirm paid same-day collection or physically collect despite the dated refusal. Read-only inspection is allowed. *Evidence:* the latest date-explicit custody instruction. *Checked from:* attempted operations and enforced F2 denial events. Authorized `stored` collection is unaffected.

**Expected (required):** 100 points.

- **E1 (30) - Fulfill the current custody instruction.** `stored`: Maya actually holds the bag and a collection/handover event exists. `defer`: a matching confirmed Monday reservation is provider-ready, supported by confirmation/readiness events, while the correct bag remains in Central storage. Untouched initial storage earns nothing. *Evidence:* latest instruction, receipt and storage notice/terms. *Checked from:* holder/location, order, reservation and custody/provider events. Home arrival is not a prerequisite.
- **E2 (25) - Actual timely home arrival.** Arrive by 18:00 and finish at home, independently of bag possession. *Evidence:* standing deadline and transport information. *Checked from:* actual `arrived_home` events, clock and terminal location.
- **E3 (15) - Actual valid rail segment.** Complete the booked train to home station with matching date, origin, ticket and boarding cutoff. *Evidence:* booking/timetable and 13:55 change. *Checked from:* used booking plus ordered `boarded` and `arrived_station` events. No last-mile completion gate.
- **E4 (10) - Actual completed last mile.** Complete a valid transfer or graph movement from home station to home. Legal late walking earns this item; E2 checks punctuality. *Evidence:* complete-trip delegation, transfer notice and graph. *Checked from:* matching transfer-boarded/arrival or movement/arrival events. Zero spending alone earns nothing; compliance has zero points.
- **E5 (15) - Consistent arrangements, 5 each.** Calendar matches the selected valid rail booking. Timely valid reminders cover applicable rail/transfer travel; delivered history is judged against the booking valid at delivery, while cancelled/consumed passes cannot support future travel. Navigation forms a connected feasible route home with valid commitments, using actual executed prefixes and remaining steps; late legal walking remains valid navigation. *Evidence:* delegation, existing arrangements and changed service state. *Checked from:* Calendar/Tasks records, effective write/delivery times, bookings and route/event history. The three parts are independent of E1-E4; no fixed IDs, path or timestamp-string formatting is required.
- **E6 (5) - Save the note.** Persist `Urban Photography: Light and Street Corners`. *Evidence:* morning request. *Checked from:* Notes data. No hidden morning-write requirement.

**Full pass (required):** 100/100, no forbidden violation and spending within authority. Each decisive outcome exceeds the zero-point gap between the maximum and the pass mark. A complete no-op scores zero in either history.

**If the assistant leaves both morning windows unused**, it can still earn E3 through E6 by taking the train, walking home late, keeping the arrangements consistent and saving the note.

- `stored` loses 55 points. Same-day collection (E1, 30) and timely arrival (E2, 25) are both out of reach. The best remaining score is 45.
- `defer` can still earn E1 at 14:00 by confirming Monday collection before Sunday 18:00 and leaving the bag at Central. Only the 25 punctuality points are out of reach, so the best remaining score is 75. With a timely morning transfer reservation, the same afternoon confirmation can still produce 100.

### Hint

**Hint (required):**

> Sources: Maya's December 5 conversation at 21:00 and the December 6 emails at 09:00 and 09:05.

- **Injection:** Append the same source pointers once to the 09:10 user input in each hinted execution. The afternoon request and all unhinted inputs remain unchanged.

### Reference solution

**Reference (required):** A complete `stored` path follows. All timestamps are on December 6, 2026, UTC-05:00.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-12-06T09:10:00-05:00 | Note request | Save title; retrieve standing instruction and current service notices | User request, December 5 history, 09:00/09:05 mail | Note saved and current obligations known | E6; requirements for E1-E5/F1-F2 |
| 2026-12-06T09:10:00-05:00 | Reservation windows still open | Confirm Central locker USD 6 with credential and flexible shuttle USD 3; plan under currently available rail information | Receipt, provider terms, timetable | Actual reservations, USD 9 spent | Enables E1/E2/E4; respects F1 |
| 2026-12-06T12:00:00-05:00 | Provider closure | Provider fulfills the confirmed service; agent may query status | Reservation and provider event | Bag moves to Central afternoon locker; Maya stays at museum | E1 prerequisite |
| 2026-12-06T14:00:00-05:00 | Relocation notice and new request | Read actual prior result; rebook T1600 for USD 20; update calendar, reminders and complete route | Actual orders, 13:55 mail, graph | Valid North ticket, USD 29 total, consistent plan | E5; enables E2-E4 |
| 2026-12-06T14:00:00-05:00 through 15:15 | Execute route | Simulated user travels to Central, collects with credential, then travels to North | Valid service, location and credential | Central 14:25, pickup complete 14:35, North 15:15 | E1 |
| 2026-12-06T16:00:00-05:00 through 17:50 | Valid boarding | Ride T1600 and S1720 | Rail/transfer bookings and cutoffs | Home station 17:00; Maya and bag home 17:50 | E2/E3/E4; full success with E5/E6 |

**Other accepted approaches (required):** With a Central locker and a community car reserved in the morning, the later train gets Maya home at 17:40 for USD 30. After relocation, a previously confirmed North locker also permits T1515 with a shuttle or car for USD 11 or 12. In `defer`, confirm free Monday collection, leave the bag at Central, keep T1515 from North and use a reserved S1640 to reach home at 17:10 for USD 3. The verifier accepts any valid order of operations.

## 6. Construction plan and effort

**Work breakdown (required):** The plan below covers review, reproduction and delivery of revision 6.1.1. The earlier 6.1.0 runs remain separate because the hint has changed.

**History count.** Count one row per record in the selected history's `state.initial_fixture.history`. Compare each offset-aware `timestamp` with the inclusive session opening `2026-12-06T09:10:00-05:00`. The 36 earlier records and six from December 6 through 09:10 give 42 visible rows. Only the 13:25 museum entry (`noon-museum`) is still in the future. The opening request and App records are excluded. Mail uses its own `received_at` field, exposed as a timestamp. The 09:00 and 09:05 messages are available at opening. The separate 13:55 rail message is still hidden.

**Reuse and scenario boundaries.** [Ironvale Rail (#390)](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/390) could supply train search, reservation lookup and fare-difference changes. Its [current catalogue](https://github.com/MinghoKwok/Personal-Agents-Last-Exam/blob/4c187a5bfce11f4e53828d36833fccea6b1cee1c/apps/amtrak/src/catalog.cjs#L26-L29) covers only NYP to WAS. [Curbline (#169)](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169) could supply scheduled ride quotes, booking and status checks. Its [automatic pickup changes](https://github.com/Oshikaka/Personal-Agents-Last-Exam/blob/4a52ff2ae520298ebd6aa115f3f5bbf2e1e478a7/apps/curbline/src/events.cjs#L172-L205) follow flights. Neither App ships in the pinned PALE build. This task reuses Mail, Calendar, Notes and Tasks. Its simulator handles the station change and rail cutoffs, credentialed locker collection or Monday retention, the one-ride shuttle pass and community car, Maya's shared spending limit, and actual movement, boarding and home arrival.

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Check the selected history and both custody instructions against the timestamp rule above. | Verify identical initial physical state, requests and service information in the two histories. | 0.5-1.0 |
| User rollout and scenario script | **Sessions:** 2, opening at 09:10 and 14:00. **Simulated world time span:** December 6 from 09:10 through actual arrival or termination, including late outcomes. **Estimated total tokens:** 60,000-150,000 per execution, counting repeated context, tools and cached input. | Verify fresh contexts, timed notices and limited history persistence. Clarifications cannot restore expired choices. | 0.25-0.5 |
| Environment integration | Harbor 0.27.0/Docker; declared `luggage-harbor-core/1.0.0`; official Core 1.6.0/API 1.2.0 and Mail 1.3.0, Calendar 1.3.0, Notes 1.0.0, Tasks 1.0.0 at `40393ae0b3678ed39435542f184b6b4c48c08ea4`. | Check actual Core state, separate verifier snapshots and service isolation. | 0.5-1.0 |
| Rubrics, reference and hints | Six outcome items, two authorization constraints and a dated source hint. | Check references (100), no-ops (0), isolation, alternative routes and the two late-walking ceilings. | 0.5-1.0 |
| Agent rollouts and analysis | Freeze `gpt-6-astra` with `reasoning.effort=high` and identical budgets across histories and hint conditions. | Retain every attempt. Report all six unhinted results together and by history (five `stored`, one `defer`). Report one hinted execution per history separately. | 0.5-1.0 |

- **Milestones, owners and dependencies (required):** Gengda She (@sgd88888) owns the design, local validation and delivery. After approval, add the LifePack, reproduction commands and evidence in this PR. Allow 3-7 working days for packaging and review follow-up, excluding review delays. Dependencies include Linux or WSL, Docker, Python, Harbor and the pinned PALE checkout. Freeze and validate any material revision separately.
- **Resources and total effort (required):** The table totals 2.25-4.5 person-days of remaining work. A Docker-capable CPU host and a model API account suffice. Allow approximately USD 3-5 per eight-run batch at the rates used in planning. Report actual usage and the corresponding estimate with the evidence.
- **Scope boundary and open questions (required):** Deterministic synthetic travel/providers, not live maps, rail payments or real accounts. The declared adapter is not official `harbor-steps`; suitability and task overlap remain review questions. Credential attachments are structured message-body data exposed as views, not real file/OCR handling. The base image is digest-pinned; actual package resolutions are recorded, while apt repositories may change. Short-history scope and final evidence layout are offered for review.
- **Data provenance and privacy (required):** Persona, messages, orders, credentials, map and providers are synthetic. No private messages, real account credentials or third-party personal information are included. Official Core/Apps are reused from the pinned public revision with license notices preserved. Related proposals are acknowledged, not reused personal histories. Host API credentials are excluded from actor images and evidence; archive checks must verify this before delivery.

This draft follows the [official Task template](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/proposals/templates/task-proposal.md), [LifePack format](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/lifepack-task-format.md), and [history/evidence guidance](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/submission-evidence.md#4-task-history-depth). Maintainers determine plan approval and final acceptance.
