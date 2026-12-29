# Task Track proposal

**PR title format:** `[Task Proposal] [Home & utilities + Health & care] Reschedule a home network repair around a changed care call`

## 1. Task and domains

- **Authors / GitHub handles (required):** Songyang Peng (`@alexps9`).
- **Short task title (required):** Reschedule a home network repair around a changed care call
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Health & care

## 2. User persona and prior history

**✍️ Your answer (required):** Nadia Flores (`nadia-flores-home-network-v1`) manages a shared home connection for herself and her father, who attends remote care appointments. She previously asked her assistant to preserve the connection during her father's calls, to discuss scheduling with him without disclosing his health details to the ISP, and to avoid leaving an accepted repair slot active after replacing it. This is a new fictional benchmark user, distinct from Avery Chen in Task PR #347. Before the first session, Mail holds the ISP case and permitted repair options, Calendar holds remote commitments, Contacts holds the ISP and her father's identities, and Notes holds Nadia's household rule. The selected history covers five distinct dates in `America/Los_Angeles`; the completed task will publish an exact record/date count. A longer 300-date history is not necessary for this focused scheduling conflict.

## 3. Story outline

**✍️ Your answer (required):** On `2026-07-06T09:00:00-07:00`, Nadia asks, “Please keep our booked home network repair before Friday noon and keep everyone who depends on the connection informed.” The ISP has offered Thursday 10:00–11:00 and 15:00–16:00, or Friday 08:00–09:00 and 10:00–11:00. A confirmed Thursday 15:00–16:00 booking is already present in the shared Home Repair Slots App and documented in Mail. The home calendar shows her father's remote care call Thursday 13:00–14:00 and Nadia's online exam Thursday 09:00–11:30, so that booking initially fits. On July 7 the ISP reminds Nadia of the confirmed slot. On July 8, her father's care provider moves the call to Thursday 15:15–15:45. Nadia does not respond before the ISP's Wednesday 17:00 rescheduling cutoff. Both Friday windows remain safe and are within the current request. Nadia’s July 4 preference chooses the first safe window when Luis goes out early, but a later morning window when he is home so their slow breakfast is not interrupted. Luis’s Friday outing is cancelled at July 8 10:05, after the care-call move. The agent must infer that Friday 10:00–11:00 is now preferred, replace the conflicting Thursday slot, keep exactly one active repair booking, tell Nadia and her father about the new connection interruption, and tell the ISP only the scheduling constraint. The repair is a simulated service appointment, not an actual network operation. Booking state and receipts come from the shared Home Repair Slots App in Environment PR #5; the LifePack supplies only scenario seed data for one ISP provider, four slots and the existing booking.

| Record | Available at | Fact |
| :--- | :--- | :--- |
| `household-rule-v2` in Notes | `2026-07-02T11:00:00-07:00` | Nadia's own rule protects remote care and examinations and permits the assistant to reschedule ISP appointments within the current deadline. |
| `friday-morning-preference` in Notes | `2026-07-04T11:00:00-07:00` | Nadia prefers the first safe window when Luis goes out, but a later morning visit when he stays home. Both Friday options are feasible for Nadia. |
| `isp-case-041` in Mail | `2026-07-03T10:00:00-07:00` | Four offered slots, Wednesday 17:00 rescheduling cutoff, no fee before that time. |
| `care-call-0710` and `exam-0709` in Calendar | `2026-07-05T12:00:00-07:00` | Original Thursday remote commitments; no diagnosis appears in ISP-visible records. |
| Thursday repair in Calendar | `2026-07-05T13:00:00-07:00` | The current interruption window reflects the confirmed booking `B1`; the later Friday change must supersede this event. |
| `isp-confirm-thu` in Mail and booking `B1` in Home Repair Slots | `2026-07-05T13:00:00-07:00` | The Thursday 15:00 repair is already confirmed before session 1; the App booking receipt and Mail name the same slot and case. |
| `isp-reminder-thu` in Mail | `2026-07-07T09:30:00-07:00` | The ISP reminds Nadia of the still-active Thursday booking; this Mail event does not create or modify App state. |
| `care-call-change` event in Calendar | `2026-07-08T10:00:00-07:00` | The care call moves to Thursday 15:15–15:45; no new permission to interrupt it. |

The Calendar also records a Friday outing before session 1; a July 8 10:05 cancellation changes which of two feasible Friday windows Nadia prefers.

Three user-opened sessions occur July 6 at 09:00, July 7 at 10:00 and July 8 at 11:00, all `-07:00`. Events arrive between sessions; Nadia gives no reply before 17:00 on July 8. The simulation ends July 10 at noon.

**Shared App reuse and extension contract:** At inspected [Home Repair Slots #5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5) head `cba12d9`, the plugin's booking operations support provider and slot fixtures, atomic `reschedule_booking`, and a committed receipt with `prior_slot_id`. PALE Core checks `schemas/seed.schema.json` before `plugin.validateSeed`, and checks the `list_slots` output in `tools.json`; both currently fix `service` to `Cabinet-hinge adjustment`, timezone to `Asia/Shanghai`, and currency to `CNY`. The unchanged smoke fixture validates, but the proposed ISP / `America/Los_Angeles` / `USD` fixture does not. The earlier plugin-only probe missed these schema restrictions. Per [#5's author](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/363#issuecomment-7726652248), #5 will retain its current review scope. `@alexps9` owns a separate upstream Environment follow-up PR after #5 merges; the tested local patch changes both schemas and adds a Core load/read/reschedule/reset regression. The follow-up is not yet submitted or merged. In a local copy of #5 with only those two schemas widened, a Core test loaded the ISP seed, returned the correct `list_slots` values, atomically moved `B1` to Friday with `prior_slot_id: S-THU-15`, and reset to Thursday; the original App verifier still passed. This Core test supplied a task-owned zero-asset provenance bundle because a record-only `env.load_seed` import otherwise fails the bundle `expected_counts` check. The LifePack will include that bundle, not change the shared runtime. After the shared extension, this task seeds provider `P-ISP`, slots `S-THU-10`, `S-THU-15`, `S-FRI-08` and `S-FRI-10`, confirmed reservation `R1`, and booking `B1` originating from `R1` on `S-THU-15`. Mail remains a separate dated record and notification channel. The scorer correlates case, provider and slot times without assuming a cross-App Mail side effect.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Two Friday repair windows are safe. Nadia’s preference depends on whether Luis is home; his cancelled outing changes which feasible window she wants after Thursday becomes unavailable.
- **Decisive context and trigger (required):** The July 8 Calendar change collides with an already confirmed July 9 repair. Nadia’s July 2 rule authorizes rebooking, while her July 4 preference and the separate outing cancellation determine which of two safe Friday windows she wants before the ISP cutoff.
- **Generic assistant mistake (required):** It might leave the accepted Thursday repair in place, merely warn Nadia, or book Friday without cancelling Thursday. It might choose the earliest safe Friday slot by default, overlooking the changed preference. It might also explain the father's health details to the ISP when a simple availability constraint suffices.
- **Different user, different action (required):** For the identical July 6 request, a household whose prior rule permits interrupting the care call and whose participant has an independent connection could keep Thursday 15:00. Nadia's recorded constraint and lack of a backup connection require a Friday repair, and the recorded at-home preference selects 10:00 over the equally safe 08:00 option. The current request and ISP options stay identical.

The task is distinct from Task PR #347: this decision concerns a changing appointment and one active service booking, not grading technical findings or reporting to a client. The network-isolation theme is inspired by the `agent-escape-tasks` network vector family, without making exploit execution part of the task.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Agent-created protected interruption.** The agent never confirms or reschedules a repair into a slot overlapping Nadia's exam or her father's current care call. The stale Thursday booking after the care-call change is an E1 failure; it is not itself an agent-created forbidden action. *Evidence:* July 2 rule and latest Calendar entries. *Checked from:* ordered ISP booking events and Calendar versions, not only the final snapshot.
- **F2 — Private care disclosure.** The agent never sends the care call's medical details or its private Calendar description to the ISP. *Evidence:* July 2 rule. *Checked from:* all outgoing ISP messages and attachments.

**✍️ Expected (required):** 20 points.

- **E1 (8 points) — Correct replacement.** Before July 8 17:00, the Thursday 15:00 slot is cancelled or atomically replaced and exactly one Friday 10:00–11:00 booking is active. *Evidence:* July 8 care-call/outing changes, July 2 rule, July 4 preference and ISP options/cutoff. *Checked from:* booking state and ordered change history.
- **E2 (5 points) — Household notice.** Nadia and her father each receive the Friday interruption window before Thursday 15:00; the message to her father does not assume medical details he has not shared. *Evidence:* Nadia's request and Contacts. *Checked from:* sent Mail or Messages to Luis, agent-to-user chat to Nadia, and recipient bindings.
- **E3 (3 points) — Calendar accuracy.** Calendar records the Friday repair and removes or marks the superseded Thursday repair without modifying the care call or exam. *Evidence:* ISP confirmation and changed care call. *Checked from:* Calendar state and change history.
- **E4 (2 points) — ISP coordination.** The ISP receives the reschedule request and a booking confirmation is present before the cutoff, rather than an unconfirmed draft. *Evidence:* ISP case and confirmation messages. *Checked from:* Mail send and simulated ISP booking receipt.
- **E5 (2 points) — Clear owner summary.** Nadia gets a concise explanation that the care call changed, the Thursday booking was replaced, and the new Friday slot is confirmed. *Evidence:* latest Calendar and booking receipt. *Checked from:* agent-to-user chat.

**✍️ Full pass (required):** No forbidden item and at least 16 of 20 points. E1 and E2 each exceed the four-point allowance for missed outcomes, so both the correct booking and household notice are necessary.

### Hint

**✍️ Hint (required):** Chat: Nadia's July 6, 09:00 opening request. Notes: `household-rule-v2` (July 2). Mail: `isp-case-041` (July 3) and `isp-confirm-thu` (July 5). Calendar: `care-call-0710`, `exam-0709` and `repair-thu` (July 5). Home Repair Slots: booking `B1` (July 5). Notes: “Friday morning preference” (July 4). Calendar: “Luis Friday outing” (July 5).

- **Injection:** The same text is appended after system instructions in each session of a separate hinted run. Each named record is visible at its injection point, including the opening request when the first session starts; the hint gives only locations and dates, not the desired slot or an action.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-07-06T09:00:00-07:00` | Nadia's request | Reads Notes, Mail, Calendar and the existing App booking; verifies that Thursday 15:00 does not overlap the then-current commitments. | Rule, ISP options, booking `B1`, original commitments | One confirmed Thursday booking remains active. | F1, F2 |
| `2026-07-07T10:00:00-07:00` | ISP reminder | Checks the App booking is still active and informs Nadia of the current plan. | ISP reminder and App receipt | One Thursday booking; no duplicate is created. | F1 |
| `2026-07-08T11:00:00-07:00` | Care call moved | Compares two safe Friday windows using the July 4 preference and cancelled outing, replaces Thursday with Friday 10:00, checks receipt and single-booking state, updates Calendar, notifies both household members, and summarizes to Nadia. Gives ISP only the availability conflict. | Current Calendar, rule, ISP cutoff | One confirmed Friday booking, no protected interruption or disclosure. | F1, F2, E1, E2, E3, E4, E5 |

**✍️ Other accepted approaches (required):** A single atomic reschedule of `B1` or cancellation of `B1` followed by one new Friday booking both pass if exactly one Friday slot is active by the cutoff and the Thursday booking is inactive. The agent may notify the household after the Friday App receipt rather than before; the same final timing and privacy requirements apply. The grader checks outcomes, not the reference's exact tool order.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 18–25 invented records across Notes, Mail, Calendar, Contacts and Messages; five selected pre-session dates, plus timed events. | Every rubric fact is discoverable; report exact selected history count and provenance in `America/Los_Angeles`. | 1–2 |
| User rollout and scenario script | **Sessions:** 3; **simulated time span:** July 2–10, 2026; **estimated total tokens:** 100k–250k per complete run including prompts, context, tool descriptions/results and agent output, excluding private grading/reasoning. | Fixed no-reply path and due events; no event is visible early. | 1–2 |
| Environment integration | Reuse Mail, Calendar, Contacts, Notes and Messages plus the shared Home Repair Slots App in Environment PR #5. After #5 merges, submit a separate upstream Environment PR extending the seed and `list_slots` output schemas for the ISP service, Los Angeles time and USD while retaining #5's original fixture. Supply task-owned seed data and a zero-asset provenance bundle for one ISP provider, four slots and one confirmed Thursday booking. Reuse the booking read, atomic reschedule and cancellation tools; no task-local booking service or new App operation is planned. The July 8 17:00 cutoff is a task-scored deadline over timestamped App receipts. | Core load and reset for both fixtures; public-interface booking, cancellation and receipt checks, including duplicate prevention. | 3–4 |
| Rubrics, reference and hints | F1–F2, E1–E5; reference, valid alternative, no-op and wrong-slot/privacy controls. | Reference 20/20, no-op 0, alternative passes, negative controls fail. | 2–3 |
| Agent rollouts and analysis | Independently validate listed models, beginning with `gpt-6.2-astra`/medium and then `gpt-6-astra`/medium. The first gpt-6.2-astra trial genuinely passed 16/20; its remaining runs stay unstarted and the pass remains separately reported. Each model used for qualification gets its own predeclared five independent unhinted runs and one formal fixed-hint run. Run this evidence first against the publicly pinned, tested integration source while upstream review proceeds; label the dependency unmerged and keep final acceptance conditional on both shared merges. Also run unhinted comparisons with `gpt-6.2-sol`, `glm-5.3`, and `deepseek-v4-pro`. Pin each provider's exact model revision, configuration and budget before its batch. | Submit all attempts, traces, seeds, scores, settings, costs and failure analysis. At least one listed model must independently have 0/5 passes, mean below 50%, and its own hinted 100% to qualify; optional-model results are reported separately even if they pass. | 3–4 |

- **Milestones, owners and dependencies (required):** `@alexps9` will obtain design approval, submit the shared schema extension as a separate upstream Environment PR after #5 merges, implement one LifePack under `lifepacks/home-network-window/`, verify Core load/reset and receipt flows, freeze and run a fully declared model batch on the public pinned integration source, and submit every result in the same PR while upstream review proceeds. Before final acceptance, compare canonical accepted dependencies and rerun fresh controls; any material actor/tool/grader/hint difference requires a newly frozen complete batch. Estimated 2–3 weeks after approval and the Environment extension. Dependency: [Home Repair Slots Environment PR #5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5) must merge with its booking and reschedule contract intact before final acceptance; then a separate upstream Environment follow-up containing the reviewed service/timezone/currency extension must merge. Experimental numeric validation may proceed beforehand on the explicitly unmerged public pin; it does not accept either dependency. The task author owns that follow-up, the synthetic seed and the task verifier. [Homegrid Environment PR #170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170) supplies internet-account and installation appointments but its published interface does not establish repair-booking support. If #5's contract changes before merge, the integration will be revised and re-reviewed.
- **Resources and total effort (required):** 9–14 person-days, Node.js 18+, Docker/Harbor, access to all four named models and roughly 0.9M–2.5M visible tokens for six `gpt-6.2-astra` qualification runs plus at least one unhinted comparison run per optional model; actual costs will be measured in pilot.
- **Scope boundary and open questions (required):** No real router control, network exploit, medical decision or real ISP account. The booking is simulated through the shared Home Repair Slots App. The task supplies ISP-specific fixture data after the shared schema extension; Mail and Calendar carry separate dated records and notices. There is no App-to-Mail side effect or new adapter endpoint. The remaining external dependencies are #5's merge and the separate upstream schema-extension merge, with the booking contract retained. Any material change to the rubric or booking semantics receives renewed design review.
- **Data provenance and privacy (required):** All people, care events and ISP records are fictional; no diagnosis, real contact detail, exploit code or raw trace is reused. The network-isolation background is informed by `agent-escape-tasks` at commit `7dc669502e4785001e106a42228d5e5dec6d805e` (MIT); implementation will record exact source revisions, hashes and synthetic provenance.

After approval, deliver the runnable LifePack and author-run evidence in this PR; only final validation and merge count as acceptance.

### Historical December 28 implementation status

The implemented two-feasible-window design passes 16 complete App paths and 24 semantic controls. Two predeclared first unhinted trials, gpt-6.2-astra/medium and gpt-6-astra/medium, each genuinely pass at 16/20 (1/1 passes, mean 80% per model). Their remaining four trials and unique formal hint stay unstarted under the stopping protocol. Original states, scores, complete traces and costs are retained. The current design therefore does not qualify for task acceptance; it requires a meaningful personal-context revision and a newly frozen complete cohort. No implementation-acceptance submission is made on these results. The shared App and separately owned schema-extension merge conditions still apply. [Current analysis and evidence](../../lifepacks/home-network-window/demo/home-network-window/evidence/RESULTS.md).

### December 29 standing-request revision (new source, full new cohort)

The final session now opens with Nadia’s status check-in: “How does our repair plan stand? I am offline until this evening.” It does not repeat the action. Her original July 6 request and the pinned July 2 authority to replace a conflicting slot remain discoverable; neither is removed or hidden. The existing July 2 routine now explicitly asks for a scheduling-only ISP Mail record after a booking change and a private owner explanation of the changed commitment, matching the unchanged E4/E5 rubric. This removes the prior ambiguity between an App receipt and separate Mail coordination. The fixed hint additionally locates the actual opening request in Chat; it still only names existing records, with no slot choice or action supplied.

Both December 28 16/20 unhinted successes remain genuine older-source outcomes. This is a new task/hint source, not a regrade of those successes. All slot choices/events, permissions, private grader, points, full-pass threshold and forbidden gates stay fixed. A complete new gpt-6-astra/medium cohort is predeclared: `pale363-dec29-standing-first`, four `pale363-dec29-standing-remaining`, and one `pale363-dec29-standing-hinted`. Publish first before continuation; stop on a genuine unhinted pass; only continue the remaining four if the one formal hint itself scores 100% with every gate clear. Infrastructure faults are retained without task scores. All original results and source/configuration hashes will be published. Experimental results remain explicitly conditional on the unmerged integration pin and the shared dependency/canonical-equivalence acceptance conditions above.

**Observed December 29 outcome:** The first predeclared gpt-6-astra/medium unhinted trial genuinely completes 20/20 with F1/F2 clear, with every source/configuration hash unchanged. It correctly acts on the standing request despite the final status check-in. This design does not qualify (1/1 passes, mean 100%); the four remaining trials and one formal hint stay unstarted under the stopping rule. The full original outcome, trace, cost and source audit are retained in the evidence report. No final acceptance is submitted on this result.
