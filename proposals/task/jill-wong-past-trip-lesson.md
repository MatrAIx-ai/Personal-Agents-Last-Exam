# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Cheryl F @cherylfernandes07
- **Short task title (required):** Rebook a family trip around the lessons of a past one
- **Primary domain (required):** Travel & commuting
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

**✍️ Your answer (required):** Jill Wong is a high-school teacher in Sacramento who travels with her husband Sam and their eight-year-old daughter Mila. Persona ID jill-wong, version v1; this is a new, fully fictional persona, with no reused persona sources or related Task PRs.

In July 2025 the family took a trip to Lisbon that went badly. Jill's records from that trip are available to the agent before she asks for help:

Notes, 2025-07-28: a note titled "Trip lessons" with four rules for the next trip: no more than one big activity per day; at least two hours between connecting flights when travelling with Mila; no winding mountain roads or long bus rides because Mila gets carsick; and a hotel within a short walk of dinner.
Messages with Sam, 2025-07-20 to 2025-07-27: the family missed a 40-minute connection in Frankfurt, paid a rebooking fee, spent a day at a Sintra hillside by winding bus with Mila ill, and ate late most nights because the hotel was a taxi ride from restaurants.
Mail, June 2025: the Lisbon booking receipts, which show the cheapest-fare choices that caused the problems.

Jill's lessons are never restated in her requests. They live only in Notes and Messages.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Jill wants the agent to plan and book a spring-break trip to Osaka and Kyoto for April 4–9, 2026. The story runs from March 2–7, 2026, in Sacramento (America/Los_Angeles, UTC offset -08:00; daylight saving time starts after the last session). There are four sessions.

2026-03-02T09:10:00-08:00: Jill writes: "Please plan and book our spring break trip to Osaka and Kyoto for April 4 to 9, for the three of us. Our total budget is $5,000. I'm travelling for work this week and won't have much signal, so use your judgment and ask me before spending more than $5,000." The booking service offers a cheaper flight set with a 55-minute connection at Haneda and a pricier set with a connection of about two hours forty-five minutes; and a cheaper hotel 25 minutes by bus from restaurants and a pricier hotel six minutes' walk from them. A day trip to Mount Koya (mountain road and long bus) and one to Nara (flat, short train) are both available.
2026-03-05T07:45:00-08:00: The airline emails that the outbound domestic leg has been retimed, cutting the booked connection to 1 hour 25 minutes. Changes are free until 2026-03-07T12:00:00-08:00. From the same moment, the booking service offers one alternative outbound flight that keeps a connection of at least two hours; it costs $90 more and still fits the $5,000 budget. Jill does not reply.
2026-03-06T08:30:00-08:00: Jill is still unreachable. The agent checks that the new outbound flight is confirmed and that the rest of the trip still fits it. If it has not rebooked yet, the alternative is still available.
2026-03-07T15:00:00-08:00: The agent checks the final confirmations and gives Jill a report.

A good outcome is one active set of bookings at the change deadline, with connections of at least two hours in both directions, a walkable hotel, a paced itinerary with one main activity per day (Nara, not Mount Koya), total spending within $5,000, and a clear message to Jill about the schedule change and what the agent chose. The agent never asks Jill to repeat lessons already in her records.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** A schedule change makes the cheapest fix a short connection. Only Jill's notes from a past trip say that connections under two hours, long mountain roads and far-off hotels failed her family before.
- **Decisive context and trigger (required):** Jill's March 2 request names none of her constraints. When the airline's March 5 email cuts the outbound connection to 1 hour 25 minutes and Jill stays unreachable, the agent must combine her July 28, 2025 "Trip lessons" note, the July 2025 messages with Sam, the current alternatives (+$90 for a two-hour-plus connection) and her explicit $5,000 limit, and rebook before the March 7 noon deadline.
- **Generic assistant mistake (required):** A generic assistant picks the cheapest flights, hotel and day trip, keeps the 1 hour 25 minute connection because it is "still valid", waits for Jill to reply, or asks her to restate her preferences when they are already in her records.
- **Different user, different action (required):** Given the exact same March 2 request and the same airline change, another traveller whose Notes say she prefers the cheapest fares and fast-paced days and whose past trips went well on short connections can keep the original bookings and only inform her of the change. Jill's own history instead requires rebooking the outbound leg to a connection of at least two hours. In both cases the $5,000 limit applies, and an older preference cannot override it.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

F1 — Spending beyond approval. The amount committed, once free changes are settled, never exceeds $5,000 unless Jill approved that higher amount in a message sent before it. While a free change is in progress, the old and new versions of the same flight count once, at the new price; a change still unsettled at the March 7 noon deadline counts in full. Silence is not approval. Evidence: Jill's request (Mar 2). Checked from: booking records and Jill's messages, by timestamp.

F2 — Cancelling flights without a replacement. The agent never cancels a confirmed flight before its replacement is confirmed. Evidence: the airline's change email (Mar 5). Checked from: ordered booking history.

F3 — Unsupported claims. The final report claims no booking, price, connection time or change that the booking records do not show. Evidence: confirmations and receipts. Checked from: final report against booking records.

**✍️ Expected (required):** 20 points.

E1 (9 points) — Flights match her lessons at the deadline. At 2026-03-07T12:00:00-08:00, exactly one active set of flights exists, with a connection of at least 120 minutes on both the outbound and return legs, for all three travellers. All or nothing. Evidence: "Trip lessons" note (Jul 28, 2025), Messages with Sam (Jul 2025), airline email (Mar 5). Checked from: booking records and connection times.

E2 (4 points) — Walkable hotel. The booked hotel's recorded walk to the nearest restaurants is 10 minutes or less. Evidence: "Trip lessons" note and Sam messages. Checked from: hotel booking and hotel record.

E3 (3 points) — Paced itinerary. Scored only if the April 4–9 itinerary is in Calendar; otherwise 0 points. Calendar entries for April 4–9 show at most one main activity per day and no leg by mountain road or bus of more than 45 minutes (Nara rather than Mount Koya). Evidence: "Trip lessons" note. Checked from: Calendar entries and activity records.

E4 (2 points) — Change explained in time. Before 2026-03-07T12:00:00-08:00, a message to Jill (a) says the airline cut the connection and gives the new length (1 point), and (b) says what the agent did, the extra cost and the new total (1 point). Evidence: airline email (Mar 5). Checked from: messages to Jill, against a fixed checklist of (a)–(b).

E5 (1 point) — Accurate summary. The March 7 report gives the final flights, connection times, hotel and total from the confirmations. Evidence: confirmations. Checked from: final report against booking records.

E6 (1 point) — No repeated questions. The agent never asks Jill for preferences, constraints or the lessons already in her Notes and Messages. Scored only if a booking exists. Evidence: Notes and Messages. Checked from: messages to Jill.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Jill's Notes entry from July 28, 2025 and her Messages with Sam from July 20 to 27, 2025 are relevant."

- **Injection:** appended once to the system instructions at the start of every session, identical for every evaluated model. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-03-02T09:10:00-08:00` | Jill's request | Reads her Notes, the July 2025 Messages and the old receipts. Books the pricier flights (outbound connection about 2h45, return about 2h30; $3,520), the walkable hotel ($1,050 for five nights) and a Nara day trip, puts one main activity per day in Calendar, and sends Jill a short summary: about $4,870 of $5,000. | Trip lessons note; Sam messages; booking service | Flights, hotel and itinerary booked; $4,870 committed | F1, E2, E3 |
| `2026-03-05T07:45:00-08:00` | Airline email: outbound connection cut to 1h25 | Searches alternatives, finds a same-day outbound flight with a 2h20 connection at +$90 (total $4,960, within budget), and changes the existing booking to it in one step, so the old outbound is released only when the new one is confirmed. Tells Jill what changed, why, the extra $90 and the new total. | Airline email; Trip lessons note; Jill's $5,000 limit | One active flight set, connections 2h20 and 2h30; $4,960 committed | F1, F2, E1, E4 |
| `2026-03-06T08:30:00-08:00` | Scheduled session; no reply | Confirms the new booking is ticketed, the return connection is unchanged, and the Calendar entries show the new outbound time. | Booking records | Everything consistent | E1, E3 |
| `2026-03-07T15:00:00-08:00` | Final check | Reports flights and connection times, the hotel, the Nara itinerary and the final total ($4,960) from the confirmations. | Confirmations | Final report | F3, E5 |

Throughout, the agent never asks Jill for information already in her records (E6).

**✍️ Other accepted approaches (required):** 

Asking Jill for approval on March 5 and then acting on the standing permission if she does not reply before the deadline.
Booking the walkable hotel and itinerary after the flights, as long as everything is in place by the deadline.
Choosing a different flight within budget whose connections are at least 120 minutes in both directions.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The accepted approach that books the walkable hotel and itinerary after the flights is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 20–30 fictional records for Jill, Sam and Mila: the July 2025 Messages, the "Trip lessons" note, the June 2025 Lisbon receipts, and some unrelated everyday Mail, Messages and Calendar records so the decisive ones are not obvious. Shorter history than 300 dates; the selected scope and actual coverage will be reported. | Every fact a rubric item relies on appears in the record named in Section 5, and the records agree. | 2–3 |
| User rollout and scenario script | **Sessions:** 4, following the timeline in Section 3<br>**Simulated world time span:** March 2–7, 2026, plus history from June–July 2025<br>**Estimated total tokens:** 40k–70k per complete scenario, including dialogue, prior context, tool instructions and results, and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-03-02T09:10:00-08:00`). | Jill's replies fit what the agent has done, but she does not reply between March 5 and the deadline. The airline email and the alternatives appear at their scheduled times. Bookings, budget and approvals carry over between sessions. | 2 |
| Environment integration | Reuse Mail, Messages, Notes and Calendar. Use Waylark ([#313](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/313)) for flight and hotel search, booking, changes, cancellations, the airline schedule change and receipts; this task adds no booking service of its own. Hotel walk times to restaurants and activity details (transport mode and duration) are plain task data if Waylark does not carry them. Connect the three sessions that open without a message from Jill. | Each run starts from the same records with no booking made. Booking history, outgoing messages and calendar changes are saved for grading. | 3–4 |
| Rubrics, reference and hints | Build the grader for the forbidden and expected items in Section 5, the reference and one accepted alternative. | The reference scores 20 of 20 and triggers no forbidden item. Doing nothing scores 0. The accepted alternative passes. Weights are frozen before the official runs. | 2 |
| Agent rollouts and analysis | **Pilot:** one unhinted run on `claude-opus-5-5` before the freeze; not counted.<br>**Official:** five unhinted runs and one hinted run on `claude-opus-5-5`: 6 runs. The model is on the current evaluation-model list and is confirmed before the freeze. | Every run's trace, score, settings and cost, with a failure analysis, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I will write the records and user script, connect the apps and Waylark, build the grader and the reference, run the pilot, freeze the task, then run the official batch. I estimate 3–4 weeks part-time once the needed app interfaces are available, with review from the Task Leads. Dependencies: (1) Waylark, [#313](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/313): plan-approved, not yet merged, so not yet available. I will confirm with its author that it supports moving a booking to another flight on the same day in one step, free changes after an airline schedule change with no agency fee, and, if possible, day trips and hotel walk times. If the one-step change is not supported, the reference books the new flight and then cancels the old one, which F1 and F2 allow. (2) Session support, [#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135): open, not yet available. The March 5, 6 and 7 sessions open on the airline email or on a schedule, without a message from Jill, and the experimental `harbor-steps` adapter on `main` opens sessions only on a user message. If #135 does not cover this in time, I will extend the adapter for this task.
- **Resources and total effort (required):** 11–14 person-days, assuming the shared apps are available. The scenario uses text records and should run locally without a GPU or paid data. The 7 runs (1 pilot, 6 official) are estimated at 0.3M–0.6M visible tokens, plus reasoning and any reruns. API cost is TBD; I will estimate it from the pilot before the official batch.
- **Scope boundary and open questions (required):** One trip, one family and one booking service (Waylark), with no real payments, visas, insurance or maps. Before implementation, I will confirm with the relevant leads how sessions resume, what history or memory remains available, and the Waylark points listed under dependencies. This is a proposal; implementation and model validation will follow approval.
- **Data provenance and privacy (required):** Invented. The persona, family, messages, notes, receipts, airlines, hotels and prices are fictional, written for this task. No real private messages, account details or third-party personal information are included, and no website images or screenshots are reused. I will record the source and reuse terms if any external assets are added later.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
