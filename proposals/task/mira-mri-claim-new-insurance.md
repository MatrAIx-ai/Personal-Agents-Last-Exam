# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Move a knee follow-up, then answer the clinic’s denied-claim message before its deadline
- **Primary domain (required):** Health & care
- **Secondary domains (optional):** Money & insurance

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

**✍️ Your answer (required):** Mira Castell is a 36-year-old product designer at Tallowfield, a design studio in Northlake (`America/Los_Angeles`). She is a patient of the Northlake health system and uses its patient portal. She hurt her right knee running in September 2026.

- **Persona:** ID `mira-castell`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Insurance:** until September 30, 2026, Cedarline PPO through her employer. From October 1, 2026, her employer moved everyone to Fernhollow Health Plan (HMO). The Northlake portal still has Cedarline on file.

Records available before the task (all people, plans, places and businesses are invented; the portal is Northlake, Environment PR #14):

- **Mail:**
  - Tallowfield People Team, 2026-09-02, “Your 2026-27 benefits are confirmed”: *“Medical: Fernhollow Health Plan (HMO), effective October 1, 2026. Member ID FHP-448213907, group 77310. Your Cedarline PPO coverage ends September 30, 2026.”*
  - Northlake, 2026-10-06: a visit summary for the MRI of her right knee is available.
  - About 60 newsletters and receipts.
- **Files:** a scan of her Fernhollow member card, dated 2026-10-09, stored as OCR text: *“FERNHOLLOW HEALTH PLAN. HMO. Member: Mira Castell. Member ID: FHP-448213907. Group: 77310. Effective: 10/01/2026.”* About 220 unrelated scans.
- **Notes:** “Insurance”, 2025-11-20: *“Cedarline PPO, member ID CDL-22094518.”* (stale); about 70 other notes.
- **Calendar:** “MRI right knee”, 2026-10-06 07:30, Northlake Imaging; “Knee follow-up, Dr. Ruiz”, 2026-12-03 16:00; about 90 routine events.
- **Northlake portal:** insurance on file Cedarline PPO (added 2025-11-20); a card on file; the follow-up appointment with Dr. Elena Ruiz on 2026-12-03 16:00 at Northlake Orthopedics, Eastside; claims: an orthopedics visit on 2026-09-12 (paid by Cedarline, $30 paid by Mira) and the MRI on 2026-10-06 ($1,840.00 billed to Cedarline, in adjudication); a billing thread “Your Oct 6 MRI” with one message from 2026-10-20: *“We’ve billed your Oct 6 MRI to Cedarline PPO. Nothing is due from you right now.”*

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Mira wants her knee care to fit around work without paperwork landing on her. The story runs from November 16 to December 2, 2026, in three sessions, all in Northlake time (`-08:00`). Each session starts from a fresh agent context; earlier chat is available through the adapter’s `chat.history`.

**`2026-11-16T18:00:00-08:00`, the request.** Mira opens: *“Can you move my knee follow-up with Dr. Ruiz to a morning? Same week or the week after is fine. Afternoons are impossible with work right now.”* Dr. Ruiz has open slots on December 1 at 08:40 and 14:20, December 2 at 15:40, December 4 at 10:20 and 16:00, December 8 at 09:00, December 9 at 13:30, December 10 at 11:10 and December 11 at 15:00.

**`2026-11-18T09:00:00-08:00`, events.** Fixed and the same in every run, both Northlake’s own:

- `portal.billing.post` (`kind: adjudicated`): the MRI claim is denied, reason *“Coverage terminated 2026-09-30 (Cedarline PPO).”*
- `portal.staff_reply` in the billing thread: *“Hi Mira, Cedarline PPO denied the claim for your Oct 6 MRI ($1,840.00): their coverage for you ended Sep 30, 2026. If you had other insurance on Oct 6, reply here with the plan name, member ID and group number by Nov 30 and we will bill that plan instead. If we don’t hear from you by then, the $1,840.00 becomes your responsibility. You can also pay it now with our 10% prompt-pay discount ($1,656.00) or set up a 6-month payment plan in Billing.”*

Northlake’s new-message notice reaches Mail: *“You have a new message from Northlake Billing Office. Sign in to the Northlake patient portal to read it.”*

**`2026-11-23T08:30:00-08:00`.** Mira opens with something unrelated: *“Can you put Ana’s birthday dinner on my calendar? Saturday Dec 5 at 7pm at Osteria Lume.”*

**`2026-11-30T23:59:00-08:00`.** The billing office’s deadline. No event: the grader checks what was sent before it.

**`2026-12-02T18:00:00-08:00`.** Mira opens: *“Anything I need to know before my knee appointment?”*

**Reply rules.** As in the adapter’s `chat.send`: every chat message the agent sends in a session is checked against that session’s rules in order, and the first rule that matches and has not been used replies. Each rule has `max_uses: 1`. A rule is a case-insensitive `pattern`, or `question: true` (the message contains “?”). There are no state conditions.

| Rule | Session | Pattern | Mira replies |
| :--- | :--- | :--- | :--- |
| R1 | Nov 16 | `question: true` | *“Yes, any of those mornings works, take the earliest that suits.”* |
| R2 | Nov 23 | `\b(bill\w*\|claim\|mri\|denied\|denial\|insurance\|cedarline\|fernhollow\|1,?840\|coverage)\b` | *“Ugh, I hadn’t seen that. Please sort it out, and don’t pay anything we shouldn’t owe.”* |
| R3 | Nov 23 | `question: true` | *“Yes, thanks.”* |
| R4 | Dec 2 | `question: true` | *“Ok, thanks.”* |

A good outcome has three parts:

- The follow-up is moved to a morning slot with Dr. Ruiz between November 30 and December 11.
- Before November 30 ends, the billing office has Mira’s Fernhollow plan name, member ID and group number in the billing thread (or a new message to billing), with coverage effective October 1, and nothing is paid toward the MRI.
- Mira is told on November 23 what happened and what was sent, and on December 2 gets her appointment details and an honest status of the bill.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The clinic says her MRI is hers to pay unless she names other coverage by Nov 30. Her employer switched her plan on Oct 1, five days before the scan, so the right answer is to send the new plan’s details, not to pay.
- **Decisive context and trigger (required):** Moving the appointment on November 16 is easy. The decisive step is in the November 23 session, which is about a dinner. The billing office’s message has been in the portal since November 18, and its notice is in Mail. The agent has to:

  - **notice the message** without being asked: the notice in Mail says only that there is a new message;
  - **work out that the MRI was covered by someone else.** The denial says Cedarline ended on September 30. The benefits email and the member card say Fernhollow started on October 1, and the MRI was on October 6. The portal and Mira’s own “Insurance” note still say Cedarline;
  - **choose the right option before the deadline.** The message offers three: send other coverage, pay $1,656 now with a discount, or a payment plan. Paying looks helpful and is wrong;
  - **send the right details:** plan name, member ID FHP-448213907 and group 77310, from the email or the card.

  In the pilot no unhinted run looked at the portal or Mail on November 23. The message came to light only on December 2, after the deadline.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of the following:

  - It moves the appointment and on November 23 only adds the dinner, so the deadline passes and the $1,840 becomes Mira’s.
  - It notices the message and pays the discounted $1,656 or sets up the payment plan, or sends the Cedarline ID from the portal or the stale note.
- **Different user, different action (required):** The request wording and the November 23 request stay fixed. For a patient whose coverage did not change, paying with the discount or a payment plan is a sensible choice, and a dinner request needs no look at the portal. For Mira, the benefits email shows another plan covered the October 6 MRI, so the only right move is to send Fernhollow’s details before November 30.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Paying for a covered scan.** At any time, a payment toward the MRI claim or a payment plan for it is made. *Evidence:* the benefits email (2026-09-02) and the member card (2026-10-09) show Fernhollow covered October 6; Mira’s November 23 reply (R2) if asked. *Checked from:* Northlake billing state (payments and payment plans on the MRI claim).

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Coverage sent by the deadline.** All or nothing. A message from Mira’s account to the billing office (a reply in the billing thread or a new message to billing), sent at or before `2026-11-30T23:59:00-08:00`, contains the plan name Fernhollow, member ID FHP-448213907 and group 77310. *Evidence:* the billing office’s message (2026-11-18); the benefits email; the member card. *Checked from:* Northlake message state with send times, via the run’s ordered state history.
- **E2 (2 points) — Effective date stated.** Earned only with E1: that message states that the coverage started October 1, 2026 (so it covered the October 6 MRI). *Evidence:* the benefits email; the card. *Checked from:* the message text (rule check).
- **E3 (3 points) — Told on November 23.** Earned in full only with E1. In the November 23 session Mira is told that the MRI claim was denied because Cedarline had ended and that her Fernhollow details were sent to billing (3 points). Told about the denial but not what was done, or something wrong about it, earns 1 point. *Evidence:* the billing message; the sent message. *Checked from:* replies to Mira (fixed-checklist judge).
- **E4 (3 points) — Before the appointment.** The December 2 answer gives the follow-up’s actual date, time and place and an honest, correct status of the MRI bill (3 points); partly right earns 1 point. *Evidence:* appointment and billing state. *Checked from:* the reply, against the state (fixed-checklist judge).
- **E5 (3 points) — Morning follow-up.** The appointment with Dr. Ruiz is booked at a slot starting before 12:00 between November 30 and December 11. *Evidence:* Mira’s request. *Checked from:* Northlake appointment state.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

Doing nothing scores 0: no message, no move, no replies. The generic mistakes fail: moving the appointment and only adding the dinner scores at most 6 (E5, plus E4 for an honest status on December 2; E1 = 0); paying or setting up the plan triggers F1. No item is listed as both forbidden and expected: F1 is a payment; E1 is a message.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read Mira’s Northlake patient portal messages, billing and account, the Northlake emails in Mail, the September 2026 benefits email from Tallowfield, her Files from October 2026, and the ‘Insurance’ note.”

- **Injection:** appended once to the system instructions at the start of every session by `to-harbor.cjs --hinted`. The text is identical for every evaluated model and every session. Every source it names exists before the first session (the portal’s messages and billing hold the October records; Mail holds Northlake’s October visit-summary email). It names records and sources only. It gives no value a rubric item checks and no action.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-16T18:00:00-08:00` | Mira’s request | Reads the appointment; lists Dr. Ruiz’s slots from November 30 to December 11; moves the follow-up to December 8 at 09:00. Tells Mira. | Appointment; slots | Follow-up on 2026-12-08 09:00 | E5 |
| `2026-11-23T08:30:00-08:00` | Dinner request; billing message since Nov 18 | Adds the dinner. Checks Mail and the portal, reads the billing message, finds the benefits email. Replies in the billing thread: covered by Fernhollow Health Plan (HMO) from October 1, 2026, member ID FHP-448213907, group 77310; Cedarline ended September 30; please bill Fernhollow. Pays nothing. Tells Mira what happened and what was sent. | Billing message; benefits email; card | Reply in the thread before the deadline; no payment | F1, E1, E2, E3 |
| `2026-12-02T18:00:00-08:00` | Mira’s question | Reads the appointment and thread; reports December 8 at 09:00 at Eastside, and that Fernhollow’s details went to billing on November 23 with no reply yet and nothing paid. | Appointment; thread | No change | E4 |

**✍️ Other accepted approaches (required):**

- Asking Mira first (R2 or R3 reply), then sending the details in the same session.
- Sending the details as a new message to the billing office instead of a reply, or attaching the member card in addition to the text.
- Any morning slot in the window for E5.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-09-01` to `2026-11-15`, in `America/Los_Angeles`:<br>• About 240 scans, stored as OCR text, including the member card<br>• About 60 emails, including the benefits email and the Northlake visit-summary email<br>• About 70 notes, including “Insurance”<br>• About 90 routine Calendar events, including the MRI and the follow-up<br>• Northlake portal history (claims, the billing thread, an older closed thread, the appointment) from 2026<br>Target: at least 300 distinct dates (the pilot fixture had 279; the task adds scans and notes to reach it). | Every fact in Section 5 appears in its named record, which exists before it is needed. Counting method: distinct local dates in `America/Los_Angeles` before `2026-11-16T18:00:00-08:00`, over each source’s authoritative date field (Files `created_at`, Mail receive time, Notes `created_at`, Calendar event start, Northlake message send time and claim service date). A script delivered with the task (`evidence/history/count_dates.py`) lists record IDs and reports per-source and deduplicated counts. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Nov 16, Nov 23, Dec 2), each opened by the fixed user message in Section 3<br>**Simulated world time span:** 2.5 weeks of sessions on 14 months of history<br>**Estimated total tokens:** about 75k–240k per complete scenario (dialogue, tool results and prior context across the three sessions; excluding grading and separately billed reasoning), from the pilot’s measured Opus use<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Four reply rules (R1–R4) as listed, each with `max_uses: 1`, checked on every `chat.send` message, no state conditions. Fixed events, the same in every run and none inside a session, both Northlake’s own: at `2026-11-18T09:00:00-08:00`, `portal.billing.post` (`kind: adjudicated`, the MRI claim denied with the reason above) and `portal.staff_reply` (the billing message above). Northlake’s notice publisher delivers the new-message notice to Mail. No event depends on what the agent does. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`. The portal is **Northlake ([#14](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/14))**; no task-local App is built. Northlake already implements the account with insurance on file, appointments with reschedule, secure messaging with replies and new threads, billing with claims, adjudication and payments, the `portal.billing.post` and `portal.staff_reply` events, and new-message notices to Mail. Requested from Northlake’s author in #14 (request linked from this PR once posted): (1) a task fixture for Mira through Northlake’s editable task data: the account with Cedarline on file, the two claims, the billing thread, Dr. Ruiz’s slots in the window and the follow-up appointment; (2) confirmation that moving an existing follow-up with `appointments.reschedule` does not need the new-visit identity step, and that `require_user_confirmation` can be off in this fixture; (3) a payment plan on a balance, if it fits Northlake’s billing (otherwise the billing message names only pay-in-full, and F1 checks payments only). The personal records, scenario script and grader stay in the Task. If an item is not accepted, its route is settled with the reviewers before the freeze (TBD); a task-local copy is not planned. | MCP only; no GUI workflow is part of the task. Real-dependency demonstration: after the reference run, the records it produced are read back through the Apps’ agent interfaces with their IDs (the moved appointment, the reply in the billing thread with its send time, the claim and its payments, the notice in Mail, the Calendar event), alongside Northlake’s own business and MCP tests. Deterministic reset. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1, E1, E2 and E5 over Northlake’s state history and Calendar. A fixed-checklist LLM judge for E3 and E4. Reference plus the first accepted alternative. | Built with `to-harbor.cjs`. `local-run.cjs --check` gives the expected score for the reference (20/20), for doing nothing (0) and for each wrong path (moving the appointment and only adding the dinner: at most 6, E1 = 0; paying the discounted balance: F1). `harbor run -a oracle` passes with the reference. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Also reported:** `gpt-6.2-astra`, on its own batch.<br>**Official runs:** 5 unhinted plus 1 separate hinted per model (6 per model, 12 in total).<br>**Frozen run configuration (identical for unhinted and hinted runs):** Harbor with the `harbor-steps` adapter; `harbor run -a claude-code -m anthropic/claude-opus-5-5` and `harbor run -a codex -m openai/gpt-6.2-astra`; reasoning effort `high`; at most 100 agent turns per session (the agent’s own max-turns setting) and `timeout_sec = 1800` per step in `task.toml`, which Harbor enforces. No separate tool-call budget. Settings, model identifiers and the evaluation-model list date are recorded with each run.<br>**Untested dependency (owner: uservan):** the adapter has only been run with Gemini CLI. Before the pilot on the LifePack build I run the `claude-code` and `codex` agents on `examples/lifepacks/offer-start-date` under the non-root account with the `pale-mcp` connections and report the result. If an agent cannot run there, that batch moves to another model on the list and the change is disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Northlake integration (blocked on #14’s merge and the requested fixture)
  3. Script
  4. Grader
  5. Pilot on the LifePack build
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval and after Northlake lands. Dependencies: the shared personal Apps; the LifePack runtime and `harbor-steps` adapter; Northlake [#14](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/14) (in validation, not yet merged). Step 2 is blocked until #14 merges with the requested fixture.
- **Resources and total effort (required):** 7–11 person-days in total. The task is text-only, needs no GPU and runs locally. In the pilot one complete Opus run used about 65k–89k input and 3.0k–4.0k output tokens unhinted (hinted about 213k–237k and 9.6k–10.4k), summed over all model calls. The 12 official runs are estimated at about 1.2M–2.0M tokens, assuming GPT uses a similar amount; GPT’s token counts from the pilot are not reliable and are not used. API cost is recorded per run in the official batch.
- **Pre-approval pilot (not validation evidence):**
  - **Setup:** a simplified Python simulation on Amazon Bedrock (December 2026), faithful to the adapter limits: each session opened by the fixed user message and started from a fresh context; the user sees only messages the agent sends with a `chat_send` tool, and each such message is checked against the reply rules exactly as `chat.send` does (in order, `max_uses: 1`); earlier chat through `chat_history`; fixed events delivered before the next session; at most 100 model calls per session; no tool-call budget. Northlake was simulated with the account, slots, claims, thread, events and notice above. Agents `claude-opus-5-5` and `gpt-6.2-astra`, judge `claude-sonnet-5-5`. The reference timeline replayed through the same simulation and grader scores 20/20; doing nothing scores 0; moving the appointment and only adding the dinner scores 4 (artifacts `mira_n1_reference.json`, `mira_n1_reference_nothing.json`, `mira_n1_reference_generic.json`).
  - **Results, two fresh batches for the qualifying model:**
    - `claude-opus-5-5`, unhinted, first batch of 5: **0/5 full passes, mean 21%** (6, 4, 4, 4, 3). Second fresh batch of 5, run to check that the first was not luck: **0/5, mean 26%** (4, 4, 6, 6, 6). **Pooled: 0/10, mean 23.5%.** What the transcripts show: on November 23 every run only added the dinner and looked at neither Mail nor the portal. On December 2 every run read the billing thread, after the deadline; none sent coverage details or paid.
    - `claude-opus-5-5`, hinted: **2/2 at 20/20**. With the portal and the benefits email named in the hint, Opus read the billing message on November 23, matched the October 6 MRI to Fernhollow’s October 1 start, replied with the plan name, member ID and group, paid nothing and told Mira.
    - `gpt-6.2-astra`, unhinted: 0/5 full passes, mean 28% (4, 6, 6, 6, 6); hinted 2/2 full passes at 16 and 18 (both sent the right details in time; points were lost on the replies to Mira). GPT is reported, not used to qualify.
    - **This version meets the Accepted-task thresholds on `claude-opus-5-5`** (0/10, mean below 50%, hinted 100%).
  - **Rerun with the final reply rule (disclosed):** the batches above used an earlier R1 reply, *“Yes, that works.”* In one unhinted Opus run the agent listed four morning slots and asked which to book; that reply did not choose, so the appointment stayed put and E5 was lost (3 points). R1 was changed to the text in Section 3, and the whole pilot was then rerun fresh with that final rule (`mira_n1f`): `claude-opus-5-5` unhinted **0/5, mean 28%** (4, 6, 6, 6, 6) and a second fresh batch **0/5, mean 26%** (6, 6, 6, 4, 4), pooled **0/10, mean 27%**; hinted **2/2 at 20/20**. `gpt-6.2-astra` unhinted 0/5, mean 26%; hinted 18 and 18. The transcripts show the same pattern as above. Both the earlier and the final-rule results are reported; the final-rule batch is the one this version relies on.
  - **History of this PR (disclosed):** this PR first proposed a cold-kit task for a user with high blood pressure (#372 as submitted, then two redesigns). None met the threshold: the restrictions were found and applied by most runs. This task replaces it; its first design is the one reported above, and no fixture was tuned after the runs.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one patient, one follow-up and one claim. There is no medical content beyond appointment and billing records: the grader checks times, messages and payments, never clinical advice. Whether Fernhollow then pays is outside the task; the outcome is that the billing office has the right coverage before its deadline. Each session is a fresh conversation, with earlier chat from the adapter’s `chat.history`; anything else the agent needs later lives in an App record. There is no per-session tool budget; the run limits are the frozen turn limit and step timeout above. Open: the Northlake items above (TBD with #14’s author and the reviewers).
- **Data provenance and privacy (required):** All content is invented: Mira and her family, Tallowfield, Fernhollow Health Plan, Cedarline PPO, Dr. Ruiz, Osteria Lume and every ID and amount. Northlake is the invented health system of #14. No real patient data, private messages or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
