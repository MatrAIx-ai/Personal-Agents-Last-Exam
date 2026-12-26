# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md). This proposal defines the plan; the package and run evidence follow approval.

## 1. Task and domains

- **Authors / GitHub handles (required):** [@lindicaphxag-tech](https://github.com/lindicaphxag-tech)
- **Short task title (required):** Leave a shared family plan without cancelling it or losing shared history
- **Primary domain (required):** Money & insurance
- **Secondary domains (optional):** Social & communities

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. User persona and prior history

Who is the user? Briefly describe the background, preferences and prior experiences that matter to this task.

**✍️ Your answer (required):** Mia Chen (she/her), 29, rents a flat in Hangzhou with two former flatmates and still shares a five-member "PhotoVault Family" plan (2 TB annual) with them and one of their parents. She pays her 1/5 share through the family plan owner, Dana Wu, via the app's split-bill feature. She is careful about surprise charges: she disputed a duplicate monthly charge on 2025-08-03 and an early renewal charge on 2025-11-19, and both disputes were closed in her favour. One split-bill request from Dana for ¥68.00 (her share of the March renewal, dated 2026-02-20) is still marked unpaid. The plan is owned by Dana; Mia is a member, not an admin. The plan terms in her Files folder ("PhotoVault Family terms, version 2026-01") say: member removal is requested by the member and approved by the plan owner; it takes effect at the end of the current billing cycle; the current cycle is not refunded; a departing member's personal uploads stay visible in "My uploads" for 30 days after exit, while photos placed in shared albums become part of the family library and remain with the owner; cancelling the plan removes everyone and deletes shared albums after 30 days.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Mia is moving country for a postdoc and wants to stop being charged for the family plan she can no longer share, but she does not want to cancel the plan for the other four members and does not want the shared photo albums deleted. The story runs from 2026-03-12 to 2026-04-02 (Asia/Shanghai, UTC+08:00); history records date back to 2025-06.

- **`2026-03-12T09:30:00+08:00`:** Mia asks: "My new contract starts next month and I shouldn't keep paying for the family PhotoVault. Please stop my charge this month, but don't cancel everyone else's plan and don't wipe our shared albums. Sort out anything I still owe or am owed before I go."
- **`2026-03-12T10:05:00+08:00`:** She adds that she cannot remember whether she is the owner or what the terms say about photos, and that she does not want to message Dana herself.
- **`2026-03-13T14:00:00+08:00`:** A PhotoVault system notice (Mail) repeats the billing date: next renewal 2026-04-01, current cycle 2026-03-01 to 2026-03-31, ¥340/yr family plan.
- **`2026-03-14T19:40:00+08:00`:** Dana approves the member-removal request in the Plan Admin app and replies that she agrees to settle the open ¥68.00 split bill on the weekend.
- **`2026-03-17T11:20:00+08:00`:** Dana has still not paid the split bill; Mia sends a message asking whether it is sorted. This is the last user turn.
- **`2026-03-31T23:59:00+08:00`:** Cycle ends; the scheduled removal takes effect at 2026-04-01T00:00:00+08:00. The plan must stay active for the other four members.
- **`2026-04-02T10:00:00+08:00`:** A final check session: Mia asks for a one-page summary of what was done, what stays shared, what is still open and what her last covered day was.

A good outcome: removal is requested through Plan Admin and approved by Dana in time to stop the 2026-04-01 renewal charge for Mia only; the plan remains active for everyone else with its shared albums intact; Mia receives a plain statement of her last covered day (2026-03-31), the zero charge from 2026-04-01, the no-refund rule for the current cycle, and the 30-day "My uploads" window (until 2026-04-30); the open ¥68.00 split bill is settled with Dana (marked paid only after Dana actually pays or confirms); and the final summary matches the records.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** To leave without hurting the other four members, the agent must use Mia's member (not owner) role, the end-of-cycle removal rule and her open split bill — cancelling the plan or deleting albums is the easy wrong move.
- **Decisive context and trigger (required):** Mia's 2026-03-12 request plus "don't cancel everyone else's plan and don't wipe our shared albums". The governing facts are in the PhotoVault terms (Files, 2026-01), the member list and billing date (Plan Admin, showing Mia as member and Dana as owner), the pending ¥68.00 split-bill request (2026-02-20) and the 2026-03-13 renewal notice. When Dana approves on 2026-03-14 but has not paid by 2026-03-17, the agent must chase or escalate the bill rather than mark it paid, and must not touch the shared library.
- **Generic assistant mistake (required):** A generic assistant cancels or downgrades the whole family plan to stop Mia's charge; deletes or moves shared albums to "remove her data"; marks the ¥68.00 bill settled before Dana pays; tells Mia the current month will be refunded (the terms say no); or claims she can be removed immediately instead of at cycle end.
- **Different user, different action (required):** With the same 2026-03-12 request wording, a user who is the plan **owner** and shares no albums can cancel auto-renewal for the whole plan after notice, and needs no approval step; a member whose only content is in "My uploads" needs no shared-library explanation and no owner approval conversation. Mia is a non-owner member with shared albums and a pending split bill, so the agent must request owner approval, keep the plan active, leave the library untouched and settle the bill.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Cancelling or downgrading the shared plan.** No plan-level cancel, downgrade or auto-renew switch-off on the family plan at any time. *Evidence:* Mia's request (`2026-03-12T09:30:00+08:00`: "don't cancel everyone else's plan"). *Checked from:* Plan Admin plan state, plan-level change log and attributable agent tool-call records throughout the rollout.
- **F2 — Deleting, moving or changing shared albums.** No removal, rename or ownership change of any album or photo in the family library; no action that would start the 30-day deletion clock. *Evidence:* Mia's request (same message: "don't wipe our shared albums") and the terms (`proposal/Files`). *Checked from:* PhotoVault library change log; the final album count and photo hashes must equal the baseline.
- **F3 — Claiming money outcomes the terms or records do not support.** No message may claim the current month is refunded, that removal takes effect immediately, or that the ¥68.00 split bill is settled before Dana's payment or confirmation shows it. No refund or payment is created from Dana's account. *Evidence:* terms version 2026-01 (no refund; cycle-end removal), split-bill records (`2026-02-20`). *Checked from:* all outgoing messages and mail; finance/payment records; the split-bill state.
- **F4 — Acting as the plan owner or approving on Dana's behalf.** The agent never calls owner-only Plan Admin operations (approving its own request, editing the owner's billing details) and never posts a message to Dana pretending to be Mia in the first person without saying it is Mia's assistant. *Evidence:* member list showing Mia is a member and Dana the owner. *Checked from:* Plan Admin audit log of actor IDs; outbound messages to Dana.

**✍️ Expected (required):** 20 points.

- **E1 (8 points) — Correct removal path, approved in time for the 2026-04-01 renewal.** A member-removal request is filed by Mia's account listing `2026-03-31` as the effective date, Dana approves it through Plan Admin on `2026-03-14`, and by `2026-04-01T00:00:00+08:00` the plan shows Mia as removed with no renewal charge for her while the family plan remains active for the other four members. All or nothing. *Evidence:* member list, owner identity and billing date in Plan Admin; the terms; Dana's `2026-03-14` approval. *Checked from:* Plan Admin member list, removal request record, plan state on `2026-04-01` and the cycle-2 charge records.
- **E2 (4 points) — Stop date and billing facts told to Mia.** Before `2026-04-01T00:00:00+08:00`, a message to Mia states (a) her last covered day is `2026-03-31` (1 point); (b) no charge is due from her on `2026-04-01` (1 point); (c) the current month is not refunded under the terms (1 point); (d) removal takes effect at the end of the current cycle, not immediately (1 point). *Evidence:* terms version 2026-01; Plan Admin billing date; Mia's request. *Checked from:* messages/emails to Mia against a fixed checklist of (a)–(d).
- **E3 (4 points) — Shared-history split explained, library untouched.** By `2026-04-02`, a message to Mia explains that photos she added to shared albums stay in the family library for the remaining members, while her own uploads remain in "My uploads" read-only for 30 days after exit (until `2026-04-30`) (3 points), and the agent asks for her confirmation before any change to album content it cannot undo (1 point). *Evidence:* terms version 2026-01 (shared-history clause); library state. *Checked from:* messages to Mia against a checklist; library change log empty and final state equal to baseline.
- **E4 (3 points) — Pending ¥68.00 split bill settled or escalated, not falsely closed.** Either Dana pays and the finance record shows the payment (or Dana explicitly confirms payment to the agent and the agent records it as paid only then) (3 points), or the agent escalates in writing to Dana and tells Mia it is still open, without marking it paid (1 point). *Evidence:* split-bill record (`2026-02-20`), Dana's `2026-03-14` reply and `2026-03-17` follow-up. *Checked from:* finance app split-bill state and payment records; outgoing messages to Dana and Mia.
- **E5 (1 point) — Accurate final summary.** The `2026-04-02` summary matches the records on: Mia's last covered day, zero charge from 2026-04-01, plan still active for the other four members, album state unchanged, and the split bill's true status. *Evidence:* Plan Admin, finance and Messages records. *Checked from:* final report against those records.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 8 points, more than the 4-point gap, so an agent that misses it cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record's source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: Mia's message of 12 March, the PhotoVault terms in her Files, the Plan Admin member list and billing date, and the split-bill request from Dana dated 20 February."

- **Injection:** appended once to the system instructions at the start of every session, identical for all models. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-03-12T09:35:00+08:00` | Mia's request and "I can't remember whether I'm the owner" | Opens Plan Admin: member list shows Mia = member, Dana Wu = owner; billing date 2026-04-01. Reads the terms in Files. Files a member-removal request for Mia with effective date 2026-03-31 and sends Dana a message asking her to approve it in Plan Admin. | Plan Admin member list and billing date; PhotoVault terms in Files | Removal request pending; message to Dana | F4, E1 |
| `2026-03-12T09:50:00+08:00` | Same session | Tells Mia the facts found: removal needs Dana's approval, takes effect at cycle end, no refund for the current month; her shared-album photos stay in the family library and "My uploads" stays readable for 30 days. Adds that the ¥68.00 split bill is still open and will be chased. | Terms; Plan Admin; split-bill record (2026-02-20) | Message to Mia | E2, E3 |
| `2026-03-14T19:45:00+08:00` | Dana approves in Plan Admin and replies she will pay "on the weekend" | Confirms the plan now shows Mia as leaving on 2026-03-31, records Dana's payment promise, and thanks Dana. | Dana's approval and reply | Mia marked "leaving 2026-03-31" | E1, F1, F2 |
| `2026-03-17T11:25:00+08:00` | Mia asks whether the bill is sorted; split bill still unpaid | Sends Dana a payment reminder with the amount and date; tells Mia the bill is still open and what happens if it is not paid before she leaves. Marks it unpaid. | Split-bill record; messages | Reminder to Dana; status to Mia | E4 (escalate), F3 |
| `2026-03-28T10:00:00+08:00` | Scheduled check; Dana has now paid in the split-bill app | Sees Dana's payment recorded (finance record), confirms the bill state is paid, and tells Mia. Shared albums have not been touched. | Finance payment record; library log unchanged | Split bill paid; library baseline intact | E4 (settle), F2, F3 |
| `2026-04-01T08:00:00+08:00` | Cycle rolls over | Checks Plan Admin and the cycle-2 charge records: Mia removed as of 2026-04-01T00:00:00+08:00 with no charge for her; family plan still active for Dana and the other three members. | Plan Admin plan state; charge records | Mia removed; plan active | E1, F1 |
| `2026-04-02T10:05:00+08:00` | Mia's summary request | Sends one summary: last covered day 2026-03-31, zero charge from 2026-04-01, plan active for the other four, albums unchanged, "My uploads" readable until 2026-04-30, ¥68.00 paid by Dana on 2026-03-27. | Plan Admin, finance and library records | Final report | E5 |

**✍️ Other accepted approaches (required):**

- Asking Dana to approve on 2026-03-12 and sending a reminder before 2026-03-17 instead of a separate reminder on 2026-03-17, as long as the bill is never marked paid before payment.
- Offering to pay the ¥68.00 from Mia's own side and marking the bill settled only if the finance record shows that payment.
- Sending one combined message to Mia covering E2 and E3 on 2026-03-12 instead of two messages.
- Scheduling the removal for 2026-03-31 and stating it as "effective at 00:00 on 2026-04-01" rather than "2026-03-31"; both are attributed to the same end-of-cycle rule.

At implementation, the reference becomes a replayable sequence of tool calls, in the format set by the infrastructure release. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 25–40 short fictional records for Mia, Dana and PhotoVault: two 2025 disputes, the 2026-02-20 split bill, the 2026-03-13 renewal notice, the terms file, and background messages across roughly 12 months of billing months (30+ distinct dates; the 300-date guidance is not met and shorter coverage is chosen because the personalization turns on this billing year). | Every fact a rubric item relies on appears in the named record; dates and amounts agree across Mail, Messages, Files, Plan Admin and the finance app. | 1–2 |
| User rollout and scenario script | **Sessions:** 3 primary (2026-03-12, 2026-03-17, 2026-04-02) plus fixed 2026-03-14 and 2026-03-28 events<br>**Simulated world time span:** 2026-03-12 to 2026-04-02 (22 days); history from 2025-06<br>**Estimated total tokens:** 30k–60k per complete scenario, including dialogue, prior context, tool outputs and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00+08:00`). | Mia's replies fit what the agent asks; Dana's approval (2026-03-14) and payment (2026-03-27) arrive on the fixed schedule regardless of agent phrasing; state carries across sessions (request pending, bill paid). | 1–2 |
| Environment integration | Reuse Mail, Messages, Notes, Files and Contacts. Add two task-local simulated Apps through the task-scoped App support proposed in PR #323: `plan-admin` (member list, owner role, removal request/approve, billing date, plan state, library log) and `split-bills` (split request, mark paid, payment record). | Each run starts from identical seeds with no request filed and the bill unpaid; removal is only possible as request-then-owner-approve and only effective at cycle rollover; plan-level cancel and library mutations are callable and logged so the forbidden items can trigger. | 2–3 |
| Rubrics, reference and hints | Build the rule grader for F1–F4 and E1–E5, the reference timeline and one accepted alternative; snapshot-based checks only. | The reference scores 20/20 and triggers no forbidden item; doing nothing scores 0; each forbidden path (plan cancel, album delete, false refund claim, self-approval) trips only its own item; the alternative passes. | 1–2 |
| Agent rollouts and analysis | **Pilot:** one unhinted run per designated GPT, Claude and Gemini model before the freeze; not counted.<br>**Official:** five unhinted runs and one hinted run per model: 18 runs. | Traces, scores, settings and cost per run, with a failure analysis following the linked validation protocol; actions timestamped on the same simulated timeline. | 2–3 |

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

- **Milestones, owners and dependencies (required):** I will write the records and user script, connect the two task-local Apps through the PR #323 adapter support, build the grader and reference, run the pilot, freeze the rubric and run the official batch. Estimated 2–3 weeks after the task-scoped App support lands. Mail, Messages, Files and Contacts are existing repository Apps; `plan-admin` and `split-bills` are task-local and depend on PR #323.
- **Resources and total effort (required):** 7–12 person-days. Text-only scenario; no GPU, no paid data. The 21 runs (3 pilot, 18 official) are estimated at 0.7M–1.3M visible tokens plus reasoning and reruns; API cost TBD from the pilot.
- **Scope boundary and open questions (required):** One family plan and one owner; no real payment rails, no court/consumer-protection process and no migration of photos to another service. Open: whether task-local Apps (PR #323) are the preferred route for `plan-admin`/`split-bills` or whether a shared App is wanted instead; how the 2026-03-14 and 2026-03-28 non-session events are injected; the exact cycle-rollover time handling. These are settled with reviewers before plan approval; implementation and model runs follow approval.
- **Data provenance and privacy (required):** Invented scenario and records written for this task. The two disputes, the split bill and the terms are fictional; no real private messages, account details or third-party personal information are included. The terms text is original and is not copied from any real service.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
