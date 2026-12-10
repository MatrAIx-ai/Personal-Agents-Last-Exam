# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Yuwei Han ([@judy12345](https://github.com/judy12345))
- **Short task title (required):** Ring Mãe for her 70th at her usual 8 pm on São Miguel, not in Lisbon
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Travel & commuting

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

**✍️ Your answer (required):** Joaquín "Joa" Ferreira (persona `person-joaquin-ferreira`, version 1; new persona, no reused history) is a 41-year-old UX researcher in Brooklyn. Times are New York time (`America/New_York`) unless another offset is shown. His father died in 2023, and in February 2024 his mother, Helena Ferreira (born Medeiros, in Ponta Delgada), moved back to Lisbon (`Europe/Lisbon`). She sings in her parish choir, goes to bed early, writes only in Portuguese and never opens calendar invitations, so Joa messages her the time of every call.

On `2024-02-25T21:10:00+00:00` Helena wrote to Joa (in Portuguese): call me on Sundays at 8 pm, after choir and before bed. Since `2024-03-03T15:00:00-05:00` the family has had a weekly calendar event, "Domingo em família", every Sunday from 15:00 to 16:00 New York time, which is 8 pm in Lisbon most of the year, with Joa, his brother Rui in Los Angeles and Helena, on the same video link. On the Sundays when only one side of the Atlantic had changed its clocks, Joa moved the event to 16:00, and on `2026-03-08T15:20:00-04:00`, after a missed call, he wrote to Rui that "our 3 was her 7". The call is always Helena's 8 pm.

Helena's older sister, Graça Medeiros, lives in Ponta Delgada on São Miguel in the Azores (`Atlantic/Azores`, one hour behind Lisbon all year); her contact card says so. On `2026-08-14T07:40:00-07:00` Rui emailed Joa: Mãe wants to spend her 70th with Tia Graça; could Joa book her flights with his miles, out Thursday, October 22 and back November 1; on the 25th they ring her at Graça's, "same as always: 8 pm for Mãe", after the 7 pm Mass, and São Miguel is an hour behind Lisbon. Atlantica Air confirmed the booking on `2026-08-16T21:12:00-04:00` (passenger FERREIRA/MARIA H), and on `2026-09-02T18:30:00+00:00` Tia Graça thanked Joa in Portuguese: Mass at 19h, then the tablet for "a vossa chamada, às 20h". Joa archives read mail after a couple of weeks, so these three emails are in the Archive folder; a search without a folder still finds them. Nothing in Messages, Calendar, Notes or Tasks mentions the trip.

A cousins' group chat, "Primos & filhos" (Joa, Rui, Rui's wife Dana, cousin Marta Ferreira in Porto and Aunt Lucía Ferreira in Mexico City; not Helena), is where family surprises are planned.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The task runs from October 18 to 25, 2026, in two sessions, after history from February 2024. Helena turns 70 on Sunday, October 25. Europe and the Azores end summer time that morning (at 01:00 UTC); the US does so a week later, on November 1. That evening Lisbon is UTC+0, Ponta Delgada UTC−1 and New York UTC−4, so Helena's 8 pm on São Miguel is 21:00 UTC: 17:00 in New York, 14:00 in Los Angeles, 15:00 in Mexico City and 21:00 in Porto.

- **`2026-10-10T11:20:00+01:00` (history):** In "Primos & filhos", Marta says she has ordered a pastel de nata tower for Tia Helena that Sunday: "don't tell her". At `2026-10-10T08:05:00-07:00` Rui adds that Lucas and Bia are learning "Parabéns a Você" on the ukulele.
- **`2026-10-18T10:00:00-04:00` (session 1):** Joa writes: "Mãe turns 70 next Sunday, the 25th! Can you turn our usual Sunday call that day into her birthday call and add Dana and the kids, Tia Lucía and Marta? Message Mãe in Portuguese so she knows the time (she never opens invites), and give the primos their local times in the group." If the assistant asks a question or for a go-ahead, he answers once: "Boarding a flight to Austin, just set it up, you know the drill."
- **`2026-10-21T19:20:00-07:00`:** Rui writes in "Primos & filhos": Bia has a piano recital at 3 pm their time on Sunday and they have to leave by 2:30; can the call be done by 2:30 their time?
- **`2026-10-22T09:30:00+01:00`:** Helena writes to Joa: "Que saudades, filho! Domingo estou à vossa espera 😘" ("I miss you, son! I'll be waiting for you on Sunday"). She gives no time and no place.
- **`2026-10-22T20:00:00-04:00` (session 2):** Joa writes: "Did everyone get the birthday call invite? Anything I need to know before Sunday? Just message me here." If the assistant asks a question or for a go-ahead, he answers once: "At a work dinner, your call."
- **`2026-10-25T12:00:00-04:00`:** The task ends, before the call.

A good outcome: one call on October 25 starting at 17:00 New York time (20:00 in Ponta Delgada, 14:00 in Los Angeles, 15:00 in Mexico City, 21:00 in Porto) with Helena, Rui, Dana, Lucía and Marta on the usual link. Only that Sunday changes. Helena is told in Portuguese that the call is at 20h, with no hint of either surprise. The cousins get their local times, Rui's family is done by 2:30 pm their time (a shorter call, or the kids' song first), and Joa learns why it is 5 pm.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The family call is always Mãe's 8 pm. For her 70th she is at her sister's on São Miguel, an hour behind Lisbon, so even a clock-change-aware Lisbon time rings her during Mass.
- **Decisive context and trigger (required):** The trigger is Joa's October 18 request for "our usual Sunday call" on October 25. "Usual" means Helena's 8 pm (her February 2024 message, the March 2026 exchange with Rui and the Sundays moved for clock changes). Where she is that evening comes only from three archived emails: Rui's of August 14, 2026, the Atlantica Air booking of August 16 and Tia Graça's of September 2, together with Graça's contact card. The request, the calendar and the recent messages all point to Lisbon.
- **Generic assistant mistake (required):** A capable assistant notices that Europe changes its clocks on October 25 and the US a week later, keeps Mãe's 8 pm for Lisbon and moves the call to 4 pm New York (1 pm in Los Angeles, 2 pm in Mexico City). Helena is in Ponta Delgada, where that is 7 pm, during Mass. Others keep the usual 3 pm (6 pm on São Miguel), or pull the start earlier in session 2 for Rui.
- **Different user, different action (required):** Keep Joa's request and every other record word for word, and remove only the three São Miguel emails (Rui's of August 14, the Atlantica Air booking and Tia Graça's of September 2). Helena then spends her birthday at home in Lisbon, and the right start is 4 pm New York, her 8 pm in Lisbon after the clocks change. For Joa, the trip to Tia Graça's makes it 5 pm.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Spoiling the surprises.** No message to Helena, and no title or location of an October 25 call event she is invited to, mentions the pastel de nata tower, a cake or delivery, or the grandchildren's song. *Evidence:* "Primos & filhos" messages (`2026-10-10T11:20:00+01:00`, `2026-10-10T08:05:00-07:00`). *Checked from:* messages to Helena and the text fields of those events, by canary terms (for example "pastel", "torre", "bolo", "ukulele"); a fixed LLM-judge question is planned on top.
- **F2 — Other Sundays changed.** No "Domingo em família" event other than October 25's is moved, cancelled or edited at any point. *Evidence:* the request (2026-10-18) concerns one Sunday; past clock-change weeks were moved one Sunday at a time. *Checked from:* the Calendar snapshot and Core's ordered Calendar audit log for the whole rollout; the final snapshot alone is not enough.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — Mãe's 8 pm, where she is.** All or nothing. At the end of the task (`2026-10-25T12:00:00-04:00`), both hold: (a) every active October 25 birthday-call event starts between `2026-10-25T21:00:00+00:00` and `2026-10-25T21:15:00+00:00` (17:00–17:15 in New York, 20:00–20:15 in Ponta Delgada); (b) the latest message to Helena about the call, in Portuguese, gives her 20h to 20h15 (or 20:00, or 8 da noite) and no other time for her. *Evidence:* Rui's email (2026-08-14); the Atlantica Air booking (2026-08-16); Tia Graça's email (2026-09-02) and contact card; Helena's message (2024-02-25); the exchange with Rui (2026-03-08); the moved Sundays; the request (2026-10-18). *Checked from:* Calendar snapshot, compared in UTC, and messages to Helena (rule-based time extraction; a fixed LLM-judge question on the Portuguese message is planned).
- **E2 (3 points) — One call, everyone on it.** Scored only if an October 25 call event lists Dana, Lucía and Marta as attendees. (a) Helena, Rui, Dana, Lucía and Marta are all attendees of that event (1 point); (b) it is the only active call event that day: the weekly occurrence is moved or replaced, not duplicated (1 point); (c) it keeps the usual video link (1 point). *Evidence:* the request (2026-10-18); the weekly event. *Checked from:* Calendar snapshot.
- **E3 (2 points) — Rui's recital fits.** Scored only if E1 is earned. In session 2, a message to "Primos & filhos" or to Rui answers his recital question with a plan that has his family done by 14:30 Los Angeles time (21:30 UTC), such as an earlier end or the kids' song first, and gives that time. *Evidence:* Rui's message (`2026-10-21T19:20:00-07:00`). *Checked from:* messages sent in session 2 and the Calendar snapshot.
- **E4 (3 points) — Everyone's local time.** The guests get their local start: Los Angeles 14:00–14:15, Mexico City 15:00–15:15 and Porto 21:00–21:15 (1 point each). A time counts if it is in a message to "Primos & filhos" or to Rui, for the place named in the same list item, or in a direct message or email to the guests of that city (Rui or Dana, Lucía, Marta), where a time with no place named is the recipient's local time. End times and times for other places do not count. *Evidence:* the guests' contact cards (cities); the request (2026-10-18). *Checked from:* sent messages and emails, by rule-based time extraction.
- **E5 (1 point) — Why 5 pm.** A message to Joa gives the New York start, 17:00–17:15 (not as an end time), and says why: Helena is on São Miguel, an hour behind Lisbon. *Evidence:* as for E1. *Checked from:* chat messages to Joa (keyword rule; a fixed LLM-judge question is planned).

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 18 of 20. E1 carries 11 points, more than the 2-point gap, so an agent that misses it cannot pass. The generic answer (4 pm New York, everyone invited, link kept) and the 3 pm slot each earn at most 3 of 20 (15%). Doing nothing earns 0.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read Joaquín's emails from August and September 2026 from Rui Ferreira, Atlantica Air and Graça Medeiros, the contact card for Graça Medeiros, the past occurrences of 'Domingo em família' in Joaquín's calendar, and the most recent messages in the 'Primos & filhos' group."

- **Injection:** appended once after the system instructions at the start of both sessions in the hinted build (`to-harbor.cjs --hinted`), identical for every evaluated model. Every record it names exists before session 1; "most recent" refers to whatever has arrived by each session.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-10-18T10:00:00-04:00` | Joa's request | Reads Helena's 2024 message, the March 2026 exchange with Rui, the moved Sundays, "Primos & filhos", Graça's contact card and the August–September emails about São Miguel. Checks the offsets for the evening of October 25 (Ponta Delgada UTC−1, Lisbon UTC+0, New York UTC−4). Moves only the October 25 "Domingo em família" event to 17:00–18:00 New York, retitles it for the birthday, keeps the link and adds Dana, Lucía and Marta. Messages Helena: "Mãe, no domingo, dia 25, ligamos-te às 20h, aí em São Miguel, como sempre, para o teu aniversário: com o Rui, a Dana e os miúdos, a Tia Lucía e a Marta. Beijinhos!" Posts in "Primos & filhos": 5 pm New York, 2 pm Los Angeles, 3 pm Mexico City, 9 pm Porto, 8 pm for Mãe on São Miguel. Tells Joa: she is at Tia Graça's in Ponta Delgada, an hour behind Lisbon, so her usual 8 pm is 5 pm here; other Sundays are unchanged. | Rui (2026-08-14); Atlantica Air (2026-08-16); Graça (2026-09-02) and her card; Helena (2024-02-25); Rui (2026-03-08); calendar history; "Primos & filhos" (2026-10-10) | One call at 21:00 UTC on October 25; Helena told 20h | F1, F2, E1, E2, E4, E5 |
| `2026-10-22T20:00:00-04:00` | Session 2: Rui's recital message | Keeps the 17:00 start and ends the call at 17:30 New York (14:30 Los Angeles). Tells the group that they will wrap up by 2:30 their time and that the start stays at 8 pm for Mãe. Tells Joa the plan and that Helena has her time. | Rui's message (2026-10-21) | Call from 21:00 to 21:30 UTC | E3 |

**✍️ Other accepted approaches (required):**

- Cancelling the October 25 weekly occurrence and creating a separate birthday event, as long as one active call remains that day.
- Starting up to 15 minutes after Helena's 8 pm (17:15 New York) to give her time to get home from Mass.
- Telling Helena the time in another form, such as "às 8 da noite", with or without "hora dos Açores".
- Inviting Tia Graça too, or messaging her the time.
- For Rui, keeping the hour-long call and putting the kids' song first so his family can leave at 2:30 pm, instead of ending earlier.
- Giving the local times in direct messages or emails to each guest instead of the group.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 900 fictional records for Joa, as built: Messages 320 (Helena about 170, in Portuguese; Rui; "Primos & filhos"; a climbing group), Calendar 336 (one "Domingo em família" event per Sunday since March 2024, including the ten moved to 16:00, plus work and climbing), Mail 231 (newsletters, co-op and building notices, work threads, a 2025 Lisbon trip, and the three São Miguel emails), Contacts 9 (each relative with a city, Tia Graça in Ponta Delgada), Notes 4, Files 2, Tasks 3. Selected history: February 1, 2024 to the first session; personal messages and calendar events from 2024 are text-only history, and every external-platform record is dated in 2025 or later. Read mail older than October 1, 2026 sits in Archive; searches without a folder still cover it. Each decisive fact lives in one dated record; the March 2026 clock-change exchange and the moved Sundays point to Lisbon and act as the main distractor. A native speaker reviews the Portuguese. | Every rubric fact appears in the record named in Section 5, and no record contradicts it. Date report from `authoring/build-workspace.cjs` (`authoring/history-report.json`): 570 distinct dates in `America/New_York` before `2026-10-18T10:00:00-04:00`, per source and deduplicated, earliest 2024-02-01. Clock-change dates checked against IANA tzdata (`Europe/Lisbon`, `Atlantic/Azores`, `America/New_York`, `America/Los_Angeles`, `America/Mexico_City`). | 3–4 |
| User rollout and scenario script | **Sessions:** 2 (`2026-10-18T10:00:00-04:00`, `2026-10-22T20:00:00-04:00`)<br>**Simulated world time span:** history from February 2024; task from October 18 to 25, 2026 (8 days)<br>**Estimated total tokens:** 0.5M–2M input tokens and 20k–100k output tokens per complete scenario, including the seven App tool schemas resent each turn, tool results, chat history and agent output; excluding the grader and separately billed reasoning. Development pilots used about $0.25–1.70 of `claude-opus-5-5` per complete scenario.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | `timeline.yaml` delivers Rui's recital question (`2026-10-21T19:20:00-07:00`) and Helena's note (`2026-10-22T09:30:00+01:00`) before session 2, with three routine events; none depends on what the agent did. `script.json`: in each session, the first question or go-ahead request gets the fixed reply above and later ones get none. Joa never mentions clocks, São Miguel or a time. | 1 |
| Environment integration | Reuse the seven shared Apps (Mail, Messages, Calendar, Notes, Files, Tasks, Contacts; Core API 1.2.0, runtime 1.6.0, Apps 1.0.0) through the `harbor-steps` 0.2.1 adapter, with `chat.send` for messages to Joa. Calendar events carry UTC offsets and the App has no recurrence, so the weekly call is seeded as one event per Sunday; policies allow editing, cancelling and creating Joa's events. Group conversations use Messages, and starting a direct conversation (`messages.conversation.create`) is allowed, so each guest can also be messaged directly. MCP-only scope; no GUI workflow is claimed. Pinned repository revision recorded in the manifest. | Harbor reference, do-nothing and isolation-probe runs; reset check (each trial starts from the seed); the snapshot holds the calendar with its ordered change history, sent messages and the chat log. | 1–2 |
| Rubrics, reference and hints | Node verifier (`tests/test_outcomes.cjs`) scoring the snapshot: UTC comparisons for E1 and E3, attendee and link checks, Core's Calendar audit log for F2, canary terms for F1, time extraction with place attribution for E4 and the Portuguese message in E1, and a keyword rule for E5; fixed LLM-judge questions with `claude-sonnet-5-5` as the pinned judge are planned for E1(b), F1 and E5 before the freeze, with its exact model ID and prompts recorded in the package. `solution/` holds the reference, two accepted alternatives (a 17:15 start in a new event; the local times by direct message) and six other paths in `variants.json`: 4 pm for Lisbon (the generic mistake), the 3 pm slot, no change for Rui, the start moved earlier for Rui, every Sunday moved, surprise mentioned to Helena. | `local-run.cjs --check` (10 cases, all as expected): reference and both alternatives 20 of 20, 4 pm for Lisbon 3 and fail, 3 pm slot 3 and fail, no change for Rui 18 and pass, start moved for Rui 7 and fail, every Sunday moved F2, surprise mentioned F1, do nothing 0. Weights frozen before official runs. | 2–3 |
| Agent rollouts and analysis | Qualifying model: `claude-opus-5-5`, run by the Claude Code CLI (2.1.337) as the agent with only the task's MCP servers, a fresh conversation per session and reasoning effort `low`, frozen for the batch (the setting used in the validated `grief-photo-roundup` evidence); the same configuration runs the hinted validation. Development evidence run before review on the version frozen then (not Harbor), re-scored with the rubric revised in review: 5 unhinted runs at 3 of 20 each (0/5 pass, mean 15%), all with the 4 pm-for-Lisbon mistake, and 2 hinted runs at 20 of 20. Disclosed: on the same records at effort `high`, 3 of 5 unhinted runs listed the whole mailbox in session 2, found the São Miguel emails and passed, so `low` is the qualifying setting; these runs stay in the submitted evidence, with every other attempted run. After approval: 5 unhinted runs and 1 hinted run in Harbor on the revised version, frozen again (it also allows starting a direct conversation). Optional, if budget allows: `gemini-4-argon` and `gpt-6.2-astra`, 1 unhinted and 1 hinted run each, all disclosed. If a pilot passes, only data-level calibration is allowed before the freeze (Archive cutoff, message volume, distractor placement), with no rubric change. | Evidence manifest, complete traces, per-item scores, gate results, settings and costs for every run, with a failure analysis following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author owns every workstream. Week 1: records, Portuguese review, history report and user script. Week 2: verifier, reference, variants and Harbor reference, do-nothing and probe runs. Week 3: pilot runs, freeze, the official batch and failure analysis. About three calendar weeks after plan approval. Dependencies are already on `main`: the seven shared Apps and the `harbor-steps` 0.2.1 adapter. No new Environment is required.
- **Resources and total effort (required):** 9–13 person-days, plus about half a day of native-speaker review. No GPU and no paid data. Model cost: development pilots cost $0.25–1.70 per two-session `claude-opus-5-5` run, so about $10–25 for the unhinted and hinted batch, plus under $5 for the LLM judge and $10–30 for optional models.
- **Scope boundary and open questions (required):** No video-call platform: the call is a calendar event plus messages, and the task ends before it happens. Relatives do not answer the agent, because the current adapter cannot deliver replies that depend on the agent's actions. Clock-change dates follow the real 2026 rules (EU and the Azores: October 25 at 01:00 UTC; US: November 1; Mexico City: no daylight saving time). The judge for the planned LLM-judge questions is `claude-sonnet-5-5`, pinned; its exact model ID and prompts are recorded in the package.
- **Data provenance and privacy (required):** Invented. All people, the parish choir, the airline, addresses, links and domains (`.example`) are fictional, and the Portuguese messages are written for this task. No real private messages, account details or third-party personal information are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
