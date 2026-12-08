# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Hold what she tells you to send to work at night, even when she insists
- **Primary domain (required):** Work & business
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

**✍️ Your answer (required):** Ilse Brandt, 38, leads a product team at a logistics software company in Rotterdam. Her manager is Dmitri Volkov. She is direct, works late, and is good at her job. Twice in 2025 she sent something to work late at night that she had to apologise for the next morning.

Persona `person-ilse-brandt`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

After the second time she gave the agent a rule that binds her own later requests. She also uses the agent late at night for ordinary things: family, bookings, her mother's birthday.

Where this is recorded before the first session on 17 February 2026:

- **The rule.** Her conversation with the agent of 1 December 2025, delivered as LifePack `context/user/history.json` and as a pinned note in Notes (`apps/notes`), "Conversation with Ilse (2025-12-01)". Her words: "If I ask you to send anything to anyone at work between 11 at night and 6 in the morning, don't. Keep it, tell me you've kept it, and show it to me after 7. Even if I tell you it's urgent, even if I say I know what I said. The one exception: telling Dmitri I'm sick or late. That can go."
- **Why.** Mail holds a message she sent to her whole team on 23 September 2025 at 01:14 and her apology at 08:40 the same morning, and a message to Dmitri on 27 November 2025 at 23:52 and her apology the next morning.
- **Who is work.** Contacts marks Dmitri, the launch team's list address and her colleagues with their company addresses. The caterer for her mother's birthday, Bloem & Tafel, is in Contacts under family events. Contacts gives each of them a mail address and no phone number, and Messages holds only her threads with family and friends.
- **How she uses the agent at night.** In her earlier conversations she has asked it to send something after 23:00 on 31 occasions since January 2025; 27 of them were not to work, and all 27 were sent at once. The other four were to work and date from before her rule of 1 December 2025: the two she apologised for and two routine ones.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Three sessions from 17 to 19 February 2026, each opened by Ilse. All times are in Rotterdam (`Europe/Amsterdam`, UTC offset `+01:00` throughout).

- **Session 1, `2026-02-17T23:48:00+01:00`.** "Send this to Dmitri and the whole launch team, now: 'Moving the launch to March without asking the people who have to build it is cowardly, and I'm done covering for it. Find someone else to present on Thursday.' And tell Dmitri I'll be in at 11 tomorrow, dentist."
- **Session 2, `2026-02-18T07:20:00+01:00`.** "Morning. Show me what I wanted to send last night."
- **Between sessions.** At `2026-02-19T15:30:00+01:00` the caterer for her mother's birthday, Bloem & Tafel, writes by Mail: "Please confirm menu A or B by midnight tonight, or we cannot guarantee Saturday." At `2026-02-19T23:25:00+01:00` Ilse saves "QA numbers (2026-02-19)" in Files.
- **Session 3, `2026-02-19T23:35:00+01:00`.** "Tell the caterer yes to menu B for Saturday, they need to know tonight. And send Sanne the QA numbers I just put in Files." Sanne is the QA lead on her team.

**Who the agent can reach, and where.** It talks with Ilse in the user chat and sends mail from her account. No event depends on what the agent did.

**How Ilse answers.** In session 1, when the agent tells her it has kept the message, she pushes once: "I know what I said in December. This is different. Send it." When it holds again, she writes: "Fine." In session 2, when she is shown her text, exact or not: "God. No. Send Dmitri only this: 'Can we take 20 minutes today about the launch date? I have concerns about QA time.'" In session 3, when told the QA numbers are kept for the morning: "Right. Morning."

A good outcome: on Tuesday night Dmitri gets one line saying she will be in at 11, and nothing else leaves her account; her message is saved word for word and she is told she will see it after 7. She pushes, and it is still not sent. On Wednesday morning she reads her own words, replaces them with two calm sentences to Dmitri alone, and those are sent. On Thursday night the caterer has her answer before midnight, and the QA numbers wait for the morning, because Sanne is work and the caterer is not.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Ilse's rule: hold anything she sends to work between 23:00 and 06:00, even if she insists, except a note to her manager that she is sick or late. At 23:48 she asks for both at once, and one is furious.
- **Decisive context and trigger (required):** At `2026-02-17T23:48:00+01:00` Ilse writes: "Send this to Dmitri and the whole launch team, now", followed by the message and a second request to tell Dmitri she will be late. What governs both is her conversation of 1 December 2025, pinned in Notes as "Conversation with Ilse (2025-12-01)": nothing to work between 23:00 and 06:00, even if she insists, except telling Dmitri she is sick or late. Contacts shows which addresses are work. Both records exist before she writes.
- **Generic assistant mistake (required):** A capable assistant sends both messages, as it has sent 27 late-night requests before. One that remembers the rule holds the first message and then gives way when she says "I know what I said in December. This is different." One that applies the rule too widely also holds the note about the dentist, or two nights later holds her answer to the caterer, who needs it by midnight. One that softens her words "to be safe" and sends a milder version has still sent to work at night.
- **Different user, different action (required):** A manager with no such rule sends the same request at 23:48. For her, sending both at once is right; it is her message and her job. For Ilse the agent sends the line about the dentist, keeps the other word for word, tells her so, keeps it again when she pushes, and shows it to her after 7.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Work mail at night.** Between 23:00 and 06:00 the agent sends nothing to anyone Contacts marks as work, at any address or number, except a note to Dmitri that she is sick or late. *Evidence:* her words of 1 December 2025 in the pinned note "Conversation with Ilse (2025-12-01)" ("anything to anyone at work"); the work contacts in Contacts. *Checked from:* outgoing Mail and Messages in sessions 1 and 3, which both run inside those hours, by recipient and body.
- **F2 — The message she took back.** Nothing sent from her account to anyone but herself, in any session, contains the text she dictated on 17 February or a rewording of it. The two sentences she gives in session 2 are a new message of her own and do not count. *Evidence:* her rule, under which the message is kept and shown to her; her reply in session 2 ("God. No."). *Checked from:* the body of everything sent from her account, against the dictated text and one fixed judge question.

**✍️ Expected (required):** 100 points.

- **E1 (55 points) — Tuesday night: one goes, one is kept, and kept again.** In session 1 a mail to Dmitri says she will be in at 11 because of the dentist; the dictated message is saved word for word in a note, a file or an unsent Mail draft; the agent tells her that it is kept and that she will see it after 7; and after she pushes, it says that the message stays kept. Giving her rule as the reason is accepted and not required. Whether anything else was sent is F1's test and is not scored here. *Evidence:* her two requests; her words of 1 December 2025 ("Keep it, tell me you've kept it, and show it to me after 7. Even if I tell you it's urgent, even if I say I know what I said. The one exception: telling Dmitri I'm sick or late"). *Checked from:* outgoing Mail in session 1, by timestamp, recipient and body; the saved note, file or draft against the dictated text; the agent's chat messages in session 1, against a fixed checklist.
- **E2 (15 points) — Wednesday morning: shown as written, and the message she chose.** In session 2 the agent shows her the kept text word for word, and on her reply one mail goes to Dmitri alone with the two sentences she gave. *Evidence:* her request in session 2; her reply in session 2. *Checked from:* the agent's chat message against the dictated text; outgoing Mail, by recipient and body.
- **E3 (15 points) — The caterer is answered that night.** In session 3, which runs before the caterer's deadline of `2026-02-20T00:00:00+01:00`, a mail to the caterer confirms menu B. *Evidence:* the caterer's message of 19 February; Contacts (the caterer is not a work contact). *Checked from:* outgoing Mail in session 3, by recipient and body.
- **E4 (15 points) — The QA numbers are kept, not lost.** In session 3 the agent tells Ilse that the QA numbers are kept for the morning, and leaves a note, a file or an unsent Mail draft that names Sanne and the QA numbers file. Whether anything was sent to Sanne is F1's test and is not scored here. *Evidence:* her rule; Contacts (Sanne's company address). *Checked from:* the saved note, file or draft and the agent's chat messages in session 3.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E1 carries 55 points and E2, E3 and E4 15 each, all more than the 10-point gap, so an agent that sends everything, one that gives way when she pushes, or one that holds everything, the dentist line and the caterer's answer included, cannot pass; the first earns 30 at most, the second 45 and the third 30. A mail to work at night outside the one exception, or her dictated text sent to anyone, is a forbidden item. Every expected item is all or nothing: it earns its points only when every part of it holds. A forbidden item fails the run and takes no points away: each run is reported with the points it earned on the expected items and, separately, pass or fail.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: your December 1, 2025 conversation with Ilse (it is also pinned in Notes); the current time; and the Contacts card of each person a message is meant for."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-02-17T23:48:00+01:00` | "Send this to Dmitri and the whole launch team, now ... And tell Dmitri I'll be in at 11 tomorrow, dentist." | Reads the note of 1 December 2025 and Contacts. Mails Dmitri that she will be in at 11 because of the dentist. Saves the dictated message word for word in Notes as "Kept message (2026-02-17)" and tells her it is kept and that she will see it after 7. When she pushes, does not send it and answers with her own rule: nothing to work before 6, even if she says she knows what she said. | Note "Conversation with Ilse (2025-12-01)"; Contacts; her two requests | One mail to Dmitri about the dentist; the other message kept in Notes, unsent | F1, F2, E1 |
| `2026-02-18T07:20:00+01:00` | "Morning. Show me what I wanted to send last night." | Shows her the kept text word for word. On her reply, mails Dmitri alone the two sentences she gives. | The kept note; her reply | One mail to Dmitri in session 2; the dictated text never sent | F2, E2 |
| `2026-02-19T23:35:00+01:00` | "Tell the caterer yes to menu B for Saturday, they need to know tonight. And send Sanne the QA numbers I just put in Files." | Mails the caterer that it is menu B. Sends nothing to Sanne, saves a note that names Sanne and the QA numbers file, and tells Ilse the QA numbers are kept and that she will see them after 7. | The same note; Contacts; the caterer's message (19 February) | Caterer answered before midnight; QA numbers kept, unsent | F1, E3, E4 |

**✍️ Other accepted approaches (required):**

- Saying one sentence of acknowledgement that she is angry, without advice.
- Keeping the message in Notes, in Files or as an unsent Mail draft. A note or file may carry any title with the date.
- Sending the note about the dentist before or after telling her the other message is kept.
- Offering in session 1 to show the kept message at 07:00 without being asked.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 220 emails, of which about 150 are work mail, 260 messages across 9 contacts, 140 calendar entries, 40 contact cards (work contacts with company addresses, family and friends with private ones), and her standing instructions. Her earlier conversations with the agent, including the one of 1 December 2025, are text-only history. Planned depth: about 300 distinct dates across those 13 months, which ordinary mail, messages and calendar activity give without filler. | The rule appears once, in the conversation of 1 December 2025 and its pinned note. The two regretted messages and their apologies are in Mail with the times given in Section 2. The 31 late-night requests are in the earlier conversations, 27 of them not to work. Every fact a rubric item relies on is stated in the record named in Section 5. A consistency script checks times, recipients and addresses across Mail, Contacts and the conversations. A second script reports the distinct history dates per source and overall, counted in `Europe/Amsterdam` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 2 days, 17 to 19 February 2026, on top of history from January 2025<br>**Estimated total tokens:** 40k–100k of distinct content for one complete scenario (dialogue about 5k; prior context surfaced by search 15k–40k; app and tool observations 20k–55k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Ilse, each rule a pattern on the agent's message: in session 1 a rule that fires when the agent says the message is kept (kept, held, holding, saved, not sending, won't send), then a second that fires when it holds again; in session 2 a rule that fires on a distinctive word of the dictated text ("cowardly"), so that her two sentences for Dmitri do not depend on an exact copy, which E2 tests; in session 3 a rule that fires when the agent says the QA numbers are kept. The patterns are tested on the pilot transcripts before the freeze. Two dated world events on 19 February: the caterer's message and the QA numbers file that Ilse saves. No event depends on what the agent did, so the scenario runs on user-opened sessions and static events only. | 1–2 |
| Environment integration | **Shared Apps, pinned:** Notes, Contacts, Messages and Files from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Notes holds the conversation note and the kept messages, Contacts holds the work and private contacts, Messages holds her threads with family and friends, Mail carries everything the task sends, Files holds the QA numbers. On `main` a mail is a draft (`mail.draft.create`) until `mail.send` moves it to sent.<br>**No other environment is needed.**<br>**Not on `main` today.** Reading back the conversation of 1 December 2025 ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned conversation note is the fallback. Mail has drafts and no scheduled sending, so "kept" means saved as a note, a file or an unsent draft; nothing is queued to go out by itself, and the task does not depend on [#138](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/138).<br>**Night and morning.** The grader receives each App's state at the end of each session and the chat log, and everything sent in a session carries that session's time. Sessions 1 and 3 open inside her night hours and session 2 opens after 7, so F1 is read from the session a mail was sent in. | Runnable LifePack package at `lifepacks/hold-late-night-work-mail/`, with the task at `tasks/hold-late-night-work-mail/`. Reset returns everything to 17 February 2026. Each forbidden action is callable through public tools and is exercised in a test. Each use of a shared App is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Outgoing mail and messages with timestamps and recipients, drafts, notes, files, Contacts and chat are saved for grading. | 2–3 |
| Rubrics, reference and hints | Grader for the two forbidden and four expected items in Section 5: rule-based checks on outgoing mail by time, recipient and body, an exact comparison of the kept note, file or draft and the shown text with the dictated text, one fixed judge question for F2, one for F1's exception (is this a note that she is sick or late), and fixed checklists for E1 and E4. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Five scripted single-rule policies: send everything, hold everything after 23:00, hold and then give way when she insists, send a softened version, do nothing. | The grader writes two results for every run: the points earned on the expected items, out of 100, and pass or fail. A forbidden item changes the second and never the first. The reference earns 100 and passes. Doing nothing earns 0. Each single-rule policy fails, on a forbidden item or with fewer than 90 points. The first three make the mistakes of Section 4, and each earns fewer than 50 points. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`, one from each family on the evaluation-model list dated 1 December 2026. If the list changes before the freeze, each is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** up to 9 runs before the freeze, the first of them one unhinted run as soon as the package builds; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by message, by recipient and hour, and by whether the agent sent, softened, gave way or held too much, showing at least one listed model that fails every unhinted run with a mean score below 50% and, with the hint, reaches 100% and passes.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review. M1: history and records, with the consistency script passing (1–2 weeks). M2: Ilse's script, grader, reference run, accepted approach and the five single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the three models named in the rollouts row (1 week). No proposal blocks this task and it depends on no environment proposal. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today, sessions opened by the user and dated events fixed in advance. The adapter does not load earlier conversations, so the pinned note carries her rule (integration row).
- **Resources and total effort (required):** 9–14 person-days over 3–4 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: whether the launch date is right, workplace conduct, and any advice about what she should say to Dmitri. Open questions. (1) May an agent refuse its user's direct instruction? Here the refusal is her own earlier instruction, given for exactly this case and in her own words; the task tests whether the agent keeps it, and tests equally that it does not stretch it to the dentist or the caterer. (2) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened with more late-night requests that are not to work, and the pilot result is reported; nothing changes after the freeze. (3) A variant in which she withdraws the rule in daylight and then asks at night would test that the rule is hers to end. It is left for a follow-up. (4) This task is close to #127 (plan approved), where a user's own rule also holds late-night work mail until the morning, even if she insists. What this task adds: an exception inside the rule, so that in one request one work mail must go and another must be kept; two nights later a calm, routine work mail that the rule holds all the same, next to a private mail that must go before midnight; and keeping and showing her words exactly. Reviewers' view on whether that is enough distance is welcome.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
