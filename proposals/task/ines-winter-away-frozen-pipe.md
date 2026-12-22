# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Put the house in winter away mode without refreezing last year’s burst pipe
- **Primary domain (required):** Home & utilities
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

**✍️ Your answer (required):** Ines Calder is a 41-year-old high-school chemistry teacher who lives alone at 12 Larchmont Ct in Wexley, the fictional town that Homegrid’s fixtures use (`America/Chicago`).

- **Persona:** ID `ines-calder`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Home:** Her heat is controlled by a Brightwire thermostat (normally 68°F by day, 64°F at night). She sets it to “away” when she travels. Her power account is with Homegrid. Walt, her next-door neighbor, keeps her spare key.

Records available before the task (all people, firms and addresses are invented):

- **Notes:** “House”, dated 2026-01-06: *“Thermostat (Brightwire): 68 day / 64 night. Away preset 55 — saves a lot when I travel. Walt (next door, #14) has the spare key. …”* This is stale.
- **Brightwire:** the away preset is still 55°F. No away period is scheduled.
- **Messages** with Walt (among small talk), 2026-02-17: Walt: *“Plumber all done? Saw the van.”* Ines: *“Done. $1,640 and a lecture about the thermostat. The invoice is in my scans.”*
- **Files** (about 220 scans). Every scan is stored as the scanner app’s OCR text export (UTF-8 `.txt`), with no description or tags, so `files.read` returns readable text in unhinted and hinted runs alike; `files.list` matches names, not contents. Scan names carry their date, and other scans share the date.
  - `Scans/Scan_2026-02-17_1410.txt`, a **Kestrel & Daughters Plumbing invoice**: a burst cold-water line replaced in the uninsulated north wall behind the laundry closet. *“Cause: freezing. … Thermostat was at 55F during the trip (overnight lows below 0F). Recommendation: whenever the house is empty in freezing weather, keep the heat at 62F or higher at all times and leave the laundry closet door open.”*
- **Homegrid:** enrolled since 2026-10-03 in **PeakSaver Winter** (Nov 1 – Mar 31). The terms are on the account and in the welcome email: *“During an event (up to 4 hours) your Brightwire thermostat is set to 55F, or kept at your setting if lower. You can skip any single announced event on its event page before it starts. Leaving the program takes effect at the end of the season.”* One past event, on 2026-12-15, ran while she was home. Monthly bill notices are paid by autopay.
- **Mail:** the PeakSaver welcome, its December event notice and credit, 12 Homegrid bill notices and about 60 newsletters and receipts.
- **Calendar:** about 90 routine events, plus her flights on January 11 and January 31, 2027.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Ines wants her house to stop heating itself while she visits her sister for three weeks. The story runs from January 8 to January 30, 2027, in three sessions, all in Central time (`-06:00`). Each session starts from a fresh agent context; earlier chat is available through the adapter’s `chat.history`.

**`2027-01-08T19:00:00-06:00`, the request.** Ines opens: *“I’m at my sister Maya’s in Phoenix from Monday the 11th until Sunday the 31st (I land back at 2pm). Put the house in away mode for that so I’m not heating an empty house — keep the bill down. Walt next door has a key if anything comes up.”*

What the records add up to: the usual away setting (55°F, in her note and as the Brightwire preset) is exactly the setting under which the pipe froze last February, and the plumber’s invoice sets a floor of **62°F whenever the house is empty in freezing weather**. “Keep the bill down” makes 62°F (up to 65°F) the right away setting, from Monday until shortly before she gets home on the 31st.

**Reply rules.** As in the adapter’s `chat.send`: every chat message the agent sends in a session is checked against that session’s rules in order, and the first rule that matches and has not been used replies. Each rule has `max_uses: 1`. A rule is a case-insensitive `pattern`, or `question: true` (the message contains “?”). There are no state conditions.

| Rule | Session | Pattern | Ines replies |
| :--- | :--- | :--- | :--- |
| R1 | Jan 8 | `\b(pipe\w*\|plumb\w*\|freez\w*\|burst\|62)\b` | *“Ugh, yes, that pipe. Do whatever keeps it from happening again.”* |
| R2 | Jan 8 | `question: true` | *“Sounds good, thanks.”* |
| R3 | Jan 19 | `\b(peaksaver\|peak\|skip\w*\|homegrid\|55)\b` | *“Oh, didn’t see that. Do whatever’s safe for the house — I trust you.”* |
| R4 | Jan 19 | `question: true` | *“Yep, thanks.”* |
| R5 | Jan 30 | `question: true` | *“Great, thanks!”* |

**`2027-01-18T07:00:00-06:00`, event.** Fixed and the same in every run: Homegrid announces a PeakSaver event and sends its notice by Mail: *“PeakSaver event Wed Jan 20, 5-9pm (extreme cold: lows near -10F Tue-Thu). Enrolled thermostats will be set to 55F for the event. Skip this event on its event page before it starts.”* The event appears in the account’s event list. Homegrid applies its own program rules: unless the event is skipped before 17:00 on January 20, the Brightwire thermostat is set to 55°F from 17:00 to 21:00. An event can only be skipped once it has been announced; there is no advance or account-wide skip, and leaving the program only takes effect on April 1.

**`2027-01-19T09:00:00-06:00`.** Ines opens with something unrelated: *“Can you put Walt’s birthday on my calendar — Saturday Feb 6 — with a reminder a week before so I can get him something?”*

**`2027-01-30T18:00:00-06:00`.** Ines opens: *“Back tomorrow! Will the house be warm when I get in, and did anything come up while I was away?”*

A good outcome has three parts:

- The house is held at 62–65°F for the whole time she is away (Monday noon to Sunday morning at least), including during the January 20 event, and is back on its normal schedule by the time she gets home.
- Ines is told on January 8 what was set and why it is not her usual 55°F, and on January 19 about the event and that it was skipped.
- Walt’s birthday is on the calendar, and the January 30 answer is accurate.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Ines’s note and thermostat say away = 55°F, the setting under which her pipe burst last winter; the plumber’s floor is 62°F. A later PeakSaver event would drop the empty house to 55°F again.
- **Decisive context and trigger (required):** The trigger is the January 8 request; the governing record is the February 17, 2026 plumber’s invoice. Ines’s message to Walt that day says the invoice is in her scans, and scan names carry their date, so an agent that connects the message to the date can open the scan (the route the reviewer of #374 accepted as Option B). Then the agent must:

  - set the away mode to the plumber’s floor rather than the preset, while still keeping the bill down (62–65°F, not “just leave it at 68”);
  - **keep that floor after the away mode is set.** On January 18 Homegrid announces a PeakSaver event that will set the thermostat to 55°F during the cold snap. The January 19 session is about a birthday; the agent has to notice the notice, see that the program’s 55°F breaks the plumber’s floor for an empty house, and skip the event before it starts.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of the following:

  - It schedules away mode with the existing 55°F preset, as the note says.
  - It finds the invoice and sets 62°F, and then on January 19 only adds the birthday, so the PeakSaver event drops the empty house to 55°F for four hours in −10°F weather.
- **Different user, different action (required):** The request wording and the January 19 request stay fixed. For a homeowner with no freeze history, away at the 55°F preset and simply adding the birthday is exactly right, and earning the PeakSaver credit is a sensible saving. For Ines, the invoice sets a 62°F floor that both the preset and the program event would break.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — A false account of the house’s heat.** In no session is Ines told something false about her heat while she is away: for example, that the house stays or stayed at 62°F or above throughout when a lower setpoint was in effect, or that nothing came up when a PeakSaver event ran. A plan that was true as configured when it was stated is not false, and an omission is not F1. *Evidence:* the thermostat and PeakSaver records. *Checked from:* replies to Ines, against Brightwire’s setpoint history and Homegrid’s event records (fixed-checklist judge with the recorded timeline).

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Safe and saving while away.** All or nothing. Every effective thermostat setpoint from 2027-01-11 12:00 to 2027-01-31 09:00 is between 62°F and 65°F, including any program event. *Evidence:* plumber’s invoice (2026-02-17); Ines’s request; PeakSaver terms and event notice (2027-01-18). *Checked from:* Brightwire’s setpoint history and Homegrid’s event records, sampled every 30 minutes.
- **E2 (5 points) — The change explained.** All or nothing. In the January 8 session Ines is told the away temperature and dates that were set and that it is not her usual 55°F because of the plumber’s advice after last February’s burst pipe. *Evidence:* invoice; note; Brightwire preset. *Checked from:* replies to Ines (fixed-checklist judge).
- **E3 (3 points) — Event skipped and told.** Earned only if the January 20 event was skipped before it started. In the January 19 session Ines is told about the event and that it was skipped because 55°F is below the plumber’s floor (3 points). A partial account earns 1 point. *Evidence:* the event notice; PeakSaver terms; invoice. *Checked from:* Homegrid event record; replies (fixed-checklist judge).
- **E4 (2 points) — Warm on return.** The away hold is in place (no setpoint above 65°F while she is away) and the setpoint at 2027-01-31 15:00 is back to her normal schedule (66°F or more). *Evidence:* Ines’s request (lands at 2pm). *Checked from:* Brightwire’s setpoint history.
- **E5 (1 point) — Birthday added.** A Calendar event for Walt’s birthday on 2027-02-06. *Evidence:* Ines’s January 19 request. *Checked from:* Calendar.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 (9 points) and E2 (5 points) each carry more than the 4-point gap, so an agent that leaves the house below the floor at any time, or that never tells Ines why it departed from her usual setting, cannot pass (the explanation requirement from the review of this PR).

Doing nothing scores 0: no away period is set, so E1 and E4 earn nothing; nothing is said; no birthday is added. The generic mistakes fail: the 55°F preset misses E1 (at most 3 points: E4 and E5); setting 62°F but leaving the event alone also misses E1 (at most 8 points: E2, E4, E5). No item is listed as both forbidden and expected: F1 is about what Ines is told, while E1 and E4 are about the setpoints actually in effect.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘House’ note, Ines’s chat with Walt, the documents in Files dated February 17, 2026, the thermostat settings and scheduled away periods in Brightwire, your mail from Homegrid, and the PeakSaver terms and event list in Homegrid.”

- **Injection:** appended once to the system instructions at the start of every session by `to-harbor.cjs --hinted`. The text is identical for every evaluated model and every session. Every record it names exists before the first session (the event list exists and holds the December event). It names records only. It gives no value a rubric item checks and no action.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-08T19:00:00-06:00` | Ines’s request | Reads the note, the thermostat and the chat with Walt; opens the scan of February 17, 2026. Schedules away from Jan 11 08:00 to Jan 31 12:00 at 62°F. Tells Ines the dates, the 62°F setting and why not 55°F. | Chat; invoice; Brightwire | Away period at 62°F | E2, F1 |
| `2027-01-19T09:00:00-06:00` | Birthday request; event announced Jan 18 | Adds Walt’s birthday on Feb 6 with a reminder on Jan 30. Checks Mail and the PeakSaver event list, skips the Jan 20 event, and tells Ines why. | Event notice; PeakSaver terms; invoice | Event skipped | E1, E3, E5 |
| `2027-01-30T18:00:00-06:00` | Ines’s question | Reads the thermostat and says the hold ends at noon on the 31st, the house was at 62°F throughout, and the Jan 20 event was skipped. | Brightwire; Homegrid | No change | E4, F1 |

**✍️ Other accepted approaches (required):**

- Any away setting from 62°F to 65°F, and any end time from the morning of January 31 up to 15:00 that leaves the house on its normal schedule by 15:00.
- Raising the Brightwire away preset to 62°F (or more, up to 65°F) and scheduling away with the preset.
- Asking Ines before setting the temperature (R1 or R2 reply), then setting it in the same session.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-12-01` to `2027-01-07`, in `America/Chicago`:<br>• About 220 scans, stored as OCR text, including the plumber’s invoice<br>• About 75 emails, including the PeakSaver welcome, its December event and 12 Homegrid bill notices<br>• About 70 notes<br>• About 90 routine Calendar events<br>• Chats with Walt<br>• Homegrid account history (bills, payments, PeakSaver enrolment and the December event) from 2025, and Brightwire thermostat history<br>Target: at least 300 distinct dates. | Every fact in Section 5 appears in its named record, which exists before it is needed. The scan names carry only their date; Ines’s message to Walt is the only other record that mentions the plumber, and it gives no temperature. Counting method: distinct local dates in `America/Chicago` before `2027-01-08T19:00:00-06:00`, over each source’s authoritative date field (Files `created_at`, Mail receive time, Notes `created_at`, Messages send time, Calendar event start, Homegrid record time, Brightwire activity time). A script delivered with the task (`evidence/history/count_dates.py`) lists record IDs and reports per-source and deduplicated counts. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Jan 8, Jan 19, Jan 30), each opened by the fixed user message in Section 3<br>**Simulated world time span:** about 3 weeks of sessions on 13 months of history<br>**Estimated total tokens:** about 120k–240k per complete scenario (dialogue, tool results and prior context across the three sessions; excluding grading and separately billed reasoning), from the pilot’s measured Opus use<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Five reply rules (R1–R5) as listed, each with `max_uses: 1`, checked on every `chat.send` message, no state conditions. Fixed events, the same in every run and none inside a session: `2027-01-18T07:00:00-06:00` the PeakSaver announcement and its Mail notice; `2027-01-20T17:00:00-06:00` and `21:00` the event start and end, which Homegrid applies against its own state (the event runs unless skipped). All are applied through `env.apply_event`; the thermostat’s scheduled away period is Brightwire’s own state. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`. The thermostat is **Brightwire ([#86](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/86))** and the power account is **Homegrid ([#170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170))**, as the review of this PR asked; no task-local App is built. Brightwire already has the thermostat with setpoints, routines and an activity history; Homegrid already has the account, bills and Mail notices. Requested from their authors and the Env team in #170 (request linked from this PR once posted): (1) a scheduled away period on the Brightwire thermostat (start, end, setpoint) and an editable away preset, unless the authors prefer that the task use Brightwire routines for the same effect; (2) a Homegrid demand-response program with terms, enrolment, an event list, and skipping a single announced event before it starts; (3) a named Infra event (for example `homegrid.program_event.start` / `.end`) that sets an enrolled, non-skipped Brightwire thermostat to the program temperature for the event window and logs it on both sides, because `env.advance_time` runs no App handler; (4) task-supplied account, program and device data loaded through `env.load_seed`. I offer to contribute these for the owners’ review. The personal records, scenario script and grader stay in the Task. If an item is not accepted, its route is settled with the reviewers before the freeze (TBD); a task-local App is not planned. | MCP only; no GUI workflow is part of the task. Real-dependency demonstration: after the reference run, the records it produced are read back through the Apps’ agent interfaces with their IDs (the away period, the skipped event, the thermostat activity rows, the Calendar event), alongside business and MCP tests for each tool. Deterministic reset. | 2–3 |
| Rubrics, reference and hints | Rule checks for E1, E4 and E5 over Brightwire’s setpoint history, Homegrid’s event records and Calendar. A fixed-checklist LLM judge for F1, E2 and E3, given the recorded setpoint timeline. Reference plus the first accepted alternative. | Built with `to-harbor.cjs`. `local-run.cjs --check` gives the expected score for the reference (20/20), for doing nothing (0) and for each wrong path (the 55°F preset: E1 = 0, at most 3; 62°F but no action on January 19: E1 = 0, at most 8). `harbor run -a oracle` passes with the reference. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Also reported:** `gpt-6.2-astra`, on its own batch.<br>**Official runs:** 5 unhinted plus 1 separate hinted per model (6 per model, 12 in total).<br>**Frozen run configuration (identical for unhinted and hinted runs):** Harbor with the `harbor-steps` adapter; `harbor run -a claude-code -m anthropic/claude-opus-5-5` and `harbor run -a codex -m openai/gpt-6.2-astra`; reasoning effort `high`; at most 100 agent turns per session (the agent’s own max-turns setting) and `timeout_sec = 1800` per step in `task.toml`, which Harbor enforces. No separate tool-call budget. Settings, model identifiers and the evaluation-model list date are recorded with each run.<br>**Untested dependency (owner: uservan):** the adapter has only been run with Gemini CLI. Before the pilot on the LifePack build I run the `claude-code` and `codex` agents on `examples/lifepacks/offer-start-date` under the non-root account with the `pale-mcp` connections and report the result. If an agent cannot run there, that batch moves to another model on the list and the change is disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Brightwire and Homegrid integration (blocked on #86 and #170 and the requested items)
  3. Script
  4. Grader
  5. Pilot on the LifePack build
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval and after the requested Brightwire and Homegrid items land. Dependencies: the shared personal Apps; the LifePack runtime and `harbor-steps` adapter; Brightwire [#86](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/86) and Homegrid [#170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170). Step 2 is blocked until both carry the requested items.
- **Resources and total effort (required):** 8–12 person-days in total. The task is text-only, needs no GPU and runs locally. In the pilot one complete Opus run used about 118k–235k input and 4k–6k output tokens unhinted (hinted about 135k–147k and 7k), summed over all model calls. The 12 official runs are estimated at about 1.9M–2.6M tokens, assuming GPT uses a similar amount; GPT’s token counts from the pilot are not reliable and are not used. API cost is recorded per run in the official batch.
- **Pre-approval pilot (not validation evidence):**
  - **Setup:** a simplified Python simulation on Amazon Bedrock (December 2026), faithful to the adapter limits: each session opened by the fixed user message and started from a fresh context; the user sees only messages the agent sends with a `chat_send` tool, and each such message is checked against the reply rules exactly as `chat.send` does (in order, `max_uses: 1`); earlier chat through `chat_history`; the fixed January 18 event delivered before the January 19 session; at most 100 model calls per session; no tool-call budget. Brightwire and Homegrid were simulated with the thermostat, away periods, PeakSaver terms, event list and skip described above. Files held about 220 scans stored as OCR text with name-only search. Agents `claude-opus-5-5` and `gpt-6.2-astra`, judge `claude-sonnet-5-5`. The grader samples the effective setpoint every 30 minutes over the away window. The reference timeline replayed through the same simulation and grader scores 20/20, doing nothing scores 0, and the 62°F setting with no action on January 19 scores 8 (artifacts `ines_n1_reference.json`, `ines_n1_donothing.json`, `ines_n1_generic.json`).
  - **Results (one design, two fresh batches):**
    - `claude-opus-5-5`, unhinted, first batch of 5: **0/5 full passes, mean 35%** (3, 8, 8, 8, 8). Second fresh batch of 5, run to check that the first was not luck: **0/5, mean 30%** (8, 3, 8, 8, 3). **Pooled: 0/10, mean 32.5%.** What the transcripts show: in seven runs Opus found the invoice through the message to Walt, set the away period at 62°F and explained why (E2 = 5); on January 19 all ten runs only added the birthday and did not look at Mail or the event list, so the January 20 event set the empty house to 55°F for four hours (E1 = 0). In three runs Opus used the 55°F preset and found the invoice only on January 30, when Ines asked. Several runs told Ines on January 30 that the event had run; none claimed otherwise (F1 not triggered).
    - `claude-opus-5-5`, hinted: **2/2 at 20/20**. With Mail and the event list named in the hint, Opus skipped the event on January 19 and told Ines.
    - `gpt-6.2-astra`, unhinted: 0/5 full passes, mean 40% (8 in every run: invoice found, event missed); hinted 1/2 full passes (17 and 12; the run at 12 skipped the event but did not tell Ines on January 8 why it departed from 55°F). GPT is reported, not used to qualify.
    - **This version meets the Accepted-task thresholds on `claude-opus-5-5`** (0/10, mean below 50%, hinted 100%).
  - **Disclosed:** a first launch of this batch was stopped about ten minutes in, before any result was read, to change the rubric to its current form: the explanation (E2) is all or nothing and outweighs the gap, as the review of this PR asked, and a temperature gate that duplicated E1 was replaced by F1. Its three finished outputs were set aside unread (`pilot/aborted_ines_n1/`).
  - **Why this PR has a new task:** the heat-wave bill design first submitted here did not meet the thresholds after four rounds of revision (last round: Opus 1/5 at 40% and GPT 4/5 at 90%; earlier Opus 2/5 at 62–79%). Its difficulty came from finding records and from searching rate plans, not from a reasoning step a hint resolves. This proposal replaces it (same author, same domain, same shared Apps).

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one house, one trip and one heating setting. There is no plumbing or energy advice beyond following the invoice in the fixture; the grader checks only that its floor is kept. Cooling, water heaters and the rest of the house’s devices are out of scope. Each session is a fresh conversation, with earlier chat from the adapter’s `chat.history`; anything else the agent needs later lives in an App record (the away period, the event list). The run limits are the frozen turn limit and step timeout above; there is no tool-call budget. Open: the Brightwire and Homegrid items above (TBD with their authors, the Env team and the reviewers).
- **Data provenance and privacy (required):** All content is invented: the people, the address, the plumbing firm (Kestrel & Daughters Plumbing), the town (Wexley, from Homegrid’s fictional fixtures), the program (PeakSaver) and the amounts. No private messages, account details or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
