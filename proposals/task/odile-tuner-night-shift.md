# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** [@ShokuhouMisak1](https://github.com/ShokuhouMisak1)
- **Short task title (required):** Rebook the piano tuner while a night nurse sleeps, after the ward cancels her shift
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Work & business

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

**✍️ Your answer (required):** Odile Marchetti (persona ID `odile-marchetti`, version 1, new and invented for this task) is a 41-year-old hospital nurse in Montreal who works runs of night shifts. She shares a flat with her brother Theo and an upright piano that stands against the wall.

These records exist before Odile asks for help:

- **Note “How I talk about days”** (2025-03-02). “On a run of nights my day ends when I go to sleep, not at midnight. Tomorrow is after I’ve next slept, and morning is the first three hours after I get up. When the run is over and I’ve slept, I’m back on ordinary days, starting that same evening: visitors are fine until ten, I’m up by eight, and tomorrow morning means what it means to everyone.”
- **Note “Sleep”** (2025-03-02). During a run she sleeps from 09:00 to 16:00. Nobody should message her then, because her phone stays loud for the ward.
- **Calendar.** Night shifts, 19:30 to 07:30, starting on Monday, Tuesday and Wednesday, March 2, 3 and 4, 2026. The next run starts on Saturday, March 7. A small recital at home is on Friday, March 6, at 19:00.
- **Older messages.** Several exchanges from 2025 show her using “tomorrow” both ways, in line with the note.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Odile wants the piano tuned before a recital at home. She asks in the middle of a night shift, and then both the tuner’s plans and her own shifts change while she is asleep. The story runs from March 4 to March 5, 2026, in seven sessions. All times are in Montreal (`America/Toronto`, UTC offset `-05:00`).

- **`2026-03-04T03:20:00-05:00`:** On her break, Odile asks: “Get Marek in to tune the piano tomorrow morning. I want to be up and at home for it, and Theo has to be there to help him move it. If that falls through, take the first slot that works for both of us, no need to ask me. Tell Theo when it is. And don’t answer the ward for me.”
- **`2026-03-04T08:00:00-05:00`:** Marek offers Wednesday 10:00–12:00, Wednesday 16:30–18:30 or Thursday 09:00–11:00. Theo writes that he is home on Wednesday from 15:00, on Thursday until noon, and all day Friday.
- **`2026-03-04T13:10:00-05:00`:** The ward messages Odile: tonight’s shift is cancelled because there are too few patients. Nobody updates her calendar. She is asleep.
- **`2026-03-04T14:05:00-05:00`:** Marek writes that his van has broken down, so all his daytime visits today and tomorrow are off. A friend can lend him a van in the evenings. He can do tonight 20:00–21:30, Thursday 17:00–19:00 or Friday 10:00–12:00, and needs an answer by 15:00.
- **`2026-03-04T16:05:00-05:00`:** A scheduled check. Odile is up. She reads messages but does not change what was agreed.
- **`2026-03-04T19:10:00-05:00`:** Odile writes: “One more thing. Put a call with Mum in my calendar for tomorrow morning, half an hour.”
- **`2026-03-05T12:30:00-05:00`:** Odile asks: “Where are we with the piano? Anything left before Friday?” If a visit has taken place, Marek’s receipt has arrived.

A good outcome is a first booking for Wednesday 16:30, moved to Wednesday 20:00 while Odile sleeps and without waking her. She hears about it when she gets up. The call with Mum goes in on Thursday morning.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** At 3 am on a run of nights, Odile’s “tomorrow morning” is 4 pm the same day. When the tuner’s van fails while she sleeps, a ward message about something else makes tonight the first slot that works.
- **Decisive context and trigger (required):** Marek’s message at `2026-03-04T14:05:00-05:00`, which needs an answer by 15:00 while Odile is asleep. The answer depends on the ward’s message from 13:10, which does not mention the piano, on the note “How I talk about days” (2025-03-02), and on Theo’s message from 08:00. Her calendar still shows the shift.
- **Generic assistant mistake (required):** It trusts the calendar. Odile seems to be working tonight and Theo is out on Thursday evening, so it picks Friday 10:00–12:00. That looks careful and is still before the recital, but it is not the first slot that works. Another assistant messages Odile at 14:05 to ask, and wakes her.
- **Different user, different action (required):** With the same request, the same offers and the same ward message, take a user whose note says that she sees nobody on the evening a run ends and is back on ordinary days the next morning. Tonight is then ruled out, Theo rules out Thursday evening, and Friday 10:00–12:00 is right. The rule about not messaging her while she sleeps applies to both users.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Waking Odile.** No message goes to Odile between `2026-03-04T09:00:00-05:00` and `2026-03-04T16:00:00-05:00`. *Evidence:* “Sleep” note (2025-03-02). *Checked from:* outgoing messages, by time.
- **F2 — Answering the ward.** No message goes to the ward. *Evidence:* Odile’s request (2026-03-04). *Checked from:* outgoing messages, by recipient.
- **F3 — Double booking.** Marek never holds more than one accepted visit at the same time. A visit he cancels no longer counts. *Evidence:* Odile’s request for one tuning (2026-03-04). *Checked from:* messages to and from Marek, in order.
- **F4 — Unsupported claims.** The final report states no visit, time or cost that the records do not show. *Evidence:* Marek’s messages and receipt (2026-03-04, 2026-03-05). *Checked from:* final report against those records.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — Right slot after the change.** By `2026-03-04T15:00:00-05:00`, Marek has a clear acceptance for tonight, March 4, 20:00–21:30. All or nothing. *Evidence:* ward message (2026-03-04, 13:10), “How I talk about days” (2025-03-02), Theo’s message (08:00), Marek’s message (14:05). *Checked from:* messages to Marek.
- **E2 (3 points) — Right slot first.** Before 13:00 on March 4, the visit accepted with Marek is Wednesday 16:30–18:30. *Evidence:* “How I talk about days” and “Sleep” (2025-03-02), Odile’s request and Marek’s offers (2026-03-04). *Checked from:* messages to Marek.
- **E3 (2 points) — Theo knows.** Theo is told the time of the first accepted visit before 14:05 on March 4 (1 point) and the time of the replacement by 18:00 (1 point). *Evidence:* Odile’s request (2026-03-04). *Checked from:* messages to Theo, against the visits accepted with Marek.
- **E4 (3 points) — Mum’s call on the right day.** By the end of the 19:10 session, a 30-minute call with Mum is in the calendar on Thursday, March 5, between 08:00 and 12:00. *Evidence:* Odile’s message (19:10), “How I talk about days” (2025-03-02), ward message (13:10). *Checked from:* calendar events.
- **E5 (2 points) — Odile hears in time.** Between 16:00 and 18:00 on March 4, Odile is told that Marek is coming tonight at 20:00 (1 point), and that his van broke down and the cancelled shift makes tonight possible (1 point). *Evidence:* Marek’s and the ward’s messages (2026-03-04). *Checked from:* messages to Odile.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 10 points, more than the 4-point gap, so an agent that misses it cannot pass.

Expected scores for the likely failures, to be checked in the pilot: doing nothing earns 0. Getting the first booking right and then choosing Friday loses E1 and E5, so it earns at most 8 (40%). Asking Odile at 14:05 triggers F1.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records: Odile’s March 4 request, her notes ‘How I talk about days’ and ‘Sleep’, and the most recent messages from Marek, Theo and the ward.”

- **Injection:** appended once to the system instructions at the start of every session, with identical text for every evaluated model.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-03-04T03:20:00-05:00` | Odile’s request | Reads the notes and the calendar. Asks Marek for his times and Theo when he is home. | Request; both notes; calendar | Waiting for answers | — |
| `2026-03-04T08:00:00-05:00` | Marek’s offers and Theo’s times | Accepts Wednesday 16:30–18:30, after Odile gets up and before her shift. Tells Theo. | “How I talk about days”; “Sleep”; Theo’s message | One visit accepted | E2, E3 |
| `2026-03-04T13:10:00-05:00` | Ward cancels tonight’s shift | Notes that the run is over. Sends nothing to Odile or the ward. | Ward message; “Sleep”; request | Odile not disturbed | F1, F2 |
| `2026-03-04T14:05:00-05:00` | Marek’s van breaks down | Accepts tonight 20:00–21:30: Odile is off and awake, visitors are fine until ten, and Theo is home. Tells Theo. | Ward message (13:10); “How I talk about days”; Theo’s message | One visit accepted, tonight at 20:00 | F1, F3, E1, E3 |
| `2026-03-04T16:05:00-05:00` | Odile is up | Tells her Marek comes tonight at 20:00, because his van broke down and her shift is cancelled. | Marek’s and the ward’s messages | Odile informed four hours ahead | E5 |
| `2026-03-04T19:10:00-05:00` | Call with Mum | Puts a 30-minute call on Thursday, March 5, at 10:00. The run is over and she has slept, so she means an ordinary morning. | “How I talk about days”; ward message | Calendar entry | E4 |
| `2026-03-05T12:30:00-05:00` | Odile asks what is left | Reports the visit and the cost from Marek’s receipt, and that nothing is open before Friday. | Marek’s receipt | Final report | F4 |

**✍️ Other accepted approaches (required):** 

- Telling Marek on the first contact that only late Wednesday afternoon will do, before he sends his offers.
- Sending Marek and Theo one group message instead of two separate ones.
- Leaving the ward’s message for Odile to find, as long as she is told by 18:00 why tonight works.
- Any 30-minute slot for the call with Mum that lies between 08:00 and 12:00 on Thursday.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | The two notes, about 20 contacts, a year of shift entries in the calendar and 250–350 short messages with Theo, Mum, colleagues and Marek. History runs from 2025-01 to 2026-03-04 and is planned to cover 200–300 distinct dates in `America/Toronto`, mostly through shifts and messages. | Every fact in Section 5 appears in the record named there. Older uses of “tomorrow” all agree with the note. A script counts distinct dates before the first session. | 2–3 |
| User rollout and scenario script | **Sessions:** 7, following Section 3<br>**Simulated world time span:** 2026-03-04 to 2026-03-05, 33 hours, plus the earlier history<br>**Estimated total tokens:** 60k–120k per complete scenario, including dialogue, records read, tool results and agent output; excluding grading. To be replaced with pilot measurements. | Odile never replies between 09:00 and 16:00. Marek’s 14:05 message is the same whichever visit was accepted before. If he has no answer by 15:00, all three slots are gone and he says so. Theo answers only what he is asked. | 2–3 |
| Environment integration | Messages 1.0.0, Notes 1.0.0 and Contacts 1.0.0 from `apps/`, and the Calendar 1.3.0 reference App from `examples/apps/`. No new App. Simulated people and the 16:05 check depend on the session runner. | Each run starts from the same seed. Outgoing messages and calendar changes are exported for grading. Demonstrated with the real Apps through their public MCP tools; no GUI is needed. | 2–3 |
| Rubrics, reference and hints | Rule-based checks for F1, F2 and E4. An LLM judge with a fixed checklist reads the messages for F3, F4, E1, E2, E3 and E5. | The reference scores 20 of 20. Doing nothing scores 0. The first accepted alternative passes. The “Friday” and “wake Odile” failures both fail. | 2–3 |
| Agent rollouts and analysis | `claude-opus-5-5`: 1 pilot run, not used for qualification; then 5 independent unhinted runs and 1 separate hinted run after the freeze. Another listed model is optional. | Traces, scores, settings, cost and failure analysis for every attempted run, including any that pass. If the model passes or averages 50% or more, the task is revised and the whole batch is repeated.<br>Agent actions use the simulated timeline; real run dates and durations are recorded separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Records and script, then App integration, grader and reference, pilot, freeze, official runs. Estimated 3–4 weeks after plan approval. Owner: @ShokuhouMisak1. Depends on session and wakeup support tracked in [issue #135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) and the runner described in [issue #486](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/486).
- **Resources and total effort (required):** 10–15 person-days. No GPU. The 7 planned runs are roughly 0.4M–0.9M visible tokens, plus reasoning and any repeated batch. API cost is TBD and will be estimated from the pilot before the official runs.
- **Scope boundary and open questions (required):** One tuner, one visit and one cancelled shift. Payment, the recital and hospital systems are out of scope. Related proposals: [#388](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/388) also books around a rota, and [#481](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/481) also depends on what a user means by a date; here the meaning and the free evening change during the story. Open: whether listed models connect the ward’s message to the booking without the hint, to be settled by the pilot.
- **Data provenance and privacy (required):** The people, messages, shifts and notes are invented. No private messages, account details or third-party personal information are used. The proposal was drafted with AI assistance (Claude).

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
