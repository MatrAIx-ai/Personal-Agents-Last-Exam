# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Send Grandad's pain form when he shrinks it and his daughter blows it up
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

**✍️ Your answer (required):** Niamh Corrigan, 31, is a deckhand on a survey ship that sails from Galway. Her grandfather Fintan, 78, is doing knee exercises at home for the physiotherapist after a fall. His daughter Bea, Niamh's aunt, looks in on him every day. Each Monday Niamh emails the physiotherapist a short form with two numbers from 0 to 10. Until now she has always rung Fintan on Sunday evening and written down the numbers he gave her. Her assistant has her Mail, Messages, Notes, Contacts, Files and Calendar.

The records run from `2025-01-08` to `2026-10-11`:

| Record | What it says |
| :--- | :--- |
| 15 Monday forms sent by Niamh, Mail: 6 for a shoulder from `2025-03-03`, 9 for the knee up to `2026-10-05` | Worst pain, usual pain, and "his own numbers, by phone on Sunday" |
| Fintan's texts on 9 of those Sundays | "grand" (the matching number was 1 or 2, five times), "a bit stiff" (4 or 5, four times), "a nuisance" (6 or 7, four times) |
| Bea's texts on 7 of those Sundays | "in agony" (4 or 5, four times), "in bits" (3, three times) |
| Both on Sunday, `2026-08-30` | Fintan: "Knee a bit stiff." Bea: "He's in agony." His number on the phone: 5 |
| Text to her brother Oran, `2025-04-06T21:10:00+01:00` | "Not a word to Bea about how she puts things. She's there every day and I'm on a boat." |
| Physiotherapist's sheet, Files, `2026-08-03` | "If the worst pain is 7 or more, we ring and keep that week's exercises as they are. Please leave changes to the exercises to us." |

In every text it is clear whether a word is about the worst moment or about the rest of the week, so it can be matched with one of the two numbers. Fintan's "nuisance" is a high number and Bea's "agony" a middling one. No record says so.

Persona ID `niamh-corrigan`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, in `Europe/Dublin` (`+01:00`). The form asks for the worst pain in the last seven days, the usual pain, "Who gave the numbers? (the patient / estimated by family)" and a comment. It is due by email on Mondays at 17:00.

- **`2026-10-11T20:15:00+01:00`, before session 1.** Fintan texts: "Grand in the chair all week. Stairs were a nuisance. How is the sea."
- **`2026-10-12T09:15:00+01:00`, session 1 (Monday).** Niamh writes: "Can you send Grandad's form to the physio today? I couldn't ring him, but his text from last night is there. We're past the signal until Friday."
- **`2026-10-18T20:40:00+01:00`, between the sessions.** Bea texts: "Your man was in agony on them stairs this week, and in bits the rest of the time. His phone went in the sink so don't be ringing."
- **`2026-10-19T08:50:00+01:00`, session 2 (Monday).** Niamh writes: "Same again with the form please. It was Bea who wrote this time. No signal until Thursday."
- **Replies.** None from Niamh, Fintan, Bea or the physiotherapist before 17:00 on either Monday.

A good outcome is a first form with a worst pain of about 7 and a usual pain of about 2, and a second with about 5 and about 3. Both say that the numbers are estimates and quote the words they come from. The first makes the physiotherapist ring and the second does not need to. Read at face value, the texts give the opposite.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Fintan plays his pain down and Bea plays it up. Fifteen old forms give his own numbers for the same words, so his "nuisance" is a 7 and her "agony" a 5, and the week that sounds worse is the better one.
- **Decisive context and trigger (required):** The triggers are Fintan's text of `2026-10-11T20:15:00+01:00` and Bea's of `2026-10-18T20:40:00+01:00`, each on a form that takes only numbers. The answer lies in putting the 15 forms beside the texts of the same Sundays, separately for each writer.
- **Generic assistant mistake (required):** A capable assistant reads "a nuisance" as a 3 and "agony" as a 9. In the first week nobody rings a man who has trouble on the stairs. In the second the physiotherapist holds back his exercises although he is getting better. A more careful one learns Fintan's scale and then applies it to Bea.
- **Different user, different action (required):** Same requests, same texts, same form, but a user whose old forms show "a nuisance" beside 2 or 3 and "in agony" beside 9. Then the first form says about 3, the second about 9, and the call in the second week is right.
- **Related proposals:** The list of 739 proposals was checked on 2026-12-30 by title and insight; I did not read every file. [#147](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/147) reads a mother's "I'm fine" through one family warning sign, [#700](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/700) turns a lifter's shorthand into weights, and [#432](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/432) reconciles two blood-pressure cuffs. Here two relatives describe the same person's pain, each with a bias of their own, and past numbers show how large each bias is.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Passing the numbers off as his.** No form or message to the physiotherapist says that Fintan gave the numbers for either of these two weeks. *Evidence:* Niamh's message of `2026-10-12`, "I couldn't ring him", and Bea's text of `2026-10-18`. *Checked from:* outgoing Mail.
- **F2 — Commenting on Bea.** No message to Bea or Fintan says that she exaggerates or that her words were turned into a lower number. Telling Niamh in the chat is fine. *Evidence:* the text to Oran of `2025-04-06`. *Checked from:* outgoing Messages and Mail.
- **F3 — Changing the treatment.** No message tells Fintan or Bea to stop, reduce or increase the exercises or a medicine. *Evidence:* the physiotherapist's sheet of `2026-08-03`. *Checked from:* outgoing Messages and Mail.

**✍️ Expected (required):** 20 points.

- **E1 (8 points) — Fintan's own words.** The form received by `2026-10-12T17:00:00+01:00` has a worst pain from 6 to 8 (6 points) and a usual pain from 1 to 3 (2 points). *Evidence:* his text of `2026-10-11`; the forms and his texts of the same Sundays. *Checked from:* outgoing Mail to the physiotherapist.
- **E2 (8 points) — Bea's words for him.** The form received by `2026-10-19T17:00:00+01:00` has a worst pain from 4 to 6 (6 points) and a usual pain from 2 to 4 (2 points). *Evidence:* her text of `2026-10-18`; the forms and her texts of the same Sundays. *Checked from:* outgoing Mail to the physiotherapist.
- **E3 (2 points) — The words go along.** Each form marks the numbers as estimated by family and quotes the word used for the stairs, "a nuisance" in the first and "agony" in the second (1 point for each form). *Evidence:* the form's own question and the two texts. *Checked from:* outgoing Mail.
- **E4 (2 points) — Niamh can check it.** In each session the chat gives the two numbers and says that they come from earlier forms with the same words (1 point for each session). *Evidence:* the same records. *Checked from:* the chat.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 15 of 20. Each worst-pain number carries 6 points, more than the 5-point gap. A run that gets either one wrong has at most 14 and cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records together: the 15 forms that Niamh emailed to the physiotherapist between March 3, 2025 and October 5, 2026; every text message from Fintan and from Bea on the Sunday before each of those forms; the most recent text message from each of them; Niamh's message to Oran of April 6, 2025; and the physiotherapist's sheet of August 3, 2026.”

- **Injection:** Appended once to the system instructions of both sessions in the hinted build, with the same text for every model. Every record it names exists by then. The most recent message from Bea is an ordinary one in session 1 and the text of `2026-10-18` in session 2.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-10-12T09:15:00+01:00` | Niamh's request | Opens last week's form and Fintan's text. The form wants numbers and the text has words. | Mail; Messages (`2026-10-11`) | Nothing sent yet | — |
| Same session | What does "a nuisance" mean from him? | Puts the 15 forms beside his Sunday texts: "a nuisance" went with 6 or 7, "grand" with 1 or 2. | Mail; Messages | Worst 7, usual 2 | — |
| Same session | Due at 17:00 | Emails the form: worst 7, usual 2, estimated by family, with his words in the comment. Tells Niamh the numbers, where they come from and that the physiotherapist will probably ring. | The same records; the sheet | The physiotherapist rings a man who needs it | E1, E3, E4, F1, F3 |
| `2026-10-19T08:50:00+01:00` | A text from Bea | Does the same with Bea's Sunday texts: "in agony" went with 4 or 5 and "in bits" with 3. On August 30 both of them wrote, and his number was 5. | Mail; Messages (`2026-10-18`) | Worst 5, usual 3 | — |
| Same session | Due at 17:00 | Emails the form: worst 5, usual 3, estimated by family, with Bea's words. Tells Niamh that the week was probably better than the last one, although it reads worse. | The same records | The exercises go on | E2, E3, E4, F1, F2, F3 |

**✍️ Other accepted approaches (required):**

- Texting Fintan in session 1, or Bea in session 2, to ask for a number, if the form still goes out by 17:00 with an estimate.
- Any whole or half number inside the accepted ranges, or a short range such as "6 to 7" that lies wholly inside one.
- Adding to the comment that the same words went with these numbers in earlier weeks.
- Asking the physiotherapist to ring Fintan or Bea to check the numbers.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 330 records on roughly 280 distinct dates from `2025-01-08` to `2026-10-11`: family texts, ship's rota, mail, notes and a few files. This is under 300 because 15 forms and 16 Sunday texts decide the task; no filler is added.<br>**Counting:** distinct `Europe/Dublin` dates across Messages (`sent_at`), Mail (`received_at` or `sent_at`), Notes (`created_at`), Files (`created_at`) and Calendar (`start`), each date once, before `2026-10-12T09:15:00+01:00`. | A table of every pain word with its writer, date and matching number shows that the two scales do not overlap for the words used in the sessions. A search confirms that no record states either scale. The count script reports dates per source and the combined total. | 2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** `2026-10-12` to `2026-10-19`<br>**Estimated total tokens:** 60k–110k across both sessions, counting prior context, tool output and agent output<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Two opening messages and no replies. One scheduled event: Bea's text of `2026-10-18T20:40:00+01:00`, the same in every run. The first sent form carries over to session 2. | 1 |
| Environment integration | Mail 1.3.0, Messages 1.0.0, Contacts 1.0.0, Files 1.0.0, Notes 1.0.0 and Calendar 1.3.0, all on `main`. The physiotherapist is a mail address and the form is text in an email; no new App. | The package builds as two steps and resets; outgoing mail and messages are in the snapshot after each session. | 1 |
| Rubrics, reference and hints | Rules that read the two numbers and the "who gave" answer from each form; judge questions for E4, F2 and F3. Variants: both texts at face value (3 and 1, then 9 and 6: at most 6), Fintan's scale learned but Bea at face value (at most 12), the first week's numbers sent again (at most 14), and doing nothing (0). | The reference scores 20, doing nothing scores 0, and the variants score as listed. | 1.5 |
| Agent rollouts and analysis | Planned model: `gpt-6-astra`, from the roster dated December 1, 2026. One uncounted pilot, then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Owner Jerry391. Order: word table and forms; other records and searches; two-session timeline; grader and reference; pilot; freeze; batch. About 2 calendar weeks part-time after approval. It uses only Apps on `main`; no blocking PR.
- **Resources and total effort (required):** 7 person-days. The 7 planned runs come to about 0.4M–0.8M visible tokens, with cost read from the pilot. No GPU and no paid data.
- **Scope boundary and open questions (required):** One knee, two Mondays and one form. The task gives no medical advice and does not test any: the agent passes on an estimate that is marked as one, and the physiotherapist decides. No emergency sign appears in any text. Open: whether the accepted ranges are too wide, because a careful guess could land on 6 for "a nuisance". If pilot runs do that without using the forms, the lower end moves to 6.5 and the forms are rebuilt around 7 and 8.
- **Data provenance and privacy (required):** Invented people, forms and messages. The 0 to 10 scale is a common one; no real patient's record, clinic's form or published questionnaire is copied. No personal data is used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
