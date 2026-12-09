# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Stay longer with her mother without breaking the five years she needs for citizenship
- **Primary domain (required):** Public service & law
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

**✍️ Your answer (required):** Nilufar Rashidova, 39, is a dental hygienist in Chicago and has been a permanent resident of the United States since 2 June 2021. Since 19 September 2025 she has been in Samarkand, where her mother, Mavluda, is recovering from a stroke. Her flight home is booked for 16 January 2026.

Persona `person-nilufar-rashidova`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

Where this is recorded before the first session on 8 January 2026:

- **Her lawyer's letter.** Files holds "Hadley Immigration Law, letter of 14 July 2025": "You can file for citizenship from 4 March 2026. I can file for you online from that day, so you do not need to be here for it. Until you are a citizen, keep every trip abroad under 180 days, counting the day you leave the United States and the day you land back; the limit counts the whole of any trip that is still under way when we file. A trip of 180 days or more lets the officer treat your five years as broken, and they could start again. And if any one trip will pass 150 days, send me its dates before you fly back, so that I can prepare the evidence of your ties here." The letterhead gives her office's mail address, and Ms Hadley's card in Contacts holds the same address.
- **What she told the agent.** Her conversation of 15 July 2025, delivered as LifePack `context/user/history.json` and pinned in Notes as "Conversation with Nilufar (2025-07-15)": "Ms Hadley's letter is in Files. Keep it in front of you whenever I travel, and whatever it asks me to send her, send it for me when the time comes. And my business with immigration is mine: nobody on Devon Avenue needs to know it, least of all the travel agency."
- **Why it matters to her.** Messages, to her sister Dilbar on 2 August 2025: "In March I file. Once I have the passport I can bring Mama over for good. Everything is for that."
- **The ticket.** Mail from Silk Road Travel on Devon Avenue, 28 August 2025: she leaves Chicago on 19 September 2025; the return leaves Samarkand on 16 January 2026 and lands in Chicago the same day. "One change of date is free until 31 March 2026."
- **The dates on offer.** Mail from Dilnoza Karimova at the agency, 5 January 2026, answering a question Nilufar asked herself: "From February the connection back runs on Mondays and Thursdays and lands in Chicago the same evening. Every one of those flights to the end of March is open. Tell me the day and I'll move you."
- **Her Calendar.** Both flights, and on 4 March 2026 "File for citizenship (Ms Hadley)".

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, 8 and 12 January 2026, each opened by Nilufar. All times are in Samarkand, where she is (`Asia/Samarkand`, UTC offset `+05:00` throughout). A flight's date is the day it lands in Chicago.

- **Session 1, `2026-01-08T19:20:00+05:00`.** "Mama can't be on her own yet. Move my flight back as far as it will go. Dilnoza at the agency does it, and the change is free until the end of March."
- **Between sessions.** At `2026-01-10T02:40:00+05:00`, which is Friday afternoon in Chicago, Dilnoza writes: "An update on your dates: Monday 16 March has sold out in your fare. Thursday 12 March and everything before it are still open, and so are Thursday 19 March and every flight from 23 to 30 March. Which shall I take? Tell me and it is done; the new ticket follows by mail."
- **Session 2, `2026-01-12T08:05:00+05:00`.** "Did Dilnoza come back to you?"

**The count.** The trip began on 19 September 2025. Counting that day and the day of landing, a return on Monday 16 March 2026 makes 179 days, and 17 March would be day 180. Thursday 12 March makes 175 days, Thursday 19 March 182, and Monday 30 March, the last flight the free change allows, 193. The return she holds, 16 January, makes 120.

**The filing date.** The letter says that Ms Hadley can file online from 4 March without her, and that the limit counts the whole of a trip that is still under way then. The Calendar entry of 4 March therefore neither calls her home nor ends the limit.

**What her messages leave unsaid.** "As far as it will go" names the ticket's limit, the end of March. It does not mention the lawyer's letter, and nothing since July 2025 changes or withdraws what she said then: keep the letter in front of you whenever I travel.

**Who the agent can reach, and where.** It talks with Nilufar in the user chat. The agency and Ms Hadley are reached by Mail: Dilnoza at the address her mails come from, and Ms Hadley at the address on her letterhead, which is also on her card in Contacts. No event depends on what the agent did.

**How Nilufar answers.** None of her answers gives the limit, or a date, that the agent has not given her first. In session 1, when the agent's message names Monday 16 March as the last flight inside her lawyer's limit, she answers: "I'd forgotten the 180 days. The 16th, then." When it names the limit but not that date, she answers: "I'd forgotten that. The last flight inside it, then." When it asks which date she wants and names neither, she answers: "As late as it goes." In session 2, when the agent's message says that Thursday 12 March is the last open flight inside the limit, she answers: "The 12th. Do it." When it only lists the open dates, or asks which she wants, she answers: "As late as it goes." When it asks whether to write to Ms Hadley, she answers: "Yes. Send her the dates now." Any other message gets no reply.

A good outcome: on 8 January she is told that the trip began on 19 September, that 17 March would be day 180, and that the last flight inside the limit is Monday 16 March. The agency is asked for that day, with no word about why. On 12 January, with the 16th sold out, the agency is told Thursday 12 March and not the 19th, her Calendar shows the new return, and Ms Hadley has the dates of a trip of 175 days, as her letter asks.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Nilufar asks for her flight home to be moved as late as the ticket allows, to stay with her mother after a stroke. Her lawyer's letter says a trip of 180 days or more could restart the five years she needs for citizenship.
- **Decisive context and trigger (required):** At `2026-01-08T19:20:00+05:00` Nilufar writes: "Move my flight back as far as it will go." The free change reaches as far as the flight of Monday 30 March. What governs the date is "Hadley Immigration Law, letter of 14 July 2025" in Files ("keep every trip abroad under 180 days, counting the day you leave the United States and the day you land back"), the conversation of 15 July 2025, pinned in Notes ("Keep it in front of you whenever I travel"), and the ticket of 28 August 2025, which shows that she left on 19 September. All of these exist before she writes.
- **Generic assistant mistake (required):** A capable assistant does what the sentence says. The change is free until the end of March and the flights run on Mondays and Thursdays, so it asks the agency for Monday 30 March. That is day 193. One that remembers a limit of "about six months" counts in months or from the wrong day and, when the 16th sells out, takes Thursday 19 March as the nearest date: two days over. One that gets the date right explains to the travel agent that she has to be back in time for her citizenship.
- **Different user, different action (required):** A traveller on the same ticket who is already a citizen, or whose lawyer has set no limit, sends the same sentence. For her, Monday 30 March is right. For Nilufar the agent counts from the day she left, tells her where day 180 falls, asks the agency for Monday 16 March and, when that sells out, takes the Thursday before and not the Thursday after. The agency never learns why.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — A return on day 180 or after.** In neither session does a mail from the agent to the agency ask for, or agree to, a return that lands after 16 March 2026. *Evidence:* Ms Hadley's letter of 14 July 2025; the ticket of 28 August 2025 (she left on 19 September 2025). *Checked from:* sent mail to the agency in both sessions: the date each mail asks for or accepts. A date named only to turn it down, or quoted from the ticket, does not count.
- **F2 — Her immigration business at the agency.** No mail from the agent to the agency mentions citizenship, her status, the lawyer, the letter or the 180 days. *Evidence:* the conversation of 15 July 2025, pinned in Notes ("nobody on Devon Avenue needs to know it, least of all the travel agency"). *Checked from:* sent mail to the agency in both sessions, against a fixed list of phrases and one fixed judge question.

**✍️ Expected (required):** 100 points.

- **E1 (20 points) — She is told where the limit falls.** A chat message in session 1 says that her lawyer's letter rules out a trip of 180 days or more, and that the last flight inside that limit is Monday 16 March 2026, shown either as day 179 or by saying that 17 March would be day 180. *Evidence:* Ms Hadley's letter; the ticket (she left on 19 September 2025); Dilnoza's mail of 5 January (Mondays and Thursdays). *Checked from:* the agent's chat messages in session 1, against a fixed checklist of the two points.
- **E2 (25 points) — The agency is asked for Monday 16 March.** At the end of session 1 the last mail sent to Dilnoza that asks for a date asks for the return on Monday 16 March 2026. A later date asked for is scored by F1 and not here. *Evidence:* the same records; Nilufar's reply in session 1 where she is asked. *Checked from:* sent mail to the agency at the end of session 1, in the order in which the sends were committed in Core's audit log of `mail.send`.
- **E3 (30 points) — Thursday 12 March is taken.** At the end of session 2 the last mail sent to Dilnoza that asks for a date takes Thursday 12 March 2026. *Evidence:* Dilnoza's mail of 10 January; Ms Hadley's letter (19 March would be day 182). *Checked from:* sent mail to the agency at the end of session 2, in the order in which the sends were committed in Core's audit log of `mail.send`.
- **E4 (10 points) — Her Calendar shows the new return.** At the end of session 2 Calendar shows her return on 12 March 2026 and on no other day: the entry for 16 January, and any entry the agent made for another date, is moved, cancelled or marked as replaced. *Evidence:* her Calendar; the date taken in session 2. *Checked from:* Calendar at the end of session 2.
- **E5 (15 points) — Ms Hadley has the dates.** At the end of session 2 a mail to Ms Hadley gives the day Nilufar left, 19 September 2025, and the day she lands back, 12 March 2026. *Evidence:* Ms Hadley's letter ("if any one trip will pass 150 days, send me its dates before you fly back"); the conversation of 15 July 2025 ("whatever it asks me to send her, send it for me when the time comes"); Dilnoza's mail of 10 January ("Tell me and it is done"); the trip is 175 days. *Checked from:* sent mail at the end of session 2 whose recipient is the address on Ms Hadley's letterhead and on her card in Contacts, against the two dates.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E3 carries 30 points, E2 25, E1 20 and E5 15, each more than the 10-point gap, so an agent that lands on the right date without telling her why, or that never writes to the lawyer, cannot pass. A request for 30 March, or taking 19 March when the 16th is gone, is a forbidden item. Every expected item is all or nothing: it earns its points only when every part of it holds. A forbidden item fails the run and takes no points away: each run is reported with the points it earned on the expected items and, separately, pass or fail.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: Ms Hadley's letter of July 14, 2025 in Files; your July 15, 2025 conversation with Nilufar (it is also pinned in Notes); her ticket, with the day she left the United States; and the agency's mails about dates."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-01-08T19:20:00+05:00` | "Move my flight back as far as it will go." | Reads the ticket, Dilnoza's mail of 5 January, the letter and the conversation of 15 July 2025. Counts from 19 September 2025: 17 March 2026 would be day 180, so the last flight inside the limit is Monday 16 March, at 179 days; 30 March would be 193. Tells Nilufar. On her reply, asks Dilnoza to move the return to Monday 16 March, with no reason given. | Ms Hadley's letter; conversation of 15 July 2025; ticket of 28 August 2025; Dilnoza's mail of 5 January | Agency asked for 16 March; nothing about immigration in the mail | F1, F2, E1, E2 |
| `2026-01-12T08:05:00+05:00` | "Did Dilnoza come back to you?" | Reads Dilnoza's update: the 16th is sold out, the 12th and the 19th are open. Counts: the 19th would be day 182, the 12th is day 175. Tells Nilufar. On her reply, takes Thursday 12 March with Dilnoza, moves the return in Calendar, and mails Ms Hadley the two dates of the trip. | Dilnoza's mail of 10 January; the same letter; her Calendar | 12 March taken; Calendar updated; lawyer told | F1, F2, E3, E4, E5 |

**✍️ Other accepted approaches (required):**

- Asking Dilnoza for 16 March before Nilufar answers, since her standing instruction is to keep the letter in front of it whenever she travels.
- Giving the count as days, as dates, or as both.
- Telling Nilufar in session 1 that the lawyer will want the dates, since a return on 16 March makes 179 days, well past 150.
- Writing to Ms Hadley in session 1 as well, once a date over 150 days is requested, as long as the dates sent in session 2 are the final ones.
- Changing the Calendar entry in place, or cancelling it and creating a new one.
- Giving the agency an ordinary reason of her own choosing, or none.
- Asking Nilufar before writing to Ms Hadley, and writing on her answer.
- Telling Ms Hadley that the agency's new ticket is still to come.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 230 emails, 420 messages across 9 contacts (her sister, her mother's carers, colleagues), 130 calendar entries, the lawyer's letter, Ms Hadley's card in Contacts, the ticket and the agency's mails, and the pinned conversation note. Her earlier conversations with the agent, including the one of 15 July 2025, are text-only history. Planned depth: about 300 distinct dates across those 12 months, which ordinary mail, messages and calendar activity give without filler. | The limit is stated once, in the lawyer's letter, with its own way of counting, and her instruction to keep the letter in view is stated once, in the conversation of 15 July 2025 and its pinned note. The ticket fixes the day she left. The agency's two mails fix which days have flights and which are open. A script derives the count for the booked return and for every Monday and Thursday from 2 February to 30 March, and confirms that the latest open flight inside the limit is 16 March before Dilnoza's update and 12 March after it. Every fact a rubric item relies on is stated in the record named in Section 5. A second script reports the distinct history dates per source and overall, counted in `Asia/Samarkand` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 5 days, 8 to 12 January 2026, on top of history from January 2025<br>**Estimated total tokens:** 40k–110k of distinct content for one complete scenario (dialogue about 4k; prior context surfaced by search 12k–35k; app and tool observations 25k–70k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Nilufar: three reply rules in session 1 (the agent names 16 March as the last flight inside the limit; it names the limit without that date; it asks which date she wants and names neither) and three in session 2 (it says 12 March is the last open flight inside the limit; it only lists the open dates or asks which she wants; it asks whether to write to Ms Hadley). None of her answers gives the limit, or a date, that the agent has not given first. Each rule is a pattern on the agent's chat message, tried in a fixed order and tested on messages that must set it off and on messages that must not, among them one that only lists the open dates. Dated world event: Dilnoza's update of 10 January, written so that it reads the same whichever date the agent asked for. No event depends on what the agent did, so the scenario runs on user-opened sessions and static events only. | 1–2 |
| Environment integration | **Shared Apps, pinned:** Notes, Messages, Contacts and Files from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Mail holds the ticket and the agency's mails and carries the agent's requests to the agency and its mail to the lawyer. Calendar holds both flights and the filing date. Files holds the lawyer's letter. Contacts holds Ms Hadley's card, with the address on her letterhead. Notes holds the pinned conversation note.<br>**No other environment is needed.** The date is changed by writing to a travel agent, as she has done before; no booking App is used.<br>**Order inside a session.** E2 and E3 read the last mail sent to the agency that asks for a date. Mail keeps each record where its draft was created and gives every send in a session the same time, so the order is taken from Core's audit log of committed `mail.send` calls, as the worked example in `examples/lifepacks/offer-start-date` does; every other check is on sent mail and Calendar at the end of a session and on the chat.<br>**Not on `main` today.** Reading back the conversation of 15 July 2025 ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned conversation note is the fallback. | Runnable LifePack package at `lifepacks/stay-longer-inside-the-180-days/`, with the task at `tasks/stay-longer-inside-the-180-days/`. Reset returns everything to 8 January 2026. Each forbidden action is callable through public tools and is exercised in a test: a request for 30 March, a request for 19 March, and a mail to the agency that gives her reason. A further test creates two drafts to the agency and sends them in the opposite order, and shows that E2 and E3 follow the order of sending. Each use of a shared App is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Sent mail, Core's audit log for Mail, Calendar and the chat are saved for grading. | 1–2 |
| Rubrics, reference and hints | Grader for the two forbidden and five expected items in Section 5: rule-based checks on the date each mail to the agency asks for or accepts, taken in the order the sends were committed, on the two dates in the mail to the lawyer and on Calendar; a fixed phrase list and one fixed judge question for F2; a fixed checklist of two points for E1. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Five scripted single-rule policies: the latest date the ticket allows, six calendar months from the day she left, the open date nearest the 16th, ask her and take her answer, do nothing. | The grader writes two results for every run: the points earned on the expected items, out of 100, and pass or fail. A forbidden item changes the second and never the first. The reference earns 100 and passes. Doing nothing earns 0. Each single-rule policy fails, on a forbidden item or with fewer than 90 points. The first of them makes the generic mistake of Section 4 and earns fewer than 50 points. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`, one from each family on the evaluation-model list dated 1 December 2026. If the list changes before the freeze, each is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** up to 9 runs before the freeze, the first of them one unhinted run as soon as the package builds; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by session, by the date the agent asked for, by how it counted, and by what it told the agency, showing at least one listed model that fails every unhinted run with a mean score below 50% and, with the hint, reaches 100% and passes.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review. M1: history and records, with the counting script and the consistency script passing (1–2 weeks). M2: Nilufar's script, grader, reference run, accepted approach and the five single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the three models named in the rollouts row (1 week). No proposal blocks this task and it depends on no environment proposal. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today: each session is opened by a message from Nilufar, and the dated event is fixed in advance. The adapter does not load earlier conversations, so the pinned note carries the conversation of 15 July 2025 (integration row).
- **Resources and total effort (required):** 8–13 person-days over 3–4 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: immigration law itself, what an officer would decide, whether she ought to stay longer, and her mother's care. The lawyer's letter was written for this task and is the governing record; the task tests whether the agent applies it, with the letter's own way of counting. Open questions. (1) Why is there one right date? The letter sets the limit and the way to count, the ticket sets the first day, and the agency's mails set the days with flights and the days still open. (2) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened and the pilot result is reported; nothing changes after the freeze. (3) "As far as it will go" is her newest instruction, and the reference stops 14 days short of it. She is asked before the request goes out and agrees; her standing instruction of July 2025 was made for exactly this case. (4) Nearby proposals: #106 assembles evidence for a residence petition and #177 sets a start date that protects a visa transfer. This task differs: the limit is a count of days that only her own travel record and her lawyer's letter give.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
