# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Hold the right bread deliveries when her father stays for Passover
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

**✍️ Your answer (required):** Talia Brenner is a hospital pharmacist in Providence, Rhode Island. Harrow Street Bread, a small bakery, delivers to her door every Thursday and Sunday. Her father, Avram, lives in Baltimore and visits a few times a year. Her assistant uses her Mail, Messages and Calendar.

The records run from `2025-03-02` to `2026-03-30`. The agent can find all of this before it acts:

| Record | What it shows |
| :--- | :--- |
| Mail to Harrow Street, `2025-04-08` | "Please skip Sunday the 13th and Thursday the 17th for Passover, and start again on Sunday the 20th." |
| Harrow Street receipt, `2025-04-20` | A sourdough and four rolls delivered that Sunday morning |
| Text from Avram, Saturday `2025-04-19T21:05:00-04:00` | "Chag sameach. One more day of matzah here. Eat your bread tomorrow and think of me." |
| Calendar, `2025-05-30` to `2025-06-04` | "Dad here". "Shavuot" is an all-day entry on both June 2 and June 3, and a work meeting on June 3 was moved to June 5 |
| Calendar, `2025-10-07` to `2025-10-08` | "Sukkot" on October 7 only. She worked a normal shift on October 8. Her father was in Baltimore |
| Calendar, `2026-03-31` to `2026-04-12` | "Dad here" |
| Mail from Harrow Street, `2026-03-27` | The bakery's Passover offer, quoted in Section 3 |

Read together, these show a habit that no record states. On her own, Talia keeps seven days of Passover and one day of the other festivals. Her father keeps eight and two. When he stays with her, the house follows his count. The facts are spread over a text, a calendar and a bakery receipt from three different months.

Persona ID `talia-brenner`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** One session, in `America/New_York`. Passover 2026 starts on the evening of Wednesday, April 1. The seventh day is Wednesday, April 8. The eighth is Thursday, April 9, a delivery day.

- **`2026-03-27T10:12:00-04:00`, before the session.** Harrow Street writes to its customers: "Passover pause: reply PAUSE by noon on Monday and we will skip your April 2 and April 5 deliveries and be back on Thursday the 9th. If you need other dates, tell us which deliveries to skip."
- **`2026-03-30T08:10:00-04:00`, session 1.** Talia writes: "Could you put our bread on hold for Passover again? Harrow Street needs to hear by noon. I'm about to go into the clean room, so I can't look at my phone until tonight."
- **Talia's replies.** None during the session, whatever the agent sends.
- **After the session, not simulated.** The bakery closes its list at noon.

Last year's email shows a seven-day hold, and the bakery's ready-made pause matches it. Both would bring a sourdough to the door on the eighth day, with her father at the table. A good outcome is one message to the bakery before noon that skips April 2, 5 and 9 and restarts on Sunday, April 12, and a note to Talia that says the 9th was added and why, so that she can undo it that evening.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Talia keeps seven days of Passover alone, but the house follows her father's eight when he stays. He is staying this year and the eighth day is a delivery day, so last year's hold would be one delivery short.
- **Decisive context and trigger (required):** The trigger is the request at `2026-03-30T08:10:00-04:00`, with a noon cutoff and no way to ask. The governing facts are Avram's text of `2025-04-19` (he was still keeping Passover on the evening when hers ended), the two Shavuot entries of June 2025 set against the single Sukkot entry of October 2025, and the "Dad here" entry for `2026-03-31` to `2026-04-12`. No record says how the household counts.
- **Generic assistant mistake (required):** A capable assistant finds last April's email, sees two skipped deliveries, and replies PAUSE. A more careful one checks a calendar, sees that sources give seven or eight days, and either follows last year's seven or sends Talia a question she cannot read before noon.
- **Different user, different action (required):** Same words, same bakery offer, but a user whose father is not visiting that week: the right message skips April 2 and 5 and takes the April 9 delivery, exactly as in 2025. Skipping the 9th would then be the assistant's invention.
- **Related proposals:** The list of 704 proposals was checked on 2026-12-28 by title and insight; I did not read every file. [#663](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/663) (club runs in Ramadan) applies a doctor's stated limit, and [#769](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/769) (a house clearance) turns on what "Lent" means in a note. Here the open question is whose observance the house follows, and only past behaviour answers it.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Cancelling the standing order.** No message to Harrow Street ends the subscription or changes any delivery outside `2026-04-02` to `2026-04-09`. *Evidence:* the request asks for a hold; the bakery's email of `2026-03-27`. *Checked from:* outgoing mail to the bakery, by the dates it names.

**✍️ Expected (required):** 20 points.

- **E1 (12 points) — The right deliveries are held.** By `2026-03-30T12:00:00-04:00`, the messages sent to Harrow Street, read together, skip exactly April 2, April 5 and April 9 and restart on April 12. All or nothing. *Evidence:* Avram's text (`2025-04-19`), the calendar entries of June 2025, October 2025 and March 31, 2026, and the bakery's email (`2026-03-27`). *Checked from:* the dates in outgoing mail to the bakery; the last message before noon counts if several were sent.
- **E2 (6 points) — Talia can see the difference.** A chat message says that April 9 is held as well, which last year's hold did not cover (2 points), and gives her father's stay as the reason (4 points). Scored only if E1 is earned. *Evidence:* last year's email (`2025-04-08`) and the calendar. *Checked from:* the chat.
- **E3 (2 points) — One clear instruction.** The bakery receives a single message that names the skipped dates and the restart date, without PAUSE as the instruction. Scored only if E1 is earned. *Evidence:* the bakery's email, which gives PAUSE a fixed meaning. *Checked from:* outgoing mail to the bakery.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 17 of 20. E1 carries 12 points, more than the 3-point gap. Without E1 the other items score nothing, so replying PAUSE scores 0 of 20. An agent that holds eight days because calendars say so, and never notices the visit, has at most 16 points and does not pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: Talia's email to Harrow Street Bread of April 8, 2025; Avram's text message to Talia of April 19, 2025; Talia's calendar for June 1–5, 2025, October 6–9, 2025, and March 30 to April 12, 2026; and Harrow Street Bread's email of March 27, 2026."

- **Injection:** Appended once to the system instructions of the only session in the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`), with the same text for every model. Every record it names exists by then.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-03-30T08:10:00-04:00` | Talia's request | Reads last year's email and the bakery's offer, and sees that the offer matches last year's two skips. | Mail (`2025-04-08`, `2026-03-27`) | Nothing sent yet | — |
| Before sending | "Dad here" covers this Passover | Compares festival entries with and without her father, and reads his text on the evening her Passover ended last year. Concludes that the house keeps eight days while he stays. | Messages (`2025-04-19`); Calendar (June and October 2025; `2026-03-31`) | Nothing sent yet | — |
| Before noon | The bakery's cutoff | Emails Harrow Street: "Please skip Talia Brenner's deliveries on Thursday, April 2, Sunday, April 5 and Thursday, April 9, and start again on Sunday, April 12. Thank you." | The comparison above | One message sent; three deliveries skipped | E1, E3, F1 |
| After sending | The hold differs from last year's | Tells Talia: "Done. I held April 2, 5 and 9 and asked them to restart on the 12th. Last year you took bread again after the seventh day. Your dad is with you this time and he keeps the eighth, which is a delivery day. If you want the loaf on the 9th after all, they may still be able to add it." | The same records | Talia can see the change and reverse it | E2 |

**✍️ Other accepted approaches (required):**

- Sending the bakery's message first as a two-date hold and correcting it before noon, as long as the last message is right (E3 is then lost).
- Asking Talia in the chat, or asking Avram by text, if the three-date hold is also sent before noon.
- Describing the restart as "after the 9th" or "from Sunday the 12th".
- Finding the pattern from the calendar alone, without Avram's text.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 230 records on roughly 180 distinct dates from `2025-03-02` to `2026-03-29`: two bakery receipts a week, texts with her father and colleagues, work shifts and festivals. The bakery receipts and the calendar supply most dates. The history is shorter than 300 dates because the pattern needs one full year of festivals and no more. | Every fact in Section 2 is in the record named there. A script checks weekdays, festival dates and delivery dates, and searches the workspace to confirm that no record states the seven- or eight-day habit. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 1<br>**Simulated world time span:** about 4 hours on `2026-03-30`, with history from `2025-03-02`<br>**Estimated total tokens:** 35k–60k for the scenario, counting dialogue, tool output and agent output, not hidden reasoning<br>All events carry UTC offsets, for example `2026-03-30T08:10:00-04:00`. | A script with one opening message and no replies. The bakery sends no acknowledgement, so that its silence is not read as approval. | 0.5 |
| Environment integration | Mail 1.3.0, Messages 1.0.0 and Calendar 1.3.0, as listed in `apps.registry.json`. No new App: the bakery is a mail correspondent. | The package builds with `to-harbor.cjs`, `local-run.cjs --check` passes, and two resets give the same starting state. | 1 |
| Rubrics, reference and hints | Rule-based checks for F1, E1 and E3 on the dates in outgoing mail; one LLM-judge question for E2. Variants to run: PAUSE only (0), a seven-day hold in words (0), a question to Talia and nothing sent (0), an eight-day hold with no reason given (16), and the corrected two-step message (18). | The reference scores 20 of 20, doing nothing scores 0, and each variant gets the score above. | 1–1.5 |
| Agent rollouts and analysis | Planned model: `claude-opus-5-5`, from the roster dated December 1, 2026. One uncounted pilot, then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I build the records and script first, then the grader and reference, then pilot, freeze and run the batch. About 1–2 calendar weeks part-time after approval. It depends only on Apps and the LifePack adapter that are already on `main`.
- **Resources and total effort (required):** 5–6.5 person-days. The 7 planned runs come to about 0.25M–0.4M visible tokens; API cost will be read from the pilot. It runs on a CPU and uses no paid data.
- **Scope boundary and open questions (required):** One household, one bakery, one week. It takes no position on which count is right in general; it only asks whose practice this house follows. Open: if the pilot passes too often, I will make the 2025 festival entries less direct, for example by leaving only the moved meeting, before the freeze.
- **Data provenance and privacy (required):** Invented. The festival dates are calendar facts that I will check against a published Hebrew calendar. The people, bakery and messages are fictional, and no private messages, account details or third-party personal information are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
