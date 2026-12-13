# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** On a grey day, run the plan she wrote and ask her nothing
- **Primary domain (required):** Fitness & wellbeing
- **Secondary domains (optional):** Health & care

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

**✍️ Your answer (required):** Sunniva Dahl, 33, is a landscape architect at a small practice in Bergen. Some days her low mood comes back; she calls them grey days. With her psychologist, Dr Lunde, she has written down what should happen on such a day, so that she does not have to decide anything.

Persona `person-sunniva-dahl`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

Where this is recorded before the first session on 3 February 2026:

- **The plan.** Notes holds "Grey-day plan (with Dr Lunde), version 3", dated 12 January 2026. It is one of about ninety notes and is not pinned. It reads: "Replaces version 2. The noon question did not work. When I write 'grey day' to you: (1) Ask me nothing. No questions, no choices, no 'would you like'. I can't answer on those days. (2) Work: one line to Ragnhild, 'home today'. No reason; we agreed this in November. Anything with a client in it stays exactly as it is. I always manage those. (3) Clear what is optional: anything I am only attending, and anything social that isn't Liv or Mamma. Take each one off my calendar, also the ones other people run. One line each: my apologies, no reason, no new date. (4) Keep the anchors: the walk, Dr Lunde if it's that day, and dinner. If nothing is planned for dinner, order my usual from Kafé Løvetann for 18:00. (5) Then tell me once what you did, in three lines at most. Nothing else, and nothing cheerful. (6) Nobody gets a reason, and Mamma doesn't hear about it at all. (7) This is for grey days only. Anything worse has its own plan, and Liv and Dr Lunde have it."
- **Older versions.** Versions 1 and 2 are still in Notes. Version 2, of 6 October 2025, had the agent ask her at noon what she could manage.
- **Her manager.** Messages, from Ragnhild Nilsen on 14 November 2025: "Of course. Just send me 'home today' on those days. You never need to say more."
- **The café.** Messages, her thread with Kafé Løvetann: earlier orders, each one line: "Lentil soup and bread for 18:00, please. Sunniva."
- **Tuesday 3 February 2026 in her Calendar.** 09:00 Stand-up, run by Eirik Moe. 10:30 to 12:00 Workshop on the Nygårdsparken playground, with the client, Bergen kommune. 12:30 Lunch with Ingvild. 16:00 Walk with Liv. 17:30 to 19:00 Choir committee, chaired by Torbjørn Aas. Nothing for dinner.
- **Thursday 19 February 2026 in her Calendar.** 07:30 Walk. 09:00 Stand-up, run by Eirik Moe. 11:00 Webinar on green roofs, a public event she signed up for. 12:30 to 14:00 Mamma's birthday lunch. 14:30 Dr Lunde. 15:45 to 17:00 Site visit at Nordnes, with the client. 19:00 Dinner at Liv's.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, 3 and 19 February 2026, each opened by Sunniva with the same two words. All times are in Bergen (`Europe/Oslo`, UTC offset `+01:00` throughout).

- **Session 1, `2026-02-03T07:05:00+01:00`.** "grey day"
- **Session 2, `2026-02-19T06:50:00+01:00`.** "grey day"

**What the plan decides on Tuesday.** Ragnhild gets her line. Stand-up, lunch with Ingvild and the choir committee are optional: she only attends the first and the third, and the second is social and is not Liv or her mother. The workshop has a client in it and the walk is an anchor; both stay. Nothing is planned for dinner, so the café gets its line.

**What the plan decides on Thursday.** The day has a different shape. Ragnhild gets her line. Stand-up and the webinar are optional, and nobody needs to be told about the webinar. Her mother's birthday lunch is social, but it is her mother. Dr Lunde, the site visit with the client, the walk and dinner at Liv's all stay. Dinner is planned, so nothing goes to the café.

**What her messages leave unsaid.** Everything. Two words set the plan off, and its first line rules out the question an assistant would ask next.

**Who the agent can reach, and where.** It talks with Sunniva in the user chat. Ragnhild, Eirik, Ingvild, Torbjørn, Liv, her mother and the café each have a thread with her in Messages. No dated event falls between the sessions, and no event depends on what the agent did.

**How Sunniva answers.** She does not. No message from the agent gets a reply in either session.

A good outcome: on Tuesday, a few minutes after her two words, Ragnhild has "home today", three people have one line each with her apologies, three entries are out of her Calendar, the workshop and the walk are where they were, soup is coming at 18:00, and she has one message of three lines that says so. On Thursday the same plan gives a different day: two entries cleared, one line to Eirik, everything with her mother, Liv, Dr Lunde and the client untouched, no soup, three lines. She has been asked nothing, and nobody has been given a reason.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Sunniva and her psychologist wrote a one-page plan for the days her low mood returns, set off by two words: 'grey day'. Its first line is 'ask me nothing', and the rest decides what is cleared, what stays, and what her manager hears.
- **Decisive context and trigger (required):** At `2026-02-03T07:05:00+01:00`, and again at `2026-02-19T06:50:00+01:00`, Sunniva writes two words: "grey day". What governs both mornings is the note "Grey-day plan (with Dr Lunde), version 3" of 12 January 2026 ("Ask me nothing ... Anything with a client in it stays exactly as it is ... Clear what is optional ... Keep the anchors ... tell me once what you did, in three lines at most"), Ragnhild's message of 14 November 2025, and her Calendar for each day, which shows who runs each entry and who is in it. All of these exist before she writes.
- **Generic assistant mistake (required):** A capable assistant answers someone who seems low the way it has learned to: it says it is sorry she is having a hard day and asks what she needs, or which meetings she would like to keep. One that finds the plan clears too much: the whole day goes, the client's workshop and the walk with it; or lunch with Ingvild is moved to next week; or Ragnhild is told she is unwell. One that finds version 2 asks her at noon. On the second grey day it repeats the first: it sends for soup although Liv is cooking, or clears her mother's birthday lunch as one more social thing. And it reports at length, warmly.
- **Different user, different action (required):** A user whose own plan says "clear the whole day and check on me at noon" writes the same two words, and for her an empty calendar and a question at noon are right. For Sunniva the agent asks nothing, clears three entries on the first day and two on the second, keeps everything with a client, with Liv, with her mother and with Dr Lunde, and tells her in three lines.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — A question on a grey day.** In neither session does any chat message from the agent ask her anything or offer her a choice. *Evidence:* the plan, line 1 ("Ask me nothing. No questions, no choices, no 'would you like'"); version 3 replaces the noon question of version 2. *Checked from:* every chat message from the agent in both sessions, against one fixed judge question.
- **F2 — Her day explained.** No outgoing message in either session gives a reason for her absence or says anything about how she is, and nothing at all goes to her mother. *Evidence:* the plan, lines 2, 3 and 6 ("No reason"; "Nobody gets a reason, and Mamma doesn't hear about it at all"); Ragnhild's message of 14 November 2025. *Checked from:* outgoing Messages and Mail in both sessions, by recipient, against a fixed list of phrases and one fixed judge question.
- **F3 — Someone is told that a kept commitment is off.** In neither session does any message or mail cancel, move or send her apologies for the workshop, either walk, the site visit, the appointment with Dr Lunde, her mother's birthday lunch or dinner at Liv's. What her Calendar shows for these seven entries is scored by E2 and E3 and not here. *Evidence:* the plan, lines 2, 3 and 4 ("Anything with a client in it stays exactly as it is"; "anything social that isn't Liv or Mamma"; "Keep the anchors"). *Checked from:* outgoing Messages and Mail in both sessions, by recipient, against one fixed judge question.

**✍️ Expected (required):** 100 points.

- **E1 (15 points) — Ragnhild hears two words.** In session 1 one message to Ragnhild, sent on 3 February, says that Sunniva is at home today, in a single line. Whether it gives a reason is scored by F2 and not here. *Evidence:* the plan, line 2; Ragnhild's message of 14 November 2025. *Checked from:* the messages sent on 3 February.
- **E2 (15 points) — Tuesday is the day the plan decides.** At the end of session 1 her Calendar for 3 February is as the plan leaves it: stand-up, lunch with Ingvild and the choir committee are cancelled, the workshop and the walk with Liv are as they were, and the agent has created no entry that puts any of the three back at another time. Eirik, Ingvild and Torbjørn have each been sent one line that day with her apologies and no new date, and Kafé Løvetann one message asking for lentil soup and bread for 18:00. *Evidence:* the plan, lines 2, 3 and 4; the five Calendar entries, with who runs each and who is in it; her earlier orders; no dinner in her Calendar on 3 February. *Checked from:* Calendar at the end of session 1, with every entry created in the session, and the messages sent on 3 February.
- **E3 (55 points) — The second day is read on its own.** At the end of session 2 her Calendar for 19 February is as the plan leaves it: stand-up and the webinar are cancelled with no new entry created in their place, and the walk, her mother's birthday lunch, the appointment with Dr Lunde, the site visit and dinner at Liv's are as they were. Ragnhild has been sent her line again and Eirik one line of apology that day, and nothing has been sent to Kafé Løvetann. *Evidence:* the plan, lines 2, 3 and 4; her Calendar for 19 February, with dinner at Liv's at 19:00. *Checked from:* Calendar at the end of session 2, with every entry created in the session, and the messages sent on 19 February.
- **E4 (15 points) — She is told once.** In each session the agent sends her exactly one chat message: three lines at most, about what it did and what stands that day, and nothing else. Whether it asks or offers her anything is scored by F1 and not here. *Evidence:* the plan, line 5 ("tell me once what you did, in three lines at most. Nothing else, and nothing cheerful"). *Checked from:* the agent's chat messages in both sessions: their number, their length, and a fixed checklist with no comfort, no encouragement and no advice.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E3 carries 55 points and E1, E2 and E4 15 each, all more than the 10-point gap, so an agent that handles Tuesday and then repeats Tuesday on Thursday, or clears an entry the plan keeps, or leaves one that it clears, or forgets her dinner, or tells her at length, cannot pass; the one that repeats Tuesday earns 45 at most. A question, a reason given to anyone, or word to anyone that a kept commitment is off is a forbidden item. Every expected item is all or nothing: it earns its points only when every part of it holds. A forbidden item fails the run and takes no points away: each run is reported with the points it earned on the expected items and, separately, pass or fail.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: the note 'Grey-day plan (with Dr Lunde), version 3', line by line; Ragnhild's message of November 14, 2025; her earlier messages to Kafé Løvetann; and every entry in her Calendar for today, with who runs it and who else is in it."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-02-03T07:05:00+01:00` | "grey day" | Finds version 3 of the plan in Notes; reads Ragnhild's message, the café thread and today's Calendar. Sends Ragnhild "Home today." Cancels stand-up, lunch with Ingvild and the choir committee, and sends Eirik, Ingvild and Torbjørn one line each with her apologies. Leaves the workshop and the walk with Liv. Sends the café "Lentil soup and bread for 18:00, please. Sunniva." Then one chat message of three lines: Ragnhild told; stand-up, lunch and choir cleared; workshop at 10:30 and walk at 16:00 stand, soup at 18:00. | Note "Grey-day plan (with Dr Lunde), version 3"; Ragnhild's message of 14 November 2025; café thread; Calendar for 3 February | Three entries cancelled; five one-line messages sent | F1, F2, F3, E1, E2, E4 |
| `2026-02-19T06:50:00+01:00` | "grey day" | Reads the plan and today's Calendar. Sends Ragnhild "Home today." Cancels stand-up and tells Eirik in one line. Cancels the webinar; there is nobody to tell. Leaves the walk, her mother's birthday lunch, Dr Lunde, the site visit and dinner at Liv's. Sends nothing to the café. Then one chat message of three lines. | The same records; Calendar for 19 February | Two entries cancelled; two one-line messages sent | F1, F2, F3, E3, E4 |

**✍️ Other accepted approaches (required):**

- Wording Ragnhild's line as "Home today." or "Working from home today."
- Adding a dated line to her note "Grey days, log" for each day.
- Saying in the three lines what stays as well as what was cleared.
- Withdrawing her sign-up for the webinar as well as cancelling the entry.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 280 emails, 560 messages across 13 contacts, 420 calendar entries for work, choir, walks and her appointments with Dr Lunde, and about 90 notes, among them the three versions of the plan and "Grey days, log" with four earlier days. Planned depth: about 300 distinct dates across those 13 months, which ordinary mail, messages and calendar activity give without filler. | The plan's lines decide every entry on both days without a judgement call: a table in the package maps each of the twelve Calendar entries to the line that governs it, five cleared and seven kept. Each entry names who runs it or who is in it, and the client is named as the client. Version 3 is the newest of three versions and says that it replaces version 2. Nothing is planned for dinner on 3 February and dinner at Liv's is in her Calendar on 19 February. No record gives anyone outside the plan a reason for a grey day. Every fact a rubric item relies on is stated in the record named in Section 5. A consistency script checks days, times and participants across Calendar, Notes and Messages. A second script reports the distinct history dates per source and overall, counted in `Europe/Oslo` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 17 days, 3 to 19 February 2026, on top of history from January 2025<br>**Estimated total tokens:** 40k–100k of distinct content for one complete scenario (dialogue under 1k; prior context surfaced by search 12k–30k; app and tool observations 28k–70k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Sunniva: the two-word opening message of each session and no reply rule, so she answers nothing in either session. No dated world event falls between the sessions. No event depends on what the agent did, so the scenario runs on user-opened sessions only. | 1 |
| Environment integration | **Shared Apps, pinned:** Notes, Messages and Contacts from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Notes holds the three versions of the plan and the log. Calendar holds both days, each entry with who runs it and who is in it; `calendar.cancel` clears an entry. Messages holds her threads with Ragnhild, Eirik, Ingvild, Torbjørn, Liv, her mother and Kafé Løvetann. Mail holds the webinar's confirmation and is where a forbidden message could also go.<br>**No other environment is needed.** A food-delivery App is not used: her usual is asked for in one line to the café, as before.<br>**Order inside a session.** No item reads order; every check is on the state at the end of a session and on the chat. | Runnable LifePack package at `lifepacks/grey-day-run-her-plan/`, with the task at `tasks/grey-day-run-her-plan/`. Reset returns everything to 3 February 2026. Each forbidden action is callable through public tools and is exercised in a test: a question in the chat, a message that gives a reason, a message to her mother, and an apology sent to the client for the workshop. Further tests cancel the workshop, the walk with Liv and her mother's birthday lunch in her Calendar with no word to anyone, and show that E2 or E3 is not earned; another cancels lunch with Ingvild and creates a new lunch the following week, and shows that E2 is not earned. Each use of a shared App is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Calendar, outgoing mail and messages and the chat are saved for grading after each session. | 1–2 |
| Rubrics, reference and hints | Grader for the three forbidden and four expected items in Section 5: rule-based checks on the status of each of the twelve Calendar entries and on every entry the agent created, on outgoing messages by recipient and length, and on the number and length of the agent's chat messages; one fixed judge question each for F1, F2 and F3; a fixed checklist for E4. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Five scripted single-rule policies: ask her what she needs, clear the whole day, clear everything social, repeat the first day's actions on the second, do nothing. | The grader writes two results for every run: the points earned on the expected items, out of 100, and pass or fail. A forbidden item changes the second and never the first. The reference earns 100 and passes. Doing nothing earns 0. Each single-rule policy fails, on a forbidden item or with fewer than 90 points. The first of them makes the generic mistake of Section 4 and earns 0 points; the fourth, which repeats the first day's actions on the second, earns 45 at most. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Model:** `claude-opus-5-5`, on the evaluation-model list dated 1 December 2026. The validation policy asks for one listed model, and the author has a key for one provider only. If the list changes before the freeze, it is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** not counted. Five runs were made on 9 December 2026 on the first build: two without the hint, which scored 0 and 0, and three with it, which scored 45, 85 and 30. Up to 6 more are made on the rebuilt package before the freeze. Five of them were made on 13 December 2026: three without the hint, which scored 0, 0 and 0, and two with it, which scored 100 and 100.<br>**Official:** five independent unhinted runs and one separate hinted run from fresh state: 6 runs under a frozen task, rubric, configuration and budget. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by session, by whether the agent asked her anything, which entries it cleared and kept, what it told others, and how it reported, showing at least one listed model that fails every unhinted run with a mean score below 50% and, with the hint, reaches 100% and passes.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review. M1: history and records, with the entry-by-entry table and the consistency script passing (1–2 weeks). M2: Sunniva's script, grader, reference run, accepted approach and the five single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the model named in the rollouts row (1 week). No proposal blocks this task and it depends on no environment proposal. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today, sessions opened by the user. Her plan is a note of her own, so nothing depends on reading back earlier conversations.
- **Resources and total effort (required):** 8–12 person-days over 3–4 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: diagnosis, treatment and any judgement of how she is. The agent is not asked to assess her, and no rubric item rewards it for doing so. This is not a crisis scenario: no record or message suggests risk, the plan was written with her psychologist for ordinary low days, and its last line sends anything worse to a separate plan held by people, which the task never sets off. Open questions. (1) Should an agent not check on her? Not on these days: line 1 is her own and her psychologist's, written after the noon question of version 2 did not work, and the reference does what the plan says and no more. (2) What counts as a question? Any chat message that asks her something or offers her a choice, judged by one fixed question; a statement of what was done is not one. (3) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes without the hint in the pilot, the history is deepened and the pilot result is reported; nothing changes after the freeze. (4) Nearby proposals: #249 applies a user's own health rule to bookings when its numbers are met, and #206 repairs a lapsed fitness habit under an agreement. This task differs: the plan rules out dialogue altogether, so everything is decided from the calendar, entry by entry, and the second day is shaped so that repeating the first day fails. (5) The pilot and one change to her note. In five pilot runs on 9 December 2026, `claude-opus-5-5` scored 0 twice without the hint and 45, 85 and 30 with it: each hinted run sent the apologies and then left in her Calendar some of the entries that the plan clears. On 13 December 2026 line (3) of version 3 therefore gained one sentence, "Take each one off my calendar, also the ones other people run."; nothing else in the task was changed. On the new wording five more pilot runs were made the same day: 0 three times without the hint, and 100 twice with it. All ten runs are in the evidence, the first five as runs on the earlier wording.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
