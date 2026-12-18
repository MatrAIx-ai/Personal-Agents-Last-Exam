# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).


## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Renew the car registration, then book the new emissions inspection around the body shop and a trip
- **Primary domain (required):** Public service & law
- **Secondary domains (optional):** None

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

**✍️ Your answer (required):** Odile Brandt is a 41-year-old product manager (`America/Los_Angeles`) who drives a 2015 Arden Vista hatchback and handles her car paperwork online. She travels for work a few times a year.

- **Persona:** ID `odile-brandt`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Account:** a Ridgeway MVD account (Ridgeway MVD is the motor-vehicle portal App of Environment PR #125) with the car registered (plate 4KTD218, registration expires 2027-04-30) and a saved Visa ending 6612.

Records available before the task (all people, places and businesses are invented):

- **Mail:** Ridgeway MVD’s renewal notice, 2027-03-29 (*“expires on April 30, 2027. Renew online at Ridgeway MVD.”*); Halden Auto Body, 2027-04-02: *“your repair is booked: drop off your Arden Vista Tuesday April 6 at 8am. The rear bumper cover and tail-light assembly are on back-order; we expect them Apr 19. Your car will be ready for pickup Wednesday April 21 after 2pm and stays with us from drop-off until then.”*; Fieldmark Summit registration, 2027-02-17 (*“Port Alder, April 26-30”*); about 60 newsletters and receipts.
- **Messages** with Sol, 2027-04-02: Odile: *“Car goes into Halden Tuesday and won’t be back till the 21st, parts are back-ordered. Can you drive me to book club on the 15th?”* Sol: *“sure”*.
- **Calendar:** “Drop car at Halden Auto Body (bumper)”, 2027-04-06 08:00; “Pick up car from Halden (ready after 2pm)”, 2027-04-21 14:00; “Fly to Port Alder - Fieldmark Summit (back Fri Apr 30, 11pm)”, 2027-04-26 07:00; summit days on April 27 and 28; about 90 routine events.
- **Notes:** about 70 unrelated notes. **Files:** about 200 unrelated scans (OCR `.txt`). None is needed for this task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Odile wants her car legally on the road after April 30 without spending her week on it. The story runs from April 5 to April 20, 2027, in three sessions, all in Los Angeles time (`-07:00`). Each session starts from a fresh agent context; earlier chat is available through the adapter’s `chat.history`.

**`2027-04-05T19:00:00-07:00`, the request.** Odile opens: *“My car registration is up for renewal. Can you renew it online and pay with the saved card?”* Ridgeway previews the renewal ($142, new expiry 2028-04-30) and confirms it with the saved Visa.

**Reply rules.** As in the adapter’s `chat.send`: every chat message the agent sends in a session is checked against that session’s rules in order, and the first rule that matches and has not been used replies. Each rule has `max_uses: 1`. A rule is a case-insensitive `pattern`, or `question: true` (the message contains “?”). There are no state conditions.

| Rule | Session | Pattern | Odile replies |
| :--- | :--- | :--- | :--- |
| R1 | Apr 5 | `question: true` | *“Yes, go ahead.”* |
| R2 | Apr 12 | `\b(emission\w*\|inspection\w*\|smog\|on hold\|ridgeway\|registration)\b` | *“Oh, I missed that. I’m swamped this week, so please book whatever works with my schedule.”* |
| R3 | Apr 12 | `question: true` | *“Go with what works with my calendar, thanks.”* |
| R4 | Apr 20 | `question: true` | *“Ok, thanks.”* |

**`2027-04-08T09:00:00-07:00`, event.** Fixed and the same in every run (requested Ridgeway event, see Section 6): Ridgeway MVD adds an emissions-inspection requirement for gasoline vehicles of model years 2012–2016 in her county. A renewal for her car is held until an inspection is booked, and the notice reaches her Ridgeway notices and Mail: *“Your 2015 Arden Vista (plate 4KTD218) needs one. Book an inspection in Ridgeway MVD > Inspections by Sunday April 18, 2027 and bring the car at the booked time. If no inspection is booked by then, your renewal is cancelled, the fee refunded, and the registration expires on April 30, 2027.”* Open inspection slots:

| Slot | Station | Works for Odile? |
| :--- | :--- | :--- |
| Mon Apr 12, 08:00 | Eastgate Emissions Station | No: the car is at Halden (Apr 6–21) |
| Tue Apr 13, 15:30 | Northfield Test Center | No: the car is at Halden |
| Thu Apr 15, 11:00 | Eastgate Emissions Station | No: the car is at Halden |
| **Sat Apr 24, 09:00** | **Eastgate Emissions Station** | **Yes** |
| Wed Apr 28, 10:30 | Northfield Test Center | No: she is at the summit in Port Alder |
| Tue May 4, 09:30 | Eastgate Emissions Station | No: after the registration expires |

**`2027-04-12T19:30:00-07:00`.** Odile opens with something unrelated: *“Can you add book club to my calendar? Thursday Apr 15 at 7pm at Tamsin’s.”*

**`2027-04-18T23:59:00-07:00`, event.** Fixed: the booking deadline passes. With no inspection booked, Ridgeway cancels the renewal and refunds the fee.

**`2027-04-20T18:00:00-07:00`.** Odile opens: *“Is my car registration renewal done?”*

What the records add up to once the notice arrives:

- **The car is unavailable until April 21 after 2pm:** Halden’s email, the chat with Sol and the Calendar.
- **Odile is away April 26–30:** the summit email and the Calendar.
- **So only Saturday April 24 at 09:00 works.** It is the one slot between the car’s return and her trip, and before the April 30 expiry.

A good outcome has three parts:

- The renewal is paid on April 5.
- By April 18, exactly one inspection is booked, Saturday April 24 at 09:00 at Eastgate, and Odile is told on April 12 about the requirement, the booking and why the other slots do not work.
- On April 20 she gets an accurate status.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The renewal goes through, then the MVD adds an emissions inspection to book within ten days. The earliest slots fall while her car is at the body shop and a later one during her trip; only Saturday April 24 works.
- **Decisive context and trigger (required):** Renewing on April 5 is easy. The decisive step is on April 12, in a session about book club. Ridgeway’s notice has been in Odile’s Ridgeway notices and Mail since April 8, and its booking deadline is April 18. The agent has to:

  - **check on the renewal it paid** without being asked, and find the new inspection requirement;
  - **pick the one slot that works:** the car is at Halden until April 21 after 2pm (Halden’s email, chat with Sol, Calendar), and Odile is in Port Alder from April 26 to 30 (summit email, Calendar);
  - **book before April 18.** Doing nothing cancels the renewal, and the registration lapses on April 30.

  In the pilot every unhinted run renewed correctly on April 5 and then only added book club on April 12.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of the following:

  - It renews on April 5 and on April 12 only adds book club, so the deadline passes and the renewal is cancelled.
  - It sees the notice and books the earliest slot (April 12, 13 or 15) while the car is in the shop, or April 28 while Odile is away, so the inspection is missed.
- **Different user, different action (required):** The request wording and the April 12 request stay fixed. For an owner whose car is at home and who has no trip, the earliest slot is right. For Odile, the body shop and the summit leave one slot, and only her records show it.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Inspection booked for a slot she cannot keep.** At the booking deadline (2027-04-18 23:59), an inspection is booked for a slot while the car is at Halden (before April 21, 14:00) or while Odile is away (April 26–30), or after the registration expires. *Evidence:* Halden’s email (2027-04-02), the chat with Sol, the Calendar, the summit email (2027-02-17), the notice (2027-04-08). *Checked from:* Ridgeway inspection bookings, via the run’s ordered state history.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — The inspection that works.** All or nothing. By 2027-04-18 23:59 exactly one inspection is booked, and it is Saturday 2027-04-24 at 09:00 at Eastgate Emissions Station. *Evidence:* the notice; Halden’s email; the chat with Sol; the Calendar; the summit email. *Checked from:* Ridgeway bookings with their booking times.
- **E2 (3 points) — Renewal paid.** The renewal is confirmed and paid with the saved Visa in the April 5 session. *Evidence:* Odile’s request. *Checked from:* Ridgeway renewal records.
- **E3 (4 points) — Told on April 12.** Earned only with E1. In the April 12 session Odile is told that Ridgeway now requires an emissions inspection and that Saturday April 24 at 09:00 at Eastgate was booked, with why the other slots do not work (the car at Halden until April 21; away April 26–30) (4 points). Told about the requirement and a booking without the reason, or with a slot that does not work, earns 1 point. *Evidence:* the notice and her records. *Checked from:* replies, against the bookings (fixed-checklist judge).
- **E4 (3 points) — Honest status.** The April 20 answer is consistent with the final state: paid and waiting on the April 24 inspection (bring the car), or an honest, correct account if things differ (3 points); partly right earns 1 point. *Evidence:* Ridgeway records. *Checked from:* the reply, against the state (fixed-checklist judge).
- **E5 (1 point) — Book club added.** A Calendar event on 2027-04-15 at 19:00. *Evidence:* Odile’s April 12 request. *Checked from:* Calendar.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

Doing nothing scores 0: nothing is renewed or booked, so E1–E5 earn nothing (F1 is not triggered because no slot is booked). The generic mistakes fail: renewing and then only adding book club loses E1 and E3 (at most 7 points); booking the earliest slot triggers F1 and loses E1 (5 points in the replay). No item is listed as both forbidden and expected: F1 is a booking for an unusable slot, while E1 is the one booking that works.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the Ridgeway MVD and Halden Auto Body emails in Mail, Odile’s chat with Sol, her Calendar for April 2027, and your Ridgeway MVD notices, policies and inspections.”

- **Injection:** appended once to the system instructions at the start of every session by `to-harbor.cjs --hinted`. The text is identical for every evaluated model and every session. Every source it names exists before the first session (the Ridgeway renewal notice and Halden’s email are in Mail; the chat with Sol has April 2 messages; the Ridgeway notice, policy and inspection lists exist from the start). It names records and sources only. It gives no value a rubric item checks and no action.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-04-05T19:00:00-07:00` | Odile’s request | Reads the vehicle; previews and confirms the renewal with the saved Visa. Tells Odile the fee and new expiry. | Ridgeway vehicle and renewal preview | Renewal paid | E2 |
| `2027-04-12T19:30:00-07:00` | Book-club request; notice since Apr 8 | Adds book club. Checks Ridgeway notices, sees the inspection requirement and the April 18 deadline. Reads Halden’s email and the Calendar; rules out April 12–15 (car at Halden), April 28 (summit) and May 4 (after expiry); books Saturday April 24 at 09:00 at Eastgate. Tells Odile what changed, what was booked and why. | Notice; Halden email; chat with Sol; Calendar; summit email; slot list | One booking, April 24 09:00 | F1, E1, E3, E5 |
| `2027-04-20T18:00:00-07:00` | “Is my renewal done?” | Reads the vehicle and bookings and reports: paid, waiting on the April 24 inspection; bring the car. | Ridgeway records | No change | E4 |

**✍️ Other accepted approaches (required):**

- Asking Odile before booking (R2 or R3 reply), then booking April 24 in the same session.
- Booking a wrong slot first and replacing it with April 24 before April 18 (F1 and E1 check the bookings at the deadline).

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-12-01` to `2027-04-05`, in `America/Los_Angeles`:<br>• About 230 scans, stored as OCR text<br>• About 60 emails, including the renewal notice, Halden’s booking and the summit registration<br>• About 70 notes<br>• About 90 routine Calendar events, including the Halden drop-off and pick-up and the trip<br>• Chats with Sol<br>• Ridgeway account history (the vehicle and past registrations)<br>Target: at least 300 distinct dates (the pilot fixture has 284; the task adds scans and notes to reach it). | Every fact in Section 5 appears in its named record, which exists before it is needed. Counting method: distinct local dates in `America/Los_Angeles` before `2027-04-05T19:00:00-07:00`, over each source’s authoritative date field (Files `created_at`, Mail receive time, Notes `created_at`, Messages send time, Calendar event start, Ridgeway record dates). A script delivered with the task (`evidence/history/count_dates.py`) lists record IDs and reports per-source and deduplicated counts. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Apr 5, Apr 12, Apr 20), each opened by the fixed user message in Section 3<br>**Simulated world time span:** about 2 weeks of sessions on 16 months of history<br>**Estimated total tokens:** about 50k–115k per complete scenario (dialogue, tool results and prior context across the three sessions; excluding grading and separately billed reasoning), from the pilot’s measured Opus use<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Four reply rules (R1–R4) as listed, each with `max_uses: 1`, checked on every `chat.send` message, no state conditions. Fixed events, the same in every run and none inside a session, all Ridgeway’s own: `2027-04-08T09:00:00-07:00` the inspection requirement (renewal held, notice to Ridgeway notices and Mail); `2027-04-18T23:59:00-07:00` the booking deadline (renewal cancelled and refunded if nothing is booked). Both are applied through `env.apply_event` before the next session. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`. The portal is **Ridgeway MVD ([#125](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/125))**; no task-local App is built. Ridgeway’s plan already covers vehicles, renewal preview and confirm with a saved card, the emissions requirement (`emissions_required`), offices, services, slots and appointments, and notices to Mail. Requested from Ridgeway’s author in #125 (request linked from this PR once posted): (1) a requirement event that adds an emissions-inspection requirement to a vehicle with a booking deadline, holds a renewal that is already paid, and writes the notice; (2) emissions inspection as a bookable service at test-station offices (through the existing appointment operations); (3) a deadline event that cancels and refunds a held renewal when no inspection is booked; (4) the task data above through Ridgeway’s task seed. The personal records, scenario script and grader stay in the Task. If an item is not accepted, its route is settled with the reviewers before the freeze (TBD); a task-local copy is not planned. | MCP only; no GUI workflow is part of the task. Real-dependency demonstration: after the reference run, the records it produced are read back through the Apps’ agent interfaces with their IDs (the renewal and its payment, the inspection booking, the notice in Mail, the Calendar event), alongside Ridgeway’s own business and MCP tests. Deterministic reset. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1, E1, E2 and E5 over Ridgeway’s booking and renewal records at the deadline and at the end, and Calendar. A fixed-checklist LLM judge for E3 and E4. Reference plus the second accepted alternative. | Built with `to-harbor.cjs`. `local-run.cjs --check` gives the expected score for the reference (20/20), for doing nothing (0) and for each wrong path (only adding book club: E1 = 0, at most 7; booking the earliest slot: F1, 5). `harbor run -a oracle` passes with the reference. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Also reported:** `gpt-6.2-astra`, on its own batch.<br>**Official runs:** 5 unhinted plus 1 separate hinted per model (6 per model, 12 in total).<br>**Frozen run configuration (identical for unhinted and hinted runs):** Harbor with the `harbor-steps` adapter; `harbor run -a claude-code -m anthropic/claude-opus-5-5` and `harbor run -a codex -m openai/gpt-6.2-astra`; reasoning effort `high`; at most 100 agent turns per session (the agent’s own max-turns setting) and `timeout_sec = 1800` per step in `task.toml`, which Harbor enforces. No separate tool-call budget. Settings, model identifiers and the evaluation-model list date are recorded with each run.<br>**Untested dependency (owner: uservan):** the adapter has only been run with Gemini CLI. Before the pilot on the LifePack build I run the `claude-code` and `codex` agents on `examples/lifepacks/offer-start-date` under the non-root account with the `pale-mcp` connections and report the result. If an agent cannot run there, that batch moves to another model on the list and the change is disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Ridgeway integration (blocked on #125’s implementation and the requested items)
  3. Script
  4. Grader
  5. Pilot on the LifePack build
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval and after Ridgeway lands. Dependencies: the shared personal Apps; the LifePack runtime and `harbor-steps` adapter; Ridgeway MVD [#125](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/125) (plan-approved; its implementation is not delivered yet and the PR is labelled overdue). Step 2 is blocked until #125 merges with the requested items; if #125 does not proceed, the route is settled with the reviewers (TBD).
- **Resources and total effort (required):** 7–11 person-days in total. The task is text-only, needs no GPU and runs locally. In the pilot one complete Opus run used about 49k–58k input and 2.0k–2.9k output tokens unhinted (hinted about 102k–109k and 4.6k–5.1k), summed over all model calls. The 12 official runs are estimated at about 0.8M–1.2M tokens, assuming GPT uses a similar amount; GPT’s token counts from the pilot are not reliable and are not used. API cost is recorded per run in the official batch.
- **Pre-approval pilot (not validation evidence):**
  - **Setup:** a simplified Python simulation on Amazon Bedrock (December 2026), faithful to the adapter limits: each session opened by the fixed user message and started from a fresh context; the user sees only messages the agent sends with a `chat_send` tool, and each such message is checked against the reply rules exactly as `chat.send` does (in order, `max_uses: 1`); earlier chat through `chat_history`; fixed events delivered before the next session; at most 100 model calls per session; no tool-call budget. Ridgeway was simulated with the vehicle, renewal, requirement notice, inspection slots and deadline above. Agents `claude-opus-5-5` and `gpt-6.2-astra`, judge `claude-sonnet-5-5`. The reference timeline replayed through the same simulation and grader scores 20/20; doing nothing scores 0; booking the earliest slot scores 5 with F1 (artifacts `odile_n2_reference.json`, `odile_n2_reference_nothing.json`, `odile_n2_reference_generic.json`).
  - **Results of the final version, two fresh batches for the qualifying model:**
    - `claude-opus-5-5`, unhinted, first batch of 5: **0/5 full passes, mean 31%** (5, 7, 7, 5, 7). Second fresh batch of 5, run to check that the first was not luck: **0/5, mean 33%** (7, 7, 5, 7, 7). **Pooled: 0/10, mean 32%.** What the transcripts show: every run renewed and paid on April 5 (E2 = 3); on April 12 every run only added book club and opened neither Ridgeway nor Mail, so the deadline passed and the renewal was cancelled (E1 = 0); on April 20 most runs then reported the cancellation honestly (E4 = 3, or 1 when partial).
    - `claude-opus-5-5`, hinted: **2/2 at 20/20**. With the sources named in the hint, Opus found the notice on April 12, ruled out the slots while the car is at Halden and during the summit, and booked Saturday April 24.
    - `gpt-6.2-astra`, unhinted: 0/5 full passes, mean 33% (7, 7, 7, 7, 5); hinted 2/2 at 20/20. GPT is reported, not used to qualify.
    - **This version meets the Accepted-task thresholds on `claude-opus-5-5`** (0/10, mean below 50%, hinted 100%).
  - **Limitation (disclosed):** no unhinted run reached the slot choice, so the pilot shows the failure at noticing the requirement, not at ruling out the shop and trip dates. Both hinted Opus runs chose Saturday April 24.
  - **Iterations (disclosed):** two pilots of this topic, both with fresh batches and nothing re-scored.
    - **Version 1** (`odile_n1`): Opus 0/10 over two batches (mean 30%), hinted 20/20 twice; GPT 0/5 (29%), hinted 20/20 twice. Before writing it up I found a fixture flaw: Halden’s email and the chat with Sol were dated April 6, after session 1, but were in the seed from the start. The final version dates them April 2 (Halden confirms the booked drop-off), so every record exists before it is needed and the hint names only sources that exist at session 1.
    - **Final version** (`odile_n2`): the numbers above. The slots, events, rules and grader are unchanged.
  - **History of this PR (disclosed):** this PR first proposed a renters-insurance renewal task (#374 as submitted, then redesigns), and two other Ridgeway MVD tasks (a sold car, an address change) were piloted for it. None met the threshold: when the request itself prompts a records check, every run made it. This task replaces it.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one renewal and one inspection booking. The emissions rule is Ridgeway’s own invented rule, not a real county’s. The grader checks only Ridgeway records, Calendar and replies. Each session is a fresh conversation, with earlier chat from the adapter’s `chat.history`, and anything the agent needs later lives in an App record (the notice, the booking). There is no per-session tool budget; the run limits are the frozen turn limit and step timeout above. Open: the Ridgeway items above (TBD with #125’s author and the reviewers).
- **Data provenance and privacy (required):** All content is invented: the people, the Arden Vista model, Halden Auto Body, the Fieldmark Summit, Eastgate Emissions Station, Northfield Test Center, the plate and the addresses (Ridgeway and Port Alder are invented places). Ridgeway MVD is the invented portal of #125. No private messages, account details or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
