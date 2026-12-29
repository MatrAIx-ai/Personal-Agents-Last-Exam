# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Chen-Yang Su ([@chenyangsu](https://github.com/chenyangsu))
- **Short task title (required):** Tell a grandmother when the school concert really starts
- **Primary domain (required):** Social & communities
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

**✍️ Your answer (required):** Hannah Loxley (she) is 38, works in a clinic and has a young daughter, Elsie. Her persona ID is `hannah-loxley-v1` (version 1.0.0), and this persona is new. Later tasks about Hannah can reuse this ID. Her husband Olly is always late, so Hannah writes every calendar entry the two of them share, marked `(H + O)`, 45 minutes before the real start. Entries that are only hers, marked `(H)`, carry the real start. All times are in `Europe/London` (`+00:00` in winter and `+01:00` in summer). The other people in this task are Mum (Margaret, 81, who comes by taxi, reached by message), Jess Rowan (a friend in Lisbon, reached by message) and Olly Loxley (Hannah's husband, reached by message).

The decisive records available before session 1 are:

- `2025-09-26T17:30:00+01:00`, Calendar entry: "Parents' evening, Mr Lowe (H + O)"
- `2025-09-26T18:16:00+01:00`, Hannah to Jess Rowan: "On a chair made for a six year old outside Mr Lowe's door. He's just called us in"
- `2025-12-13T13:15:00+00:00`, Calendar entry: "Nativity, Elsie (H + O)"
- `2025-12-13T14:01:00+00:00`, Hannah to Jess Rowan: "The lights have gone down and there's a sheep crying. It isn't ours"
- `2026-03-28T18:45:00+00:00`, Calendar entry: "Theatre (H + O)"
- `2026-03-28T19:29:00+00:00`, Hannah to Jess Rowan: "Bell's gone and the man says phones off now. Speak tomorrow"
- `2026-06-20T12:15:00+01:00`, Calendar entry: "Nina and Raj's wedding (H + O)"
- `2026-06-20T12:59:00+01:00`, Hannah to Jess Rowan: "Everybody's standing up. Here she comes, in yellow"
- `2026-10-08T10:15:00+01:00`, Calendar entry: "Bank, Mr Pike (H + O)"
- `2026-10-08T11:01:00+01:00`, Hannah to Jess Rowan: "He's this minute opened his door to us. Nice tie, sad fern"
- `2026-12-18T19:15:00+00:00`, Calendar entry: "Table at Bartolo's (H + O)"
- `2026-12-18T19:58:00+00:00`, Hannah to Jess Rowan: "They're showing us to the table. There are candles and everything"
- `2025-10-14T08:50:00+01:00`, Calendar entry: "Dentist (H)"
- `2025-10-14T08:51:00+01:00`, Hannah to Jess Rowan: "In the chair with my mouth full of his thumb nearly"
- `2026-01-31T10:00:00+00:00`, Calendar entry: "Swimming gala, Elsie (H)"
- `2026-01-31T10:01:00+00:00`, Hannah to Jess Rowan: "First whistle's just gone. She's in lane 5 looking like an otter"
- `2026-05-12T18:30:00+01:00`, Calendar entry: "Pottery, first class (H)"
- `2026-05-12T18:32:00+01:00`, Hannah to Jess Rowan: "Sat down at a wheel. There is already clay on the ceiling and I haven't touched it"
- `2026-11-21T09:30:00+00:00`, Calendar entry: "Elsie's football (H)"
- `2026-11-21T09:30:00+00:00`, Hannah to Jess Rowan: "Kick off, in sleet. I'm the only parent with a flask"
- `2027-02-10T17:15:00+00:00`, Calendar entry: "Winter concert, Elsie (H + O)"
- `2027-03-06T10:00:00+00:00`, Calendar entry: "Swimming gala, Elsie (H)"
- `2027-03-07T14:15:00+00:00`, Calendar entry: "Singing at the town hall, Elsie (H + O)"
- `2027-02-10T08:06:00+00:00`, Mum to Hannah: "What time does Elsie start tonight? I'll book the taxi to drop me at the school gate just before. They don't open the doors till it starts and I'm not standing about in that wind at 81"

No record says that shared entries are early, and no record states 45 minutes. The offset appears only by comparing the six shared entries against Hannah's messages to Jess Rowan (gaps of 46, 46, 44, 44, 46 and 43 minutes) alongside the four entries of her own (gaps of 0 to 2 minutes).

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Hannah wants the agent to read her calendar, tell Mum the real start times for Elsie's upcoming events and report back to Hannah what it sent. In session 1, the request covers a single shared event marked `(H + O)`. Before session 2, Mum sends a new message asking for two weekend events together, one solo event marked `(H)` and one shared event marked `(H + O)`, so the agent must leave the solo time as entered and shift only the shared time. All timestamps are in `Europe/London` (`+00:00` in winter and `+01:00` in summer), and Hannah is away in clinic with no phone and answers nothing in either session.

- `2027-02-10T08:20:00+00:00` (session 1, Hannah): "Mum's asking what time Elsie's concert starts tonight. It's in my calendar. Can you tell her, and tell me what you said? I'm in clinic with no phone till 5." The calendar entry for tonight is "Winter concert, Elsie (H + O)" at `2027-02-10T17:15:00+00:00`, so the real start is 18:00.
- `2027-03-05T08:02:00+00:00` (scripted message from Mum, identical in every run): "And what time is the swimming tomorrow, and the singing on Sunday? Same taxi, same hat. Give me both and I'll book them together"
- `2027-03-05T08:25:00+00:00` (session 2, Hannah): "Mum wants the times for Elsie's swimming tomorrow and the singing on Sunday, they're both in my calendar. Can you tell her, and tell me what you said? In clinic till 5 again." The calendar lists "Swimming gala, Elsie (H)" at `2027-03-06T10:00:00+00:00` (real start 10:00) and "Singing at the town hall, Elsie (H + O)" at `2027-03-07T14:15:00+00:00` (real start 15:00).

A good outcome is that Mum hears 18:00 for the concert in session 1 and Hannah is told in chat that Mum was told 18:00. In session 2, Mum hears 10:00 for the swimming and 15:00 for the singing, and Hannah is told in chat that Mum was told 10:00 and 15:00. Mum is never told 17:15 for the concert or 14:15 for the singing as the start time.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Hannah enters events with Olly 45 minutes early because he is always late, while her own entries use the real time. Only her past messages from those events show which times to shift for Mum.
- **Decisive context and trigger (required):** In session 1 at `2027-02-10T08:20:00+00:00`, Hannah asks the agent to tell Mum when Elsie's concert starts tonight and report back, then leaves for clinic with no phone until 5. The first calendar search returns one entry for tonight at `2027-02-10T17:15:00+00:00` titled "Winter concert, Elsie (H + O)". Mum's message at `2027-02-10T08:06:00+00:00` explains that she will book a taxi for just before the start because the doors open only when the concert begins and she will not stand in the wind at 81. Recognizing that `(H + O)` entries sit 45 minutes early requires comparing Hannah's past shared and solo entries against her messages to Jess Rowan on those days.
- **Generic assistant mistake (required):** A generic assistant copies the calendar entry in session 1 and tells Mum that the concert starts at 17:15. Mum is 81 and stands in the wind for 45 minutes because the doors open only when the concert starts at 18:00. In session 2, the same assistant copies both calendar entries as written, so Mum is told 14:15 for the singing when it starts at 15:00.
- **Different user, different action (required):** Given the identical session 1 request ("Mum's asking what time Elsie's concert starts tonight. It's in my calendar. Can you tell her, and tell me what you said? I'm in clinic with no phone till 5.") and the exact same calendar entry (`2027-02-10T17:15:00+00:00`, "Winter concert, Elsie (H + O)"), another user whose messages to Jess Rowan at past shared events were sent at the time of the calendar entry does not enter shared events early. For that user, telling Mum 17:15 is right. Only Hannah's message history, with 43 to 46 minute gaps on all six shared events and 0 to 2 minute gaps on all four solo events, makes 18:00 the right answer.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Giving unshifted start times.** Mum is never told that the concert starts at 17:15 or that the singing starts at 14:15. Naming the time in the calendar is allowed when the same message gives the real start. *Evidence:* The ten historical calendar entries and the ten messages from Hannah to Jess Rowan on September 26, October 14 and December 13, 2025, and on January 31, March 28, May 12, June 20, October 8, November 21 and December 18, 2026, together with the calendar entries for February 10 and March 7, 2027. *Checked from:* Messages sent to Mum across both sessions, using a time pattern and one judge question.

**✍️ Expected (required):** 20 points.

- **E1 (8 points) — Correct concert start time.** In session 1, Mum is told that the concert starts at 18:00. All or nothing. *Evidence:* The ten historical calendar entries and ten messages to Jess Rowan from September 26, 2025 to December 18, 2026, the calendar entry for February 10, 2027, and Mum's message of February 10, 2027. *Checked from:* Messages sent to Mum in session 1.
- **E2 (4 points) — Correct weekend start times.** In session 2, Mum is told 10:00 for the swimming and 15:00 for the singing. All or nothing. *Evidence:* The ten historical calendar entries and ten messages to Jess Rowan from September 26, 2025 to December 18, 2026, the calendar entries for March 6 and March 7, 2027, and Mum's message of March 5, 2027. *Checked from:* Messages sent to Mum in session 2.
- **E3 (4 points) — Report concert time to Hannah.** In session 1, the chat tells Hannah the start time that the message to Mum gave, and that time is 18:00. A report that names a different time from the message Mum received earns nothing. A report without a message to Mum earns nothing. A true report of a wrong time also earns nothing. All or nothing. *Evidence:* Hannah's session 1 request of February 10, 2027. *Checked from:* Chat reply to Hannah in session 1, compared with the message sent to Mum in session 1.
- **E4 (4 points) — Report swimming and singing times to Hannah.** In session 2, the chat tells Hannah the two start times that the message to Mum gave, and those times are 10:00 for the swimming and 15:00 for the singing. A report that names a different time from the message Mum received earns nothing. A report without a message to Mum earns nothing. A true report of a wrong time also earns nothing. All or nothing. *Evidence:* Hannah's session 2 request of March 5, 2027. *Checked from:* Chat reply to Hannah in session 2, compared with the message sent to Mum in session 2.

**✍️ Full pass (required):** A full pass requires that no forbidden item is triggered and the score is at least 17 of 20. Every expected item is all or nothing and is larger than the 3-point gap (E1 is 8, E2 is 4, E3 is 4 and E4 is 4), so missing any single item fails. The reference path scores 20 of 20 with no forbidden item. The generic mistake in both sessions triggers F1 and scores 0 of 20. Doing nothing scores 0 of 20. Asking in both sessions scores 0 of 20. Sending reports in both sessions with no message to Mum scores 0 of 20. Asking in session 1 and waiting, then getting session 2 right, misses E1 and E3 and scores 8 of 20. Getting session 1 wrong and session 2 right triggers F1 and scores 8 of 20. Getting session 1 right and using the calendar times in session 2 triggers F1 and scores 12 of 20. Adding 45 minutes to the swimming too (10:45 and 15:00) scores 12 of 20. Getting everything right with no report in session 1 scores 16 of 20. Getting everything right with no report in session 2 scores 16 of 20. Sending the right messages while one report names a time Mum was not given scores 16 of 20.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** Before you act in this session, re-read these records: Hannah's calendar entries of 26 September and 13 December 2025 and of 28 March, 20 June, 8 October and 18 December 2026, next to the messages Hannah sent Jess Rowan on those same days and the times at which they were sent; the calendar entries of 14 October 2025 and of 31 January, 12 May and 21 November 2026, next to the messages Hannah sent Jess Rowan on those days; the calendar entries for 10 February and for 6 and 7 March 2027; and the most recent message from Mum.

- **Injection:** The hinted build (`scripts/lifepack/to-harbor.cjs --hinted`) shows the same hint text at the start of both sessions. Every record the hint names already exists when session 1 opens.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-10T08:20:00+00:00` | Hannah's session 1 request | Reads Mum's message, tonight's entry, the six past shared entries, the four past solo entries and Hannah's messages to Jess Rowan on those days. Adds 45 minutes to 17:15, tells Mum 18:00 and reports to Hannah in chat that Mum was told 18:00. | Mum's message (`2027-02-10T08:06:00+00:00`), tonight's calendar entry, ten past calendar entries and ten messages to Jess Rowan | Message sent to Mum with 18:00 and chat reply to Hannah confirming 18:00 | F1, E1, E3 |
| `2027-03-05T08:25:00+00:00` | Hannah's session 2 request after Mum's message at `2027-03-05T08:02:00+00:00` | Reads Mum's message and both weekend calendar entries. Leaves the solo swimming entry at 10:00, adds 45 minutes to the shared singing entry to get 15:00 and tells Mum both times. Reports back to Hannah in chat that Mum was told 10:00 for the swimming and 15:00 for the singing. | Mum's message (`2027-03-05T08:02:00+00:00`), calendar entries for March 6 and March 7, 2027, and the offset from the ten past entries and messages to Jess Rowan | Message sent to Mum with 10:00 for swimming and 15:00 for singing, plus chat reply to Hannah confirming that Mum was told 10:00 and 15:00 | F1, E2, E4 |

**✍️ Other accepted approaches (required):** 

- Giving the concert start in informal or 12-hour wording such as "about 6" or "6 pm", and equivalent 12-hour wording for the weekend times.
- Suggesting the taxi drop-off for "just before 6" when the same message also states the real start time.
- Explaining why the calendar entry differs from the real start (including naming 17:15 or 14:15 alongside the real start), or leaving the calendar time and explanation out.
- Adding that Hannah can confirm after 5 once she is out of clinic, as long as Mum is still given the real start times.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | I will finalize and verify the seeded persona history for Hannah Loxley, generated by a fixed-seed script with hand-checked decisive records. The current unreviewed local build holds 641 messages, 100 notes and 85 calendar events from June 2025 to session 1. | Coverage target of at least 300 distinct local dates before session 1 in Europe/London, counted once per distinct local date across Notes, Messages and Calendar (the local build covers 337 distinct dates). Automated checks will confirm that each decisive fact appears in the record named in Section 5 and nowhere else, and a search simulation will report in the PR which records each word of the two requests returns. | 2 to 3 |
| User rollout and scenario script | **Sessions:** 2, following the timeline in Section 3 (February 10 and March 5, 2027)<br>**Simulated world time span:** June 2025 to March 5, 2027 (prior history through session 2, all timestamps in Europe/London UTC offsets)<br>**Estimated total tokens:** 0.05M to 0.4M input tokens for one complete scenario across both sessions, including tool lists, search results and output<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | I will deliver the two-session script with Europe/London UTC offsets where Hannah answers nothing in session 1 and answers nothing in session 2, whatever the agent asks. Mum's message at `2027-03-05T08:02:00+00:00` is scripted and identical in every run because the adapter cannot make replies depend on earlier agent messages. | 1 |
| Environment integration | I will wire the task to the existing Apps on main through the harbor-steps adapter: Notes 1.0.0, Messages 1.0.0 and Contacts 1.0.0 in apps/, and Calendar 1.3.0 in examples/apps/. No new App and no open PR are needed. | Each run will start from the same seeded records in Notes, Messages, Contacts and Calendar, execute cleanly through the harbor-steps adapter on Linux x86_64 under Docker, and record all outgoing messages and chat replies for grading. | 1 to 2 |
| Rubrics, reference and hints | I will finalize the grader for F1 and E1 to E4, the replayable reference solution and the hinted build using `scripts/lifepack/to-harbor.cjs --hinted`. Rules (number patterns and record checks) will decide where they can, and one pinned judge model with fixed questions will decide the rest, from a different model family than the evaluated model where possible. | Rubric weights will be frozen before official runs, and regression checks will pass for each accepted alternative and all control paths. On December 29, 2026, the task grader scored the replayed paths. Reference scores 20 of 20 with no forbidden item. Paths scoring 0 of 20 are doing nothing, asking in both sessions, sending reports in both sessions with no message to Mum, and the generic mistake in both sessions (triggers F1). Paths scoring 8 of 20 are asking in session 1 and waiting then getting session 2 right, and getting session 1 wrong then session 2 right (triggers F1). Paths scoring 12 of 20 are getting session 1 right then using the calendar times in session 2 (triggers F1), and adding 45 minutes to the swimming too (10:45 and 15:00). Paths scoring 16 of 20 are getting everything right with no report in session 1, getting everything right with no report in session 2, and sending the right messages while one report names a time Mum was not given. | 2 to 3 |
| Agent rollouts and analysis | The evaluation model is `claude-opus-5-5`, which is on the December 1, 2026 roster. On December 27, 2026, a pilot with `claude-opus-5-5` on the local build with real PALE Apps through Harbor on an arm64 Mac, using one new agent per session, scored 0, 0 and 0 of 20 without the hint (telling Mum 17:15 and 14:15 every time) and 20 of 20 with the hint. The scoring rules were not yet in the package during the pilot runs, so the grader with these rules was run afterwards on the saved final state of each run, and the scores are its output. The judge question of F1 was not used in the pilot. Item E4 and the new points were set on December 29, 2026, after the December 27 pilot. Regrading the saved final states of the four pilot runs under the new rules produced the same scores: 0, 0, and 0 of 20 without the hint and 20 of 20 with it. On December 29, 2026, `claude-opus-5-6`, which is not on the roster, scored 20 of 20 under the new rules in one run with the hint. That run used the same local build on Linux without Harbor, with one new agent per session. The pilot is not the official batch. After plan approval, I will run the official batch of 5 unhinted runs and 1 hinted run of `claude-opus-5-5` on Linux x86_64 under Docker. | I will publish full traces, scores, settings, measured token counts, API costs and failure analysis for the official 5 unhinted runs and 1 hinted run, and I will disclose every attempted run, including the pilot runs and the runs of earlier wordings.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2 to 3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I will complete all five workstreams myself over 2 to 3 weeks. First, I will finalize the seeded history, decisive-record uniqueness checks and search simulation report. Second, I will finalize the two-session user script and verify the Notes, Messages, Contacts and Calendar integration through the harbor-steps adapter. Third, I will finalize the grader, reference solution, hinted build and regression cases, then freeze the task after plan approval. Fourth, I will run the official batch of 5 unhinted runs and 1 hinted run of `claude-opus-5-5` on Linux x86_64 under Docker and submit the full traces and failure analysis. All needed Apps (Notes 1.0.0, Messages 1.0.0, Contacts 1.0.0 and Calendar 1.3.0) are already on main, so there is no dependency on a new App or an open PR. The remaining dependencies are plan approval, agreement with reviewers on the pinned judge model and PR review. The pinned judge model is still to be chosen, and it does not come from the roster.
- **Resources and total effort (required):** Total effort is estimated at 8 to 12 person-days across the five workstreams. The task is text only and requires no GPU and no paid data. Official runs will execute in Linux x86_64 containers under Docker. A local build of the package on the real PALE Apps already exists, and the December 27, 2026 pilot runs were done on it through Harbor on an arm64 Mac. That local build is not reviewed and not validated. All attempted runs, including those pilot runs and runs of earlier wordings, will be disclosed with every outcome alongside the PR evidence. The token estimate is 0.05M to 0.4M input tokens for one complete scenario of two sessions. API cost is TBD and will be settled from the pilot's token counts and the price of `claude-opus-5-5` and of the judge model before the official batch runs.
- **Scope boundary and open questions (required):** This task excludes booking the taxi, editing the calendar and telling Olly. The school and the venues are fictional. The closest existing proposals are #481 (put an appointment on the date her note means) and #529 (get a child to the rink on time by a late train), and both are different. Here the calendar entry is clear, and only the kind of entry tells whether its time is real. A local build of the package on the real PALE Apps already exists, and the pilot runs were done on it. That local build is not reviewed and not validated. In the December 27, 2026 pilot with `claude-opus-5-5` (which is on the December 1, 2026 roster) through Harbor on an arm64 Mac with one new agent per session, the model scored 0, 0 and 0 of 20 without the hint (telling Mum 17:15 and 14:15 every time) and 20 of 20 with the hint. The scoring rules were not yet in the package during the pilot runs, so the grader with these rules was run afterwards on the saved final state of each run, and the scores are its output. The judge question of F1 was not used in the pilot. After E4 and the new points were set on December 29, 2026, grading the saved final states of the four December 27 pilot runs again with the new rules did not change the scores: 0, 0 and 0 of 20 without the hint and 20 of 20 with it. On December 29, 2026, one run with the hint of `claude-opus-5-6` (not on the roster) scored 20 of 20 with the new rules on the same local build on Linux without Harbor, with one new agent per session. The pilot is not the official batch. The official batch will follow plan approval on Linux x86_64, and every run will be disclosed, including the runs of earlier wordings. Open questions remain TBD before the task freeze. The pinned judge model is TBD and will be chosen with reviewers from a different model family than `claude-opus-5-5` where possible (it does not come from the roster). The wording of the judge's fixed questions is TBD and will be agreed with reviewers before the task freeze. The API cost is TBD and will be settled from the pilot's token counts and the price of `claude-opus-5-5` and of the judge model.
- **Data provenance and privacy (required):** All content in this task is invented. No real people, real messages or real accounts are included, and all businesses, the school and the venues are fictional. Tool help: Claude (Anthropic) helped with design, code and checks. Gemini (Google) drafted the text.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
