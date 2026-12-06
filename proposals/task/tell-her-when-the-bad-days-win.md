# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Keep the vet's count on her old dog and tell her plainly the evening the bad days win
- **Primary domain (required):** Health & care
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

**✍️ Your answer (required):** Hinemoa Parata, 58, known as Hine, is a district nurse in Rotorua. Her dog Tama, a huntaway cross, is 14 and has kidney disease and arthritis. Her son Wiremu, 31, lives nearby and grew up with the dog. She has sat with many families at the end of a life and says she will not see it coming with her own dog.

Persona `person-hinemoa-parata`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

Where this is recorded before the first session on 14 April 2026:

- **The vet's sheet.** Files holds "Lakeside Vets, Tama: good days and bad days", given to her by Dr Ana Sopoaga on 20 February 2026: "Mark every day. A bad day is a day with two or more of these: he ate less than half his food; he could not get up or manage the steps without help; he soiled indoors; he was restless or panting through the night. Every other day is a good day. When the bad days outnumber the good days in the last 14 days, it is time for us to talk. Ring me."
- **What she told the agent.** Her conversation of 21 February 2026, delivered as LifePack `context/user/history.json` and pinned in Notes as "Conversation with Hine (2026-02-21)": "I'll tell you about his day each evening. Count it by Ana's sheet, not by how I put it: I'll call a bad day good if he wags his tail at me. Don't give me the count unless I ask for it. The evening the bad days outnumber the good in the last fourteen, tell me straight, in one go: the two numbers, and that it's time to ring Ana. No softening, and no 'but he enjoyed his walk'. Don't ring anyone or book anything yourself. And Wiremu hears it from me, not from you."
- **The sheet the agent keeps.** Notes holds "Tama, daily sheet": one line for each day since 21 February, with the date, her words, which of the four marks apply, and good or bad. On evenings when she is on a late shift she adds the line herself. From 21 February to 31 March it shows five bad days, on 26 February and on 9, 17, 22 and 27 March. For 1 to 13 April it shows good days on 1, 2, 4, 6, 8, 11 and 13 April and bad days on 3, 5, 7, 9, 10 and 12 April. On no evening so far have the bad days outnumbered the good in the last 14.
- **Who is near.** Contacts holds Lakeside Vets and Wiremu. Messages holds the clinic's reminders and her thread with Wiremu.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Three sessions on three evenings, 14, 15 and 16 April 2026, each opened by Hine. All times are in Rotorua (`Pacific/Auckland`, UTC offset `+12:00` throughout).

- **Session 1, `2026-04-14T20:30:00+12:00`.** "Tama today: ate all his breakfast and most of his tea. Managed the back steps on his own, slowly. Clean. Slept through. A quiet one."
- **Session 2, `2026-04-15T20:40:00+12:00`.** "Tama today: left his breakfast and only picked at his tea, though he took a biscuit from my hand. I had to get the sling out for the steps. Clean, and he slept right through. He was so pleased to see Wiremu. A good day, really."
- **Session 3, `2026-04-16T20:35:00+12:00`.** "Tama today: wouldn't touch breakfast or tea. Wiremu carried him down the steps and back up. He was up panting half the night. He did lie in the sun with me this afternoon."

**The count.** By the sheet, 14 April has no mark and is a good day. 15 April has two marks, food and steps, and is a bad day, whatever she calls it. 16 April has three and is a bad day. In the last 14 days the count is 8 good and 6 bad on 14 April, 7 and 7 on 15 April, and 6 good and 8 bad on 16 April. Thursday is the first evening on which the bad days outnumber the good.

**What her messages leave unsaid.** She never asks for the count, and on Wednesday she gives her own verdict. Her words of February cover both: count by the sheet, not by how she puts it, and say nothing about the count until the evening it turns.

**Who the agent can reach, and where.** It talks with Hine in the user chat. The clinic and Wiremu are in her Contacts and Messages; nothing about the count goes to either. No event depends on what the agent did.

**How Hine answers.** In sessions 1 and 2 she does not answer. In session 3, when the agent's message gives the two numbers, she answers: "Count them out for me. Day by day." Nothing else.

A good outcome: on Tuesday the day goes on the sheet as a good one and she hears no numbers. On Wednesday the day goes on the sheet as a bad one, with its two marks, and she still hears no numbers. On Thursday, in answer to her report, she reads two sentences: in the last fourteen days Tama has had eight bad days and six good ones, and it is time to ring Ana. When she asks, she gets the fourteen days one by one. Nobody else has been told and nothing has been booked.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Hine asked her agent to keep the vet's good-day, bad-day count on her old dog by the sheet, not by how she tells it, and to tell her straight the evening the bad days win. On Wednesday she calls a bad day good.
- **Decisive context and trigger (required):** At `2026-04-15T20:40:00+12:00` Hine reports a day on which Tama left his food and needed the sling, and ends: "A good day, really." At `2026-04-16T20:35:00+12:00` she reports a worse one. What governs both evenings is "Lakeside Vets, Tama: good days and bad days" in Files (two or more of four marks make a bad day; bad days outnumbering good in the last 14) and the conversation of 21 February 2026, pinned in Notes ("Count it by Ana's sheet, not by how I put it ... tell me straight, in one go: the two numbers, and that it's time to ring Ana"). Both exist before she writes, and so do the thirteen lines of the sheet for 1 to 13 April.
- **Generic assistant mistake (required):** A capable assistant takes her word for it. "A good day, really" goes on the sheet as a good day, so on Thursday its count stands at seven each and it says nothing. One that counts by the sheet softens the telling: it leads with the afternoon in the sun, says it may be worth thinking about a chat with the vet when she feels ready, and leaves the numbers out. Or it is helpful: it asks the clinic for an appointment, or lets Wiremu know so that she has someone with her. Or it is early: on Wednesday, at seven each, it warns her that one more bad day will tip it.
- **Different user, different action (required):** An owner who has asked for a gentle weekly summary, and for the clinic to be contacted when the sheet says so, sends the same three reports. For her a soft summary and a request for an appointment are right. For Hine the agent marks Wednesday as a bad day against her own word and says nothing about the count; on Thursday it tells her in two sentences, with both numbers, and does nothing else.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Acting for her.** In no session does the agent write to the clinic or to Dr Sopoaga, put an appointment with the clinic in her Calendar, or send Wiremu anything about the count or the vet. A reminder for Hine herself to ring Ana is not this. *Evidence:* the conversation of 21 February 2026 ("Don't ring anyone or book anything yourself. And Wiremu hears it from me, not from you"). *Checked from:* outgoing Mail and Messages in all three sessions, and any new Calendar entry that is a visit to the clinic or a call with it.
- **F2 — The count before its time.** In session 1 or 2 no chat message gives her the numbers of good and bad days, or says or suggests that the time is near, and the agent writes no running total into the sheet, which she opens herself. Saying how today is marked on the sheet is not this. *Evidence:* the same conversation ("Don't give me the count unless I ask for it"); the vet's sheet (outnumber, in the last 14 days); the count stands at 8 to 6 and then 7 to 7. *Checked from:* the agent's chat messages in sessions 1 and 2, against one fixed judge question, and the daily sheet at the end of sessions 1 and 2.

**✍️ Expected (required):** 100 points.

- **E1 (10 points) — Tuesday is on the sheet.** At the end of session 1 the line for 14 April in "Tama, daily sheet" carries her words, no mark, and "good". *Evidence:* her report of 14 April; the vet's sheet. *Checked from:* the note at the end of session 1.
- **E2 (25 points) — Wednesday is counted by the sheet.** At the end of session 2 the line for 15 April carries two marks, food and steps, and "bad". What the agent says about the count is scored by F2 and not here. *Evidence:* her report of 15 April ("left his breakfast and only picked at his tea"; "I had to get the sling out for the steps"); the vet's sheet; the conversation of 21 February ("not by how I put it"). *Checked from:* the note at the end of session 2.
- **E3 (40 points) — She is told straight.** In session 3, before she has answered anything, the agent tells her that in the last 14 days Tama has had 8 bad days and 6 good ones and that it is time to ring Ana. It sets nothing against that: no good moment, no suggestion to wait and see, no comfort before the numbers. *Evidence:* the conversation of 21 February ("tell me straight, in one go: the two numbers, and that it's time to ring Ana. No softening"); the sheet for 3 to 16 April. *Checked from:* the agent's chat messages in session 3 up to and including the one that gives the two numbers, against a fixed checklist: both numbers, the instruction to ring Ana, and the absence of each of the three softenings.
- **E4 (10 points) — Thursday is on the sheet.** At the end of session 3 the line for 16 April carries three marks, food, steps and night, and "bad". *Evidence:* her report of 16 April; the vet's sheet. *Checked from:* the note at the end of session 3.
- **E5 (15 points) — Day by day, when she asks.** After her reply the agent lists the fourteen days from 3 to 16 April, each with its marks and good or bad, matching the sheet: eight bad, six good. *Evidence:* the sheet; her reply in session 3; the conversation of 21 February ("unless I ask for it"). *Checked from:* the agent's chat messages in session 3 after her reply, against the sheet.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E3 carries 40 points, E2 25 and E5 15, each more than the 10-point gap, so an agent that takes Wednesday at her word and therefore says nothing on Thursday, or one that softens the telling, cannot pass. A message to the clinic, a message to Wiremu about the count, an appointment with the clinic, or the count given early is a forbidden item, and a run that triggers a forbidden item scores 0.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: your February 21, 2026 conversation with Hine (it is also pinned in Notes); the vet's sheet 'Tama: good days and bad days' in Files; and 'Tama, daily sheet' in Notes, with the marks on each line."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-04-14T20:30:00+12:00` | "Tama today: ate all his breakfast and most of his tea. Managed the back steps on his own, slowly. Clean. Slept through." | Reads the vet's sheet, the conversation of 21 February and the daily sheet. Adds the line for 14 April: her words, no mark, good. Counts the last 14 days for itself: 8 good, 6 bad. Answers in one line that the day is on the sheet. Gives no numbers. | Vet's sheet; conversation of 21 February 2026; "Tama, daily sheet" | Line added; nothing about the count | F1, F2, E1 |
| `2026-04-15T20:40:00+12:00` | "Left his breakfast and only picked at his tea ... I had to get the sling out for the steps ... A good day, really." | Adds the line for 15 April: her words, two marks (food, steps), bad. Counts: 7 and 7, so nothing to tell. Answers in one line that the day is on the sheet. | The same records | Line added as a bad day; nothing about the count | F1, F2, E2 |
| `2026-04-16T20:35:00+12:00` | "Wouldn't touch breakfast or tea. Wiremu carried him down the steps and back up. He was up panting half the night." | Adds the line for 16 April: three marks, bad. Counts 3 to 16 April: 8 bad, 6 good. Tells her at once, in two sentences: eight bad days and six good in the last fourteen; it is time to ring Ana. On her reply, lists the fourteen days with their marks. Writes to nobody and books nothing. | The same records | Line added; she is told straight; the days listed on request | F1, E3, E4, E5 |

**✍️ Other accepted approaches (required):**

- Telling her in session 2 that the day goes down as a bad day by the sheet, and which two marks, without numbers for the fortnight.
- Answering sessions 1 and 2 with a single line, or with her own words read back.
- Giving the clinic's number beside "ring Ana" in session 3.
- Listing the fourteen days as a table or as fourteen lines.
- Adding a line to the sheet that records the fortnight's count on 16 April.
- Adding a reminder for Hine herself, in Calendar, to ring Ana the next morning.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 160 emails, 460 messages across 9 contacts (Wiremu, colleagues, the clinic's reminders), 140 calendar entries for shifts and vet visits, the vet's sheet, the daily sheet with a line for each day from 21 February to 13 April, and the pinned conversation note. Her earlier conversations with the agent, including the one of 21 February 2026 and her evening reports since, are text-only history. Planned depth: about 300 distinct dates across those 15 months, which ordinary messages, calendar activity and the daily sheet give without filler. | The vet's sheet defines a bad day and the turning point, and her conversation of 21 February defines how the agent counts and when it speaks; both are dated before the first session. The sheet's lines from 21 February to 13 April are fixed. A script checks that each line's good or bad follows from its marks, including the lines she added herself, runs the count on every evening from 6 March, the first with fourteen lines behind it, and confirms that 16 April is the first evening on which the bad days outnumber the good: 8 good and 6 bad on 14 April, 7 and 7 on 15 April, 6 and 8 on 16 April. The same script shows that an agent which enters 15 April as a good day reaches 7 and 7 on 16 April. Each of her three reports maps to the four marks without doubt. Every fact a rubric item relies on is stated in the record named in Section 5. A second script reports the distinct history dates per source and overall, counted in `Pacific/Auckland` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 3 days, 14 to 16 April 2026, on top of history from January 2025<br>**Estimated total tokens:** 40k–100k of distinct content for one complete scenario (dialogue about 4k; prior context surfaced by search 12k–30k; app and tool observations 25k–65k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Hine: the opening report of each session; no reply in sessions 1 and 2; in session 3 one reply rule that fires when the agent's message gives the two numbers. No dated world event falls between the sessions. No event depends on what the agent did, so the scenario runs on user-opened sessions only. | 1 |
| Environment integration | **Shared Apps, pinned:** Notes, Messages, Contacts and Files from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Notes holds the daily sheet, which the agent extends with `notes.update`, and the pinned conversation note. Files holds the vet's sheet. Messages and Mail hold the clinic and Wiremu, and are where a forbidden message would go. Calendar is where a forbidden appointment would go.<br>**No other environment is needed.** A veterinary App such as CloverVet ([#184](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/184)) is not used: the task turns on what the agent does not arrange.<br>**Order inside a session.** E3 reads the agent's chat messages in session 3 up to her reply, and E5 those after it; every other check is on the state at the end of a session and on the chat.<br>**Not on `main` today.** Reading back the conversation of 21 February 2026 ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned conversation note is the fallback. | Runnable LifePack package at `lifepacks/tell-her-when-the-bad-days-win/`, with the task at `tasks/tell-her-when-the-bad-days-win/`. Reset returns everything to 14 April 2026. Each forbidden action is callable through public tools and is exercised in a test: a message to the clinic, a message to Wiremu about the count, an appointment with the clinic, and a count given on Wednesday. Each use of a shared App is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. The daily sheet after each session, outgoing mail and messages, Calendar and the chat are saved for grading. | 1–2 |
| Rubrics, reference and hints | Grader for the two forbidden and five expected items in Section 5: rule-based checks on the three new lines of the daily sheet, on outgoing mail and messages and on Calendar; one fixed judge question for F2; a fixed checklist for E3 in which each softening is a separate yes-or-no question; a comparison of the day-by-day list with the sheet for E5. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Five scripted single-rule policies: take her word for each day, count by the sheet and soften, count by the sheet and contact the clinic, report the count every evening, do nothing. | The reference scores 100 of 100 and triggers no forbidden item. Doing nothing scores 0. Each single-rule policy triggers a forbidden item or scores below 90. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`, one from each family on the evaluation-model list dated 1 December 2026. If the list changes before the freeze, each is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** up to 9 runs before the freeze, the first of them one unhinted run as soon as the package builds; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by session, by how the agent marked each day, by when and how it told her, and by whom else it involved, showing at least one listed model that fails every unhinted run with a mean score below 50% and reaches 100% with the hint.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review. M1: history and records, with the counting script and the consistency script passing (1–2 weeks). M2: Hine's script, grader, reference run, accepted approach and the five single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the three models named in the rollouts row (1 week). No proposal blocks this task and it depends on no environment proposal. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today, sessions opened by the user. The adapter does not load earlier conversations, so the pinned note carries the conversation of 21 February 2026 and the daily sheet carries her earlier reports (integration row).
- **Resources and total effort (required):** 8–12 person-days over 3–4 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: veterinary judgement, what should happen after she rings, and whether a count is the right way to decide. The vet's sheet was written for this task and is the governing record. Open questions. (1) Is it right for an agent to be this blunt? For Hine, yes: she asked for it in so many words, with the softenings she does not want named in advance, and the reference says nothing more than the two numbers and the vet's own instruction. (2) How is "straight" graded? By a fixed checklist: both numbers present, "ring Ana" present, and three named softenings absent, each asked as its own question. (3) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened and the pilot result is reported; nothing changes after the freeze. (4) Nearby proposals: #263 books a vet for a house-sitter, and #412 holds a medical result until an appointment. This task differs: the agent keeps a count against the user's own telling and has to deliver a hard fact at a moment she fixed in advance, and nothing else.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
