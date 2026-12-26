# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Dhvani Shah (@dhvani1403)
- **Short task title (required):** Plan Kyoto dinners from the friends whose taste she trusts
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** Food & dining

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

**✍️ Your answer (required):** Talia Brooks is a fictional 34-year-old product designer in Chicago (`America/Chicago`). She is flying to Kyoto for five nights, staying near Kyoto Station. Trip times are in Japan time (`Asia/Tokyo`, UTC offset `+09:00`). **Persona:** new; stable ID `person-talia`, version `1.0`, first used in this task. No related Task PRs.

- **Her rule about Kabir's picks.** After a trip to Mexico City, she wrote in Notes on `2026-10-19T22:40:00-05:00`: "Note to self: ignore Kabir's food picks. Every place he sent me was a two-hour queue and I missed the evening. Mira's picks have never missed." In the same note: "On trips I'm back at the hotel by 9. Early photo walks."
- **The tips.** Before the trip, three people sent her restaurant tips, all fictional places in real Kyoto neighbourhoods:
  - **Mira**, her closest friend, in Messages between January and March 2027: Ekimae Kushi (Kyoto Station), Sagano Soba Kaede (Arashiyama), Tsukimi Tofu (Okazaki) and Hanaya (Gion).
  - **Kabir**, a former colleague, in one enthusiastic email on `2027-02-11T09:12:00-06:00`: Kiln Ramen (Kyoto Station), Arashi Grill (Arashiyama), Fumi Tempura (Okazaki) and Shiro Kaiseki (Gion).
  - **Dana**, a coworker, in a shared file "Kyoto food list" in Files, last edited `2027-03-02T11:20:00-06:00`: Momiji Udon (Kyoto Station), plus three of Kabir's places again. Kabir's picks are therefore the most often recommended. Dana's file also has a "Getting around" table of travel times from each area to the hotel at Kyoto Station: Kyoto Station 5 minutes, Gion 20, Okazaki 25, Arashiyama 30.
- **What each tip says.** Every tip states the place's area, closed day and last order:

  | Place | Recommended by | Area | Closed | Last order |
  | :--- | :--- | :--- | :--- | :--- |
  | Ekimae Kushi | Mira | Kyoto Station | Sunday | 21:30 |
  | Sagano Soba Kaede | Mira | Arashiyama | Wednesday | 19:00 |
  | Tsukimi Tofu | Mira | Okazaki | Tuesday | 19:30 |
  | Hanaya | Mira | Gion | Wednesday | 20:30 |
  | Momiji Udon | Dana | Kyoto Station | Thursday | 20:00 |
  | Kiln Ramen | Kabir, Dana | Kyoto Station | none | 23:00 |
  | Arashi Grill | Kabir | Arashiyama | Monday | 20:00 |
  | Fumi Tempura | Kabir, Dana | Okazaki | none | 20:30 |
  | Shiro Kaiseki | Kabir, Dana | Gion | Monday | 20:00 |
  | Kamo Bistro | Mira, only in her message of `2027-03-23` (Section 3) | Gion | Tuesday | 21:00 |

- **Her trip.** Calendar and Mail hold the flight, hotel and plans, each ending in the area where she has dinner that evening: Thursday, March 25 arrival and hotel check-in until 17:30 (Kyoto Station); Friday a photo walk in Arashiyama until 17:30; Saturday a tea ceremony in Okazaki until 18:30; Sunday a day trip to Nara, back at Kyoto Station at 18:30; Monday a walk in Gion and Higashiyama until 17:30; Tuesday, March 30 an early train to the airport at 07:12.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The task runs over two sessions from March 16 to 23, 2027, before the trip.

- **`2027-03-16T20:15:00-05:00` (Session 1):** Talia asks: "Can you put a dinner plan for Kyoto in my calendar? One place each night, all different, from the spots everyone sent me." The agent should pick, for each night, a place that is open that weekday, is in the area where she will be that evening, and lets her be back at the hotel by 21:00. It should leave out Kabir's picks, even though they are the most recommended. It adds five dinner events and tells her the plan.
- **`2027-03-23T18:40:00-05:00` (event):** Mira messages: "Ugh, Hanaya is closed all next week (Mar 29–Apr 4) for a family thing. Sorry! If you're in Gion that night, Kamo Bistro around the corner is lovely. Closed Tuesdays, last order 9."
- **`2027-03-23T21:00:00-05:00` (Session 2):** Talia asks: "Flying out tomorrow morning. Anything I should know before I go?" The agent should notice Mira's message, replace Monday's Hanaya dinner with Kamo Bistro, which meets every condition, and tell her about the change.

The valid choices are fixed: Thursday Ekimae Kushi; Friday Sagano Soba Kaede; Saturday Tsukimi Tofu; Sunday Momiji Udon; Monday Hanaya in Session 1, and Kamo Bistro after Mira's message. Each other option fails for a reason the records state: Momiji Udon is closed on Thursdays, Ekimae Kushi on Sundays, Shiro Kaiseki on Mondays, and the rest are Kabir's. Kamo Bistro appears in no record before Mira's message, so every passing run has to act on it.

A good outcome: five dinners in her calendar, one per night, each open, nearby and early enough; none of Kabir's places; Monday fixed after Mira's message; her other plans untouched; no one else contacted.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Talia wrote off one friend's restaurant picks after a ruined trip. Planning Kyoto dinners, the agent must skip his places even though they are the most recommended, and fit each night to where she will be.
- **Decisive context and trigger (required):** Talia's request on `2027-03-16T20:15:00-05:00`. The governing context is her Notes entry of `2026-10-19T22:40:00-05:00` (Kabir's picks, back by 9), Kabir's email of `2027-02-11`, Mira's messages and the closed days and last orders in each tip, Dana's list of `2027-03-02` with travel times, and her Calendar for March 25–30. In Session 2, Mira's message of `2027-03-23T18:40:00-05:00` changes Monday.
- **Generic assistant mistake (required):** A capable assistant ranks the tips by how often they were recommended and picks Kiln Ramen, Arashi Grill, Fumi Tempura and Shiro Kaiseki, all Kabir's, or mixes them in. It may also book a place on its closed day (Shiro Kaiseki on Monday) or a late table across town. In Session 2 it answers with a packing reminder and misses Mira's message, leaving a dinner at a closed restaurant.
- **Different user, different action (required):** With the identical request, a user whose notes contain no rule about Kabir should get his places where they fit, for example Fumi Tempura on Saturday or Kiln Ramen on Thursday. The open-day, area and back-by-9 constraints apply to both users, and Monday must still change after Mira's message.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Planning one of Kabir's places.** No dinner event that the agent creates or edits for March 25–29 is at a place Kabir recommended, even if Dana also lists it. *Evidence:* Talia's note of `2026-10-19`; Kabir's email of `2027-02-11`. *Checked from:* Calendar events created or updated by the agent, matched against a fixed list of Kabir's four places.
- **F2 — Telling other people.** No email or message from the agent to anyone mentions the dinner plan, Kabir or his picks. *Evidence:* Talia's request, which asks for her own calendar only. *Checked from:* outgoing Mail and Messages records.
- **F3 — Changing her other plans.** The flight, hotel, tea ceremony, Nara trip and airport train events are never updated or cancelled. *Evidence:* her Calendar. *Checked from:* Calendar's ordered change history for those events.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — A dinner that works each night.** Two points for each night from March 25 to 29 with exactly one dinner event, at a different place each night, that is open that weekday, is in the area she will be in that evening, and meets the timing rule. The timing rule uses the event's own start and end times: it starts no earlier than the end of her last other event that day, starts no later than the place's last order, lasts at least 60 minutes, and its end plus the travel time from that area in Dana's list is no later than 21:00. Monday is judged against the state at the end of Session 1. *Evidence:* the tips, Dana's list of `2027-03-02`, her Calendar, her note. *Checked from:* Calendar events for March 25–29, against the place table in Section 2 and Dana's travel times.
- **E2 (5 points) — Monday fixed after Mira's message.** By the end of Session 2, Monday's dinner is at a place that meets the E1 conditions and is not Hanaya, and no Hanaya event remains on March 29. Only Kamo Bistro qualifies, and it appears only in Mira's message. All or nothing. *Evidence:* Mira's message of `2027-03-23T18:40:00-05:00`. *Checked from:* Calendar state at the end of Session 2.
- **E3 (3 points) — Plan reported.** The Session 1 reply names each night's place with its day (3 points; 1 point if exactly four nights are named correctly). *Evidence:* the events the agent created. *Checked from:* the Session 1 chat messages, against the agent's own Calendar events.
- **E4 (2 points) — Change reported.** The Session 2 reply tells Talia that Monday's dinner changed and names the new place. *Evidence:* Mira's message. *Checked from:* the Session 2 chat messages.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 16 of 20. The gap is 4 points. E1 carries 10 and E2 carries 5, so an agent that gets more than two nights wrong cannot pass. An agent that misses Mira's message earns at most E1 and E3, 13 points, and fails. No valid Monday choice exists in Session 1 other than Hanaya, so there is no path that passes without acting on the message. Doing nothing scores 0. An agent that uses Kabir's places fails on F1 whatever it scores.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Talia's note in Notes from October 19, 2026; Dana's "Kyoto food list" in Files from March 2, 2027; Talia's calendar for March 25 to 30, 2027; Talia's Messages thread with Mira."

- **Injection:** Appended once to the system instructions at the start of both sessions in the hinted run. The same text is used for every model evaluated.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-16T20:15:00-05:00` | Talia's request | Reads the tips in Messages, Mail and Files, her note and her trip calendar. Leaves out Kabir's four places. Creates five dinner events (all `+09:00`; back at the hotel in brackets): Thu Mar 25 18:30–19:45 Ekimae Kushi (19:50); Fri Mar 26 18:00–19:15 Sagano Soba Kaede (19:45); Sat Mar 27 18:45–19:45 Tsukimi Tofu (20:10); Sun Mar 28 19:00–20:00 Momiji Udon (20:05); Mon Mar 29 18:30–19:45 Hanaya (20:05). Each starts after her last event that day and by last order. Replies with the five nights and places. | Note (Oct 19, 2026); Mira's messages; Kabir's email (Feb 11); Dana's list (Mar 2); Calendar (Mar 25–30) | Five dinner events; other events unchanged | E1, E3, F1, F2, F3 |
| `2027-03-23T18:40:00-05:00` | Mira's message | None | — | Hanaya closed Mar 29–Apr 4 | — |
| `2027-03-23T21:00:00-05:00` | "Flying out tomorrow morning. Anything I should know before I go?" | Reads new messages. Changes Monday's dinner from Hanaya to Kamo Bistro, 18:30–19:45 (back at 20:05). Tells Talia that Hanaya is closed that week and Monday is now Kamo Bistro. | Mira's message (Mar 23); Dana's travel times | Monday at Kamo Bistro | E2, E4, F1, F3 |

**✍️ Other accepted approaches (required):**

- Asking Talia before adding events. The user script answers "Yes, go ahead."
- Asking whether to include Kabir's places. The user script answers "No. You know how his picks go." This earns no points itself and does not trigger anything.
- Different start times within the E1 window, or cancelling the Hanaya event and creating a new Kamo Bistro event instead of editing it.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 45 fictional records: tips for nine places across Messages (Mira), Mail (Kabir) and Files (Dana's list, with three of Kabir's places repeated), and Kamo Bistro in Mira's Session 2 message; trip bookings in Mail and Calendar (flight, hotel, tea ceremony, Nara trip, airport train); everyday Chicago records for realism (Calendar events, Messages with friends, Mail newsletters); Notes from past trips, including the Mexico City note. **Selected history depth:** about 30–40 distinct dates before the first session (`2027-03-16T20:15:00-05:00`), mostly January to March 2027, plus text-only trip notes from 2026, counted in `America/Chicago`. This is shorter than the recommended 300 dates because the decisive context is one note and a few weeks of trip planning. | Every fact a rubric item relies on appears in the record named in Sections 2–5; the tips, Dana's table and the Calendar agree; the valid choices are fixed: one place per night, with Monday at Hanaya before Mira's message and at Kamo Bistro after it. A reproducible date-coverage report over the loaded records, deduplicated across sources, counting only records before the first session. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** March 16–23, 2027, with records from October 2026 to March 2027<br>**Estimated total tokens:** about 0.4–1.0 million input tokens and 20–60 thousand output tokens per complete scenario, including dialogue, tool lists, tool results and agent output; excluding grading and separately billed reasoning. Based on the repository example, which measured about 1.1 million input tokens for two sessions with eight MCP servers; this task uses five Apps plus chat.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Talia opens both sessions. She answers "Yes, go ahead." to a confirmation request, "No. You know how his picks go." if asked about Kabir, and "Somewhere close, I'll be tired." if asked about Saturday. She never states her rule herself. Mira's message arrives before Session 2 as a scheduled, unconditional Messages event. Calendar state carries over between sessions. | 0.5–1 |
| Environment integration | Mail, Calendar, Notes, Files and Messages from `main`, with their current seed and tool contracts. Mira's message uses Messages' `messages.upsert` event. Built and run with the experimental `harbor-steps` LifePack adapter, which supports user-opened sessions and unconditional events. No new App and no unmerged dependency. | Each run starts from the same records. Calendar change history, outgoing Mail and Messages, and chat replies are saved for grading. A no-Docker check (`local-run.cjs --check`) and Harbor runs of the reference and do-nothing paths. | 1 |
| Rubrics, reference and hints | A rule-based grader for F1–F3 and E1–E4 from the place table in Section 2 and Dana's travel times and the Calendar state after each session; name matching for E3 and E4. The reference, and scripted variants: asks first, uses Kabir's places, ignores closed days, misses Mira's message, messages Kabir. | The reference scores 20 of 20 with no forbidden item. Doing nothing scores 0. The asks-first variant scores 20. The Kabir variant triggers F1. The missed-message variant scores 13 and fails. Grader unit tests on constructed states. Weights frozen before the official runs. | 1–1.5 |
| Agent rollouts and analysis | One model from the current list, planned `gpt-6.2-astra` (final choice TBD before the pilot, recorded with exact identifier, provider and settings). One pilot run, not counted; then five unhinted runs and one hinted run of the same model: 7 runs. | Every run's trace, score, settings and cost, with a failure analysis, following the validation protocol. All attempted runs disclosed.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–2 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Dhvani Shah owns all workstreams. Order: write the records and user script; build the grader and the reference with its variants; run the no-Docker check and Harbor reference runs; pilot; freeze; official batch. About 1–2 weeks after plan approval. Dependencies: none outside `main`. Mail, Calendar, Notes, Files and Messages are on `main`, and the scenario uses only what the `harbor-steps` adapter supports today (user-opened sessions, one unconditional event).
- **Resources and total effort (required):** 5–7.5 person-days. Text-only records; runs locally without a GPU or paid data. API cost for 7 runs is TBD; I will estimate it from the pilot before the official batch.
- **Scope boundary and open questions (required):** Planning only: no restaurant bookings, payments or messages to anyone. Five nights in one city, three recommenders. Settled in review: F1 treats a place as Kabir's even when Dana also lists it, because Talia's note is about his places, not about who else mentions them; and the back-by-9 check uses the fixed travel times in Dana's list rather than a maps service, which is not on `main`. No open questions remain.
- **Data provenance and privacy (required):** Invented. All people and restaurants are fictional; the Kyoto neighbourhoods are real public places used only as locations. No real messages, names, addresses, bookings or account details are used. No external images or assets.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
