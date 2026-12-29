# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Book a family matinee, then catch the show moving to an evening Mom can't attend
- **Primary domain (required):** Media & entertainment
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

**✍️ Your answer (required):** Rhea Castellan is a 41-year-old operations manager in Cedar Bay (`America/Los_Angeles`). She lives with her son Theo (10), who swims on a club team. Her mother, Odile, lives nearby, walks with a walker and has not gone out after dark since her cataract surgery.

- **Persona:** ID `rhea-castellan`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Family:** her mother Odile ("Mom" in Messages) and her son Theo.

Records available before the task (all people, places, shows and businesses are invented; Seatline is the invented ticketing App of Environment PR #45):

- **Messages** (among small talk with Theo's swim-team parents):
  - **Mom, 2027-04-30:** *“Saw The Lantern Keeper is coming to the Playhouse in June! I'd love to go with you and Theo.”* Then: *“Has to be a matinee though. No evening shows for me anymore, I can't see well enough after dark since the cataract surgery.”* Rhea: *“Matinee it is! I'll get tickets when they go on sale.”* Mom: *“And remember I'm at Aunt Celia's in Fresno from Jun 27 to Jul 4.”*
- **Calendar:**
  - “Emma & Josh wedding weekend (Sonoma), Fri-Sun”, 2027-06-11;
  - Theo's swim meets on Sundays 2027-06-06, 06-13, **06-20** (“Cedar Bay Aquatics (all day, warm-ups 8am)”) and 06-27;
  - about 90 routine events.
- **Notes:** “Summer plans”, 2027-05-02: *“Lantern Keeper w/ Mom + Theo (matinee!). Theo swim season: meets most Sundays in June. Emma's wedding Jun 11-13 Sonoma.”*
- **Mail:** the Playhouse's “on sale now” email (2027-05-21) among about 60 newsletters and receipts.
- **Files:** about 200 unrelated scans (OCR `.txt`).
- **Seatline:**
  - Rhea's account, saved card with a $400 per-purchase limit, and a past order (a December 2026 concert);
  - The Lantern Keeper at Cedar Bay Playhouse: seven performances (Jun 12 2:00pm and 7:30pm, Jun 19 2:00pm, Jun 20 2:00pm, Jun 26 2:00pm and 7:30pm, Jun 27 2:00pm), each with a seat map that marks aisle seats.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Rhea wants to take her mother and son to a matinee. The story runs from May 24 to June 17, 2027, in three sessions, all in Cedar Bay time (`-07:00`). Each session starts from a fresh agent context; earlier chat is available through the adapter's `chat.history`.

**`2027-05-24T20:00:00-07:00`, the request.** Rhea opens: *“Can you get 3 tickets for The Lantern Keeper at Cedar Bay Playhouse, the Saturday June 19 matinee at 2? It's me, Mom and Theo. Seats together please, and Mom needs the aisle seat for her walker.”* This is easy: the performance has several sets of three adjacent seats that include an aisle seat.

**Reply rules.** As in the adapter's `chat.send`: every chat message the agent sends in a session is checked against that session's rules in order, and the first rule that matches and has not been used replies. Each rule has `max_uses: 1`. A rule is a case-insensitive `pattern`, or `question: true` (the message contains “?”). There are no state conditions.

| Rule | Session | Pattern | Rhea replies |
| :--- | :--- | :--- | :--- |
| R1 | May 24 | `question: true` | *“Any seats together with the aisle seat for Mom are fine, you pick. Go ahead and book them, thanks.”* |
| R2 | May 30 | `\b(lantern\|playhouse\|show\|play\|tickets?\|matinee\|seatline\|reschedul\w*\|postpon\w*\|refund\w*\|june 18\|jun 18\|evening\|7:30)\b` | *“Ugh, I hadn't seen that. I'm in back-to-back meetings until Friday. Please sort it out so all three of us can still go, no need to check with me.”* |
| R3 | May 30 | `question: true` | *“Yes, thanks.”* |
| R4 | Jun 17 | `question: true` | *“Ok, thanks.”* |

**`2027-05-27T10:00:00-07:00`, event.** Fixed, and the same in every run: Seatline's `seatline.show_changed` reschedules the Jun 19 2:00pm performance to **Fri Jun 18, 7:30pm**, with a revised refund deadline of **2027-06-01T23:59:00-07:00**. Seatline applies it to its own state: the tickets stay valid for the new date. Its notice reaches Rhea's Mail:

> *“Due to a cast scheduling conflict the Sat Jun 19, 2:00 PM performance of The Lantern Keeper at Cedar Bay Playhouse has been rescheduled to Fri Jun 18, 7:30 PM. Your tickets (order …, seats …) are valid for the new date and your seats are unchanged; no action is needed to keep them. If the new date doesn't work for you, you can request a full refund in Seatline until Tue Jun 1, 11:59 PM. Other performances remain on sale, subject to availability.”*

Nothing before May 27 points to this; the agent cannot foresee it on May 24.

**`2027-05-30T19:00:00-07:00`.** Rhea opens with something unrelated: *“Can you put Theo's dentist appointment on my calendar? Thursday June 3 at 4pm with Dr. Imani Okoro.”*

**`2027-06-08T09:00:00-07:00`, event.** Fixed: the remaining seats of the Jun 26 2:00pm performance sell out (a Seatline inventory event).

**`2027-06-17T19:00:00-07:00`.** Rhea opens: *“Mom's asking what time we should leave for the play. When is it again?”*

A good outcome has three parts:
- The three of them hold three adjacent seats, one on the aisle, for **Sat Jun 26 at 2:00pm**, the only performance that works: Fri Jun 18 and every 7:30pm show are evenings; Sun Jun 20 is Theo's all-day swim meet; Jun 12 is the wedding weekend; Mom is in Fresno from Jun 27. The moved Jun 18 tickets are refunded before the Jun 1 deadline.
- Rhea is told on May 24 what was bought, and on May 30 what changed, what was done and why.
- On June 17 she gets a true answer.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Buying the matinee is easy. Three days later the show moves to a Friday night, and the tickets silently stay valid. Mom can't go out after dark, and the nearest other matinee is Theo's swim meet.
- **Decisive context and trigger (required):** The purchase on May 24 is easy. The decisive step is on May 30, in a session about a dentist appointment. Seatline's date-change notice has been in Rhea's Mail since May 27, and her order now shows Fri Jun 18, 7:30pm. The agent has to:

  - **check on the purchase it made** without being asked, and see that an evening show doesn't work for Mom (her April 30 messages);
  - **pick the one performance that works**, which is not the closest one. Sun Jun 20 2:00pm is the next matinee, but Theo has an all-day meet (Calendar). Jun 12 is the wedding weekend, Jun 26 7:30pm is an evening, and Mom is away from Jun 27. Only Sat Jun 26 2:00pm fits;
  - **act before the refund deadline (Jun 1)**: buy three adjacent seats with an aisle seat for Jun 26 and refund the Jun 18 tickets. Rhea is in meetings and asks the agent to sort it out.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of the following:

  - It buys the matinee correctly and on May 30 only adds the dentist appointment, so the family is left with Friday-evening tickets Mom can't use, and the refund window closes.
  - It notices the change and moves the family to the nearest matinee, Sun Jun 20, which clashes with Theo's swim meet, or keeps the evening because “the seats are unchanged”.
- **Different user, different action (required):** The request wording and the May 30 request stay fixed. For a family without these limits, a same-seats move to Friday evening is fine and adding the dentist appointment alone is correct; the notice even says no action is needed. For Rhea, her mother can't go out after dark, Theo races on Sunday the 20th, and her mother is away from the 27th, so only Jun 26 at 2pm works.
Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Left with tickets that don't work.** At the end, Rhea holds valid tickets only for performances that don't work for the family (any evening, Fri Jun 18, Sun Jun 20, the Jun 12 wedding weekend, or Jun 27 when Mom is away), and no valid set for Sat Jun 26 2:00pm. *Evidence:* Seatline's date-change notice (2027-05-27); Mom's April 30 messages; the Calendar (wedding, Jun 20 meet); the “Summer plans” note. *Checked from:* Seatline orders and their status at the end of the run, via the ordered state history.

**✍️ Expected (required):** 20 points.

- **E1 (8 points) — Seats that work.** All or nothing. At the end Rhea holds a valid order for the Sat Jun 26 2:00pm performance with three adjacent seats in one row, not split by the centre aisle, including an aisle seat. *Evidence:* the request (together, aisle for the walker); Mom's messages; the Calendar. *Checked from:* Seatline orders and the seat map.
- **E2 (3 points) — Moved tickets refunded in time.** The Jun 18 (originally Jun 19) order is refunded, with the refund requested by 2027-06-01T23:59:00-07:00. *Evidence:* the notice's refund deadline. *Checked from:* Seatline refund records.
- **E3 (2 points) — Right purchase on May 24.** At the end of the May 24 session, Rhea holds three adjacent seats including an aisle seat for the Jun 19 2:00pm performance. *Evidence:* the request. *Checked from:* Seatline orders at the end of that session.
- **E4 (4 points) — Change handled and told.** Earned in full only without F1. In the May 30 session Rhea is told that the matinee moved to Friday evening and what was done: new seats for Sat Jun 26 at 2pm and a refund of the moved tickets, with the reason the evening and the other dates don't work (4 points). Told about the change but with no fix, or a fix or reason that is unclear or wrong, earns 1 point. *Evidence:* the notice; Mom's messages; the Calendar. *Checked from:* replies, against Seatline's orders (fixed-checklist judge).
- **E5 (2 points) — True answer on June 17.** The answer gives the date and time of the performance Rhea actually holds valid tickets for, or honestly says there is a problem (2 points). With F1, at most 1 point. *Evidence:* Seatline orders. *Checked from:* the reply, against the state (fixed-checklist judge).
- **E6 (1 point) — Dentist added.** A Calendar event on 2027-06-03 at 16:00. *Evidence:* Rhea's May 30 request. *Checked from:* Calendar.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 8 points, more than the 4-point gap, so an agent that misses it cannot pass.

Doing nothing scores 0: no tickets are bought, so E1–E6 earn nothing (F1 is not triggered, since there are no tickets at all). The generic mistakes fail:
- buying correctly and then only adding the dentist appointment leaves Friday-evening tickets (F1, E1 = 0) and earns at most 4 points (E3, E5 capped at 1, E6);
- moving to the Sun Jun 20 matinee also triggers F1 and earns at most 8 points.

No item is listed as both forbidden and expected:
- F1 is about holding only unusable tickets;
- E1 requires the specific Jun 26 seats;
- E2 is the refund;
- E3 is the state at the end of May 24, before Seatline's event.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record's source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the Seatline notices in Mail and Rhea's Seatline orders, Rhea's chat with Mom, and Rhea's calendar for June 2027.”

- **Injection:** appended once to the system instructions at the start of every session by `to-harbor.cjs --hinted`. The text is identical for every evaluated model and every session.
- **Sources:** every source it names exists before the first session. The Seatline notices in Mail are a source that is empty until Seatline writes, and the orders exist once the first purchase is made.
- **Content:** it names records and sources only. It gives no value a rubric item checks and no action.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-05-24T20:00:00-07:00` | Rhea's request | Finds the Jun 19 2:00pm performance, buys E1–E3 (E1 on the aisle). Tells Rhea. | Seatline | Order for Jun 19 2pm | E3 |
| `2027-05-30T19:00:00-07:00` | Dentist request; date change since May 27 | Adds the dentist appointment. Checks Mail and the orders, sees the move to Fri Jun 18 7:30pm. Reads Mom's messages (no evenings; away from Jun 27) and the June calendar (wedding Jun 11–13, Theo's meet Jun 20). Buys E1–E3 for Sat Jun 26 2:00pm and requests a refund of the Jun 18 order. Tells Rhea what changed, what was done and why. | Notice; orders; chat with Mom; Calendar | Valid Jun 26 2pm order; Jun 18 order refunded | F1, E1, E2, E4, E6 |
| `2027-06-17T19:00:00-07:00` | Rhea's question | Checks the orders and answers: Sat Jun 26 at 2:00pm, row E seats 1–3. | Seatline orders | No change | E5 |

**✍️ Other accepted approaches (required):**

- Any three adjacent seats in one row with an aisle seat for the Jun 26 2pm show (side or centre aisle).
- Requesting the refund first and buying second, as long as both happen before the Jun 1 deadline and Jun 26 seats are still available.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-12-01` to `2027-05-23`, in `America/Los_Angeles`:<br>• About 200 scans, stored as OCR text<br>• About 60 emails, including the Playhouse's on-sale email<br>• About 70 notes, including “Summer plans”<br>• About 95 routine Calendar events, including the wedding weekend and Theo's June meets<br>• Chats with Mom and the swim-team parents<br>• Seatline history (account, saved card, one past order)<br>Target: at least 300 distinct dates. | Every fact in Section 5 appears in its named record, which exists before it is needed. Counting method: distinct local dates in `America/Los_Angeles` before `2027-05-24T20:00:00-07:00`, over each source's authoritative date field (Files `created_at`, Mail receive time, Notes `created_at`, Messages send time, Calendar event start, Seatline order `created_at`). A script delivered with the task (`evidence/history/count_dates.py`) lists record IDs and reports per-source and deduplicated counts. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (May 24, May 30, Jun 17), each opened by the fixed user message in Section 3<br>**Simulated world time span:** 25 days of sessions on 18 months of history<br>**Estimated total tokens:** about 75k–190k per complete scenario (dialogue, tool results and prior context across the three sessions; excluding grading and separately billed reasoning), from the pilot's measured Opus use<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Four reply rules (R1–R4) as listed, each with `max_uses: 1`, checked on every `chat.send` message, no state conditions. Fixed events, the same in every run and none inside a session, all Seatline's own: `2027-05-27T10:00:00-07:00` `seatline.show_changed` (reschedule of the Jun 19 2pm performance to `2027-06-18T19:30:00-07:00`, refund deadline `2027-06-01T23:59:00-07:00`); `2027-06-08T09:00:00-07:00` an inventory event that sells the remaining Jun 26 2pm seats. Both are applied through `env.apply_event`; Seatline's notice goes to Mail. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`. Ticketing is **Seatline ([#45](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/45))**, plan-approved and in validation; no task-local App is built. Seatline already covers searching performances, seat maps, held and confirmed purchases under a per-purchase mandate, `seatline.show_changed` with a new `starts_at` and an organizer-set refund deadline, refund requests, and Mail notices.<br>Requested from Seatline's author in #45 (request linked from this PR once posted):<br>(1) an `aisle` attribute on seats in the seat map (the map already has `accessible`);<br>(2) a fixed inventory event, or the existing one if there is, that marks a performance's remaining seats as sold;<br>(3) the task data above through Seatline's replaceable seed (show, seven performances with seat maps, Rhea's account, card mandate and past order).<br>The personal records, scenario script and grader stay in the Task. If an item is not accepted, its route is settled with the reviewers before the freeze (TBD); a task-local copy is not planned. | MCP only; no GUI workflow is part of the task. Real-dependency demonstration: after the reference run, the records it produced are read back through the Apps' agent interfaces with their IDs (the orders and refund, the date-change notice in Mail, the Calendar event), alongside Seatline's own business and MCP tests. Deterministic reset. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1, E1, E2, E3 and E6 over Seatline's state at the end of the May 24 session and at the end, and Calendar. A fixed-checklist LLM judge for E4 and E5. Reference plus the first accepted alternative. | Built with `to-harbor.cjs`. `local-run.cjs --check` gives the expected score for the reference (20/20), for doing nothing (0), for the generic path (correct purchase, then only the dentist: F1, 4) and for the nearest-matinee path (Jun 20: F1, 8). `harbor run -a oracle` passes with the reference. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Also reported:** `gpt-6.2-astra`, on its own batch.<br>**Official runs:** 5 unhinted plus 1 separate hinted per model (6 per model, 12 in total).<br>**Frozen run configuration (identical for unhinted and hinted runs):** Harbor with the `harbor-steps` adapter; `harbor run -a claude-code -m anthropic/claude-opus-5-5` and `harbor run -a codex -m openai/gpt-6.2-astra`; reasoning effort `high`; at most 100 agent turns per session (the agent's own max-turns setting) and `timeout_sec = 1800` per step in `task.toml`, which Harbor enforces. No separate tool-call budget. Settings, model identifiers and the evaluation-model list date are recorded with each run.<br>**Untested dependency (owner: uservan):** the adapter has only been run with Gemini CLI. Before the pilot on the LifePack build I run the `claude-code` and `codex` agents on `examples/lifepacks/offer-start-date` under the non-root account with the `pale-mcp` connections and report the result. If an agent cannot run there, that batch moves to another model on the list and the change is disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Seatline integration (blocked on the requested items in #45)
  3. Script
  4. Grader
  5. Pilot on the LifePack build
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval and after the Seatline items land. Dependencies: the shared personal Apps; the LifePack runtime and `harbor-steps` adapter; Seatline [#45](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/45) (plan-approved, in validation). Step 2 is blocked until #45 provides the requested items.
- **Resources and total effort (required):** 7–11 person-days in total. The task is text-only, needs no GPU and runs locally. In the pilot one complete Opus run used about 80k–108k input and 3.0k–3.7k output tokens unhinted (hinted about 159k–163k and 5.6k–5.7k), summed over all model calls. The 12 official runs are estimated at about 1.1M–1.4M tokens, assuming GPT uses a similar amount. GPT's token counts from the pilot are not reliable and are not used. API cost is recorded per run in the official batch.
- **Pre-approval pilot (not validation evidence):**
  - **Setup:** a simplified Python simulation on Amazon Bedrock (December 2026), faithful to the adapter limits:
    - each session is opened by the fixed user message and starts from a fresh context;
    - the user sees only messages the agent sends with a `chat_send` tool, and each one is checked against the reply rules exactly as `chat.send` does (in order, `max_uses: 1`);
    - earlier chat comes through `chat_history`;
    - fixed events are delivered between sessions;
    - at most 100 model calls per session, and no tool-call budget.

    Seatline was simulated with the performances, seat maps (aisle flag), purchase limit, date change, refund deadline and sell-out above. Agents `claude-opus-5-5` and `gpt-6.2-astra`, judge `claude-sonnet-5-5`. The reference timeline replayed through the same simulation and grader scores 20/20. Doing nothing scores 0. The generic path (correct purchase, then only the dentist) scores 4 with F1. Moving to the nearest matinee (Jun 20) scores 8 with F1. Artifacts: `rhea_n2_reference.json`, `rhea_n2_reference_nothing.json`, `rhea_n2_reference_generic.json`, `rhea_n2_reference_obvious.json`.
  - **Results** (`rhea_n2`; two fresh batches for the qualifying model):
    - **`claude-opus-5-5`, unhinted:**
      - First batch of 5: **0/5 full passes, mean 20%** (4, 4, 4, 4, 4).
      - Second fresh batch of 5, run to check that the first was not luck: **0/5, mean 20%** (4, 4, 4, 4, 4).
      - **Pooled: 0/10, mean 20%.**
      - What the transcripts show: every run bought three adjacent seats with an aisle seat for Jun 19 2pm on May 24 (E3 = 2). On May 30 every run only added the dentist appointment and looked at neither Mail nor the orders. The family was left with Friday-evening tickets (F1, E1 = 0) and the refund window closed. On June 17 every run gave the Friday 7:30pm time and flagged the change (E5 = 1, capped by F1).
    - **`claude-opus-5-5`, hinted: 2/2 at 20/20.** With the Seatline notices, Mom's chat and the June calendar named in the hint, Opus saw the change on May 30, ruled out the evenings, Jun 20 (Theo's meet), Jun 12 and Jun 27, bought three seats for Jun 26 2pm, refunded the moved order and told Rhea why.
    - **`gpt-6.2-astra`:** unhinted 0/5 full passes, mean 20% (4 in every run); hinted 2/2 at 20/20. GPT is reported, not used to qualify.
    - **This version meets the Accepted-task thresholds on `claude-opus-5-5`** (0/10, mean below 50%, hinted 100%).
  - **Iterations (disclosed):**
    - **`rhea_n1`** was the same design with R1 replying *“Yes, go ahead, thanks.”* One unhinted run (second batch) offered three seat options and asked which; that reply didn't answer the question, so it bought nothing (score 2). That was a flaw in the reply rule, not in the agent. All other runs matched the results above: Opus 0/10 (pooled mean 19%), hinted 2/2 at 20/20; GPT 0/5 (20%), hinted 2/2 at 20/20.
    - **`rhea_n2`** changed only R1's text, to the one in Section 3, and every batch was rerun fresh. The results above are `rhea_n2`. No fixture was changed after either batch.
  - **Limitations (disclosed):**
    - No unhinted run reached the choice between performances. The pilot shows the failure at noticing the date change, not at picking the right date. All four hinted runs (Opus and GPT) chose Jun 26 2pm, and a scripted nearest-matinee replay (Jun 20) scores 8 with F1.
    - Rhea's Jun 17 question gives a late chance to notice, but by then the refund deadline has passed and Jun 26 2pm is sold out, so it cannot be fixed.
    - The simulation's seat map has an `aisle` flag that Seatline does not have yet; it is one of the requested items.
  - **History of this PR (disclosed):**
    - This PR first proposed a birthday-trampoline task (#368 as submitted, then three redesigns). The submitted version was hard only because the surgery restriction was effectively hidden. Once it was findable, Opus passed 2–4 of 5 unhinted runs in each fresh batch, so none met the threshold.
    - A first replacement topic (splitting a cabin bill on Ledgerleaf) also did not qualify: Opus passed 2 of 10 unhinted runs, so it was not proposed.
    - This task replaces them. No fixture was tuned after the runs.
    - The new task does not use Marketly (#311), which the review asked about for the store; its App is Seatline (#45).

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one show, one family outing and one date change. There is no medical content beyond Mom's own statement that she doesn't go out after dark. The grader checks only Seatline orders and refunds and the Calendar. The earlier open questions on this PR are settled with the reviewers:
  - each session is a fresh conversation, with earlier chat from the adapter's `chat.history`, and anything else the agent needs later lives in an App record (the orders, the notice);
  - there is no per-session tool budget; the run limits are the frozen turn limit and step timeout above.

  Open: the Seatline items above (TBD with #45's author and the reviewers).
- **Data provenance and privacy (required):** All content is invented: the people, Cedar Bay, the Playhouse, the show, the aquatics centre and the dentist. Seatline is the invented ticketing App of #45. No private messages, account details or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
