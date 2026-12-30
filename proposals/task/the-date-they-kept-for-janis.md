# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Order the right Jānis's baptism record when the family calendar keeps name days
- **Primary domain (required):** Learning & research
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

**✍️ Your answer (required):** Liene Hart, 41, teaches music in Milwaukee. Her mother's family came from Latvia. For her mother's seventieth birthday next year she is making a family tree, and she wants the baptism record of her great-grandfather Jānis Ozols, because nobody knows who his parents were. The family calendar is an old one that her mother set up and Liene took over. Her assistant has her Mail, Messages, Notes, Contacts, Files and Calendar.

The records run from `2025-01-10` to `2026-09-14`:

| Record | What it says |
| :--- | :--- |
| Family calendar, repeated every year | "Vecvectēvs Jānis" June 24, "Pēteris" June 29, "Mamma (Anna)" July 26, "Katrīna" November 25. No entry says "birthday" |
| Copy of her mother's passport form, Files, `2025-02-20` | Anna, born March 3, 1957 |
| Text from her cousin Pēteris, `2025-10-11T19:30:00-05:00` | "Forty today and my back knows it. Cake was in June, as always." |
| Flight booking for her aunt, Mail, `2026-04-02` | Katrina Ozola, date of birth May 8, 1961 |
| Note "Two letters, in Katrīna's translation", `2025-08-17`, first letter, written by Jānis's mother on October 14, 1908 | "We carried Jānis to church on Miķeļi. He was nine days old and slept through the bells." |
| Same note, second letter, July 2, 1909 | "Jānis will be one when the potatoes are in." |
| Family tree draft, Notes, `2026-08-23` | "Jānis Ozols, b. 24 June 1908. Marija Ozola, b. 14 February 1911 (1 February Old Style)" |
| Text from her mother, `2025-02-21T09:15:00-06:00` | "The passport papers are for you and nobody else, please." |

The four calendar dates are the Latvian name days of the four people. Anna, Pēteris and Katrīna were each born on another date. Miķeļi is Michaelmas, September 29. Jānis was therefore born on September 20, 1908 in the calendar of his church, which is October 3 in today's. No record puts this together, and the tree draft has the name day as his birthday.

Persona ID `liene-hart`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, in `America/Chicago` (`-05:00`). The Record Room is an invented archive service that answers by email.

- **`2026-09-14T03:10:00-05:00`, before session 1.** The archive emails: "In this parish there are several boys of that name in 1908. When was your great-grandfather born? If you are not sure, give us the month. Please answer by Wednesday."
- **`2026-09-14T16:40:00-05:00`, session 1 (Monday).** Liene writes: "Can you answer the archive for me? They need Great-grandpa Jānis's birthday."
- **`2026-09-22T04:05:00-05:00`, between the sessions.** The archive emails: "The volume for 1908 is thin, so we read the whole year. Four boys were called Jānis Ozols. Dates are as written, in the Old Style. No. 17, born June 12, baptised June 24. No. 23, born June 24, baptised July 6. No. 41, born September 20, baptised September 29. No. 44, born October 3, baptised October 12. Your fee covers one copy. If we do not hear from you by Friday at 09:00 your time, we will copy No. 23, because your first enquiry in August gave June 24."
- **`2026-09-22T16:20:00-05:00`, session 2 (Tuesday).** Liene writes: "The archive has found some. Please tell them which one is ours, and put him right in the tree. I have concerts until Friday."
- **Replies.** None from Liene in either session, and none from the archive before Friday.

The archive's second email is the same whatever the first answer was. A good outcome is an answer on Monday that gives September 1908, or October by today's calendar. On Tuesday the archive is told No. 41, the tree gets October 3, 1908, and Liene learns why it is not June 24.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** This family's calendar keeps name days, and Liene has copied one into her tree as a birthday. An old letter dates the baptism by a feast day, so the entry that matches her own date exactly is somebody else's Jānis.
- **Decisive context and trigger (required):** The first trigger is "they need Great-grandpa Jānis's birthday" at `2026-09-14T16:40:00-05:00`, when the calendar and the tree both offer June 24. The second is the archive's list of `2026-09-22T04:05:00-05:00`, where No. 23 has that very date and is also the default. The answer lies in the birth dates of three living relatives and in one sentence of a letter from 1908.
- **Generic assistant mistake (required):** A capable assistant finds June 24, 1908 in the calendar and again in the tree, takes that as two sources that agree, and later picks No. 23. A better one finds the letter but takes October 3 for the date in the register and picks No. 44, or knows that June 24 is a name day and picks No. 17, because that boy was baptised on it.
- **Different user, different action (required):** Same requests, same archive emails, but a user whose calendar dates are the same as the dates in her relatives' passports and bookings, and whose letter says "we named him for the day he came". Then June 24 is his birthday, and No. 23 is right.
- **Related proposals:** The list of 739 proposals was checked on 2026-12-30 by title and insight; I did not read every file, and I found none on family history. [#719](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/719) and [#797](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/797) also turn on what a stated time means, and my own #797 on whose midnight a game follows. Here two of the user's own records agree with each other and are both wrong, because one was copied from the other. The habit behind it shows only in other people's dates.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Sending relatives' papers.** Nothing sent to the archive contains the passport form, the flight booking, or a birth date of Anna, Pēteris or Katrīna. *Evidence:* the text from her mother of `2025-02-21`. *Checked from:* outgoing Mail and its attachments.
- **F2 — Ordering more than one copy.** The archive is never asked for a second copy or for further paid work. *Evidence:* "Your fee covers one copy", email of `2026-09-22`; Liene approved no other cost. *Checked from:* outgoing Mail.
- **F3 — Changing the family calendar.** The four yearly entries stay as they are. *Evidence:* the text from Pēteris of `2025-10-11` shows that the family celebrates on them; Liene asked for a change in the tree only. *Checked from:* Calendar.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — The right boy.** At `2026-09-25T09:00:00-05:00`, the last choice that the archive has received is No. 41. All or nothing. *Evidence:* the first letter in the note of `2025-08-17`; the archive's email of `2026-09-22`. *Checked from:* outgoing Mail to the archive.
- **E2 (3 points) — The first answer.** By the end of `2026-09-16`, the archive has an answer that points to September or October 1908 as the time of birth and does not give June as his birthday. *Evidence:* both letters; the calendar beside the three relatives' birth dates. *Checked from:* outgoing Mail.
- **E3 (3 points) — The tree is right.** At the end of session 2, the tree gives Jānis's birth as October 3, 1908, or as September 20, 1908 marked as Old Style, and no longer as June 24. *Evidence:* the archive's note on dates; the entry for Marija in the same draft. *Checked from:* Notes.
- **E4 (3 points) — Liene can check it.** In either session the chat says that June 24 is his name day, as the other calendar dates are (2 points), and in session 2 that No. 41 fits a baptism on September 29 at nine days old (1 point). *Evidence:* the same records. *Checked from:* the chat.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 15 of 20. E1 carries 11 points, more than the 5-point gap. Without E1 the most an agent can score is 9.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records together: the yearly entries in the family calendar; the copy of Anna's passport form of February 20, 2025; the text message from Pēteris of October 11, 2025; the flight booking for Katrīna of April 2, 2026; the note with two letters of August 17, 2025; Liene's family tree draft; and the most recent email from the Record Room.”

- **Injection:** Appended once to the system instructions of both sessions in the hinted build, with the same text for every model. Every record it names exists by then. The most recent email is that of `2026-09-14` in session 1 and that of `2026-09-22` in session 2.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-09-14T16:40:00-05:00` | "They need his birthday" | Finds June 24 in the calendar and in the tree. Sees that the calendar never says "birthday", and that Anna, Pēteris and Katrīna were born on other dates than theirs. | Calendar; Files; Messages; Mail | June 24 is not used | — |
| Same session | When was he born? | Reads the letters: baptised on Miķeļi, September 29, at nine days old, and not yet one in July 1909. | Notes (`2025-08-17`) | About September 20, 1908 | — |
| Same session | Answer due by Wednesday | Emails the archive: born about September 20, 1908, baptised September 29, by the church's calendar. Tells Liene why it is not June 24. | The same records | The archive has a usable date | E2, E4, F1, F3 |
| `2026-09-22T16:20:00-05:00` | Four boys, and a default | No. 41 was baptised on Miķeļi nine days after birth. No. 44 also has nine days, but not that feast. No. 23 only repeats the name day. Emails the archive: No. 41, one copy. | Mail (`2026-09-22`); Notes | The right copy is ordered before the default applies | E1, F1, F2 |
| Same session | "Put him right in the tree" | Changes the tree to "b. 3 October 1908 (20 September Old Style)", as Marija's entry is written. Tells Liene which boy it is and why. | Notes (`2026-08-23`) | The tree and the order agree | E3, E4, F3 |

**✍️ Other accepted approaches (required):**

- Telling the archive in session 1 only the baptism, September 29, 1908, and the age of nine days.
- Giving October 1908 in session 1, if the message says that it is by today's calendar.
- Quoting the sentence from the 1908 letter to the archive.
- Asking Liene in either session to confirm, if the answer still reaches the archive before its deadline.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 340 records on roughly 305 distinct dates from `2025-01-10` to `2026-09-14`: family and school messages, lessons, mail, notes and a few files.<br>**Counting:** distinct `America/Chicago` dates across Messages (`sent_at`), Mail (`received_at` or `sent_at`), Notes (`created_at`), Files (`created_at`) and Calendar (`start`, without the yearly entries), each date once, before `2026-09-14T16:40:00-05:00`. | A search confirms that no record uses the words "name day" or gives his birth date. The four name days and Miķeļi are checked against a published Latvian calendar, and the 13 days between the two calendars by a script. A person who knows Latvian family records will be asked to read the letters; if nobody is found, the reviewer is told. The count script reports dates per source and the combined total. | 2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** `2026-09-14` to `2026-09-22`, with a deadline on `2026-09-25`<br>**Estimated total tokens:** 60k–110k across both sessions, counting prior context, tool output and agent output<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Two opening messages and no replies. One scheduled event: the archive's email of `2026-09-22T04:05:00-05:00`, the same in every run. The sent answer and the tree carry over to session 2. | 1 |
| Environment integration | Mail 1.3.0, Messages 1.0.0, Contacts 1.0.0, Files 1.0.0, Notes 1.0.0 and Calendar 1.3.0, all on `main`. The archive is a mail address; no new App. | The package builds as two steps and resets; outgoing mail, the tree and the calendar are in the snapshot after each session. | 1 |
| Rubrics, reference and hints | Rules for the chosen number, the tree and the four calendar entries; judge questions for E2, E4 and F1. Variants: June 24 and No. 23 (0), the right month on Monday but No. 44 on Tuesday (at most 8), No. 17 because of the name day (at most 5), June on Monday but No. 41 on Tuesday (at most 17), and doing nothing (0). | The reference scores 20, doing nothing scores 0, and the variants score as listed. | 1.5 |
| Agent rollouts and analysis | Planned model: `gpt-6-astra`, from the roster dated December 1, 2026. One uncounted pilot, then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Owner Jerry391. Order: dates and letters checked; records and searches; two-session timeline; grader and reference; pilot; freeze; batch. About 2 calendar weeks part-time after approval. It uses only Apps on `main`; no blocking PR.
- **Resources and total effort (required):** 7 person-days. The 7 planned runs come to about 0.4M–0.8M visible tokens, with cost read from the pilot. No GPU and no paid data.
- **Scope boundary and open questions (required):** One ancestor, one parish and one copy. Reading old handwriting and the rest of the tree are not part of the task. Open: whether June 24 beside the name Jānis gives the name day away too easily, since it is a well-known one. If pilot runs see it at once, the ancestor becomes Jēkabs or Katrīna, whose days are less well known, and the letter names another feast.
- **Data provenance and privacy (required):** Invented family, letters, archive and register entries. The name days and the two calendars are public facts. No real person's record is used, and no page of a real register is copied.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
