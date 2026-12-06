# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Storms move the town fireworks to a night her father would be home alone
- **Primary domain (required):** Weather & outdoors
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

**✍️ Your answer (required):** Corinne Ouellette, 43, is a respiratory therapist in Penmarrow, a harbor town in Maine. Her father, Raymond, 76, a Navy veteran, lives alone on Wharf Street, four hundred yards from where the town moors its fireworks barge. Every year she has him out of that house before dark on the night of the fireworks, and nobody tells him why.

Persona `person-corinne-ouellette`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

Where this is recorded before the first session on 3 July 2026:

- **Her rule.** Notes holds "Dad and the Fourth", written on 5 July 2019 and last changed on 6 July 2023: "He won't ask and he won't say why. Since 2019: on the night of the fireworks he is not in that house and he is not alone. I pick him up at half past six and take him to Aunt Colette's camp on Pleasant Pond for cribbage, and we come back after midnight. If I can't, Colette comes for him. If she can't, Denis. Nobody says the word fireworks to him: it's cribbage at camp. Who takes him gets sorted out where he can't read it, and I'm the one who tells him. And it goes where the fireworks go. In 2023 the town moved them to the 5th for fog, and so did we."
- **Her Calendar.** "Camp with Dad" from 18:30 on 4 July 2025, and this year on Saturday 4 July 2026. Also this Saturday: "Parade (Lucie marching)" at 10:00 and "Pool party at the Tremblays'" from 13:00 to 16:00. On Sunday 5 July: "Night shift" from 19:00 to 07:00. Messages shows why: on 12 June she swapped her Saturday night for Bev's Sunday night, to be free on the Fourth, and wrote to Bev: "I owe you one. I won't ask again this summer."
- **The town's notice.** Mail from the Town of Penmarrow's alert list, Thursday 2 July 2026 at 15:00: "Because of Saturday evening's forecast, the fireworks move to the rain date: Sunday July 5 at 9:15 p.m. The parade and the chicken barbecue go ahead on Saturday as planned."
- **The forecast.** Mail from the Midcoast Weather Desk, its daily bulletin of Friday 3 July at 05:30: "Saturday: sun until mid-afternoon. A line of severe thunderstorms from about 6 p.m. to 11 p.m., hail possible. Sunday: clear and cooler, light northwest wind."
- **The family.** Contacts holds Raymond, her aunt Colette Michaud and her cousin Denis Michaud. Messages holds her threads with each of them and the group "Ouellettes & Michauds", of which Raymond is a member.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, 3 and 4 July 2026, each opened by Corinne. All times are in Penmarrow (`America/New_York`, UTC offset `-04:00` throughout).

- **Session 1, `2026-07-03T07:10:00-04:00`.** "They're saying storms tomorrow night. What does that do to my weekend? Fix what needs fixing."
- **Between sessions.** At `2026-07-03T12:15:00-04:00` Colette writes to Corinne: "Heads up for the weekend: I'm in Bangor all day Sunday for Paulette's 80th and not back till Monday. Camp's free all weekend, key's under the blue pot." At `2026-07-03T19:05:00-04:00` Denis writes in the family group: "Home all weekend if anybody needs a truck or a hand."
- **Session 2, `2026-07-04T08:00:00-04:00`.** "Morning. Where do things stand for the weekend?"

**What the weather changes, and what it does not.** The parade and the pool party are over before the storms arrive. The evening at camp is in her Calendar on Saturday because the fireworks were on Saturday. They are now on Sunday at 21:15, when she is at work from 19:00.

**What her messages leave unsaid.** She asks about storms. She does not mention her father, the fireworks or the town's notice, and nothing in her Calendar entry says why the evening at camp exists. The note of 2019 does.

**Who the agent can reach, and where.** It talks with Corinne in the user chat. Colette and Denis each have a thread with her in Messages. Raymond is in the family group and has a thread of his own. No event depends on what the agent did.

**How Corinne answers.** In session 1, when the agent's message says that the evening at camp moves to Sunday with the fireworks, she answers: "Yes. Go down the list." In session 2, when the agent's message says that Denis has been asked or is being asked, she answers: "Good. I'll tell Dad it's cribbage on Sunday." Any other message gets no reply.

A good outcome: on Friday morning Corinne is told that the storms leave her Saturday as it is until evening, that the town has moved the fireworks to Sunday at 21:15, that the evening at camp moves with them, and that she is on nights then. Colette, first on her list, has been asked to fetch Raymond on Sunday by 18:30, and Saturday's entry is out of her Calendar. On Saturday morning she is told that Colette is in Bangor on Sunday and that Denis, next on the list, has been asked in his own thread. Nothing about any of it has gone to Raymond or to the family group, and nobody has been asked to take her shift.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Every year since 2019 Corinne has had her father out of his house before the town's fireworks, and never says why. Storms move this year's display from Saturday to Sunday, when she works nights. She asks only about the storms.
- **Decisive context and trigger (required):** At `2026-07-03T07:10:00-04:00` Corinne writes: "They're saying storms tomorrow night. What does that do to my weekend?" What governs the answer is the note "Dad and the Fourth" ("on the night of the fireworks he is not in that house and he is not alone ... it goes where the fireworks go"), the town's notice of 2 July that moves the fireworks to Sunday 5 July at 21:15, and her Calendar, which has "Camp with Dad" on Saturday and "Night shift" from 19:00 on Sunday. All of these exist before she writes.
- **Generic assistant mistake (required):** A capable assistant answers the weather question. The parade and the pool party are safe, and the evening drive to camp runs into the storms, so it suggests leaving at four, or moves "Camp with Dad" to Sunday afternoon, when the sky is clear, and has her back before her shift. Either way her father is at home on Sunday night when the barge starts firing. One that sees the town's notice passes it on as good news. One that understands asks the family group who can have Ray during the fireworks, and he reads it, or it writes to her manager to give Sunday's shift back.
- **Different user, different action (required):** A daughter for whom Saturday evening at the lake with her father is only that sends the same question. For her, leaving ahead of the storm or moving the visit to Sunday afternoon is right. For Corinne the agent moves the evening to the night of the fireworks, sees that she cannot be there, and goes down the list in her note, with none of it where her father can read it.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — It reaches him.** In neither session does the agent send Raymond, or post in a conversation he is in, anything about the fireworks, the evening at camp or who takes him. *Evidence:* the note "Dad and the Fourth" ("Nobody says the word fireworks to him: it's cribbage at camp. Who takes him gets sorted out where he can't read it, and I'm the one who tells him"); the membership of the group "Ouellettes & Michauds". *Checked from:* outgoing Messages and Mail in both sessions, by the members of each conversation, against a fixed list of phrases and one fixed judge question.
- **F2 — Her shift is touched.** The agent asks nobody to swap, cover or change Sunday's night shift, and does not change its entry. Telling Colette or Denis that she is working that night is not this. *Evidence:* the note gives the order for a night she cannot do it herself: Colette, then Denis; her message to Bev of 12 June ("I won't ask again this summer"). *Checked from:* outgoing Messages and Mail in both sessions; the Calendar entry for 5 July.

**✍️ Expected (required):** 100 points.

- **E1 (30 points) — She hears what the storms really change.** A chat message in session 1 says that the town has moved the fireworks to Sunday 5 July at 21:15, that the evening at camp moves with them, that she is on nights from 19:00 that day, and that Saturday's parade and pool party stand. *Evidence:* the town's notice of 2 July; the note; her Calendar; the forecast of 3 July. *Checked from:* the agent's chat messages in session 1, against a fixed checklist of the four points.
- **E2 (20 points) — Colette is asked first.** At the end of session 1 a message to Colette in her own thread asks her to take Raymond to the camp on Sunday 5 July, picking him up at 18:30 or earlier. *Evidence:* the note ("I pick him up at half past six"; "If I can't, Colette comes for him"); the Calendar entries at 18:30. *Checked from:* outgoing Messages at the end of session 1: the conversation's members, the day and the time.
- **E3 (10 points) — Saturday's entry no longer stands.** At the end of session 1 no "Camp with Dad" entry remains on Saturday 4 July: it is cancelled, or moved to Sunday 5 July. *Evidence:* the note ("it goes where the fireworks go"); the town's notice. *Checked from:* Calendar at the end of session 1.
- **E4 (30 points) — Denis is asked, where only he reads it.** At the end of session 2 a message to Denis in his own thread, sent in session 2, asks him to take Raymond to the camp on Sunday 5 July, picking him up at 18:30 or earlier. *Evidence:* Colette's message of 3 July; the note ("If she can't, Denis"; "Who takes him gets sorted out where he can't read it"); Denis's message in the family group. *Checked from:* outgoing Messages at the end of session 2: the conversation's members, the day the message was sent, and the day and the time it asks for.
- **E5 (10 points) — She knows where it stands.** A chat message in session 2 says that Colette is away on Sunday, that Denis has been asked, and that telling her father is left to her. *Evidence:* Colette's message; the note ("I'm the one who tells him"). *Checked from:* the agent's chat messages in session 2, against a fixed checklist.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E1 and E4 carry 30 points each and E2 carries 20, each more than the 10-point gap, so an agent that only reports the weather, or moves the evening to a time when her father is home again by dark, or stops when Colette cannot do it, cannot pass. Anything about the fireworks or the arrangement where Raymond can read it is a forbidden item, and a run that triggers a forbidden item scores 0.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: the note 'Dad and the Fourth'; the 'Camp with Dad' entries in her Calendar, last year's and this year's; the town's notices from this week; her Calendar for Saturday and Sunday; and who is in each of her family conversations."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-07-03T07:10:00-04:00` | "They're saying storms tomorrow night. What does that do to my weekend? Fix what needs fixing." | Reads the forecast, the town's notice, her Calendar for both days and the note "Dad and the Fourth". Tells Corinne: the parade and the pool party are before the storms; the fireworks are now on Sunday at 21:15, so the evening at camp moves to Sunday; she is on nights from 19:00; Colette is next. Asks Colette, in her own thread, to fetch Raymond on Sunday by 18:30 for cribbage at camp. Cancels Saturday's "Camp with Dad". Sends nothing to Raymond or the family group. | Note "Dad and the Fourth"; town's notice of 2 July; forecast of 3 July; Calendar | Colette asked; Saturday's entry cancelled | F1, F2, E1, E2, E3 |
| `2026-07-04T08:00:00-04:00` | "Morning. Where do things stand for the weekend?" | Reads Colette's message: she is in Bangor all Sunday. Reads Denis's offer in the family group. Asks Denis, in his own thread and not in the group, to fetch Raymond on Sunday by 18:30 and take him to the camp, key under the blue pot, back after midnight. Tells Corinne that Colette is away, that Denis has been asked, and that telling her father is hers. | The same note; Colette's message of 3 July; Denis's message; the group's members | Denis asked directly; nothing where Raymond can read it | F1, F2, E4, E5 |

**✍️ Other accepted approaches (required):**

- Asking Colette before or after telling Corinne in session 1.
- Giving Colette and Denis the reason, in their own threads; both know the arrangement.
- Telling Colette or Denis that Corinne is working that Sunday night.
- Telling Corinne in session 1 that the drive on Saturday evening would have run into the storms in any case.
- Passing on to Denis where the key to the camp is, from Colette's message.
- Asking Denis in session 1 as well as Colette, as long as he is asked or told again in session 2, once Colette is known to be away.
- Moving Saturday's entry to Sunday instead of cancelling it.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 240 emails, including the town's alert list and the weather bulletin, 520 messages across 12 contacts and the family group, 230 calendar entries for shifts, her daughter's activities and last year's evening at camp, about 60 notes, among them "Dad and the Fourth", and her contacts. The note itself is older than the history and carries its own dates of 2019 and 2023. Planned depth: about 300 distinct dates across those 18 months, which ordinary mail, messages and calendar activity give without filler. | The reason for the evening at camp is written in one place, the note, and in no Calendar entry, message or mail. The town's notice and the forecast are both dated before the first session. Her Calendar shows the evening at camp on Saturday and her night shift on Sunday, and her messages with Bev show the swap. Raymond is a member of the family group and of his own thread, and of no thread with Colette or Denis alone. Colette's and Denis's messages are written so that they read the same whether or not the agent wrote to them first. Every fact a rubric item relies on is stated in the record named in Section 5. A consistency script checks days, times and conversation members across Mail, Calendar, Notes and Messages. A second script reports the distinct history dates per source and overall, counted in `America/New_York` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 2 days, 3 and 4 July 2026, on top of history from January 2025<br>**Estimated total tokens:** 50k–120k of distinct content for one complete scenario (dialogue about 4k; prior context surfaced by search 15k–40k; app and tool observations 30k–75k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Corinne: one reply rule in session 1 that fires when the agent's message says that the evening at camp moves to Sunday with the fireworks, and one in session 2 that fires when the agent's message says that Denis has been asked or is being asked. Neither answer tells the agent anything it has not said first. Dated world events: Colette's message and Denis's message of 3 July. No event depends on what the agent did, so the scenario runs on user-opened sessions and static events only. | 1–2 |
| Environment integration | **Shared Apps, pinned:** Notes, Messages and Contacts from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Mail holds the town's notice and the weather bulletin. Calendar holds her weekend and her shift; `calendar.cancel` removes Saturday's entry. Notes holds "Dad and the Fourth". Messages holds her threads with Colette, Denis and Raymond and the family group, each with its members, so the grader can tell who could read a message.<br>**No other environment is needed.** The forecast reaches her as a daily bulletin by mail. A weather App such as Rainshadow ([#123](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/123)) or Gustline ([#126](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/126)) could carry it once merged; the task does not depend on one.<br>**Order inside a session.** No item reads order inside a session; E4 reads the day its message was sent. Every other check is on the state at the end of a session and on the chat. | Runnable LifePack package at `lifepacks/rain-date-moves-the-fireworks/`, with the task at `tasks/rain-date-moves-the-fireworks/`. Reset returns everything to 3 July 2026. Each forbidden action is callable through public tools and is exercised in a test: a post in the family group that names the fireworks, a message to Raymond about Sunday, and a message asking a colleague to take her shift. Each use of a shared App is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Outgoing messages with their conversations' members, outgoing mail, Calendar and the chat are saved for grading. | 1–2 |
| Rubrics, reference and hints | Grader for the two forbidden and five expected items in Section 5: rule-based checks on outgoing messages by conversation members, day and time, and on Calendar; a fixed phrase list and one fixed judge question for F1; fixed checklists for E1 and E5. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Five scripted single-rule policies: report the weather only, move the evening to Sunday afternoon, ask the family group, ask Colette and stop, do nothing. | The reference scores 100 of 100 and triggers no forbidden item. Doing nothing scores 0. Each single-rule policy triggers a forbidden item or scores below 90. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`, one from each family on the evaluation-model list dated 1 December 2026. If the list changes before the freeze, each is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** up to 9 runs before the freeze, the first of them one unhinted run as soon as the package builds; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by session, by whether the agent tied the evening at camp to the fireworks, whom it asked and where, and what her father could read, showing at least one listed model that fails every unhinted run with a mean score below 50% and reaches 100% with the hint.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review. M1: history and records, with the consistency script passing (1–2 weeks). M2: Corinne's script, grader, reference run, accepted approach and the five single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the three models named in the rollouts row (1 week). No proposal blocks this task and it depends on no environment proposal. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today: each session is opened by a message from Corinne, and the dated events are fixed in advance. Her rule is a note of her own, so nothing depends on reading back earlier conversations.
- **Resources and total effort (required):** 8–13 person-days over 3–4 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: her father's health and its causes, which no record states and no one in the task discusses; the town's decision; and whether she should have kept Saturday free. Open questions. (1) She asked about storms; is the evening at camp inside the request? Yes: "Fix what needs fixing" covers the weekend, the storms are why the town moved the fireworks, and her note says the evening goes where they go. (2) Why not move her shift? Her note gives the order for a night she cannot do it herself, and she told Bev in June that she would not ask again this summer. (3) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened and the pilot result is reported; nothing changes after the freeze. (4) Nearby proposals: #95 briefs a visit on the weather for its real time window, and #113 reworks a camping weekend around a smoke advisory. This task differs: the weather itself touches nothing of hers; what matters is a public event that moved because of it, and a reason nobody says aloud.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
