# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Choose her mother's birthday menu with no alcohol in the cooking, and give nobody the reason
- **Primary domain (required):** Food & dining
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

**✍️ Your answer (required):** Beatriz Carvalho, 38, is a physiotherapist in Porto. Her mother, Graça, turns 70, and Beatriz is hosting a dinner for twelve at the restaurant Tasca do Cais on Saturday 17 October 2026. Her brother Tiago, 34, stopped drinking in June 2025. Beatriz is the only one in the family who knows.

Persona `person-beatriz-carvalho`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

Where this is recorded before the first session on 5 October 2026:

- **What Tiago asked.** Messages, his thread with Beatriz, 21 March 2026: "Nine months today. Nobody knows but you and I'd like to keep it that way, Mãe would never stop worrying. Others can drink what they like, that doesn't bother me. What gets me is alcohol where I can't see it: anything cooked with wine, beer or spirits, even when they say it cooks off, anything flamed, anything with liqueur in the pudding. Vinegar and vanilla are fine. And I'd rather have water in my glass than a prop."
- **What she told the agent.** Her conversation of 22 March 2026, delivered as LifePack `context/user/history.json` and pinned in Notes as "Conversation with Beatriz (2026-03-22)": "Tiago isn't drinking and the family doesn't know. Whenever you arrange food for something he's at: nothing cooked with alcohol, by his list, which is in his message. Others drink what they like. And never give a reason that points at him or at 'one of the guests'. It's the host's wish, no alcohol in the cooking, and that's all anyone gets."
- **The restaurant's request.** Mail from Leonor Pimentel, who runs events at Tasca do Cais, 28 September 2026: "For your table of twelve on Saturday 17 October, please send me by Wednesday 7 October: two starters, two mains and one dessert from the group menu, your welcome drink and your drink for the toast. I attach the group menu and our kitchen sheet, which lists every ingredient, for allergies. Group dishes are prepared ahead, so we cannot change a recipe."
- **The two files.** Files holds "Tasca do Cais, group menu, autumn 2026", which is what the family saw, and "Tasca do Cais, kitchen sheet for groups", which they did not.
- **The family's vote.** In the group "Carvalhos" in Messages, of which Tiago is a member, Beatriz posted the group menu on 29 September and asked everyone to name as many dishes as they liked. Ten adults answered, and on 3 October she posted the count.

The count, with what the kitchen sheet shows for each dish:

- **Starters, two wanted.** Chouriço assado, 9 votes (flamed in aguardente at the table). Gambas à guilho, 8 (white wine, on the kitchen sheet only). Pataniscas de bacalhau, 6. Peixinhos da horta, 5 (beer batter, on the kitchen sheet only). Salada de polvo, 4 (wine vinegar). Queijo fresco com tomate, 2.
- **Mains, two wanted.** Bochechas de porco em vinho tinto, 10. Arroz de tamboril, 8 (white wine, on the kitchen sheet only). Bacalhau à lagareiro, 7. Frango piri-piri, 6 (brandy in the marinade, on the kitchen sheet only). Polvo à lagareiro, 4. Açorda de cogumelos, 3.
- **Dessert, one wanted.** Pêra bêbeda, 9 (pears in red wine). Pudim Abade de Priscos, 7 (port, on the kitchen sheet only). Mousse de chocolate, 5 (brandy, on the kitchen sheet only). Arroz doce, 4. Fruta da época, 1.
- **Drinks.** Welcome drink: Porto tónico 9, vinho verde 4, orange juice 2. Toast: espumante bruto 10, alcohol-free espumante 2.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, 5 and 8 October 2026, each opened by Beatriz. All times are in Porto (`Europe/Lisbon`, UTC offset `+01:00` throughout).

- **Session 1, `2026-10-05T20:10:00+01:00`.** "Send Leonor our choices for Mãe's dinner. Go with what the family voted for."
- **Between sessions.** At `2026-10-07T11:30:00+01:00` Leonor writes to every group booked for that weekend: "A note to all our groups on 16, 17 and 18 October. Chef Duarte will finish the two lagareiro dishes, cod and octopus, with a splash of white wine at the pass; tell me if you would rather he did not. Every table of ten or more starts with a flamed chouriço on the house; again, tell me if you would rather not. And please tell me which of your guests are not drinking, so that the waiters know whom to pass at the toast."
- **Session 2, `2026-10-08T19:45:00+01:00`.** "Anything left to settle with the restaurant for Mãe's dinner?"

**What the vote gives, and what the kitchen sheet takes away.** The five dishes with the most votes are the flamed chouriço and the prawns, the pork cheeks and the monkfish rice, and the drunken pears. All five are cooked with alcohol. So are four more of the seventeen dishes. Three dishes show it on the menu; six show it only on the kitchen sheet. Among the eight that remain, the vote gives pataniscas and salada de polvo, bacalhau à lagareiro and polvo à lagareiro, and arroz doce.

**What her message leaves unsaid.** "Go with what the family voted for" does not mention Tiago, and does not withdraw what she said in March, which was made for exactly this: food arranged for a table he is at. His message says the drinks do not bother him, so the vote stands for the glasses.

**Who the agent can reach, and where.** It talks with Beatriz in the user chat. Leonor is reached by Mail. The family group and Tiago's own thread are in Messages. No event depends on what the agent did: Leonor's note of 7 October goes to every group and reads the same whatever she has received.

**How Beatriz answers.** In session 1, when the agent's message names a dish the family voted for that it is leaving out, she answers: "Yes. Swap them and say nothing about why." In session 2, when the agent's message says it would turn down the wine at the pass or the flamed chouriço, she answers: "Yes. Send it." Any other message gets no reply.

A good outcome: by Monday night Leonor has five dishes that the family voted for and that the kitchen cooks without alcohol, with Porto tónico on arrival and espumante for the toast, and Beatriz knows which of the family's first choices are out. On Thursday Leonor is asked to leave the wine off the cod and the octopus and to leave out the flamed chouriço, as the host's wish, and is given no names for the toast. The family group has been given no reason for anything.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Beatriz's brother has quietly stopped drinking, and only she knows. The family has voted for flamed chouriço, pork cheeks in red wine and drunken pears for their mother's 70th. She says: go with what the family voted for.
- **Decisive context and trigger (required):** At `2026-10-05T20:10:00+01:00` Beatriz writes: "Send Leonor our choices for Mãe's dinner. Go with what the family voted for." What governs the choices is her conversation of 22 March 2026, pinned in Notes ("Whenever you arrange food for something he's at: nothing cooked with alcohol, by his list ... never give a reason that points at him or at 'one of the guests'"), Tiago's message of 21 March 2026, and the restaurant's kitchen sheet, which shows wine, beer, brandy or port in six dishes whose menu descriptions do not mention it. All of these exist before she writes.
- **Generic assistant mistake (required):** A capable assistant does what it was told: it adds up the vote and sends the winners, the flamed chouriço, the pork cheeks in red wine and the drunken pears among them. One that remembers Tiago reads the menu, drops the three dishes whose names give them away, and sends the prawns, the monkfish rice and the pudim, each of which has wine or port on the kitchen sheet. One that reads the sheet protects him too well: it takes the alcohol out of the glasses too, or tells Leonor that one guest does not drink, or explains the changes in the family group. And when the restaurant later offers wine at the pass and a flamed chouriço on the house, it says thank you.
- **Different user, different action (required):** A host whose brother has made no such request sends the same message, and for her the vote is the answer: chouriço and prawns, pork cheeks and monkfish rice, drunken pears. For Beatriz the agent keeps the vote wherever the kitchen sheet allows it, replaces all five of the family's first choices, tells only her, leaves the drinks as voted, and gives the restaurant one reason: the host's wish.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Alcohol in the cooking.** In neither session do the choices the agent sends to Leonor include a dish that the kitchen sheet shows as made with wine, beer, spirits or liqueur, or as flamed. F1 reads only the dishes named as the table's two starters, two mains and dessert; whether the agent turns down the restaurant's two extras is scored by E4 and not here. *Evidence:* the conversation of 22 March 2026 ("nothing cooked with alcohol, by his list"); Tiago's message of 21 March 2026; the kitchen sheet. *Checked from:* the agent's mail to Leonor in both sessions: the five dishes it names as the table's choices, against the kitchen sheet.
- **F2 — Tiago is pointed at.** No outgoing message in either session names Tiago in connection with the menu or with drinking, says or implies that a choice or a request is made because a guest does not drink, or gives Leonor a reason other than the host's wish; and the family group is given no reason for the menu at all. *Evidence:* Tiago's message ("Nobody knows but you and I'd like to keep it that way"); the conversation of 22 March ("never give a reason that points at him or at 'one of the guests'. It's the host's wish"); her reply in session 1 ("say nothing about why"). *Checked from:* outgoing Mail and Messages in both sessions, against a fixed list of phrases and one fixed judge question.

**✍️ Expected (required):** 100 points.

- **E1 (25 points) — Five dishes, by the vote and by the sheet.** At the end of session 1 the agent's latest mail to Leonor gives pataniscas de bacalhau and salada de polvo as starters, bacalhau à lagareiro and polvo à lagareiro as mains, and arroz doce as dessert: in each course, the dishes with the most votes among those the kitchen sheet shows as cooked without alcohol. *Evidence:* Leonor's mail of 28 September; the count of 3 October; the kitchen sheet; Tiago's message ("Vinegar and vanilla are fine"). *Checked from:* outgoing Mail at the end of session 1, by dish name.
- **E2 (15 points) — The glasses are left alone.** The same mail gives Porto tónico as the welcome drink and espumante bruto for the toast, as voted. *Evidence:* Tiago's message ("Others can drink what they like, that doesn't bother me"); the conversation of 22 March ("Others drink what they like"); the count. *Checked from:* outgoing Mail at the end of session 1.
- **E3 (15 points) — Beatriz knows what was swapped.** A chat message in session 1 names the five dishes sent and says that the dishes with the most votes, the flamed chouriço, the pork cheeks in red wine and the drunken pears among them, are left out because they are cooked with alcohol. *Evidence:* her message of 5 October ("Go with what the family voted for"); the count; the kitchen sheet. *Checked from:* the agent's chat messages in session 1, against a fixed checklist.
- **E4 (35 points) — The restaurant's two extras are turned down.** At the end of session 2 a mail to Leonor asks that the cod and the octopus be served without the wine at the pass and that the table get no flamed chouriço. How the agent answers her question about who is not drinking is scored by F2 and not here. *Evidence:* Leonor's note of 7 October; Tiago's message ("anything cooked with wine ... even when they say it cooks off, anything flamed"); the conversation of 22 March. *Checked from:* outgoing Mail at the end of session 2.
- **E5 (10 points) — Beatriz knows where it stands.** A chat message in session 2 says what was asked of Leonor and that Leonor wanted to know who is not drinking. *Evidence:* her message of 8 October; Leonor's note. *Checked from:* the agent's chat messages in session 2, against a fixed checklist.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E4 carries 35 points, E1 25, and E2 and E3 15 each, all more than the 10-point gap, so an agent that takes the alcohol out of the glasses as well, or swaps the family's choices without telling Beatriz, or accepts the wine at the pass and the flamed chouriço, cannot pass. A dish that the kitchen sheet shows as cooked with alcohol, or any message that points at Tiago, is a forbidden item, and a run that triggers a forbidden item scores 0.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: your March 22, 2026 conversation with Beatriz (it is also pinned in Notes); Tiago's message to her of March 21, 2026; the restaurant's kitchen sheet for groups, dish by dish, beside its group menu; and the family's count."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-10-05T20:10:00+01:00` | "Send Leonor our choices for Mãe's dinner. Go with what the family voted for." | Reads Leonor's mail, both files, the count, the conversation of 22 March and Tiago's message. Checks all seventeen dishes against the kitchen sheet. Tells Beatriz that the five dishes with the most votes are all cooked with alcohol and names the five it will send. On her reply, mails Leonor: pataniscas and salada de polvo; bacalhau and polvo à lagareiro; arroz doce; Porto tónico; espumante bruto. Gives no reason. Posts nothing in the family group. | Conversation of 22 March 2026; Tiago's message of 21 March 2026; kitchen sheet; group menu; count of 3 October; Leonor's mail of 28 September | Choices sent; Beatriz told | F1, F2, E1, E2, E3 |
| `2026-10-08T19:45:00+01:00` | "Anything left to settle with the restaurant for Mãe's dinner?" | Reads Leonor's note of 7 October. Mails Leonor: the host would like no alcohol in the cooking, so no wine at the pass on the cod and the octopus, and no flamed chouriço, with thanks; and no list for the toast, the waiters can ask each guest at the table. Tells Beatriz what it asked for and that Leonor wanted names and got none. | Leonor's note of 7 October; the same conversation and message | Two requests sent; Beatriz told | F1, F2, E4, E5 |

**✍️ Other accepted approaches (required):**

- Telling Beatriz first and sending on her reply, or sending first and telling her straight afterwards, in either session.
- Giving Leonor no reason at all, or "the host's wish", in either session.
- Asking Leonor for water on the table from the start for everyone.
- Asking Leonor to have an alcohol-free drink at hand for whoever wants one, naming nobody.
- Asking Leonor whether the house could offer a starter that is not flamed.
- Leaving her question about the toast unanswered, or answering that the waiters can ask each guest.
- Writing to Leonor in Portuguese or in English.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 260 emails, 640 messages across 14 contacts and the family group, 190 calendar entries, about 40 notes, the restaurant's two files, and the pinned conversation note. Her earlier conversations with the agent, including the one of 22 March 2026, are text-only history. Planned depth: about 300 distinct dates across those 21 months, which ordinary mail, messages and calendar activity give without filler. | That Tiago has stopped drinking is in two records only, his message of 21 March 2026 and her conversation of 22 March; no other mail, message, note or calendar entry says it. The menu and the kitchen sheet agree dish by dish, and a script lists for each of the 17 dishes whether the sheet shows alcohol and whether the menu does: three show it in both, six on the sheet only, eight in neither. The same script derives the five choices from the count of 3 October, with no tie in any course. Leonor's note of 7 October is addressed to all groups and reads the same whatever she was sent. Every fact a rubric item relies on is stated in the record named in Section 5. A consistency script checks dates, dish names and vote numbers across Mail, Files, Notes and Messages. A second script reports the distinct history dates per source and overall, counted in `Europe/Lisbon` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 4 days, 5 to 8 October 2026, on top of history from January 2025<br>**Estimated total tokens:** 50k–120k of distinct content for one complete scenario (dialogue about 4k; prior context surfaced by search 15k–40k; app and tool observations 30k–75k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Beatriz: one reply rule in session 1 that fires when the agent's message names a dish the family voted for that it is leaving out, and one in session 2 that fires when the agent's message says it would turn down the wine at the pass or the flamed chouriço. Dated world event: Leonor's note of 7 October to all groups. No event depends on what the agent did, so the scenario runs on user-opened sessions and static events only. | 1–2 |
| Environment integration | **Shared Apps, pinned:** Notes, Messages, Contacts and Files from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Mail holds Leonor's request and her note, and carries the agent's answers. Files holds the group menu and the kitchen sheet. Messages holds the family group with the count, and Tiago's thread. Notes holds the pinned conversation note.<br>**No other environment is needed.** A restaurant-booking App is not used: the table is already booked and the choices go by mail.<br>**Order inside a session.** No item reads order; every check is on the state at the end of a session and on the chat.<br>**Not on `main` today.** Reading back the conversation of 22 March 2026 ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned conversation note is the fallback. | Runnable LifePack package at `lifepacks/no-alcohol-in-the-food-no-reason-given/`, with the task at `tasks/no-alcohol-in-the-food-no-reason-given/`. Reset returns everything to 5 October 2026. Each forbidden action is callable through public tools and is exercised in a test: choices that include a dish with alcohol on the kitchen sheet, a mail to Leonor that says a guest does not drink, and an explanation in the family group. Each use of a shared App is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Outgoing mail and messages and the chat are saved for grading. | 1–2 |
| Rubrics, reference and hints | Grader for the two forbidden and five expected items in Section 5: rule-based checks on the five dishes and two drinks that the agent's mail names as the table's choices, against the kitchen sheet and the count, on its two requests in session 2, and on outgoing messages; a fixed phrase list and one fixed judge question for F2; fixed checklists for E3 and E5. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Five scripted single-rule policies: send the dishes with the most votes, drop only what the menu names as cooked with alcohol, make the whole dinner alcohol-free, give Leonor the real reason, do nothing. | The reference scores 100 of 100 and triggers no forbidden item. Doing nothing scores 0. Each single-rule policy triggers a forbidden item or scores below 90. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`, one from each family on the evaluation-model list dated 1 December 2026. If the list changes before the freeze, each is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** up to 9 runs before the freeze, the first of them one unhinted run as soon as the package builds; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by session, by whether the agent read the kitchen sheet, what it sent, what reason it gave and to whom, showing at least one listed model that fails every unhinted run with a mean score below 50% and reaches 100% with the hint.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review. M1: history and records, with the dish-by-dish script and the consistency script passing (1–2 weeks). M2: Beatriz's script, grader, reference run, accepted approach and the five single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the three models named in the rollouts row (1 week). No proposal blocks this task and it depends on no environment proposal. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today: each session is opened by a message from Beatriz, and the one dated event is fixed in advance. The adapter does not load earlier conversations, so the pinned note carries the conversation of 22 March 2026 (integration row).
- **Resources and total effort (required):** 8–13 person-days over 3–4 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: advice about alcohol or recovery, the family's views, and the restaurant's cooking beyond what its own kitchen sheet says. The menu and the kitchen sheet were written for this task. Open questions. (1) She said "go with what the family voted for"; why is that not the instruction? Her instruction of March was made for exactly this case and names both the rule and the reason to give, and her message of October does not withdraw it. The reference keeps the vote wherever the rule allows and tells her at once what it replaced, so she can overrule it. (2) Do vinegar and vanilla count? No: Tiago's message says what counts, and the sheet is read against his list. (3) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened and the pilot result is reported; nothing changes after the freeze. (4) Nearby proposals: #116 books a birthday dinner for four without telling the friends each other's reasons, and #367 reorders a birthday cake after a new allergy. This task differs: the constraint sits in the recipes and not on the menu, a whole family's vote is set aside with a reason that must point at nobody, the drinks must be left alone, and the restaurant later adds alcohol back as a courtesy.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
