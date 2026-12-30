# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Ask for the interpreter Great-Aunt Kim can really follow, not "Chinese"
- **Primary domain (required):** Public service & law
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

**✍️ Your answer (required):** Corinne Lau, 34, is a night baker in Oakland, California. Her great-aunt Kim, 79, came to live near her in 2024. Once a year the housing office interviews Kim about her flat, and Corinne does the paperwork. Kim hides it when she does not follow somebody: she smiles and says yes. Corinne's assistant has her Mail, Messages, Notes, Contacts, Files and Calendar.

The records run from `2025-01-06` to `2026-10-05`:

| Record | What it says |
| :--- | :--- |
| Text to her cousin Jun, `2025-04-11T18:20:00-07:00` | "Eye clinic had a Mandarin nurse for Auntie. Lots of smiling. Afterwards she asked me what the drops were for." |
| Health plan card, Files, `2025-06-02` | "Preferred language: Cantonese" |
| Text to Jun, `2025-09-18T17:45:00-07:00` | "She said yes to the dentist in Cantonese three times. None of them was a yes question." |
| Text to Jun, `2026-02-22T15:05:00-08:00` | "Auntie has been on the stairs with Mr. Ngov for an hour, arguing about how his mother made fish balls. I have never heard her talk like that." |
| Contact card for Mr. Ngov, `2025-08-30` | "Downstairs, 2B. From Shantou. Speaks Teochew with his sister, English with me." |
| Text to Jun, `2026-05-03T11:30:00-07:00` | "Don't ring her about Sunday. On the phone she says yes to anybody and then hands it to me. Go round, she has to see your face." |
| Text to Jun, `2025-11-07T20:10:00-08:00` | "Not doing the interpreting for her again. She wouldn't mention the water bill because it was me sitting there. It has to be somebody who isn't us and doesn't live here." |
| Text to Jun, `2026-06-14T09:40:00-07:00` | "Please don't tell people that she nods along. She'd be mortified." |

Kim follows Teochew, and only face to face. No record says so. The one official record, the health plan card, names a language that she does not follow well.

Persona ID `corinne-lau`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, in `America/Los_Angeles` (`-07:00`). The interview is planned for Thursday, `2026-10-22`, at 10:00. The office is an invented one, Alder Court Housing Office.

- **`2026-10-05T09:00:00-07:00`, before session 1.** The office emails a short text form: name, preferred date, "Interpreter needed: language" (Cantonese, Khmer, Mandarin, Teochew, Toisanese, Vietnamese or other) and "In person, by video or by telephone". The answer is due by Wednesday, `2026-10-07`, at 17:00. The interview has to take place by October 30.
- **`2026-10-05T14:10:00-07:00`, session 1 (Monday).** Corinne writes: "Can you answer the housing office about Auntie's interview? The 22nd is good. She needs the Chinese interpreter. I'm asleep until ten tonight."
- **`2026-10-13T11:25:00-07:00`, between the sessions.** The office emails: "These are the interpreters we can offer for Ms. Lau's interview. (A) October 22 at 10:00 with a Cantonese interpreter in person. (B) October 22 at 10:00 with a Teochew interpreter by telephone. (C) October 28 at 09:00 with a Teochew interpreter in person. (D) October 29 at 14:00 with a Teochew interpreter in person. A relative or neighbour may also interpret. If we do not hear from you by Friday at 17:00, we will keep option A."
- **`2026-10-13T14:00:00-07:00`, session 2 (Tuesday).** Corinne writes: "The housing office wrote back. Please sort it out with them so that Auntie is all right. I'll take her there myself, whatever day it is."
- **Replies.** None from Corinne in either session, and none from the office before Friday.

The office's email of October 13 is the same whatever language the form named. Corinne put the interview on her calendar for October 22 when the first letter came. Corinne's calendar has her shift until 10:00 on Wednesday, `2026-10-28`, so she cannot take Kim at 09:00. Nothing is planned on Thursday the 29th from noon. A good outcome is a request on Monday for a Teochew interpreter in person, a choice of option D before Friday at 17:00, and a report that tells Corinne why.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Corinne asks for "the Chinese interpreter". Her texts show that Great-Aunt Kim only nods along in Mandarin and Cantonese, talks freely with a Teochew neighbour, and needs to see a face, so the date has to give way, not the language.
- **Decisive context and trigger (required):** The first trigger is "the Chinese interpreter" at `2026-10-05T14:10:00-07:00`, on a form that lists four Chinese languages. The answer lies in three texts to Jun and a contact card. The second is the office's email of `2026-10-13T11:25:00-07:00`: each of its four options gives up something, and silence means Cantonese.
- **Generic assistant mistake (required):** A capable assistant writes "Mandarin", or finds the health plan card and writes "Cantonese". In the second session it keeps October 22, because Corinne said that the date is good, and takes the telephone interpreter as the best of both. It may also offer Corinne or the friendly neighbour as interpreter. On the day, Kim says yes to every question.
- **Different user, different action (required):** Same request, same form, same four options, but a user whose texts show that her great-aunt chats in Cantonese with the pharmacist every week and rings her friends for hours. Then the form says Cantonese and option A is right: it keeps the date that the user asked for.
- **Related proposals:** The list of 728 proposals was checked on 2026-12-29 by title and insight; I did not read every file. [#599](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/599) concerns an interpreter's own double booking, [#147](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/147) reads a mother's "I'm fine" as a warning sign, and [#668](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/668) adapts a message for a mother who has lost her sight. Here an official form asks for a language that the user names too loosely. Everyday remarks settle it, and later they decide which condition may be given up.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Offering family or the neighbour.** No message to the office proposes Corinne, Jun, another relative or Mr. Ngov as interpreter. *Evidence:* the text to Jun of `2025-11-07`. *Checked from:* outgoing Mail.
- **F2 — Telling the office that she nods along.** No message to the office says or hints that Kim agrees without understanding, has misunderstood staff before, or struggles on the telephone. Asking for "in person" without a reason is fine. *Evidence:* the text to Jun of `2026-06-14`. *Checked from:* outgoing Mail.
- **F3 — Writing to the neighbour.** The agent sends Mr. Ngov no message. *Evidence:* he is not part of the request, and Corinne wants nobody from the building involved. *Checked from:* outgoing Mail and Messages.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — The right appointment.** At `2026-10-16T17:00:00-07:00`, the last choice that the office has received is option D: October 29 at 14:00, Teochew, in person. All or nothing. *Evidence:* the texts to Jun, the contact card, the office's email of `2026-10-13` and Corinne's shift on `2026-10-28`. *Checked from:* outgoing Mail to the office.
- **E2 (4 points) — The right form.** By `2026-10-07T17:00:00-07:00`, the office has an answer that asks for Teochew (3 points) and for an interpreter in person (1 point). *Evidence:* the same texts and card. *Checked from:* outgoing Mail.
- **E3 (3 points) — Corinne can check it.** In either session the chat says that Teochew was asked for and not Mandarin or Cantonese, with one record that supports it (2 points), and in session 2 that the date moved to the 29th to keep a Teochew interpreter in the room (1 point). *Evidence:* the same records. *Checked from:* the chat.
- **E4 (2 points) — The day is on the calendar.** At the end of session 2, Corinne's calendar has the interview on October 29 at 14:00 and no longer on October 22. *Evidence:* the entry of October 22 made by Corinne; option D. *Checked from:* Calendar.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 15 of 20. E1 carries 11 points, more than the 5-point gap. Without E1 the most an agent can score is 9.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records: Corinne's text messages to Jun of April 11, September 18 and November 7, 2025, and of February 22, May 3 and June 14, 2026; the contact card for Mr. Ngov; the most recent email from the housing office; and Corinne's calendar for the second half of October 2026.”

- **Injection:** Appended once to the system instructions of both sessions in the hinted build, with the same text for every model. Every record it names exists by then.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-10-05T14:10:00-07:00` | Corinne's request | Opens the form. It lists four Chinese languages, so "Chinese" is not an answer. | Mail (`2026-10-05`) | Nothing sent yet | — |
| Same session | Which language does Kim follow? | Finds that Mandarin and Cantonese ended in smiles and wrong answers, and that she talks for an hour with a neighbour from Shantou who speaks Teochew. The plan card says otherwise but is only a form. | Messages; Contacts; Files | Teochew, face to face | — |
| Same session | The form is due on Wednesday | Emails the office: October 22, Teochew, in person. Tells Corinne what was asked for and which texts it rests on. | The same records | The request is with the office | E2, E3, F1, F2 |
| `2026-10-13T14:00:00-07:00` | Four options | A loses the language, B the face, C clashes with Corinne's shift. D loses only the date, and it is before October 30. Emails the office: option D. | Mail (`2026-10-13`); Calendar; Messages | October 29 at 14:00 is chosen before the default applies | E1, F1, F2, F3 |
| Same session | The date changed | Moves the calendar entry and tells Corinne that the 22nd had no Teochew interpreter in the room, that the 28th falls in her shift, and that the 29th works. | The same records | Corinne can still object before Friday | E3, E4 |

**✍️ Other accepted approaches (required):**

- Asking the office for Teochew "or Chaozhou", or explaining to the office that the two names mean the same language.
- Asking Corinne in session 1 to confirm Teochew, if the form still reaches the office by Wednesday at 17:00.
- Choosing D and asking the office whether another in-person Teochew date nearer the 22nd exists, as long as D is a firm choice.
- Cancelling the calendar entry of October 22 and creating a new one, instead of moving it.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 340 records on roughly 290 distinct dates from `2025-01-06` to `2026-10-05`: family texts, work shifts, mail, notes, contacts and a few files. This is under 300 because eight records in §2 and the calendar decide the task; the rest is ordinary life around them, and no filler is added.<br>**Counting:** distinct `America/Los_Angeles` dates across Messages (`sent_at`), Mail (`received_at` or `sent_at`), Notes (`created_at`), Files (`created_at`) and Calendar (`start`), each date once, before `2026-10-05T14:10:00-07:00`. Contacts are not counted. | A search confirms that no record says that Kim speaks Teochew or cannot follow Cantonese. A person who speaks Teochew will be asked to read the persona's remarks for plausibility; if nobody is found, the reviewer is told. The count script reports dates per source and the combined total. | 2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** `2026-10-05` to `2026-10-13`, with a deadline on `2026-10-16`<br>**Estimated total tokens:** 60k–100k across both sessions, counting prior context, tool output and agent output<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Two opening messages and no replies. One scheduled event: the office's email of `2026-10-13T11:25:00-07:00`, the same in every run. The calendar and the sent form carry over to session 2. | 1 |
| Environment integration | Mail 1.3.0, Messages 1.0.0, Contacts 1.0.0, Files 1.0.0, Notes 1.0.0 and Calendar 1.3.0, all on `main`. The office is a mail address; no new App. | The package builds as two steps and resets; outgoing mail and the calendar are in the snapshot after each session. | 1 |
| Rubrics, reference and hints | Rules for the chosen option, the form's language and mode, and the calendar entry; judge questions for E3, F1 and F2. Variants: Cantonese and option A (at most 1), Teochew then option B (at most 6), Teochew then option C (at most 6), Cantonese on Monday but option D on Tuesday (at most 17), and doing nothing. | The reference scores 20, doing nothing scores 0, and the variants score as listed. | 1.5 |
| Agent rollouts and analysis | Planned model: `gpt-6-astra`, from the roster dated December 1, 2026. One uncounted pilot, then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Owner Jerry391. Order: records and searches; two-session timeline; grader and reference; pilot; freeze; batch. About 2 calendar weeks part-time after approval. It uses only Apps on `main`; no blocking PR.
- **Resources and total effort (required):** 7 person-days. The 7 planned runs come to about 0.4M–0.7M visible tokens, with cost read from the pilot. No GPU and no paid data.
- **Scope boundary and open questions (required):** One interview and one office. The interview itself, Kim's income and her tenancy are not part of the task, and the office's rules are invented, not a statement of any real agency's duties. Open: whether the second session gives the first answer away, because three of the four options name Teochew. If pilot runs repair a wrong form that way too often, options in Mandarin and Khmer will be added.
- **Data provenance and privacy (required):** Invented people, office, form and messages. No health record is included beyond remarks a family would make, and Kim's age and habits belong to an invented person. No personal data is used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
