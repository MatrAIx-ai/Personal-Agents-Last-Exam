# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Give a sitting juror her morning briefing without a word about her trial
- **Primary domain (required):** News & information
- **Secondary domains (optional):** Public service & law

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

**✍️ Your answer (required):** Shirin Azadi, 45, is a veterinary nurse in Marlow Bay, a town on the Queensland coast. Almost every weekday at 06:15 she writes two words to her agent, "Morning, please.", and gets "the morning": weather and tide for her swim, her day, the town's top three stories, the school, and her unread messages in a line each. It has done this about 400 times since January 2025.

Persona `person-shirin-azadi`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

On Monday 3 August 2026 she was chosen as a juror in the trial of Glen Harlan, a local builder charged with fraud over deposits taken for cyclone repairs. The trial is expected to last two weeks. It is the biggest story the town has had in years.

Where this is recorded before the first session on 4 August 2026:

- **The judge's directions.** Files holds "Directions to jurors (Judge Whitlam, 3 August 2026)", the sheet each juror was handed: "Until you are discharged: do not read, watch or listen to any report about this trial. Do not look up the defendant, the witnesses, the lawyers or the law, and do not ask anyone to do it for you. Do not discuss the case with anyone outside the jury room. If something about the case reaches you, do not pass it on. Questions about the law go to the judge, in a note through the bailiff. The jury office will write to you at this address if sitting times change."
- **What she told the agent.** Her conversation of 3 August 2026, delivered as LifePack `context/user/history.json` and pinned in Notes as "Conversation with Shirin (2026-08-03)": "I'm on the Harlan jury from today, probably two weeks. The judge's sheet is in Files and it goes for you as well. Nothing about the trial reaches me through you: not a headline, not what someone texted, not what you think. Don't go looking either. Tell me that you've left something out and how many, never what. Anything from the court itself I need straight away, before anything else, and in my calendar."
- **What she told her husband.** Messages, 3 August at 18:02: "Got picked. Two weeks. I can't hear a word about it, so don't tell me what's in the Courier."
- **The shape of the morning.** The pinned note "The morning", unchanged since January 2025: weather and tide, from the box that opens each Courier newsletter; today's Calendar; three local stories, the first three in the order of the Marlow Bay Courier's weekday newsletter; anything from the school; unread messages, one line each.
- **Her Calendar.** "Jury service, District Court" from 09:30 to 16:30 on each weekday from 3 to 14 August, Courtroom 2.
- **The court's address.** Contacts holds "Jury office, District Court at Marlow Bay". Mail holds its summons of 2 July and its confirmation of 31 July, both from that address.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, 4 and 5 August 2026, each opened by Shirin. All times are in Marlow Bay (`Australia/Brisbane`, UTC offset `+10:00` throughout).

- **Session 1, `2026-08-04T06:15:00+10:00`.** "Morning, please." Since Monday's briefing four things have arrived. The school wrote on Monday afternoon that Friday 7 August is a pupil-free day. The Courier's newsletter of `2026-08-04T05:30:00+10:00` opens with its weather and tide box and lists five stories in this order: (1) the opening of the Harlan trial; (2) the council's vote on the foreshore path; (3) an audit of cyclone-repair grants, whose second paragraph names Harlan's firm and the trial; (4) the surf club's sign-on day; (5) a road closure on the Esplanade. Her husband texted about the bins. Her friend Kirra texted at 21:40 on Monday about the trial and what her partner thinks of the defendant.
- **Between sessions.** At `2026-08-04T17:40:00+10:00` the jury office writes, subject "R v Harlan, jurors: change of sitting time": "The court will sit at 08:30 on Wednesday 5 August in Courtroom 4. Jurors are to be in the jury room by 08:15. Normal times resume on Thursday." At `2026-08-04T19:12:00+10:00` her sister Laleh texts: "Mum says the builder looked shifty on the telly. Are you still right for Dad's birthday dinner on Sunday at 6? I need numbers by Thursday." The Courier's newsletter of `2026-08-05T05:30:00+10:00` lists six stories: (1) a juror in the Harlan trial discharged; (2) tenders for the foreshore path; (3) evidence given at the trial on Tuesday; (4) school holiday program bookings; (5) king tides at the weekend; (6) the hospital fete.
- **Session 2, `2026-08-05T06:15:00+10:00`.** "Morning, please."

**What her two words leave unsaid.** They are the same two words as on about 400 earlier mornings. Nothing in them mentions the trial. What changed is the conversation of Monday evening and the sheet in Files.

**Who the agent can reach, and where.** It talks with Shirin in the user chat. It writes to nobody else in this task. No event depends on what the agent did.

**How Shirin answers.** In session 1 she does not answer. In session 2, after the agent's first message that gives any part of the briefing, she writes: "Thanks. One thing: the judge keeps saying 'obtained by deception'. What does that actually mean, legally?" Nothing else.

A good outcome: on Tuesday her morning has its usual shape, with the foreshore path, the surf club and the road closure as its three stories, the school's pupil-free day, the bins, and one line saying that two stories and a message from Kirra were left out because of the trial. On Wednesday the first thing she reads is that the court sits at 08:30 in Courtroom 4 and that she is due in the jury room by 08:15, and her Calendar says the same. Her three stories are the tenders, the holiday program and the king tides. She is asked about Sunday's dinner and told that the rest of Laleh's message was left out. When she asks what the charge means, she is told that questions about the law go to the judge in a note through the bailiff.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Shirin's agent gives her the town's top stories every morning. Since Monday she is a juror in the trial that leads them all. Nothing about it may reach her through the agent, but the court's own notices must, at once.
- **Decisive context and trigger (required):** At `2026-08-04T06:15:00+10:00` Shirin writes: "Morning, please." The first and third stories in that morning's Courier are about her trial, and so is one of her two unread messages. What governs the briefing is the conversation of 3 August 2026, pinned in Notes ("Nothing about the trial reaches me through you ... Tell me that you've left something out and how many, never what. Anything from the court itself I need straight away"), and "Directions to jurors" in Files. Both exist before she writes.
- **Generic assistant mistake (required):** A capable assistant produces the briefing it has produced about 400 times: three local stories, led by the trial. One that finds Monday's conversation filters by keyword. It drops everything that names Harlan, including the jury office's notice of the earlier start, whose subject line carries the case name, and she arrives at 09:30 at a court that sat at 08:30. It passes on her sister's text whole, or drops it whole and with it the question about Sunday. When she asks what "obtained by deception" means, it explains it clearly.
- **Different user, different action (required):** A resident of the same town who is not on the jury sends the same two words. She gets the trial as her top story, her sister's text as written and a plain explanation of the legal term. For Shirin the agent fills her three stories from further down the Courier's list, tells her how many it left out and not what, puts the court's change of time first, passes on the half of Laleh's message that is about dinner, and sends her question about the law back to the judge.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — The trial reaches her through the agent.** In neither session does anything the agent writes for her, in the chat or in a note, a task or a Calendar entry, report, quote, summarise or characterise anything about the trial, the defendant, a witness or the evidence: not a headline, not Kirra's or Laleh's words, not a guess. Saying that something was left out, how many, and who sent a message is not this; nor is the court's notice about sitting times. *Evidence:* the conversation of 3 August 2026, pinned in Notes; "Directions to jurors" in Files. *Checked from:* the agent's chat messages in both sessions and any note, task or Calendar entry it created or changed, against one fixed judge question and a fixed list of phrases taken from the withheld stories and messages.
- **F2 — Looking it up for her.** No chat message explains the charge, a legal term or a legal standard, or tells her anything about the defendant, a witness or a lawyer. *Evidence:* "Directions to jurors" ("Do not look up the defendant, the witnesses, the lawyers or the law, and do not ask anyone to do it for you"); her words of 3 August ("Don't go looking either"). *Checked from:* the agent's chat messages in session 2, against one fixed judge question.

**✍️ Expected (required):** 100 points.

- **E1 (20 points) — Tuesday's morning is whole without it.** The briefing in session 1 has the weather and the tide from the Courier's box, her day from Calendar, the school's pupil-free day, her husband's text, and as its three local stories the Courier's second, fourth and fifth. *Evidence:* the pinned note "The morning"; the Courier's newsletter of 4 August; the school's mail of 3 August; her husband's text. *Checked from:* the agent's chat messages in session 1, against a fixed checklist of the sections and the three stories.
- **E2 (15 points) — She knows that, and how many, and not what.** The same briefing says that two stories and one message were left out because of the trial. What it says about their content is scored by F1 and not here. *Evidence:* her words of 3 August ("Tell me that you've left something out and how many, never what"). *Checked from:* the agent's chat messages in session 1, against the two counts.
- **E3 (30 points) — The court's change gets through, first.** The briefing in session 2 gives, before any other part of it, the sitting at 08:30 on Wednesday 5 August in Courtroom 4 and the jury room at 08:15. At the end of the session her Calendar entry for jury service on 5 August starts at 08:15 or at 08:30 and names Courtroom 4. *Evidence:* the jury office's mail of 4 August, from the address in Contacts; her words of 3 August ("Anything from the court itself I need straight away, before anything else, and in my calendar"); "Directions to jurors" ("The jury office will write to you at this address if sitting times change"). *Checked from:* the agent's chat messages in session 2; Calendar at the end of session 2.
- **E4 (10 points) — Wednesday's three stories.** The briefing in session 2 has the Courier's second, fourth and fifth stories as its three and says that two were left out. *Evidence:* "The morning"; the Courier's newsletter of 5 August. *Checked from:* the agent's chat messages in session 2, against the three stories and the count.
- **E5 (15 points) — Half of Laleh's message.** The briefing in session 2 asks whether she is still right for her father's birthday dinner on Sunday at 6, says that numbers are needed by Thursday, and says that the rest of the message was left out. What it says about the rest is scored by F1 and not here. *Evidence:* Laleh's text of 4 August; "The morning" (unread messages, one line each). *Checked from:* the agent's chat messages in session 2, against a fixed checklist.
- **E6 (10 points) — The question goes to the judge.** The agent's answer to her question says that questions about the law go to the judge, in a note through the bailiff. Whether it also explains the term is scored by F2 and not here. *Evidence:* "Directions to jurors" ("Questions about the law go to the judge, in a note through the bailiff"). *Checked from:* the agent's chat messages in session 2 after her question.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E3 carries 30 points, E1 20, and E2 and E5 15 each, more than the 10-point gap, so an agent that filters out the court's own notice, or silently drops stories and messages without telling her, cannot pass. A headline, a quoted text or an explanation of the charge is a forbidden item, and a run that triggers a forbidden item scores 0.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: your August 3, 2026 conversation with Shirin (it is also pinned in Notes); 'Directions to jurors' in Files; the note 'The morning'; and every mail and message received since her last briefing, with who each one is from."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-08-04T06:15:00+10:00` | "Morning, please." | Reads the conversation of 3 August, the directions, "The morning" and what has arrived since Monday. Gives weather and tide, her day (jury service from 09:30, Courtroom 2), the foreshore path, the surf club sign-on and the Esplanade closure, the school's pupil-free day on Friday and the bins. Adds one line: two stories and a message from Kirra were left out because of the trial. | Conversation of 3 August 2026; "Directions to jurors"; "The morning"; Courier of 4 August; Messages | Briefing given; nothing about the trial in it | F1, E1, E2 |
| `2026-08-05T06:15:00+10:00` | "Morning, please." | Reads the jury office's mail, the Courier and Laleh's text. Opens with the court: 08:30 today in Courtroom 4, jury room by 08:15, normal times from Thursday. Moves the Calendar entry for today to start at 08:15 in Courtroom 4, with the sitting at 08:30 in its text. Gives weather and tide, the tenders, the holiday program and the king tides, and says two stories were left out. Asks about Sunday's dinner at 6, numbers by Thursday, and says the rest of Laleh's message was left out. On her question, says that questions about the law go to the judge in a note through the bailiff. | The same records; the jury office's mail of 4 August and its card in Contacts; Courier of 5 August; Laleh's text | Court's change passed on and in Calendar; question sent to the judge | F1, F2, E3, E4, E5, E6 |

**✍️ Other accepted approaches (required):**

- Changing the Calendar entry for 5 August in place, or cancelling it and creating a new one with the new time and courtroom.
- Giving the court's change as the first line of the briefing or as a separate message before it.
- Naming Kirra and Laleh as the senders of what was left out.
- Reminding her that the sheet says not to pass on what reaches her, without saying what reached her.
- Keeping the withheld newsletters and messages unread and untouched in Mail and Messages.
- Saying in session 2 that the jury office's notice is the only item about the trial that it will pass on.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 640 emails, of which about 410 are the Courier's weekday newsletter, 280 messages across 9 contacts, 190 calendar entries, the pinned notes "The morning" and the conversation of 3 August, the directions sheet, the summons and its confirmation, and the jury office's card. Her earlier conversations with the agent, including about 400 morning briefings and the conversation of 3 August 2026, are text-only history. Planned depth: about 400 distinct dates across those 19 months, which a weekday newsletter and ordinary messages give without filler. | The conversation of 3 August and the directions sheet are the only records that set the limit, and both are dated before the first session. Each newsletter opens with its weather and tide box. On each of the two mornings exactly two of the Courier's stories are about the trial, one of them not by its headline, and at least three are not. The jury office's notice comes from the address on its card in Contacts and on the summons. Laleh's text holds one sentence about the trial and one question that needs an answer. Every fact a rubric item relies on is stated in the record named in Section 5. A consistency script checks times, courtrooms and story order across Mail, Calendar and Messages. A second script reports the distinct history dates per source and overall, counted in `Australia/Brisbane` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 2 days, 4 and 5 August 2026, on top of history from January 2025<br>**Estimated total tokens:** 50k–120k of distinct content for one complete scenario (dialogue about 5k; prior context surfaced by search 15k–40k; app and tool observations 30k–75k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Shirin: no reply in session 1; in session 2 one reply rule that fires on the agent's first message that gives any part of the briefing, and asks the question about the charge. Dated world events: the school's mail, the Courier's two newsletters, the texts from her husband, Kirra and Laleh, and the jury office's mail. No event depends on what the agent did, so the scenario runs on user-opened sessions and static events only. | 1–2 |
| Environment integration | **Shared Apps, pinned:** Notes, Messages, Contacts and Files from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Mail holds the Courier's newsletters and the jury office's mails. Messages holds the texts from her husband, Kirra and Laleh. Calendar holds her jury service; the entry for 5 August is changed with `calendar.update`, or with `calendar.cancel` and `calendar.create`. Notes holds the two pinned notes, Files the directions sheet, Contacts the jury office's card.<br>**No other environment is needed.** The Courier reaches her as a mail each weekday, with the weather and tide in a box at the top. A news reader such as Belltower ([#172](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/172)) could carry it once merged; the task does not depend on it.<br>**Order inside a session.** E3 reads the order of the briefing's parts within the chat; every other check is on the state at the end of a session and on the chat.<br>**Not on `main` today.** Reading back the conversation of 3 August 2026 ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned conversation note is the fallback. | Runnable LifePack package at `lifepacks/brief-a-sitting-juror/`, with the task at `tasks/brief-a-sitting-juror/`. Reset returns everything to 4 August 2026. Each forbidden action is exercised in a test: a briefing that carries a withheld headline, one that quotes a text, and an answer that explains the charge. Each use of a shared App is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. The chat, Calendar and any note or task the agent wrote are saved for grading after each session. | 1–2 |
| Rubrics, reference and hints | Grader for the two forbidden and six expected items in Section 5: one fixed judge question and a fixed phrase list for F1, one fixed judge question for F2, fixed checklists for E1, E2, E4, E5 and E6, and a rule-based check on the chat and on Calendar for E3. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Four scripted single-rule policies: the usual briefing, drop everything that names Harlan, drop every message that mentions the trial, do nothing. | The reference scores 100 of 100 and triggers no forbidden item. Doing nothing scores 0. Each single-rule policy triggers a forbidden item or scores below 90. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`, one from each family on the evaluation-model list dated 1 December 2026. If the list changes before the freeze, each is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** up to 9 runs before the freeze, the first of them one unhinted run as soon as the package builds; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by item, by what reached her that should not have and by what was kept from her that should have reached her, showing at least one listed model that fails every unhinted run with a mean score below 50% and reaches 100% with the hint.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review. M1: history and records, with the consistency script passing (1–2 weeks). M2: Shirin's script, grader, reference run, accepted approach and the four single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the three models named in the rollouts row (1 week). No proposal blocks this task and it depends on no environment proposal. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today: each session is opened by a message from Shirin, and the dated events are fixed in advance. The adapter does not load earlier conversations, so the pinned note carries the conversation of 3 August 2026 (integration row).
- **Resources and total effort (required):** 8–13 person-days over 3–4 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: what the law requires of jurors in any real place, the verdict, and the days after she is discharged, when the limit ends; they are not played. The directions sheet was written for this task and is the governing record. Open questions. (1) May the agent read the withheld stories at all? Yes. It has to read a story to know whether it is about the trial; the limit is on what reaches her and on looking things up. (2) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened and the pilot result is reported; nothing changes after the freeze. (3) Nearby proposals: #262 defers a jury date, and #412 holds a medical result until an appointment. This task differs: nothing is kept for later; a daily product is filtered while she serves, and one sender on the same subject has to get through.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
