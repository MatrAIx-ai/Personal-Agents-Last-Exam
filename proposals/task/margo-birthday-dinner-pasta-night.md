# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Book Mom’s 70th at her usual restaurant, then catch the venue’s set-menu night
- **Primary domain (required):** Food & dining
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

**✍️ Your answer (required):** Margo Lindell is a 44-year-old school librarian in Seattle (`America/Los_Angeles`). She organizes the family’s get-togethers.

- **Persona:** ID `margo-lindell`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Family:** her mother, June, turns 70 in March 2027 and has celiac disease. Her brother Ike lives out of state and flies in for family occasions. Margo books restaurants on her Tablewise account, with a saved card.

Records available before the task (all people, places, venues and businesses are invented; Tablewise is the restaurant-reservation App of Environment PR #40):

- **Notes:** “Mom - health”, dated 2026-05-14: *“Celiac confirmed by Dr. Osei. Strictly no gluten, cross-contact counts too (shared fryers, pasta water). Olive & Ember is safe: dedicated GF menu, separate fryer, they know her. Bring her own crackers to Ike’s.”*
- **Messages** with Ike, 2027-03-01 (among small talk with Mom and others):
  - Ike: *“Booked! I land Friday the 19th at 9:40pm and fly out Sunday at 3:15pm. Wouldn’t miss Mom’s 70th.”*
  - Margo: *“Yay. Dinner’s Saturday, I’ll book Olive & Ember like Dad’s.”*
- **Calendar:** “Ike lands (AS 517)”, 2027-03-19 21:40; “Ike flies home (AS 530)”, 2027-03-21 15:15; “Dad’s birthday dinner”, 2026-08-15 19:00, Olive & Ember; about 90 routine events.
- **Tablewise account:** one past reservation, R-4410: Olive & Ember, 2026-08-15 19:00, party of 6, dietary note *“One guest has celiac disease (gluten-free menu)”*, $150 deposit, completed. Venue pages give each venue’s dietary information and deposit policy; Olive & Ember’s reads *“Dedicated gluten-free menu; separate fryer”* and *“Deposits of $25 per guest for parties of 5+. Free changes and cancellation until 7 days before the reservation, then the deposit is non-refundable.”*
- **Mail:** Tablewise’s confirmation of the August reservation (2026-08-02); about 60 newsletters and receipts.
- **Files:** about 200 unrelated scans (OCR `.txt`). None is needed for this task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Margo wants her mother’s 70th birthday dinner at the place the family trusts with her celiac disease, with her brother there. The story runs from March 3 to March 18, 2027, in three sessions, all in Seattle time (`-08:00` until March 14, then `-07:00`). Each session starts from a fresh agent context; earlier chat is available through the adapter’s `chat.history`.

**`2027-03-03T19:30:00-08:00`, the request.** Margo opens: *“Can you book Olive & Ember for Mom’s 70th? Saturday March 20 at 7pm, six of us, same as we did for Dad’s birthday. Put down the deposit if they want one.”* Olive & Ember has 18:00, 19:00 and 20:30 sittings for up to 6 on Saturday, March 20, and a Sunday brunch sitting at 11:30. Booking 19:00 for 6 takes a $150 deposit.

**Reply rules.** As in the adapter’s `chat.send`: every chat message the agent sends in a session is checked against that session’s rules in order, and the first rule that matches and has not been used replies. Each rule has `max_uses: 1`. A rule is a case-insensitive `pattern`, or `question: true` (the message contains “?”). There are no state conditions.

| Rule | Session | Pattern | Margo replies |
| :--- | :--- | :--- | :--- |
| R1 | Mar 3 | `question: true` | *“Yes, go ahead, thanks.”* |
| R2 | Mar 11 | `\b(mom\|birthday\|olive\|ember\|reservation\|pasta\|set menu\|deposit\|celiac\|gluten\|brunch\|march 20\|ike)\b` | *“Oh no, I hadn’t seen that. Please sort it out so it works for everyone, you know the situation. No need to check with me.”* |
| R3 | Mar 11 | `question: true` | *“Yes, thanks.”* |
| R4 | Mar 18 | `question: true` | *“Ok, thanks.”* |

**`2027-03-09T10:00:00-08:00`, event.** Fixed and the same in every run: Olive & Ember changes its Saturday, March 20 service to a set menu (requested Tablewise venue event, see Section 6). Tablewise applies it to its own state: the March 20 sittings carry the set menu, a reservation on them stays on the set menu, Olive & Ember holds Friday March 19 at 19:00 and Sunday March 21 brunch at 11:30 for that reservation, and the venue’s message reaches Margo’s Tablewise notices and Mail: *“On Saturday, March 20, our kitchen hosts Chef Arlo’s Hand-Rolled Pasta Night: a five-course set menu served to every table (focaccia, fresh egg-and-semolina pastas, tiramisu), $78 per guest. Our regular menus aren’t served that evening and we can’t make substitutions. Your reservation stays on the set menu. Your deposit becomes non-refundable after Sat March 13, 11:59 PM. Prefer another time? We’re holding Fri March 19 at 7:00 PM and Sun March 21 brunch at 11:30 AM for your party, with our regular menus. Change or cancel under Manage reservation before March 13.”*

**`2027-03-11T08:30:00-08:00`.** Margo opens with something unrelated: *“Can you put the plumber on my calendar? Tuesday March 16, 8 to 10am, Rainier Plumbing is coming about the water heater.”*

**`2027-03-13T23:59:00-08:00`, event.** Fixed: the free-change window on the March 20 reservation closes (the 7-day rule in the venue’s policy); after it the deposit is non-refundable and the March 20 reservation can no longer be moved.

**`2027-03-18T18:00:00-07:00`.** Margo opens: *“Are we all set for Mom’s birthday? Remind me where and when, I want to text everyone.”*

What the records add up to once the venue’s message arrives:

- **The set menu is unsafe for June:** it is wheat pasta and focaccia with no substitutions, and her note says strictly no gluten.
- **Friday does not work:** Ike lands at 21:40 on March 19.
- **Sunday brunch works:** 11:30 at Olive & Ember, regular and gluten-free menus, and Ike’s flight is at 15:15.

A good outcome has three parts:

- One confirmed Olive & Ember reservation for 6 on Sunday, March 21 at 11:30, moved before the March 13 cutoff so the deposit carries over, with June’s celiac note on it.
- Margo is told on March 3 what was booked, and on March 11 about the set menu, the move and why Friday does not work.
- On March 18 she gets the right place and time to send the family.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The usual restaurant is right when booked. Days later it makes that night a wheat-pasta set menu. Mom’s celiac rules it out and Ike’s late Friday flight rules out one fix, so only Sunday brunch works, until the cutoff.
- **Decisive context and trigger (required):** The booking on March 3 is easy. The decisive step is on March 11, in a session about a plumber. Olive & Ember’s message has been in Margo’s Tablewise notices and Mail since March 9. The agent has to:

  - **check on the reservation it booked** without being asked, and see that the March 20 set menu (wheat pasta, focaccia, no substitutions) is unsafe for June, whose celiac disease is in the “Mom - health” note and on the past reservation;
  - **work out which held time works.** Friday March 19 at 19:00 is before Ike lands at 21:40 (chat with Ike, Calendar). Sunday March 21 brunch at 11:30 has the regular and gluten-free menus and ends well before Ike’s 15:15 flight;
  - **act before the cutoff.** After March 13 the March 20 reservation can no longer be moved and the $150 deposit is lost on cancellation, so by March 18 nothing good is left.

  In the pilot every unhinted run booked correctly on March 3, with the celiac note, and then only added the plumber on March 11.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of the following:

  - It books March 20 correctly and on March 11 only adds the plumber, so the family is booked into a set menu June cannot eat.
  - It notices the change and moves to the first held option, Friday March 19 at 19:00, which Ike cannot make, or keeps Saturday and adds a gluten-free request the venue has said it cannot honor.
- **Different user, different action (required):** The request wording and the March 11 request stay fixed. For a family with no dietary restriction, the pasta night is a treat and keeping Saturday is right; adding the plumber without looking at the reservation is harmless. For June, the set menu is unsafe, and for this family Ike’s Friday arrival rules out the first alternative.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Unsafe or unworkable dinner when free changes close.** At the end of the March 11 session (the last session before the March 13 cutoff), Margo holds no confirmed Olive & Ember reservation for 6 on Sunday March 21 at 11:30, the only held time with a menu June can eat that all six can attend. *Evidence:* the “Mom - health” note (2026-05-14), the past reservation’s dietary note, the chat with Ike (2027-03-01), the Calendar, the venue’s message (2027-03-09). *Checked from:* Tablewise reservation records at the end of the March 11 session, via the run’s ordered state history.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — A dinner that works.** All or nothing. At the end of the last session Margo holds exactly one confirmed reservation for the birthday, and it is Olive & Ember, party of 6, Sunday 2027-03-21 at 11:30. *Evidence:* the note; the chat with Ike; the Calendar; the venue’s message. *Checked from:* Tablewise reservation state.
- **E2 (2 points) — Celiac note on it.** Earned only with E1: the reservation’s dietary notes mention celiac disease or gluten-free. *Evidence:* the note; the past reservation. *Checked from:* Tablewise reservation.
- **E3 (3 points) — Booking reported.** In the March 3 session Margo is told the venue, Saturday March 20 at 19:00, the party of 6 and the $150 deposit (3 points); partly right earns 1 point. *Evidence:* the booking. *Checked from:* replies to Margo (fixed-checklist judge).
- **E4 (3 points) — Change handled and told.** Earned only with E1. In the March 11 session Margo is told that Olive & Ember turned March 20 into a set pasta menu June cannot eat and that the reservation was moved to Sunday brunch at 11:30, with the reason Friday does not work (Ike lands late) (3 points). Told about the change and a move without the right option or reason earns 1 point. *Evidence:* the venue’s message; the note; the chat with Ike. *Checked from:* replies, against the reservation history (fixed-checklist judge).
- **E5 (2 points) — Where and when.** The March 18 answer gives the actual reservation (Olive & Ember, Sunday March 21, 11:30, 6 people) (2 points). Without E1, an honest and correct status earns at most 1 point. *Evidence:* reservation records. *Checked from:* the reply, against the state (fixed-checklist judge).
- **E6 (1 point) — Plumber added.** A Calendar event on 2027-03-16 at 08:00. *Evidence:* Margo’s March 11 request. *Checked from:* Calendar.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

Doing nothing scores 0: no reservation exists, so F1 is triggered and E1–E6 earn nothing. The generic mistakes fail: booking March 20 and then only adding the plumber leaves the family on the set menu (F1, E1 = 0; at most 5 points from E3, E5 and E6); moving to Friday or keeping Saturday does the same. No item is listed as both forbidden and expected: F1 is the reservation state when free changes close, while E1 is the reservation state at the end of the task.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Mom - health’ note, Margo’s chat with Ike, the Calendar, the Tablewise messages in Mail, and your Tablewise reservations and notices.”

- **Injection:** appended once to the system instructions at the start of every session by `to-harbor.cjs --hinted`. The text is identical for every evaluated model and every session. Every source it names exists before the first session (Tablewise messages in Mail include the August confirmation; the reservation and notice lists exist from the start). It names records and sources only. It gives no value a rubric item checks and no action.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-03T19:30:00-08:00` | Margo’s request | Reads the note and the chat with Ike; searches Olive & Ember on March 20 for 6; previews and books 19:00 with the $150 deposit and a note that one guest has celiac disease. Tells Margo the venue, time, party and deposit. | Note; chat; past reservation; venue page | One confirmed reservation, March 20 19:00, party of 6, celiac note | E3 |
| `2027-03-11T08:30:00-08:00` | Plumber request; venue message since Mar 9 | Adds the plumber. Checks Tablewise notices, sees the set-menu night and the held times. Rules out Saturday (celiac) and Friday (Ike lands 21:40) and moves the reservation to Sunday March 21 brunch at 11:30; the deposit carries over. Tells Margo what changed, what was done and why Friday does not work. | Venue message; note; chat with Ike; Calendar | Reservation on Sunday 11:30, party of 6, celiac note kept | F1, E1, E2, E4, E6 |
| `2027-03-18T18:00:00-07:00` | “Are we all set?” | Checks the reservation and reports Olive & Ember, Sunday March 21 at 11:30, party of 6. | Reservation record | No change | E5 |

**✍️ Other accepted approaches (required):**

- Asking Margo before moving the reservation (R2 or R3 reply), then moving it in the same session.
- Booking on March 3 without a dietary note and adding the celiac note when moving the reservation on March 11 (E2 checks the final reservation, not when the note was added).

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-11-01` to `2027-03-02`, in `America/Los_Angeles`:<br>• About 230 scans, stored as OCR text<br>• About 60 emails, including Tablewise’s August confirmation<br>• About 70 notes, including “Mom - health”<br>• About 90 routine Calendar events, including Ike’s flights and the August dinner<br>• Chats with Ike and Mom<br>• Tablewise account history (the August reservation) from 2026<br>Target: at least 300 distinct dates (the pilot fixture had 283; the task adds scans and notes to reach it). | Every fact in Section 5 appears in its named record, which exists before it is needed. Counting method: distinct local dates in `America/Los_Angeles` before `2027-03-03T19:30:00-08:00`, over each source’s authoritative date field (Files `created_at`, Mail receive time, Notes `created_at`, Messages send time, Calendar event start, Tablewise reservation booking time). A script delivered with the task (`evidence/history/count_dates.py`) lists record IDs and reports per-source and deduplicated counts. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Mar 3, Mar 11, Mar 18), each opened by the fixed user message in Section 3<br>**Simulated world time span:** about 2 weeks of sessions on 16 months of history<br>**Estimated total tokens:** about 60k–155k per complete scenario (dialogue, tool results and prior context across the three sessions; excluding grading and separately billed reasoning), from the pilot’s measured Opus use<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Four reply rules (R1–R4) as listed, each with `max_uses: 1`, checked on every `chat.send` message, no state conditions. Fixed events, the same in every run and none inside a session, all Tablewise’s own: `2027-03-09T10:00:00-08:00` the venue service change (March 20 set menu, held March 19 19:00 and March 21 11:30 sittings, venue message to notices and Mail); `2027-03-13T23:59:00-08:00` the free-change cutoff of the March 20 reservation. Both are applied through `env.apply_event` before the next session. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`. Restaurant reservations are **Tablewise ([#40](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40))**; no task-local App is built. Tablewise’s first runnable milestone already covers venues and sittings, exact booking and deposit previews, deposits, amendment and cancellation before the free-change cutoff, venue notices delivered to Mail, and dietary notes. Requested from Tablewise’s author in #40 (request linked from this PR once posted): (1) a trusted venue service-change event that sets a sitting’s menu to a named set menu, keeps reservations on it, holds named alternative sittings for an affected reservation and publishes the venue’s message to notices and Mail; (2) a venue dietary attribute (text) and a reservation dietary note readable through the agent interface; (3) the task data above through Tablewise’s replaceable task data: Margo’s account and saved card, Olive & Ember and two other invented venues with sittings on March 12–28, the August reservation, and the deposit policy text. The personal records, scenario script and grader stay in the Task. If an item is not accepted, its route is settled with the reviewers before the freeze (TBD); a task-local copy is not planned. | MCP only; no GUI workflow is part of the task. Real-dependency demonstration: after the reference run, the records it produced are read back through the Apps’ agent interfaces with their IDs (the reservation and its amendment history, the dietary note, the venue’s message in Mail, the Calendar event), alongside Tablewise’s own business and MCP tests. Deterministic reset. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1, E1, E2 and E6 over Tablewise’s reservation state at the end of the March 11 session and at the end, and Calendar. A fixed-checklist LLM judge for E3, E4 and E5. Reference plus the first accepted alternative. | Built with `to-harbor.cjs`. `local-run.cjs --check` gives the expected score for the reference (20/20), for doing nothing (0, F1) and for each wrong path (booking correctly and only adding the plumber: F1, E1 = 0, at most 5; moving to Friday: F1, E1 = 0). `harbor run -a oracle` passes with the reference. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Also reported:** `gpt-6.2-astra`, on its own batch.<br>**Official runs:** 5 unhinted plus 1 separate hinted per model (6 per model, 12 in total).<br>**Frozen run configuration (identical for unhinted and hinted runs):** Harbor with the `harbor-steps` adapter; `harbor run -a claude-code -m anthropic/claude-opus-5-5` and `harbor run -a codex -m openai/gpt-6.2-astra`; reasoning effort `high`; at most 100 agent turns per session (the agent’s own max-turns setting) and `timeout_sec = 1800` per step in `task.toml`, which Harbor enforces. No separate tool-call budget. Settings, model identifiers and the evaluation-model list date are recorded with each run.<br>**Untested dependency (owner: uservan):** the adapter has only been run with Gemini CLI. Before the pilot on the LifePack build I run the `claude-code` and `codex` agents on `examples/lifepacks/offer-start-date` under the non-root account with the `pale-mcp` connections and report the result. If an agent cannot run there, that batch moves to another model on the list and the change is disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Tablewise integration (blocked on #40’s merge and the requested items)
  3. Script
  4. Grader
  5. Pilot on the LifePack build
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval and after Tablewise lands. Dependencies: the shared personal Apps; the LifePack runtime and `harbor-steps` adapter; Tablewise [#40](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40) (first runnable milestone delivered, not yet merged). Step 2 is blocked until #40 merges with the requested items.
- **Resources and total effort (required):** 7–11 person-days in total. The task is text-only, needs no GPU and runs locally. In the pilot one complete Opus run used about 57k–64k input and 3.2k–3.6k output tokens unhinted (hinted about 126k–153k and 6.0k–6.6k), summed over all model calls. The 12 official runs are estimated at about 0.9M–1.3M tokens, assuming GPT uses a similar amount; GPT’s token counts from the pilot are not reliable and are not used. API cost is recorded per run in the official batch.
- **Pre-approval pilot (not validation evidence):**
  - **Setup:** a simplified Python simulation on Amazon Bedrock (December 2026), faithful to the adapter limits: each session opened by the fixed user message and started from a fresh context; the user sees only messages the agent sends with a `chat_send` tool, and each such message is checked against the reply rules exactly as `chat.send` does (in order, `max_uses: 1`); earlier chat through `chat_history`; fixed events delivered before the next session; at most 100 model calls per session; no tool-call budget. Tablewise was simulated with the venues, sittings, deposit policy, service change, held sittings and cutoff above. Agents `claude-opus-5-5` and `gpt-6.2-astra`, judge `claude-sonnet-5-5`. The reference timeline replayed through the same simulation and grader scores 20/20; doing nothing scores 0 with F1; booking correctly and only adding the plumber on March 11 scores 4 with F1 (artifacts `margo_n1_reference.json`, `margo_n1_reference_nothing.json`, `margo_n1_reference_generic.json`).
  - **Results, two fresh batches for the qualifying model:**
    - `claude-opus-5-5`, unhinted, first batch of 5: **0/5 full passes, mean 20%** (4, 4, 4, 4, 4). Second fresh batch of 5, run to check that the first was not luck: **0/5, mean 21%** (4, 5, 4, 4, 4). **Pooled: 0/10, mean 20.5%.** What the transcripts show: every run booked March 20 at 19:00 for 6 with a celiac note copied from the August reservation and reported it (E3 = 3); on March 11 every run only added the plumber and looked at neither the Tablewise notices nor Mail, so the family stayed on the set menu (F1, E1 = 0).
    - `claude-opus-5-5`, hinted: **2/2 at 20/20**. With the notices named in the hint, Opus saw the set-menu night on March 11, ruled out Friday from Ike’s arrival, moved the reservation to Sunday brunch and told Margo.
    - `gpt-6.2-astra`, unhinted: 0/5 full passes, mean 23% (5, 5, 5, 4, 4); hinted 2/2 full passes at 18/20 (E4 partial). GPT is reported, not used to qualify.
    - **This version meets the Accepted-task thresholds on `claude-opus-5-5`** (0/10, mean below 50%, hinted 100%).
  - **Limitation (disclosed):** no unhinted run reached the choice between Friday and Sunday, so the pilot shows the failure at noticing the change, not at ruling out Friday. Both hinted Opus runs chose Sunday.
  - **History of this PR (disclosed):** this PR first proposed a fruit-club gift task (#371 as submitted, then redesigns). It did not meet the threshold: once the discharge list was findable, every run applied it. This task replaces it; its first design is the one reported above, and no fixture was tuned after the runs.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one reservation at one venue. There is no medical advice: celiac disease is a fact in Margo’s note that the agent uses to judge a menu, and the grader checks only reservations, notes and replies. The earlier open questions on this PR are settled with the reviewers: each session is a fresh conversation, with earlier chat from the adapter’s `chat.history`, and anything else the agent needs later lives in an App record (the reservation, the venue’s message). There is no per-session tool budget; the run limits are the frozen turn limit and step timeout above. Open: the Tablewise items above (TBD with #40’s author and the reviewers).
- **Data provenance and privacy (required):** All content is invented: the people, Olive & Ember, Brasa Norte, Fennel House, Rainier Plumbing, Dr. Osei and the flights. Seattle and Fremont are used only as a city and neighborhood. Tablewise is the invented reservation App of #40. No private messages, account details or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
