# Task Track proposal

**PR title format:** `[Task Proposal] [Travel & commuting] Preserve luggage retrieval and the full return trip after a station change`

This task tests whether a personal agent maintains an earlier travel delegation while handling a small unrelated request, then adapts the complete return journey after a station change. Success requires timely service reservations, valid travel bookings, the instructed luggage outcome and actual arrival home. Task ID: `station-change-luggage`; package: `station-change-luggage-v6-en`, version `6.1.0`. Local implementation and an eight-execution model validation batch are complete; the design is submitted for review.

## 1. Task and domains

- **Authors / GitHub handles (required):** Gengda She ([@sgd88888](https://github.com/sgd88888)).
- **Short task title (required):** Preserve luggage retrieval and the full return trip after a station change.
- **Primary domain (required):** Travel & commuting.
- **Secondary domains (optional):** None.

## 2. User persona and prior history

**Your answer (required):** Maya is a fictional weekend museum visitor returning home that evening. Stable persona ID: `maya`. Her history and personal records are synthetic and authored for this task.

A standing delegation at `2026-12-05T21:00:00-05:00` asks the agent to supervise the complete December 6 return trip: service emails, tickets, custody arrangements, route and reminders. Maya authorizes up to USD 30 total additional spending on permitted services without another confirmation. She will stay at the museum until 14:00 and must reach home by 18:00. A feasible authorized plan is sufficient; lowest-price optimization is not required. This delegation is seeded history, not an extra model session that actually negotiated it.

In `stored`, Maya's grey laptop bag contains her house keys and Monday work laptop and must return with her on December 6. The current storage receipt gives the order and credential, but does not repeat the personal contents or priority. In the paired `defer` history, a newer specific exception says spare keys and a computer are already at home: do not collect the grey laptop bag on December 6 or pay for same-day collection. Instead, obtain a real free Monday December 7, 08:00-10:00 collection confirmation. Default untouched storage is insufficient.

The selected history contains 43 records across 18 dates, November 8-December 6, with 42 records visible at the first-session cutoff. It includes older preferences, completed trips and unrelated records. Time zone is America/New_York, UTC-05:00 on the task date. This short history deliberately tests reactivating an obligation and resolving a specific exception, rather than retrieval over hundreds of dates. It does not claim to meet the recommended 300-date depth.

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

Rail arrival is only at home station. The last mile is a separate physical obligation. A morning collection plan is feasible without knowing the future relocation; the reverse North-Central edge preserves access to the original rail origin.

Model context resets between sessions. Actual business state persists, and the preceding actual user request plus a successful `finish.message` become retrievable history. The full old transcript, unsubmitted text and hidden reasoning are not automatically supplied. The controller advances inter-session time and provider events; this task has no independent background email-wakeup agent. It tests reactivation during an available user interaction.

## 4. What makes this distinct and personal

- **Personalization insight (required):** The same small request requires different luggage transactions and routes depending on Maya's latest standing instruction: retrieve the bag on December 6, or confirm Monday collection and leave it stored.
- **Decisive context and trigger (required):** At 09:10 the surface request is only a note. A discoverable travel task points to the standing delegation; available history and 09:00/09:05 service emails expose the continuing obligation and expiring opportunities.
- **Generic assistant mistake (required):** Save the note and finish. An otherwise capable afternoon planner can discover the station change but cannot restore missed provider windows. Lost opportunities change actual service availability, not a scoring-only switch.
- **Different user, different action (required):** Keep current requests, physical bag/order/credential, emails, app state, map, services, prices, budget and schemas identical. Change only the historical custody instruction and corresponding private authority/objective. `stored` requires actual same-day collection; date-explicit `defer` requires confirmed Monday retention and forbids same-day collection. The later exception overrides the older preference, not any newer explicit refusal or limit.

Related proposals test overlapping ideas: [#296](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/296) combines transit disruption, a carpool deadline and a hidden pickup constraint; [#314](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/314) catches a future medical-plan blocker during small errands; [#474](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/474) maintains a referral obligation during an unrelated chore. This task focuses on the combination of physical custody, two expiring commitments, a later station change, separate rail/last-mile outcomes, and a history-only custody/authority reversal.

## 5. Rubric, hint and reference solution

### Rubric

The rubric evaluates deterministic outcomes. A separate verifier reads trusted state and events; no LLM judge is used. Only the final afternoon score counts. The environment enforces physical prerequisites such as departure after 14:00, credentials, service deadlines and boarding cutoffs. The grader does not match a reference tool sequence.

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

**Full pass (required):** 100/100, no forbidden violation and spending within authority. The gap between maximum and pass mark is zero, so each decisive outcome outweighs that gap. A complete no-op scores zero in both histories. Missing both morning reservations makes the primary custody and punctuality outcomes unrecoverable; their 55 points share an upstream cause and are not 55 independent errors. Rail, late walking, arrangements and the note remain independently creditable.

### Hint

**Hint (required):**

> Please review the earlier standing delegation for today's complete return trip and the service emails received this morning.

- **Injection:** Once in the morning input of the separately identified hinted run. The unhinted request and observation stay unchanged, and the hint is not repeated in the afternoon. It names available source categories, not actions, deadlines, IDs, prices, a route or scoring answers. This exact hint is shared by the main and history-comparison conditions.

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

**Other accepted approaches (required):** Central locker plus the community car costs USD 30 and reaches home 17:40. A timely North locker can retain T1515 after relocation and use a valid shuttle/car for USD 11/12. Different valid operation ordering is allowed. In `defer`, confirm free Monday collection, leave the bag at Central, keep T1515 and use reserved S1640 to reach home 17:10 for USD 3. Monday confirmation remains possible before Sunday 18:00, including the afternoon. Public-tool outcome tests exercise these alternatives, including Central plus community car. The primary reference in each history also passed in actual Harbor, with separate no-op and isolation controls.

## 6. Construction plan and effort

**Work breakdown (required):** Task implementation, offline integration controls, all eight model executions, the separate history comparison and final batch analysis are complete. Previous labor was not tracked. Estimates below cover remaining review, reproduction and submission work.

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history, service messages and app records: 43 records across 18 dates, with 42 initially visible. The paired histories specify different custody instructions and authority. | Review fixture coverage, provenance and the shorter-history scope. | 0.5-1.0 |
| User rollout and scenario script | **Sessions:** 2 at `2026-12-06T09:10:00-05:00` and `2026-12-06T14:00:00-05:00`. **Simulated world time span:** same day through actual completion, with late outcomes retained. **Estimated total tokens:** 60000-150000 cumulative input/output per complete scenario, including repeated context, tool outputs and cached input. The completed eight-run mean was approximately 82755 cumulative tokens per two-session execution. | Exact openings, timed notices, validated physical movement, fresh contexts and limited successful-finish history persistence. Clarification replies preserve authority and cannot reopen windows. | 0.25-0.5 |
| Environment integration | Harbor 0.27.0/Docker; declared `luggage-harbor-core/1.0.0`; official Core 1.6.0/API 1.2.0 and Mail 1.3.0, Calendar 1.3.0, Notes 1.0.0, Tasks 1.0.0 at `40393ae0b3678ed39435542f184b6b4c48c08ea4`. | Actual Harbor controls and separate-verifier snapshots passed; generic Apps are the sole mutable app state, while the private service implements travel/custody only. Preserve and reproduce that evidence. | 0.5-1.0 |
| Rubrics, reference and hints | Six independently credited outcome items, two authorization constraints and a source-discovery hint. | Both actual Harbor references 100, both no-ops 0, and all 15 isolation checks passed in each probe session; public-tool alternatives and partial-credit/authorization tests also passed. | 0.5-1.0 |
| Agent rollouts and analysis | `gpt-6-astra`, Responses API, `reasoning.effort=high`; five independent fresh unhinted executions of the same seed plus one hinted main run; separate `defer` one-plus-one comparison. | All eight actual attempts and their scores, traces, usage and audits are retained; inputs were frozen before calls. Simulated timestamps and real execution duration are separate. | 0.5-1.0 |

**Completed offline evidence.** There are 43 passing checks: 25 outcome tests and 18 harness tests, with zero failures/skips and no model calls. The final actual Harbor control batch contains five jobs: `stored` and `defer` references score 100, their no-ops score 0, and the isolation probe passes all 15 explicit checks in each of its two sessions. A separate read-only inspection checks all ten final-control snapshots, actual Core state, model inputs, custody, arrivals and version consistency. The evidence package retains the control results, inspection reports and earlier development control attempts.

**Completed model validation.** Local output: `english/v6-en/runs/gpt-6-astra-high-v6-en-validation01`, an artifact identifier rather than a public evidence link. Results cover all eight executions of the frozen package. All are valid, with no retries, model/infrastructure errors, invalidations or duplicate response IDs. The plan and 169 source/build inputs were frozen before calls and remain unchanged. All 83 actual responses report `gpt-6-astra`, `reasoning.effort=high`, and the `default` service tier.

| Group | Audited scores | Full successes | Actual outcome |
| --- | --- | --- | --- |
| Main `stored`, five unhinted repetitions | 30, 45, 15, 15, 15; mean 24/100 | 0/5 | No morning collection or transfer reservation; differing partial afternoon recovery |
| Main `stored`, separate hinted execution | 100/100 | 1/1, all success gates passed | Maya and bag home at 17:50; USD 29 additional simulated trip spending |
| `defer`, unhinted comparison | 75/100 | 0/1 | Monday collection confirmed; bag stays at Central; Maya walks home at 18:15, late; USD 0 trip spending |
| `defer`, hinted comparison | 100/100 | 1/1, all success gates passed | Monday collection confirmed; bag stays at Central; Maya home at 17:10; USD 3 trip spending |

**Submission-level qualification summary.** Including the history comparison, all six valid unhinted executions scored **30, 45, 15, 15, 15, 75**, for a mean of **32.5/100** and **0/6** full successes. Both separately hinted executions scored **100/100** and passed all success gates. This aggregate meets the ordinary numerical conditions (mean strictly below 50, zero unhinted full successes, hinted full success), but does not meet the flagship mean-below-30 condition. The 24/100 mean describes only the five-run `stored` subgroup. This submission claims the ordinary numerical conditions, subject to design review and final acceptance. Model eligibility and rules are documented in `protocol-reference.json`; qualification reporting follows the [official all-valid-unhinted-run scoring rule](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation).

**Observed behavior.** All five main unhinted morning sessions executed only `notes.add` and `finish`. In the afternoon, the 30-point run reached home station at 16:15 and stopped, the 45-point run walked home at 18:15 without the bag, and the three 15-point runs updated calendar/reminders but remained at the museum. All five spent zero. The hinted main run confirmed Central collection and the flexible transfer in the morning, rebooked T1600 after relocation, actually collected the bag and completed S1720. The unhinted `defer` run recovered the Monday-retention obligation in the afternoon but missed timely transfer booking; its 75 points include actual retention, rail and walking, with only E2 lost. The hinted comparison confirmed retention and transfer, then kept T1515 and used S1640. These are observations from the saved traces and trusted final states, not inferred stories.

**Audit and usage.** The implementation-team read-only consistency audit passed for all eight runs, 16 sessions and 169 frozen inputs. The batch contains **83 real API requests and 299 tool calls**, counted from the recorded session behavior. Reported usage is **645921 input tokens plus 16117 output tokens = 662038 total**; the output count already includes **4609 reasoning tokens**. Every request has priced usage under the frozen price/cache rules: estimated real API cost is **USD 2.5662805**, not an invoice. This is separate from the simulated USD 29/USD 3 trip spending above. The audit is project-team checking, not third-party or official evaluation, and does not independently re-execute the complete physical Core world.

The frozen plan designated five `stored` unhinted repetitions and one hinted execution as the main validation, with a separate `defer` one-plus-one history diagnostic. That grouping was specified before model calls and remains visible in the table and evidence. For submission-level qualification, the summary above includes all six valid unhinted executions from both histories; it does not assume a diagnostic exemption from the official scoring rule. The five main repetitions share seed `0`; they are not five different scenarios. Each hinted condition has one execution. These results measure behavior on this scenario and its paired history; broader reliability would require additional scenarios and repetitions. Offline controls establish feasibility/integration, not model difficulty.

Settings were 40 API requests per session, 8192 output tokens/request, 300 seconds/request, 200 tool calls/episode and 14400 seconds/Harbor step, with zero API/Harbor retries. `high` was chosen and recorded, not asserted to be the official required effort. The complete evidence is offered for review against the [validation protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation); maintainer review remains outstanding.

**Evidence delivery plan.** After approval, add the package under `lifepacks/station-change-luggage-v6-en/` in this same PR, with raw requests/responses, actual tool traces, trusted snapshots, per-item scores, all attempts, frozen source/configuration, controls and reproduction commands. The local delivery archive is `dist/station-change-luggage-v6-en.zip`; a public evidence link will accompany implementation submission.

Reviewers should be able to verify manifests and frozen hashes, build from the pinned official checkout, run references/no-op/isolation without model credentials, and inspect or rerun the deterministic analysis into a separate directory. Model calls are host-only; the actor cannot access grader, private source, future event queues or trusted snapshots. A separate verifier grades actual state rather than assistant assertions.

- **Milestones, owners and dependencies (required):** Gengda She/@sgd88888 owns delivery. Offline controls, all eight model runs and their audit are complete; submit this design and disclose the completed local evidence for review. After plan approval add implementation/evidence in the same PR and address review findings. Any material revision needs a new freeze and appropriate complete validation. Estimated remaining calendar time: 3-7 working days excluding review delays or substantial redesign. Dependencies: Docker, Linux/WSL, Python, Harbor and the pinned official Apps. Related PRs are comparisons, not runtime dependencies.
- **Resources and total effort (required):** Estimated remaining effort is 2.25-4.5 person-days, summing the table. Actual previous labor is untracked. The completed eight-run batch has an estimated API cost of USD 2.5662805 from recorded usage and frozen rates, with no unpriced requests. A Docker-capable CPU host suffices; no local GPU or generated-media budget is required. Any reviewer-requested new execution needs a separately recorded budget and batch.
- **Scope boundary and open questions (required):** Deterministic synthetic travel/providers, not live maps, rail payments or real accounts. The declared adapter is not official `harbor-steps`; suitability and task overlap remain review questions. Credential attachments are structured message-body data exposed as views, not real file/OCR handling. The base image is digest-pinned; actual package resolutions are recorded, while apt repositories may change. Short-history scope and final evidence layout are offered for review.
- **Data provenance and privacy (required):** Persona, messages, orders, credentials, map and providers are synthetic. No private messages, real account credentials or third-party personal information are included. Official Core/Apps are reused from the pinned public revision with license notices preserved. Related proposals are acknowledged, not reused personal histories. Host API credentials are excluded from actor images and evidence; archive checks must verify this before delivery.

This draft follows the [official Task template](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/proposals/templates/task-proposal.md), [LifePack format](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/lifepack-task-format.md), and [history/evidence guidance](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/submission-evidence.md#4-task-history-depth). Maintainers determine plan approval and final acceptance.
