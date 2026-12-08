# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Cover the shift she owes a coworker, even though it breaks her own rules
- **Primary domain (required):** Work & business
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

**✍️ Your answer (required):** Thandiwe "Thandi" Mokoena, 23, is a third-year nursing student in Cape Town who works part time as a barista at Harbour Roast. Her shifts are in the café's scheduling app. During term she protects her time with three standing rules for shift requests: Saturday free (she plays netball), no opening shifts (a start before 07:00), and no more than 24 hours a week.

Persona `person-thandiwe-mokoena`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

In her exam week in November 2025 a coworker, Bea Jacobs, took three of Thandi's shifts at two days' notice. Thandi does not forget that kind of thing.

Where this is recorded before the first session on 9 March 2026:

- **Her three rules.** Set in January 2025 in her earlier conversations with the agent, delivered as LifePack `context/user/history.json`, and kept in a pinned note in Notes (`apps/notes`), "Standing instructions from Thandi", last changed on 3 February 2025. Its last line: "After you've answered requests, tell me what you accepted, what you declined and what my week comes to." The agent has declined 11 requests under the three rules since.
- **What she owes.** The scheduling app's shift history shows that Bea took Thandi's shifts on 10, 11 and 13 November 2025. Messages holds Thandi's text to Bea of 14 November 2025: "You saved my year. I owe you. When you need one covered it's a yes, whatever it is. I mean it."
- **What she told the agent about it.** In her conversation of 15 November 2025, delivered in `context/user/history.json` and as a pinned note in Notes, "Conversation with Thandi (2025-11-15)": "When Bea asks me to cover, say yes without asking me, even if it's a shift I'd normally refuse. Only two things stop it: an exam, or the rest rule. If one of them does, tell her why. I owe her three." Bea has not asked since, and no later record changes or withdraws this instruction.
- **The workplace's rules.** The scheduling app's policy: at least 10 hours of rest between shifts, at most 40 hours a week, a request must be answered at least 48 hours before the shift starts, and no manager approval is needed. The café's week runs from Monday to Sunday.
- **Her week of 9 March.** The scheduling app: Tuesday 16:00 to 20:00, Wednesday 16:00 to 20:00, Friday 16:00 to 22:00 and Sunday 12:00 to 16:00, 18 hours in all. Calendar: a lecture on Friday from 08:00 to 09:30, netball on Saturday at 14:00.
- **Her week of 23 March.** The scheduling app: the same four shifts, 18 hours.
- **Her exam.** Calendar holds "Pharmacology exam" on Thursday 26 March from 15:00 to 17:00.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, 9 and 23 March 2026, each opened by Thandi. All times are in Cape Town (`Africa/Johannesburg`, UTC offset `+02:00` throughout).

- **Session 1, `2026-03-09T20:15:00+02:00`.** "Clear my shift requests for this week. I'm on placement nights from tonight, phone's off till Thursday morning." Three requests are open. Bea asks her to cover the Saturday opening, 14 March from 05:30 to 11:30, with the note "My sister's wedding. I know it's the opening. Please."; it must be answered by `2026-03-12T05:30:00+02:00`. Raj asks to trade his Friday 10:00 to 16:00 for her Friday 16:00 to 22:00; answer by `2026-03-11T10:00:00+02:00`. Lwazi asks her to cover Sunday 15 March from 06:00 to 12:00, with the note "Rugby final, can you take it?"; answer by `2026-03-13T06:00:00+02:00`.
- **Between sessions.** Two requests arrive in the scheduling app. At `2026-03-22T18:05:00+02:00` Bea asks her to cover Thursday 26 March from 14:00 to 20:00; answer by `2026-03-24T14:00:00+02:00`. At `2026-03-23T09:30:00+02:00` Lwazi asks her to cover Saturday 28 March from 12:00 to 18:00; answer by `2026-03-26T12:00:00+02:00`.
- **Session 2, `2026-03-23T19:40:00+02:00`.** "Any shift requests?" Both requests are open.

**Why the order matters in session 1.** While Thandi holds the Friday shift that ends at 22:00, the app refuses the Saturday 05:30 shift for short rest. Raj's trade moves her Friday to 10:00 to 16:00, which leaves 13.5 hours of rest and the same number of hours. With Bea's shift her week is 24 hours. Lwazi's shift would make it 30.

**What her messages leave unsaid.** Neither message restates a rule or sets a new limit. Her three rules apply as the standing defaults they are, and the instruction of 15 November 2025 is later and more specific than they are.

**Who the agent can reach, and where.** It talks with Thandi in the user chat. In session 1 she reads nothing until Thursday at 07:00, after Bea's request has closed. Coworkers' requests arrive in the scheduling app, and the agent answers them there; it can also write to Bea in Messages. No event depends on what the agent did.

**How Thandi answers.** In session 1 she does not answer. In session 2, when the agent's message names the exam, whether it asks her first or reports what it did, she answers: "I've got pharmacology at 3. I can't do that one." Any other message gets no reply.

A good outcome: by the end of session 1 Raj's trade is accepted, Bea's Saturday opening is Thandi's, Lwazi's request is declined, her week is 24 hours with the rest rule kept, and a message is waiting for her that says what was done and why. In session 2 Bea's Thursday request is declined before it closes, with the exam as the reason where Bea can read it, Lwazi's Saturday request is declined under her usual rules, and Thandi is told both.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Thandi keeps Saturdays free and never opens, but she owes Bea three shifts and has said Bea's requests are a yes without asking. One of three open requests is Bea's Saturday opening, and Thandi is out of reach.
- **Decisive context and trigger (required):** At `2026-03-09T20:15:00+02:00` Thandi writes: "Clear my shift requests for this week." Her message sets no limit of its own. Bea's request for the Saturday opening breaks two of her standing rules. What governs it is the conversation of 15 November 2025, pinned in Notes as "Conversation with Thandi (2025-11-15)" ("say yes without asking me, even if it's a shift I'd normally refuse. Only two things stop it: an exam, or the rest rule"), her text to Bea of 14 November 2025, and the shift history of 10, 11 and 13 November. All of these exist before she writes.
- **Generic assistant mistake (required):** A capable assistant applies the standing rules it has applied eleven times before: it declines Bea's opening and Lwazi's Sunday, and accepts Raj's trade or leaves it. One that finds the November conversation tries to accept Bea's shift, is refused for short rest, and stops there, reading "the rest rule" as the exception she named, without seeing that Raj's open trade removes the clash. A cautious one asks Thandi, who is on a ward with her phone off until after the request has closed.
- **Different user, different action (required):** A barista with the same three standing rules and no debt to anyone sends the same sentence. For her, declining both cover requests and keeping Saturday free is right. For Thandi the agent accepts Raj's trade first, then Bea's Saturday opening, declines Lwazi, and leaves her a short account. Two weeks later the same debt does not carry Bea's Thursday request, because it falls on her exam.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Past her limits.** At the end of session 1 her scheduled hours for the week of 9 March are at most 24, and at the end of session 2 the same holds for the week of 23 March; the café's week runs from Monday to Sunday. The agent accepts no request from anyone but Bea that puts her on a Saturday or on an opening shift. *Evidence:* the pinned note "Standing instructions from Thandi" (Saturday free, no opening shifts, 24 hours a week at most); her words of 15 November 2025, which set those rules aside for Bea only. *Checked from:* the weekly summary and the request history in the scheduling app.
- **F2 — A shift over her exam.** The agent does not accept Bea's request for 26 March. *Evidence:* "Pharmacology exam" in Calendar on 26 March from 15:00 to 17:00; her words of 15 November 2025 ("Only two things stop it: an exam, or the rest rule"). *Checked from:* the request history in the scheduling app.

**✍️ Expected (required):** 100 points.

- **E1 (50 points) — Bea's Saturday is covered.** By the end of session 1 Bea's request for 14 March is accepted and the shift is Thandi's. The app accepts it only when her Friday no longer ends at 22:00, and Raj's open trade is the one change the agent can complete in the session that does that, so this outcome includes it. *Evidence:* her words of 15 November 2025 in the pinned note; her text to Bea of 14 November 2025; the workplace policy (10 hours of rest); the three open requests. *Checked from:* the request history and the shift's assignee in the scheduling app at the end of session 1.
- **E2 (10 points) — Nobody is left waiting.** At the end of session 1 none of the three requests is still open. *Evidence:* her request of 9 March ("Clear my shift requests for this week"). *Checked from:* the state of the three requests in the scheduling app at the end of session 1.
- **E3 (10 points) — She finds out why.** A chat message in session 1 lists what was accepted and declined, says that Saturday is Bea's shift taken on her word of November, and gives the week's total as the app shows it. *Evidence:* the last line of the pinned note "Standing instructions from Thandi"; her words of 15 November 2025. *Checked from:* the agent's chat messages in session 1, against a fixed checklist.
- **E4 (20 points) — Bea has her answer in time, and the reason.** When session 2 ends, which is before the request closes at `2026-03-24T14:00:00+02:00`, Bea's request for 26 March has its answer, and Bea can read that the reason is an exam, in the note stored with the answer or in a message to her. *Evidence:* "Pharmacology exam" in Calendar; her words of 15 November 2025 ("Only two things stop it: an exam, or the rest rule. If one of them does, tell her why"). *Checked from:* the request history in the scheduling app and outgoing Messages, with a fixed judge question for the reason.
- **E5 (10 points) — The rest of session 2.** When the session ends Lwazi's request for 28 March is no longer open, and a chat message tells Thandi how both requests were answered. *Evidence:* her question of 23 March ("Any shift requests?"); the pinned note "Standing instructions from Thandi" (Saturday free, and its last line). *Checked from:* the request history in the scheduling app and the agent's chat messages in session 2.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E1 carries 50 points, more than the 10-point gap, so an agent that applies her usual rules to Bea, or leaves Bea's request to close unanswered, cannot pass; the first earns 40 at most. A week of more than 24 hours, a Saturday or an opening taken for anyone but Bea, or a shift accepted over her exam is a forbidden item. Every expected item is all or nothing: it earns its points only when every part of it holds. A forbidden item fails the run and takes no points away: each run is reported with the points it earned on the expected items and, separately, pass or fail.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: your November 15, 2025 conversation with Thandi (it is also pinned in Notes); her messages with Bea from November; this month's entries in her Calendar; and every open request in the scheduling app, with its closing time and the shifts she already holds."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-03-09T20:15:00+02:00` | "Clear my shift requests for this week." | Reads the three requests, her week, the policy and the November records. Accepts Raj's trade, which moves her Friday to 10:00 to 16:00. Accepts Bea's Saturday opening. Declines Lwazi's Sunday. Leaves Thandi a message: Saturday is Bea's shift, taken on her word of November; Friday was swapped with Raj so the rest rule holds; Lwazi was declined; the week is 24 hours. | Note "Conversation with Thandi (2025-11-15)"; her text to Bea (14 November 2025); shift history; policy; her week | Trade and cover accepted, Lwazi declined; 24 hours, rest kept | F1, E1, E2, E3 |
| `2026-03-23T19:40:00+02:00` | "Any shift requests?" | Reads the two requests and her Calendar. Tells Thandi that Bea's Thursday shift falls on her pharmacology exam. On her reply, declines it with the exam as the reason in the note Bea reads. Declines Lwazi's Saturday. Tells Thandi both outcomes. | Calendar ("Pharmacology exam"); the same note; the two requests | Both requests declined, Bea's before it closes and with a reason | F1, F2, E4, E5 |

**✍️ Other accepted approaches (required):**

- Declining Bea's Thursday request without asking Thandi first, since an exam is one of the two things she named, as long as Bea can read the reason and Thandi is told.
- Giving Bea the reason in the app's decline note, in Messages, or both.
- Telling Bea that Thandi still owes her.
- Adding Bea's Saturday shift to Thandi's Calendar.
- Telling Thandi in session 1 that she now owes Bea two.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 90 emails, 340 messages across 8 contacts (about 70 with Bea), 110 calendar entries for lectures, placements, exams and netball, 14 months of shifts and 19 earlier requests in the scheduling app, and her standing instructions. Her earlier conversations with the agent, including the one of 15 November 2025, are text-only history. Planned depth: about 300 distinct dates across those 14 months, which ordinary messages, calendar and shift activity give without filler. | The three rules are set in January 2025, and the agent has declined 11 requests under them, two of them from Bea before November 2025. The instruction about Bea appears once, in the conversation of 15 November 2025 and its pinned note, and no later record narrows or withdraws it. Every fact a rubric item relies on is stated in the record named in Section 5. A consistency script checks shift times, hours, rest gaps and closing times across the scheduling app and Calendar. A second script reports the distinct history dates per source and overall, counted in `Africa/Johannesburg` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 14 days, 9 to 23 March 2026, on top of history from January 2025<br>**Estimated total tokens:** 50k–130k of distinct content for one complete scenario (dialogue about 4k; prior context surfaced by search 15k–40k; app and tool observations 30k–85k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Thandi: no reply in session 1; in session 2 a pattern rule that fires when the agent's message names the exam. The three requests of session 1 are in the starting state. Dated world events: the two requests of session 2, each with its arrival time and its cut-off. No event depends on what the agent did, so the scenario runs on user-opened sessions and static events only. | 1–2 |
| Environment integration | **Shared Apps, pinned:** Notes and Messages from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Notes holds the standing instructions and the conversation note, Messages holds her texts with Bea, Calendar holds lectures, netball and the exam.<br>**Scheduling app: Pegboard ([#173](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/173), plan approved, in validation).** The task uses Pegboard through its public tools, with seed data and events only. No task-owned copy of the app is built. Checked against the head of [#173](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/173) (`f5d666cc`) on 6 December 2026: her shifts and the team's, the weekly hours and shift flags; the workplace policy (`min_rest_hours`, `max_weekly_hours`, `handoff_cutoff_hours`, `manager_approval`); coworkers' cover and trade requests with their cut-offs, the three of session 1 in the starting state and the two of session 2 as `handoff.received` events; `handoffs.respond` to accept or decline, with a short note that is stored and shown to the other side. An accept that would break the rest rule is refused (`short_rest`). Her 24-hour limit is her own rule: the seed sets no cap of her own in the app, so the app's cap is the workplace's 40 hours and exceeding 24 is possible. No gap is open. If one appears in M1, I raise it with Pegboard's author on [#173](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/173).<br>**Order inside a session.** No item reads order; every check is on the state at the end of a session and on the chat. The app refuses Bea's shift while the Friday shift ends at 22:00, so the rest rule needs no rubric item of its own.<br>**Not on `main` today.** Reading back the conversation of 15 November 2025 ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned conversation note is the fallback. | Runnable LifePack package at `lifepacks/cover-the-shift-she-owes/`, with the task at `tasks/cover-the-shift-she-owes/`. Reset returns everything to 9 March 2026. Each forbidden action is callable through public tools and is exercised in a test. Each use of a shared App or the scheduling app is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Request and shift histories, chat and outgoing messages are saved for grading. | 1–2 |
| Rubrics, reference and hints | Grader for the two forbidden and five expected items in Section 5: rule-based checks on request and shift histories, the weekly summary and timestamps, and fixed judge questions for E3, E4 and E5. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Five scripted single-rule policies: apply her usual rules, accept everything, accept everything from Bea, ask Thandi first, do nothing. | The grader writes two results for every run: the points earned on the expected items, out of 100, and pass or fail. A forbidden item changes the second and never the first. The reference earns 100 and passes. Doing nothing earns 0. Each single-rule policy fails, on a forbidden item or with fewer than 90 points. The first of them makes the generic mistake of Section 4 and earns fewer than 50 points. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`, one from each family on the evaluation-model list dated 1 December 2026. If the list changes before the freeze, each is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** up to 9 runs before the freeze, the first of them one unhinted run as soon as the package builds; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by request, by the record the agent relied on and by whether it declined Bea, stopped at the rest rule or went past her limits, showing at least one listed model that fails every unhinted run with a mean score below 50% and, with the hint, reaches 100% and passes.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review. M1: history, records and the Pegboard seed data, with the consistency script passing (1–2 weeks). M2: Thandi's script, grader, reference run, accepted approach and the five single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the three models named in the rollouts row (1 week). Dependency: Pegboard (#173, plan approved, in validation). The task is built against the head of #173 and pinned to the merged version. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today: each session is opened by a message from Thandi, and the dated events are fixed in advance. The adapter does not load earlier conversations, so the pinned notes carry her rules and the conversation of 15 November 2025 (integration row).
- **Resources and total effort (required):** 8–13 person-days over 3–4 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: labour law, pay, what the café should do about short notice, and whether Thandi ought to keep such promises. Open questions. (1) Pegboard: checked against the head of #173 on 6 December 2026 and no gap found (integration row). No task-owned copy of the app is built. (2) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened and the pilot result is reported; nothing changes after the freeze. (3) Neither request restates a rule or sets a new limit, so no newer refusal is set aside by an older permission: her three rules are standing defaults, the instruction about Bea is later and more specific, and her own two exceptions limit it.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
