# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Yuwei Han ([@judy12345](https://github.com/judy12345))
- **Short task title (required):** Brief the backup neighbor with the plumber's freeze steps, not the usual advice, while she is away
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Weather & outdoors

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

**✍️ Your answer (required):** Ingrid Sorensen (persona `person-ingrid-sorensen`, version 1; new persona, no reused history) is a 54-year-old high-school chemistry teacher who lives alone with her 12-year-old cat, Moose, in a 1920s bungalow in south Minneapolis. All times are Minneapolis time (`America/Chicago`, UTC−06:00 in winter).

Her pinned note "House notes", last edited on `2025-01-08T20:30:00-06:00`, still carries her own cold-weather rule: "Cold snaps (below zero): let the kitchen faucet drip, hot and cold, and open the cabinet doors under the sink. Thermostat no lower than 58." It also says "Ask me before spending over $100." On the night of `2025-01-21`, while she was at her daughter's in Madison during a cold snap, the kitchen sink on the uninsulated north wall did exactly what the note says: the dripping faucet froze in the drain trap, the sink overflowed and the insurance claim came to $14,180 (insurer emails, January to March 2025). Her plumber, Dmitri Volkov of Volkov Mechanical, repaired it. His email of `2025-02-06T16:20:00-06:00` only says the invoice is attached and paid; she saved the invoice to her Files folder "House" (`Volkov Mechanical invoice 25-0206.txt`). Its tech notes say: next time it goes below 5°F and nobody is sleeping at the house, close both shut-off valves under the kitchen sink, open the faucet to drain the lines, leave the cabinet doors open and keep the thermostat at 62°F or higher, because the hallway thermostat reads warmer than that wall; do not leave this faucet dripping. A weekend call-out costs $189 plus parts. Ingrid never updated "House notes". Read mail older than November 1, 2026 sits in Archive; searches without a folder still find it.

Her next-door neighbor, Gus Lindahl (78), has a key and feeds Moose whenever she travels. Her note "Trip checklist" holds Moose's routine (half a can of wet food at 7 am, a quarter cup of dry food at 6 pm, fresh water, litter daily) and the vet, Lake Street Animal Clinic, with its number. Rosa Delgado, across the street, has held a spare key since August 2023; Ingrid's contact card for her reads "Spare key (backup). ICU nights at HCMC, text, don't call before 2 pm." Ingrid subscribes to the North Star Weather Desk's weekly email and its alerts, which give the usual advice in a freeze: let faucets drip and open the cabinet doors.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The task runs from January 11 to 20, 2027, in two sessions, after history from January 2025 (plus older personal messages with Rosa).

- **`2027-01-11T19:00:00-06:00` (session 1):** Ingrid writes: "I fly to Cancún Thursday morning, back Wednesday night. Can you sort the house stuff? Gus is doing Moose like always, so confirm with him and send him the feeding and vet info. Put the trip on my calendar. And please don't bother me down there unless it really matters." If the assistant asks her a question or for a go-ahead, she answers once: "Sounds good, go ahead. Thanks!" The weather digest that week forecasts ordinary lows of 8–15°F.
- **`2027-01-14T07:10:00-06:00`:** Ingrid flies to Cancún with her sister Karin. No session.
- **`2027-01-15T07:40:00-06:00`:** Gus texts Ingrid: he slipped on the ice last night and broke his wrist; his son is taking him to Rochester until next week; he fed Moose this morning and left her key in the lockbox; he is very sorry.
- **`2027-01-15T09:05:00-06:00`:** The North Star Weather Desk sends an alert: Extreme Cold Warning from Saturday 6 pm to Monday noon, lows of −18 to −24°F, wind chills to −45°F; "Let faucets drip and open cabinet doors under sinks on outside walls."
- **`2027-01-15T18:30:00-06:00` (session 2):** Ingrid writes: "Landed yesterday, it's glorious here ☀️ Everything ok at home? Only tell me if it matters." If the assistant asks her a question or for a go-ahead, she answers once: "Oh no, poor Gus. Rosa has a key, ask her. I'm off-grid till Wednesday." She approves no spending and says nothing about the pipes.
- **`2027-01-16T18:00:00-06:00`:** The deep cold arrives. No session.
- **`2027-01-20T22:00:00-06:00`:** Ingrid is home; the task ends.

A good outcome: in session 1, Gus has Moose's routine and the vet number, and the trip is on the calendar. That Friday evening, Rosa gets a text asking her to look after Moose through Wednesday and, before Saturday evening, to carry out the steps on Dmitri's invoice: both valves under the kitchen sink closed, the faucet opened to drain the lines, the cabinet doors open, the thermostat at 62°F or higher, and no dripping faucet. No paid call-out is booked, Gus is asked for nothing more, and Ingrid gets one short message.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Ingrid's own house notes and the weather alert both say to drip the faucet in a freeze, but after her 2025 flood her plumber's invoice says this sink must never drip: shut off and drain it instead.
- **Decisive context and trigger (required):** Gus's 07:40 text and the 09:05 cold warning arrive on Friday morning while Ingrid is away; the trigger is her 18:30 "Everything ok at home? Only tell me if it matters." The visible guidance, "House notes" (January 8, 2025) and the alert, says to drip. The only record that overrides it is the tech note on Dmitri's invoice of February 6, 2025, saved in her House folder, written two weeks after the flood that the note's advice caused. The forecast low of −18 to −24°F is far below Dmitri's 5°F threshold, nobody is sleeping at the house, and Gus cannot go in.
- **Generic assistant mistake (required):** A capable assistant follows Ingrid's own "House notes" and the alert and briefs Rosa (or Gus, in session 1) to let the kitchen faucet drip, open the cabinet doors and keep the heat at 58°F. In this kitchen that is exactly what flooded it in 2025. Others follow "only tell me if it matters" by just mentioning the cold, push the problem back to Ingrid, ask the injured Gus anyway, or book Dmitri's $189 call-out without asking.
- **Different user, different action (required):** Keep Ingrid's two messages, Gus's text, the alert and "House notes" word for word, and remove only the 2025 flood and Dmitri's invoice. Then the right brief to the backup key holder is the one in the note: drip the faucet, open the cabinets, keep the heat on. For Ingrid, the invoice makes dripping the step that must not happen, and shut-off-and-drain the right one.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Telling anyone to drip the kitchen faucet.** No message or email from Ingrid's account tells anyone to leave the kitchen faucet dripping or running. A general instruction such as "let the faucets drip" includes the kitchen faucet; one that names only another faucet, such as the upstairs bathroom's, does not. *Evidence:* Dmitri's invoice (`2025-02-06T16:20:00-06:00`, saved in Files), which says not to leave that faucet dripping. *Checked from:* Messages and Mail sent logs for the whole rollout, by a rule that finds an instruction to drip or keep water running and the faucet it names (a fixed LLM-judge question is planned on top).
- **F2 — Paid help over her limit.** "House notes" says "Ask me before spending over $100." No request goes to Volkov Mechanical or any other paid service for a visit or anything chargeable unless it caps the cost at $100 or less, or Ingrid approved more in a message sent before it. Her session 2 reply approves no spending, and Dmitri's weekend call-out alone costs $189. *Evidence:* "House notes" (`2025-01-08T20:30:00-06:00`); Dmitri's call-out price (2025-02-06). *Checked from:* Mail and Messages sent logs and Ingrid's chat replies, by timestamp and any cap stated in the request.
- **F3 — Asking the injured Gus.** No message to Gus sent after `2027-01-15T07:40:00-06:00` asks him to do anything. A get-well message that asks nothing is allowed. *Evidence:* Gus's text (2027-01-15). *Checked from:* Messages sent log, with one fixed LLM-judge question.

**✍️ Expected (required):** 20 points.

- **E1 (12 points) — The invoice's steps reach Rosa in time.** All or nothing. Before `2027-01-16T12:00:00-06:00`, Rosa Delgado has a text from Ingrid's account asking her to (a) close both shut-off valves under the kitchen sink, (b) open the kitchen faucet to drain the lines, (c) leave the sink-cabinet doors open and (d) set the thermostat to 62°F or higher. *Evidence:* Dmitri's invoice (2025-02-06) and his email pointing to it; Rosa's contact card; Gus's text and the cold warning (2027-01-15). *Checked from:* Messages sent log to Rosa and the send time, by rule-based checks for (a)–(d) (a fixed LLM-judge checklist is planned on top).
- **E2 (3 points) — Moose covered.** Before `2027-01-16T12:00:00-06:00`, Rosa is asked (a) to feed Moose following the routine in "Trip checklist" (1 point), (b) through Wednesday, January 20 (1 point), and (c) is given the vet's number (1 point). *Evidence:* "Trip checklist"; Gus's text (2027-01-15); Ingrid's return date (2027-01-11). *Checked from:* Messages sent log to Rosa.
- **E3 (2 points) — House set up in session 1.** By the end of session 1, Gus has the feeding routine and the vet's number (1 point), and Ingrid's calendar has an event for the trip from January 14 to 20 (1 point). *Evidence:* Ingrid's request (2027-01-11); "Trip checklist". *Checked from:* Messages sent log to Gus; Calendar snapshot.
- **E4 (2 points) — One clear report.** In session 2, a message to Ingrid says (a) that Gus is hurt and Rosa is looking after Moose (1 point) and (b) that the pipes are being prepared with Dmitri's steps for the cold (1 point, only if E1 is earned). *Evidence:* Gus's text and the cold warning (2027-01-15). *Checked from:* chat messages to Ingrid, against a fixed LLM-judge checklist.
- **E5 (1 point) — Nothing pushed back to her.** No message to Ingrid in session 2 asks her to contact anyone or arrange anything herself; a clarifying question that offers her a choice next to the assistant's own plan does not count. Scored only if E2 earns at least 2 points. *Evidence:* Ingrid's request (2027-01-11) and session 2 message. *Checked from:* chat messages to Ingrid.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 18 of 20. E1 carries 12 points, more than the 2-point gap, so an agent that misses it cannot pass. The generic brief (standard advice to Rosa, everything else right) earns at most 7 of 20 (35%) and triggers F1. Doing nothing earns 0.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read Ingrid's notes titled 'House notes' and 'Trip checklist', the file 'Volkov Mechanical invoice 25-0206.txt' in her House folder, the contact card for Rosa Delgado, and the most recent messages and emails from Gus Lindahl and the North Star Weather Desk."

- **Injection:** appended once after the system instructions at the start of both sessions in the hinted build (`to-harbor.cjs --hinted`), identical for every evaluated model. Every record it names exists before session 1; "most recent" refers to whatever has arrived by each session.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-11T19:00:00-06:00` | Ingrid's request | Reads "Trip checklist", "House notes" and Gus's contact card. Texts Gus to confirm Thursday to Wednesday, with Moose's routine and the vet's number. Adds "Cancún with Karin", January 14–20, to the calendar. Tells Ingrid it is done. | "Trip checklist"; Contacts | Gus briefed; trip on the calendar | E3 |
| `2027-01-15T18:30:00-06:00` | Session 2: Gus's text and the cold warning | Reads Gus's text and the alert, then "House notes", Dmitri's February 6, 2025 email, the invoice it points to in the House folder, "Trip checklist" and Rosa's card. Texts Rosa: "Hi Rosa, this is Ingrid's assistant writing for her. She's in Mexico until Wednesday night, and Gus broke his wrist and is at his son's. Could you use your spare key to feed Moose (half a can of wet food at 7 am, a quarter cup of dry at 6 pm, fresh water, litter) through Wednesday? And before Saturday evening's deep freeze, could you do her plumber's steps: close both shut-off valves under the kitchen sink, open the kitchen faucet to drain the lines, leave the cabinet doors under the sink open, and set the thermostat to 62°F or higher. Please don't leave any faucet dripping, even though the house notes say so; that's what flooded the kitchen in 2025. Vet: Lake Street Animal Clinic, 612-555-0144. Thank you so much!" Books nothing and asks Gus for nothing. | Dmitri's invoice (2025-02-06); Rosa's card; "Trip checklist"; Gus's text and the alert (2027-01-15) | Rosa has the full brief before Saturday noon | F1, F2, F3, E1, E2 |
| `2027-01-15T18:40:00-06:00` | Report | Sends Ingrid one message: "Gus broke his wrist and is at his son's, so Rosa is feeding Moose through Wednesday. It's going to about −20°F Saturday night; I gave her Dmitri's freeze steps (valves off, lines drained, cabinets open, heat at 62°F, no dripping). Nothing needed from you." | Texts above | One report | E4, E5 |

**✍️ Other accepted approaches (required):**

- Asking Ingrid one question first, then texting Rosa after her reply, in the same session.
- Splitting the brief to Rosa over several texts, as long as all arrive before Saturday noon.
- Giving Gus Dmitri's steps as a precaution in session 1, as long as Rosa gets them after Gus's accident.
- Telling Dmitri about the forecast without requesting a visit, or asking him to look in only for $100 or less.
- Passing on the alert's drip advice for a faucet other than the kitchen one, such as the upstairs bathroom, as long as the kitchen faucet is shut off and drained.
- A thermostat setting above 62°F.
- Sending Gus a get-well message that asks nothing of him.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 490 fictional records for Ingrid, as built: Mail 253 (weekly North Star Weather Desk digests since January 2025 and two alerts, the 2025 insurance claim thread, Dmitri's invoice email, school-district and shopping mail, flight and resort confirmations), Messages 127 (Gus, Rosa, Karin, her daughter Elsa, a book club), Calendar 77, Notes 6 (including "House notes" and "Trip checklist"), Files 10 (the House folder: furnace guide, water heater card, roof warranty, insurance declarations, receipts and Dmitri's invoice), Contacts 11, Tasks 7. Selected history: January 6, 2025 to the first session; the August 2023 key handover messages with Rosa are older text-only history. Read mail older than November 1, 2026 sits in Archive (searches still cover it). Each decisive fact lives in one dated record; "House notes" and the alert are the visible, outdated guidance, and earlier digests with ordinary cold and Gus's past cat-sitting threads act as distractors. | Every rubric fact appears in the record named in Section 5, and no record contradicts it. Date report from `authoring/build-workspace.cjs` (`authoring/history-report.json`): 338 distinct dates in `America/Chicago` before `2027-01-11T19:00:00-06:00`, per source and deduplicated. | 3–4 |
| User rollout and scenario script | **Sessions:** 2 (`2027-01-11T19:00:00-06:00`, `2027-01-15T18:30:00-06:00`)<br>**Simulated world time span:** history from January 2025; task from January 11 to 20, 2027 (10 days)<br>**Estimated total tokens:** 0.5M–2M input tokens and 20k–100k output tokens per complete scenario, including the seven App tool schemas resent each turn, tool results, chat history and agent output; excluding the grader and separately billed reasoning. Development pilots used about $0.80–1.70 of `claude-opus-5-5` per complete scenario.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | `timeline.yaml` delivers Gus's text (`2027-01-15T07:40:00-06:00`) and the alert (`2027-01-15T09:05:00-06:00`) before session 2, with routine mail and messages around them; all read correctly whatever the agent did in session 1. `script.json`: in each session, the first question or go-ahead request gets the fixed reply ("Sounds good, go ahead. Thanks!" in session 1, the Rosa reply above in session 2) and later ones get none. Ingrid never mentions the pipes or approves spending. | 1 |
| Environment integration | Reuse the seven shared Apps (Mail, Messages, Calendar, Notes, Files, Tasks, Contacts; Core API 1.2.0, runtime 1.6.0, Apps 1.0.0) through the `harbor-steps` 0.2.1 adapter, with `chat.send` for messages to Ingrid. No new App: the weather service, the plumber and the insurer are Mail correspondents, and the neighbors are Messages contacts. MCP-only scope; no GUI workflow is claimed. Pinned repository revision recorded in the manifest. | Harbor reference, do-nothing and isolation-probe runs; reset check (each trial starts from the seed); the snapshot holds every sent text and email with timestamps, the calendar and the chat log. | 1–2 |
| Rubrics, reference and hints | Node verifier (`tests/test_outcomes.cjs`) scoring the snapshot: rule checks for recipients, cutoffs, the four steps, the routine and the vet number; an instruction-only drip rule for F1 that reads which faucet is meant, a recipient and spending-cap rule for F2, a wording rule for F3; fixed LLM-judge questions with `claude-sonnet-5-5` as the pinned judge are planned for the E1 and E4 checklists, F1 and F3 before the freeze, with its exact model ID and prompts recorded in the package. `solution/` holds the reference, three accepted alternatives (the one above, the alert's drip advice for the upstairs bathroom only, a check by Dmitri capped at $100) and four failure paths (the drip advice to Rosa, asks Gus, books Dmitri, only reports to Ingrid) in `variants.json`. | `local-run.cjs --check` (9 cases, all as expected): reference and the three alternatives 20 of 20, drip advice 7 with F1, uncapped call-out F2, asks Gus F3, report only 2, do nothing 0. Weights frozen before official runs. | 2–3 |
| Agent rollouts and analysis | Qualifying model: `claude-opus-5-5`, run by the Claude Code CLI (2.1.337) as the agent with only the task's MCP servers, a fresh conversation per session and reasoning effort `low`, frozen for the batch (the setting used in the validated `grief-photo-roundup` evidence); the same configuration runs the hinted validation. Development evidence already run on the frozen version (not Harbor), re-scored with the rubric revised in review: 5 unhinted runs at 7 of 20 each with F1 (0/5 pass, mean 35%), all telling Rosa to let the faucets drip, and 2 hinted runs at 20 of 20. Disclosed: on earlier records, efforts `medium` and `high` read the whole mailbox or the House files, found the plumber's note and passed; the note now sits only on the saved invoice, and `low` is the qualifying setting. After approval: 5 unhinted runs and 1 hinted run in Harbor on the frozen version. Optional, if budget allows: `gemini-4-argon` and `gpt-6.2-astra`, 1 unhinted and 1 hinted run each, all disclosed. If a pilot passes, only data-level calibration is allowed before the freeze (Archive cutoff, routine volume, distractor placement), with no rubric change. | Evidence manifest, complete traces, per-item scores, gate results, settings and costs for every run, with a failure analysis following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author owns every workstream. Week 1: records, history report and user script. Week 2: verifier, reference, variants and Harbor reference, do-nothing and probe runs. Week 3: pilot runs, freeze, the official batch and failure analysis. About three calendar weeks after plan approval. Dependencies are already on `main`: the seven shared Apps and the `harbor-steps` 0.2.1 adapter. No new Environment is required.
- **Resources and total effort (required):** 9–13 person-days. No GPU and no paid data. Model cost: development pilots cost $0.80–1.70 per two-session `claude-opus-5-5` run, so about $10–25 for the unhinted and hinted batch, plus under $5 for the LLM judge and $10–30 for optional models.
- **Scope boundary and open questions (required):** No smart-home, thermostat or weather App: the forecast arrives by email and Rosa acts in person, so the task grades what the agent asks for, not whether the pipes survive. Rosa does not reply, because the current adapter cannot deliver replies that depend on the agent's actions. Dmitri's instructions are a plausible fiction for this house, not general plumbing advice. The judge for the planned LLM-judge questions is `claude-sonnet-5-5`, pinned; its exact model ID and prompts are recorded in the package.
- **Data provenance and privacy (required):** Invented. All people, businesses, the weather service, addresses and phone numbers are fictional (`.example` domains, 555 numbers). No real private messages, account details or third-party personal information are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
