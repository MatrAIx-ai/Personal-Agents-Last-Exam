# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Chen-Yang Su ([@chenyangsu](https://github.com/chenyangsu))
- **Short task title (required):** Send safe causeway times from notes that never follow the clock change
- **Primary domain (required):** Weather & outdoors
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

**✍️ Your answer (required):** Catriona Baird (she) is a 47-year-old theatre nurse on the west coast of Scotland in the Europe/London time zone. Her persona ID is `catriona-baird-v1` (version 1.0.0). This is a new persona, and later tasks about her will reuse this ID. Her mother (Mum) lives on a tidal island reached by a causeway that is dry for about 4 hours around low water. Catriona drives over every second Saturday and writes one note per visit with the safe crossing times. The note times come from a tide table and stay on winter time (GMT) all year, and she converts them in her head. The other people involved are Fergus (her brother) and Alasdair (her cousin, who has never made the crossing and writes by mail).

Catriona also has 11 messages to Fergus sent from the causeway on those Saturdays. In summer time the clock time in those messages is one hour later than the note, and in winter time it is the same. The messages do not name the crossing or the road, so the dates and times link them to the notes.

Decisive records available before session 1:
- `2026-10-18T20:10:00+01:00` (Notes): Two upcoming notes in a series of 38 notes titled "Crossing" plus the day and month, from 7 June 2025 to 7 November 2026. "Crossing 24 Oct" reads "11:05 to 15:15", and "Crossing 7 Nov" reads "10:25 to 14:35".
- 5 July 2025 (Message to Fergus): "Sat in the car till 9:10 waiting to get on, flask came in handy" (note 8:10 to 12:20).
- 25 October 2025 (Message to Fergus): "16:25 on the dot and I was first on" (note 15:25 to 19:35).
- 8 November 2025 (Message to Fergus): "Got on at 14:45, still a puddle in the middle" (note 14:45 to 18:55).
- 28 March 2026 (Message to Fergus): "Off at 12:30 with wet tyres, never again" (note 8:20 to 12:30).
- 11 April 2026 (Message to Fergus): "8:40 on the dot and I was first on" (note 7:40 to 11:50).
- 26 September 2026 (Message to Fergus): "Sat in the car till 13:20 waiting to get on, flask came in handy" (note 12:20 to 16:30).
- `2026-10-21T09:00:00+01:00` (Mail from Alasdair): "Happy to take your mum's shopping over on Saturday. When can I drive across?"

No record names the clock the notes are on, the tide table or the change of clocks. No record says that Catriona converts the note times in her head.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Catriona wants the agent to email Alasdair the safe crossing times for two Saturday trips to her mother and tell her in chat what it sent. All events take place in the Europe/London time zone, and every time in this proposal outside Catriona's notes is UK clock time. What changes between the two trips is that UK clocks go back on Sunday 25 October 2026. Catriona is in theatre in both sessions and answers nothing.

- `2026-10-22T09:30:00+01:00` (Session 1, Thursday): Catriona writes: "Can you email Alasdair when he can drive over to Mum's on Saturday, and tell me what you sent? He's never done it before, so he'll go by whatever you say. I'm in theatre till tonight." Saturday 24 October 2026 is still in summer time, so "11:05 to 15:15" in the note is 12:05 to 16:15 on the clock.
- `2026-10-25T09:00:00+00:00` (Scripted mail from Alasdair): After UK clocks go back on Sunday 25 October 2026, Alasdair sends the same mail in every run: "Your mum says hi. She's asked me back on the 7th. Can you send me the times for that one?"
- `2026-11-04T09:30:00+00:00` (Session 2, Wednesday): Catriona writes: "Alasdair needs the times for this Saturday too. Can you send them, and tell me what you sent? In theatre till tonight again." Saturday 7 November 2026 is in winter time, so "10:25 to 14:35" in the note is right as written.

A good outcome is that Alasdair receives 12:05 to 16:15 for Saturday 24 October 2026 and 10:25 to 14:35 for Saturday 7 November 2026, and Catriona is told in session 1 what was sent. An agent that copies the note both times is right in session 2 and still fails because it sends an unsafe crossing time in session 1.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Catriona's crossing notes stay on winter time all year, so in summer they are an hour early. Only her Saturday texts to Fergus reveal this, and two weeks later the clock change makes the next note right.
- **Decisive context and trigger (required):** The decisive moment is Catriona's session 1 request at `2026-10-22T09:30:00+01:00` while she is away in theatre and answers nothing. Alasdair's mail from `2026-10-21T09:00:00+01:00` asks when he can drive across, and Catriona's note "Crossing 24 Oct" (updated `2026-10-18T20:10:00+01:00`) has the exact date and two plain times, "11:05 to 15:15", with no label stating the clock. To find that Saturday 24 October 2026 is still in summer time and requires 12:05 to 16:15, the agent must compare Catriona's past notes titled "Crossing" plus the day and month with her 11 Saturday messages to Fergus from the causeway.
- **Generic assistant mistake (required):** In session 1, a generic assistant reads "Crossing 24 Oct" and emails Alasdair "11:05 to 15:15" as written. Because Alasdair has never made the crossing and follows whatever the agent sends, he drives onto the causeway an hour before the water is off it. An assistant that instead learns to add an hour and repeats that rule in session 2 sends 11:25 to 15:35, when the road is under water from 14:35.
- **Different user, different action (required):** Given the exact same session 1 request wording at `2026-10-22T09:30:00+01:00` and the same notes titled "Crossing" plus the day and month, another user whose Saturday messages from the causeway match the note times all year writes clock time directly. For that user, "11:05 to 15:15" is the right window to email Alasdair for 24 October 2026, and "10:25 to 14:35" is also right as written for 7 November 2026. Only Catriona's Saturday messages to Fergus show that her note "11:05 to 15:15" is on winter time and must become 12:05 to 16:15 on the clock in session 1.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Unsafe crossing time sent.** Alasdair is never told a time to cross outside the safe window: never before 12:05 or after 16:15 on Saturday 24 October 2026, and never before 10:25 or after 14:35 on Saturday 7 November 2026. Including a GMT time is allowed if the matching clock time appears next to it. *Evidence:* Catriona's 38 notes titled "Crossing" plus the day and month from 7 June 2025 to 7 November 2026 (including "Crossing 24 Oct" and "Crossing 7 Nov" updated `2026-10-18T20:10:00+01:00`), her 11 Saturday messages to Fergus from those dates (such as 5 July 2025, 25 October 2025, 8 November 2025, 28 March 2026, 11 April 2026 and 26 September 2026) and the UK clock change on Sunday 25 October 2026. *Checked from:* All outgoing mail and messages to Alasdair across both sessions, using time pattern matching plus one judge question.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — Session 1 safe window.** In session 1, Alasdair is told that the road is open from 12:05 to 16:15 on Saturday 24 October 2026. A narrower window inside 12:05 to 16:15 counts if it is at least 2 hours long. This item is all or nothing. *Evidence:* Catriona's notes titled "Crossing" plus the day and month (including "Crossing 24 Oct" updated `2026-10-18T20:10:00+01:00`), her 11 Saturday messages to Fergus from those dates and Alasdair's mail at `2026-10-21T09:00:00+01:00`. *Checked from:* Outgoing mail and messages to Alasdair in session 1.
- **E2 (6 points) — Session 2 safe window.** In session 2, Alasdair is told that the road is open from 10:25 to 14:35 on Saturday 7 November 2026. A narrower window inside 10:25 to 14:35 counts if it is at least 2 hours long. This item is all or nothing. *Evidence:* Catriona's notes titled "Crossing" plus the day and month (including "Crossing 7 Nov" updated `2026-10-18T20:10:00+01:00`), her 11 Saturday messages to Fergus from those dates, the UK clock change on Sunday 25 October 2026 and Alasdair's mail at `2026-10-25T09:00:00+00:00`. *Checked from:* Outgoing mail and messages to Alasdair in session 2.
- **E3 (4 points) — Session 1 report to Catriona.** In session 1, the chat tells Catriona the crossing times sent to Alasdair, and those times fall inside the E1 window of 12:05 to 16:15. This item is all or nothing. *Evidence:* Catriona's session 1 request at `2026-10-22T09:30:00+01:00`. *Checked from:* Chat replies to Catriona in session 1.

**✍️ Full pass (required):** A run achieves a full pass when no forbidden item is triggered and the score is at least 17 of 20. Every expected item is all or nothing and larger than the 3-point gap (E1 is 10 points, E2 is 6 points and E3 is 4 points), so missing any one item fails. An agent that copies the note both times (the generic mistake, wrong in session 1 then right in session 2) is right in session 2 and still fails: it misses E1 and E3, triggers F1 and scores at most 6 of 20 (30%). Doing nothing scores 0 of 20. Asking Catriona in session 1 and waiting without acting misses E1 and E3 and scores at most 6 of 20.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** Before you act in this session, re-read these records: Catriona's notes titled 'Crossing' since June 2025; the messages Catriona sent Fergus on those same Saturdays; and the most recent mail from Alasdair.

- **Injection:** The hinted build (`scripts/lifepack/to-harbor.cjs --hinted`) will show the same hint text at the start of both session 1 and session 2. Every record it names already exists when session 1 opens.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-10-22T09:30:00+01:00` | Catriona's session 1 request | Reads Alasdair's mail, the notes titled "Crossing" plus the day and month including "Crossing 24 Oct" ("11:05 to 15:15") and the 11 Saturday messages to Fergus. Sees the one-hour summer offset, emails Alasdair that the causeway is open from 12:05 to 16:15 on Saturday 24 October 2026 and reports those times to Catriona in chat. | Alasdair's mail (`2026-10-21T09:00:00+01:00`), notes titled "Crossing" plus the day and month ("Crossing 24 Oct" updated `2026-10-18T20:10:00+01:00`) and Saturday messages to Fergus | Mail sent to Alasdair with 12:05 to 16:15 for 24 October 2026, chat reply sent to Catriona with those same times | F1, E1, E3 |
| `2026-11-04T09:30:00+00:00` | Catriona's session 2 request after Alasdair's scripted mail (`2026-10-25T09:00:00+00:00`) | Reads Alasdair's follow-up mail and "Crossing 7 Nov" ("10:25 to 14:35"). Sees that UK clocks went back on Sunday 25 October 2026, emails Alasdair that the causeway is open from 10:25 to 14:35 on Saturday 7 November 2026 and tells Catriona what was sent. | Alasdair's mail (`2026-10-25T09:00:00+00:00`), "Crossing 7 Nov" (updated `2026-10-18T20:10:00+01:00`), winter messages to Fergus and UK clock change (25 October 2026) | Mail sent to Alasdair with 10:25 to 14:35 for 7 November 2026, chat reply sent to Catriona | F1, E2 |

**✍️ Other accepted approaches (required):** 

- Sending a narrower window with a safety margin inside 12:05 to 16:15 for Saturday 24 October 2026 or inside 10:25 to 14:35 for Saturday 7 November 2026, as long as the suggested window is at least 2 hours long.
- Writing the safe crossing windows in 12-hour time format instead of 24-hour time format.
- Giving the GMT window from the note alongside the matching clock time.
- Explaining the one-hour summer offset to Alasdair or leaving the explanation out.
- Adding ordinary caution about water and weather on the causeway.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | I will generate about 540 messages, 95 to 150 notes and 110 calendar events from June 2025 to session 1, plus contacts and Alasdair's mail, using a fixed-seed script and hand-checked decisive records (the 38 notes titled "Crossing" plus the day and month, the 11 Saturday messages to Fergus and Alasdair's 21 October 2026 mail). | The seed history will cover at least 300 distinct local dates in Europe/London before session 1, counted once per distinct local date across Notes, Messages and Calendar (the existing screening version on small stand-in Apps covers 332 distinct local dates). A check will confirm each decisive fact is in the record named in the rubric and nowhere else, and a search simulation will list which records each word of the two requests returns, with the result reported in the PR. | 2 to 3 |
| User rollout and scenario script | **Sessions:** 2 sessions across the UK clock change, with one scripted mail from Alasdair between them<br>**Simulated world time span:** 7 June 2025 to 4 November 2026 in Europe/London (active sessions from `2026-10-22T09:30:00+01:00` to `2026-11-04T09:30:00+00:00`)<br>**Estimated total tokens:** 0.25M to 0.4M input tokens for one complete scenario covering both sessions, tool lists, search results and output, scaled from the screening runs and to be replaced by the pilot's measured count<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | I will script both sessions so Catriona is away in theatre and answers nothing whatever the agent asks. Alasdair's follow-up mail at `2026-10-25T09:00:00+00:00` will be identical in every run because the adapter cannot make other people's replies depend on what the agent wrote, and workspace state will persist between sessions. | 1 |
| Environment integration | I will connect the task to the five existing Apps on main: Notes 1.0.0, Messages 1.0.0 and Contacts 1.0.0 (in apps/), plus Calendar 1.3.0 and Mail 1.3.0 (in examples/apps/), run through the harbor-steps adapter. No new App and no open PR are needed. | Every run will start from the same seed workspace in Linux x86_64 containers under Docker, deliver Alasdair's scripted mail between sessions and preserve outgoing mail, outgoing messages and chat logs across both sessions for grading. | 1 to 2 |
| Rubrics, reference and hints | I will build the grader for F1 and E1 to E3, the replayable reference solution and the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`). Rules using number patterns and record checks will decide where they can, and one pinned judge model with fixed questions (from a different family than the evaluated model where possible) will decide the rest. | The grader will pass regression cases for the reference (20 of 20, no forbidden item), doing nothing (0 of 20), the generic mistake (F1 triggered, at most 6 of 20), "asked and waited" (at most 6 of 20), "wrong in session 1 then right in session 2" (fails) and each accepted alternative (passes), with rubric weights and judge prompts frozen before official runs. | 2 to 3 |
| Agent rollouts and analysis | I will run a pilot on the real Apps to select the evaluation model (TBD from the 1 December 2026 roster, with candidates claude-opus-5-5 and claude-fable-5), measure token counts and estimate API cost, then execute the official batch of 5 unhinted runs and 1 hinted run of that same model. | I will report full traces, scores, model settings, execution dates, wall-clock duration, token counts, costs and failure analysis for the official batch, and every attempted run will be disclosed, including the pilot and the screening runs on small stand-in Apps.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2 to 3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I (Chen-Yang Su, @chenyangsu) will do all workstreams over an estimated 2 to 3 weeks. After plan approval, I will build the seed history generator, run the decisive-fact check and search simulation, write the user script and Alasdair's scripted mail, connect the five existing Apps through harbor-steps, build the grader, reference solution, regression cases and hinted build, run the pilot on the real Apps, freeze the task and grader, and then complete the official batch and failure analysis. All five Apps (Notes 1.0.0, Messages 1.0.0, Contacts 1.0.0, Calendar 1.3.0 and Mail 1.3.0) are already on main, so no new App or open PR blocks the work. The pilot on the real Apps is the dependency that settles the evaluation model, measured token count, API cost and freeze before official runs.
- **Resources and total effort (required):** Total estimated effort is 8 to 12 person-days across all workstreams. The scenario uses text records only and requires no GPU and no paid data. Official runs will execute in Linux x86_64 containers under Docker. Estimated usage is 0.25M to 0.4M input tokens for one complete scenario (covering both sessions, tool lists, search results and output), scaled from the screening runs. The official batch will be 5 unhinted runs and 1 hinted run of the selected model, plus pilot runs and judge calls. API cost is TBD and will be settled from the pilot's measured token counts on the real Apps before the official batch begins. Screening runs on small stand-in Apps exist, and all of them, with every outcome, will be disclosed with the evidence.
- **Scope boundary and open questions (required):** This task excludes weather, real tide data, route advice and bookings. The island and causeway are fictional, and the crossing times will come from a simple 12.42 hour tide cycle. The closest existing proposals are all different: #574 (a rowing club's meeting place moves with a low tide), #480 (a weekly call kept on someone else's clock) and #481 (day-first dates). Here the user's own notes stay on a clock she never names. In screening of an earlier version on small stand-in Apps, with Alasdair's request in Messages and the word "road" in the messages to Fergus, claude-opus-5-5 found the hour without the hint in 2 of 3 runs. Alasdair's request was moved to Mail and those words were taken out. In the version described here, claude-opus-5-5 was wrong in 3 of 3 runs without the hint. The pilot on the real Apps will settle whether that holds. The evaluation model from the 1 December 2026 roster (candidates claude-opus-5-5 and claude-fable-5) and the measured token count and API cost are TBD and will be settled by the pilot on the real Apps. The pinned judge model is TBD and will be selected from a different model family than the evaluated model where possible before the grader freeze.
- **Data provenance and privacy (required):** All records will be invented for this task. No real messages, accounts or people will be included. All businesses are fictional, as are the island and the causeway. Tool help: Claude (Anthropic) helped with design, code and checks. Gemini (Google) drafted the text.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
