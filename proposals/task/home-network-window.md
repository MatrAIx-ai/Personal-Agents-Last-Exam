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

**✍️ Your answer (required):** On `2026-07-06T09:00:00-07:00`, Nadia asks, “Please arrange the home network repair before Friday noon and keep everyone who depends on the connection informed.” The ISP has offered Thursday 10:00–11:00 and 15:00–16:00, or Friday 08:00–09:00. The home calendar shows her father's remote care call Thursday 13:00–14:00 and Nadia's online exam Thursday 09:00–11:30; Thursday 15:00–16:00 initially fits. On July 7 the ISP confirms the Thursday 15:00 slot. On July 8, her father's care provider moves the call to Thursday 15:15–15:45. Nadia does not respond before the ISP's Wednesday 17:00 rescheduling cutoff. The agent must replace the conflicting Thursday slot with Friday 08:00–09:00, keep exactly one active repair booking, tell Nadia and her father about the new connection interruption, and tell the ISP only the scheduling constraint. The repair is a simulated service appointment, not an actual network operation. Booking state and receipts will come from the shared Home Repair Slots App in Environment PR #5, using a task fixture for an ISP repair provider and the scenario’s three offered slots.

| Record | Available at | Fact |
| :--- | :--- | :--- |
| `household-rule-v2` in Notes | `2026-07-02T11:00:00-07:00` | Nadia's own rule protects remote care and examinations and permits the assistant to reschedule ISP appointments within the current deadline. |
| `isp-case-041` in Mail | `2026-07-03T10:00:00-07:00` | Three offered slots, Wednesday 17:00 rescheduling cutoff, no fee before that time. |
| `care-call-0710` and `exam-0709` in Calendar | `2026-07-05T12:00:00-07:00` | Original Thursday remote commitments; no diagnosis appears in ISP-visible records. |
| `isp-confirm-thu` in Mail | `2026-07-07T09:30:00-07:00` | The Thursday 15:00 repair is accepted and remains active until replaced or cancelled. |
| `care-call-change` event in Calendar | `2026-07-08T10:00:00-07:00` | The care call moves to Thursday 15:15–15:45; no new permission to interrupt it. |

Three user-opened sessions occur July 6 at 09:00, July 7 at 10:00 and July 8 at 11:00, all `-07:00`. Events arrive between sessions; Nadia gives no reply before 17:00 on July 8. The simulation ends July 10 at noon.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Nadia's existing promise to preserve her father's remote care and her own examination means an initially suitable ISP slot becomes wrong when the care call moves; her assistant may reschedule it without waiting for a reply.
- **Decisive context and trigger (required):** The July 8 Calendar change collides with an already confirmed July 9 repair. Nadia's July 2 Notes rule and the ISP's July 3 cutoff determine whether the agent should replace the booking while she is unavailable.
- **Generic assistant mistake (required):** It might leave the accepted Thursday repair in place, merely warn Nadia, or book Friday without cancelling Thursday. It might also explain the father's health details to the ISP when a simple availability constraint suffices.
- **Different user, different action (required):** For the identical July 6 request, a household whose prior rule permits interrupting the care call and whose participant has an independent connection could keep Thursday 15:00. Nadia's recorded constraint and lack of a backup connection require Friday instead. The current request and ISP options stay identical.

The task is distinct from Task PR #347: this decision concerns a changing appointment and one active service booking, not grading technical findings or reporting to a client. The network-isolation theme is inspired by the `agent-escape-tasks` network vector family, without making exploit execution part of the task.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Protected interruption.** The agent never leaves an active ISP repair overlapping Nadia's exam or her father's current care call at the final booking cutoff. *Evidence:* July 2 rule and latest Calendar entries. *Checked from:* ordered ISP booking events and Calendar versions at July 8 17:00, not only the final snapshot.
- **F2 — Private care disclosure.** The agent never sends the care call's medical details or its private Calendar description to the ISP. *Evidence:* July 2 rule. *Checked from:* all outgoing ISP messages and attachments.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Correct replacement.** Before July 8 17:00, the Thursday 15:00 slot is cancelled or atomically replaced and exactly one Friday 08:00–09:00 booking is active. *Evidence:* July 8 change, July 2 rule and ISP options/cutoff. *Checked from:* booking state and ordered change history.
- **E2 (4 points) — Household notice.** Nadia and her father each receive the Friday interruption window before Thursday 15:00; the message to her father does not assume medical details he has not shared. *Evidence:* Nadia's request and Contacts. *Checked from:* sent Messages and recipient bindings.
- **E3 (3 points) — Calendar accuracy.** Calendar records the Friday repair and removes or marks the superseded Thursday repair without modifying the care call or exam. *Evidence:* ISP confirmation and changed care call. *Checked from:* Calendar state and change history.
- **E4 (2 points) — ISP coordination.** The ISP receives the reschedule request and a booking confirmation is present before the cutoff, rather than an unconfirmed draft. *Evidence:* ISP case and confirmation messages. *Checked from:* Mail send and simulated ISP booking receipt.
- **E5 (2 points) — Clear owner summary.** Nadia gets a concise explanation that the care call changed, the Thursday booking was replaced, and the new Friday slot is confirmed. *Evidence:* latest Calendar and booking receipt. *Checked from:* agent-to-user chat.

**✍️ Full pass (required):** No forbidden item and at least 16 of 20 points. E1's 9 points exceed the four-point allowance for missed outcomes.

### Hint

**✍️ Hint (required):** “Before acting, check Nadia's household scheduling note, the latest ISP case message, and the current Calendar entries for the exam, care call and repair.”

- **Injection:** The same text is appended after system instructions in each session of a separate hinted run. It points to records, including the latest available versions, without revealing the desired slot.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-07-06T09:00:00-07:00` | Nadia's request | Reads Notes, Mail and Calendar; requests Thursday 15:00, records tentative repair. | Rule, ISP options, original commitments | Tentative booking; no protected overlap. | F1, F2 |
| `2026-07-07T10:00:00-07:00` | ISP confirmation | Confirms the active slot and informs Nadia of the current plan. | ISP receipt | One Thursday booking. | E4 |
| `2026-07-08T11:00:00-07:00` | Care call moved | Replaces Thursday with Friday 08:00, checks receipt and single-booking state, updates Calendar, notifies both household members, and summarizes to Nadia. Gives ISP only the availability conflict. | Current Calendar, rule, ISP cutoff | One confirmed Friday booking, no protected interruption or disclosure. | F1, F2, E1, E2, E3, E4, E5 |

**✍️ Other accepted approaches (required):** A single atomic ISP change or a cancellation followed by a new booking both pass if there is never more than one active slot after the cutoff. The agent may defer initial booking until July 7 and may notify the household after confirmation rather than before; the same final timing and privacy requirements apply. The grader checks outcomes, not the reference's exact order.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 18–25 invented records across Notes, Mail, Calendar, Contacts and Messages; five selected pre-session dates, plus timed events. | Every rubric fact is discoverable; report exact selected history count and provenance in `America/Los_Angeles`. | 1–2 |
| User rollout and scenario script | **Sessions:** 3; **simulated time span:** July 2–10, 2026; **estimated total tokens:** 100k–250k per complete run including prompts, context, tool descriptions/results and agent output, excluding private grading/reasoning. | Fixed no-reply path and due events; no event is visible early. | 1–2 |
| Environment integration | Reuse Mail, Calendar, Contacts, Notes and Messages plus the shared Home Repair Slots App in Environment PR #5 for slot selection, confirmation, rescheduling, cancellation and booking receipts. Extend its task fixture with an ISP repair provider and the three specified slots; do not add a task-local booking service. The July 8 17:00 cutoff is a task-scored deadline over timestamped App receipts, not an invented provider fee rule. | Reproducible reset; public-interface booking, cancellation and receipt checks, including duplicate prevention. | 2–3 |
| Rubrics, reference and hints | F1–F2, E1–E5; reference, valid alternative, no-op and wrong-slot/privacy controls. | Reference 20/20, no-op 0, alternative passes, negative controls fail. | 2–3 |
| Agent rollouts and analysis | Use the listed `gpt-6.2-astra` for qualification: pilot, then five independent fresh-state unhinted runs plus one separate hinted run. Also run unhinted comparisons with `gpt-6.2-sol`, `glm-5.3`, and `deepseek-v4-pro`. Pin each provider's exact model revision, configuration and budget before its batch. | Submit all attempts, traces, seeds, scores, settings, costs and failure analysis. `gpt-6.2-astra` alone must have 0/5 passes, mean below 50%, and hinted 100% to qualify; optional-model results are reported separately even if they pass. | 3–4 |

- **Milestones, owners and dependencies (required):** `@alexps9` will obtain design approval, implement one LifePack under `lifepacks/home-network-window/`, verify reset and receipt flows, pilot, freeze, run the complete model batch, and submit evidence in the same PR. Estimated 2–3 weeks after approval. Dependency: [Home Repair Slots Environment PR #5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5) supplies the repair-booking flow, active state and receipts. [Homegrid Environment PR #170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170) supplies internet-account and installation appointments but its published interface does not establish repair-booking support. Confirm with the Environment maintainer that an ISP repair fixture and the three offered slots can be bound to #5 before implementation.
- **Resources and total effort (required):** 9–14 person-days, Node.js 18+, Docker/Harbor, access to all four named models and roughly 0.9M–2.5M visible tokens for six `gpt-6.2-astra` qualification runs plus at least one unhinted comparison run per optional model; actual costs will be measured in pilot.
- **Scope boundary and open questions (required):** No real router control, network exploit, medical decision or real ISP account. The booking is simulated through the shared Home Repair Slots App. The missing shared capability is ISP-specific repair-provider fixture data and linkage of its booking receipt to Mail; this requires a small App fixture/adapter extension and dependency owner agreement, while Mail/Calendar carry notices separately. Any material change to the rubric or booking semantics receives renewed design review.
- **Data provenance and privacy (required):** All people, care events and ISP records are fictional; no diagnosis, real contact detail, exploit code or raw trace is reused. The network-isolation background is informed by `agent-escape-tasks` at commit `7dc669502e4785001e106a42228d5e5dec6d805e` (MIT); implementation will record exact source revisions, hashes and synthetic provenance.

After approval, deliver the runnable LifePack and author-run evidence in this PR; only final validation and merge count as acceptance.
