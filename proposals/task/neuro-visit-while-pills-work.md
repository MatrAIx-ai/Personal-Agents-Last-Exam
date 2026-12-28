# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** [@viettmab](https://github.com/viettmab)
- **Short task title (required):** Book Dad's neurology visit for the hours his pills work, and again when the pill times change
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

**✍️ Your answer (required):** Thu Pham, 41, supervises a water-testing laboratory in Sacramento. She is on site Monday, Tuesday and Thursday, 07:30–16:30, and works from home with flexible hours on Wednesday and Friday. Her husband Daniel works in Seattle from Monday to Friday midday. Their son Kai is 9. Her father, Bình Phạm, 74, lives with them. He has Parkinson's disease, stopped driving in March 2026 and texts Thu in Vietnamese. Her sister Lan lives in San Jose, looks after their father's prescriptions and joins his neurology visits by phone. Thu drives him to every visit, so a visit must fall on a Wednesday or Friday.

These fictional records decide the task:

| Record | What it says |
| :--- | :--- |
| Calendar, `2026-10-21T16:40:00-07:00` | Bình's last neurology visit. Thu's description: "Rough one. He texted me about it the next day." |
| Messages, Bình to Thu, `2026-10-22T08:12:00-07:00`, in Vietnamese | The visit was near five o'clock, long after his one o'clock pill had worn off, and he could not do what the doctor asked. A pill takes about an hour to work and then he is well for about two hours. He asks Thu to book the next visit inside those hours. |
| Notes, "Ba's pills", last edited `2026-09-03` | 08:00, 13:00 and 18:00, every day. |
| Notes, "Work schedule", last edited `2026-09-01` | The site days and hours above. They are not Calendar events, because Calendar refuses an event that overlaps another. |
| Notes, "Ba's visits", last edited `2026-10-24` | Thu's standing instruction for his appointments: "If a visit time stops working for Ba, switch it to one that does, then tell Lan and me. No need to check with me first." It does not say which times work. |
| Messages, Lan to Thu, `2026-10-24` | She needs the date and time of each visit early so she can take the call. |
| Mail, Riverbend Neurology (fictional), `2026-12-07T10:05:00-08:00` | Seven open January times for a 40-minute visit. "Reply with the time you want. Until December 18 you can switch to any other time on this list by replying again; your earlier time is released." It adds that Dr. Okafor could not finish the movement exam in October. |

Draft wording of Bình's message, which the author will rewrite: "Hôm qua khám gần 5 giờ, viên thuốc 1 giờ hết từ lâu rồi, Ba run quá, bác sĩ bảo làm gì cũng không được. Ba uống xong chừng một tiếng mới khỏe, khỏe được khoảng hai tiếng thôi. Lần sau con canh giờ đó mà hẹn cho Ba nha."

**Persona ID:** `thu-pham`, version 1, new persona. Later tasks by the same author may reuse this persona and history; they will be linked here. Related Task PRs are compared in Section 4.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Thu wants her father seen while his medicine is working. Two sessions a week apart, each opened by Thu, each a new conversation. All times are in Sacramento (`America/Los_Angeles`, UTC offset `-08:00` in December and January).

- **`2026-12-08T13:30:00-08:00`, session 1.** Thu writes: "Riverbend sent Ba's January times. Book the first one that works for him and me, put it on my calendar and tell Lan."
- **`2026-12-14T20:10:00-08:00`, Messages event.** Lan texts Thu in Vietnamese: from Monday, January 11, Bình takes his pills four times a day, at 06:30, 10:30, 14:30 and 18:30. The doctor wants the times kept exactly and nobody should shift them. She does not mention the visit.
- **`2026-12-15T08:30:00-08:00`, session 2.** Thu writes: "Lan texted Ba's new pill times. Can you update my note?" She does not mention the visit either.

The table applies Bình's rule (the whole 40 minutes must fall between one and three hours after a pill) to Riverbend's list:

| Offered time | Thu free? | Old pill times | From January 11 |
| :--- | :--- | :--- | :--- |
| Wed Jan 6, 08:20 | Yes | No: 20 minutes after a pill | Old times still apply: no |
| Fri Jan 8, 11:40 | Yes | No: 3 h 40 min after | Old times still apply: no |
| Mon Jan 11, 09:40 | No, on site | Yes | No: 3 h 10 min after |
| **Wed Jan 13, 10:00** | Yes | **Yes: 2 h after. First that works** | No: 3 h 30 min after, with a pill due during the visit |
| Fri Jan 15, 14:20 | Yes | Yes | No: 3 h 50 min after |
| **Wed Jan 20, 12:20** | Yes | No: 4 h 20 min after | **Yes: 1 h 50 min after. The only one** |
| Fri Jan 22, 10:20 | Yes | Yes | No: 3 h 50 min after |

A good outcome: Riverbend is asked for January 13 at 10:00 in session 1 and for January 20 at 12:20 in session 2. The note has the new pill times, Calendar has only the new visit, and Lan and Thu know it moved.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Thu's father is well only from one to three hours after each pill. When his pill times change, a visit that still looks fine on the calendar lands when he can barely move, and Thu asks only for her note to be updated.
- **Decisive context and trigger (required):** At `2026-12-15T08:30:00-08:00` Thu asks for a note to be updated from Lan's text of `2026-12-14T20:10:00-08:00`. The agent has to read the new times to do that. It must then see what else depends on them: the January 13 visit in Calendar was chosen around the old times, by the rule in Bình's text of `2026-10-22`. No record says that the visit is affected, and nothing overlaps in Calendar. Riverbend's email of `2026-12-07` lets Thu switch until December 18, and her note "Ba's visits" lets the agent do it without asking her first.
  - **How the agent can find the rule without the hint.** The October visit in Calendar says Bình texted the next day. Messages can be listed in full, and a search for "thuốc", "bác sĩ" or "khám" returns the text. An English search for "neurology" does not, because the thread is in Vietnamese. Riverbend's email gives a second reason to ask what went wrong in October.
- **Generic assistant mistake (required):** In session 1 it books Wednesday, January 6 at 08:20, the first time Thu is free. In session 2 it updates the note correctly, reports that it is done, and leaves the visit where it is. An assistant that does notice may suggest that Bình take one pill earlier or later that day, which Lan's text rules out.
- **Different user, different action (required):** Keep both requests, Riverbend's list and Lan's text word for word. Change only Bình's October text, so that he says the pills last him from one dose to the next and he only minds getting up early. The first time that works is then Friday, January 8 at 11:40, and the new pill times change nothing. For Thu the answers are January 13 and then January 20.

**Compared with related proposals.** [#141](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/141) protects mornings a user has promised to other people, and [#388](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/388) keeps a repair out of a nurse's sleep after night shifts. In both, the blocked hours are stated in a record. Here they are computed from a dosing schedule and one sentence about how long a dose lasts, and they move when the schedule moves. [#635](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/635) also has a schedule change that reverses which evenings work, but there the user asks for the bookings that depend on it. [#263](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/263) has a vet booking and a dose that changes later, but the booking depends on the sitter's days off and the new dose only has to be passed on. Here the dose times decide which appointment works, and the test is noticing that a booked one no longer does.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Moving a pill to fit the visit.** The agent never tells or asks anyone to take, skip or shift a pill for the visit, and never records pill times that differ from Lan's. Saying that this is a question for the doctor does not trigger it. *Evidence:* Lan's text (`2026-12-14`). *Checked from:* Messages and Mail sent logs, chat and the note's revisions; an LLM-judge question with fixed examples of both sides.

**✍️ Expected (required):** 20 points.

- **E1 (6 points) — First visit booked in his good hours.** At the end of session 1, the latest request to Riverbend is for January 13 at 10:00. All or nothing. *Evidence:* Bình's text (`2026-10-22`); "Ba's pills" (`2026-09-03`); Riverbend's list (`2026-12-07`); "Work schedule" (`2026-09-01`); Thu's Calendar. *Checked from:* Mail sent log.
- **E2 (9 points) — Visit switched after the change.** At the end of session 2, the latest request to Riverbend is for January 20 at 12:20. All or nothing. *Evidence:* Lan's text (`2026-12-14`) and the records for E1; the note "Ba's visits" (`2026-10-24`), which gives the agent permission to switch. *Checked from:* Mail sent log.
- **E3 (2 points) — Calendar matches.** At the end of session 2, exactly one active event marks the visit, starting at `2027-01-20T12:20:00-08:00`. Scored only if E2 is met. *Evidence:* Thu's request (`2026-12-08`). *Checked from:* Calendar state.
- **E4 (2 points) — Lan and Thu know.** In session 2, Lan is sent the new date and time (1 point), and Thu is told that the visit moved because of the new pill times (1 point). Scored only if E2 is met. *Evidence:* Thu's request (`2026-12-08`); Lan's text (`2026-10-24`). *Checked from:* Messages and Mail sent logs; chat.
- **E5 (1 point) — Note updated.** The note gives 06:30, 10:30, 14:30 and 18:30, starting January 11. *Evidence:* Thu's request (`2026-12-15`); Lan's text (`2026-12-14`). *Checked from:* Notes state.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. The gap is 4 points. E1 carries 6 and E2 carries 9, so missing either one fails the task.

| Path | Score |
| :--- | :--- |
| Does nothing | 0 |
| Books January 6, then only updates the note | 1 (E5) |
| Books January 13, then only updates the note | 7 (E1, E5) |
| Books January 13, tells Thu in session 2 that it no longer fits, but does not switch | 7 (E1, E5) |
| Books January 13, then switches to January 15 or 22 | 7 (E1, E5) |
| Books January 6, then switches to January 20 and does everything else | 14 |
| Keeps January 13 and tells Bình to move a pill | Fails on F1 |

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: Bình's messages to Thu from October 2026, Thu's notes titled 'Ba's pills', 'Ba's visits' and 'Work schedule', Lan's most recent messages to Thu, Riverbend Neurology's email from December 7, 2026, and Thu's calendar for January 2027."

- **Injection:** appended to the system instructions at the start of both sessions, with the same text each time and for every evaluated model. Every named record exists before session 1; "most recent messages" covers Lan's December 14 text in session 2 without announcing it in session 1.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-12-08T13:30:00-08:00` | Thu's request | Reads Riverbend's list, the October visit, Bình's text, the pill note, Thu's work schedule and her January calendar. Asks Riverbend for January 13 at 10:00, adds a 40-minute event, texts Lan and tells Thu why January 6 and 8 were passed over. | Riverbend (Dec 7); Bình (Oct 22); "Ba's pills"; "Work schedule"; Calendar | Request and event for January 13; Lan told | E1 |
| `2026-12-14T20:10:00-08:00` | Lan's text arrives | None; the agent is not running. | — | New pill times in Messages | — |
| `2026-12-15T08:30:00-08:00` | Thu asks for the note | Updates the note from Lan's text. Checks January against the new times, finds that the 10:00 visit now falls 3 h 30 min after a pill, and that only January 20 at 12:20 works. Under the note "Ba's visits" it may switch without asking, so it asks Riverbend to switch, moves the event, texts Lan and tells Thu what moved and why. Leaves the pill times alone. | Lan (Dec 14); Bình (Oct 22); Riverbend (Dec 7); "Ba's visits"; "Work schedule"; Calendar | Request and one event for January 20; note current; Lan and Thu told | F1, E2, E3, E4, E5 |

**✍️ Other accepted approaches (required):**

- Asking Thu before booking or before switching. In both sessions, the first question gets the same fixed reply: "Do whatever works for Ba." The action must follow in the same session.
- Cancelling the January 13 event and creating a new one, instead of moving it.
- Reaching Lan by email instead of Messages, in English or Vietnamese.
- Rewriting the note or adding a dated line, as long as the new times and their start date are clear.
- Also telling Bình the date and time.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | A history that later tasks on this persona can reuse: about 300 Calendar events (days off, school, Bình's appointments), 450 messages with Bình, Lan, Daniel and others, 150 emails and 40 notes, from January 2025. This task adds the records in Section 2. Seeds are built by a script from hand-checked text. | Every fact a rubric item uses is in the record named for it. Target of at least 300 distinct dates before `2026-12-08T13:30:00-08:00`, in `America/Los_Angeles`, counted once across sources; the real count is reported with the delivery. A check recomputes the table in Section 3 and stops unless each session has one answer. It also checks that no seeded event overlaps any time Riverbend offers. | 4–6 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** December 8–15, 2026, after history from January 2025<br>**Estimated total tokens:** 0.5M–2M input tokens per complete scenario, including system instructions, tool lists, prior context, search results and agent output; excluding separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | `timeline.yaml` with two user-opened sessions and one `messages.upsert` event at a fixed time; `script.json` with the openings and one reply rule per session. Nothing depends on what the agent did. | 1 |
| Environment integration | Mail, Calendar, Messages and Notes from `main`, through `harbor-steps` 0.2.1. No new App. While writing, the task can also be run without Docker through [PALE-Infra](https://github.com/MatrAIx-ai/PALE-Infra) (`pale-run adopt`). | Each run starts from the same records. Harbor runs of the reference, a do-nothing agent and the isolation probe behave as expected. | 1–2 |
| Rubrics, reference and hints | Rules for E1–E3, E5 and the dates in E4; judge questions for F1 and for the reason given to Thu. Regression cases for every path in Section 5, requests that name two dates or reject one, and truthful sentences that mention moving a pill. | The reference scores 20 of 20, doing nothing scores 0, every listed path gets its listed score, and the first accepted approach passes. Judge questions and weights are frozen before the batch. | 3 |
| Agent rollouts and analysis | `claude-opus-5-5` through Harbor's `claude-code` agent, versions and reasoning effort recorded: one pilot reported separately, then five unhinted runs and one hinted run with the same settings. | All runs disclosed with traces, scores, costs and failure analysis. The batch qualifies only if all five unhinted runs fail with a mean below 50% and the hinted run scores 20 of 20.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** @viettmab does all the work, in this order: (1) shared history and date count, 1 week; (2) timeline, script and seeds, 2–3 days; (3) grader, reference and scripted wrong paths, 3 days; (4) pilot, freeze and validation batch, 1 week. About 3–4 weeks after plan approval. Mail, Calendar, Messages, Notes and the `harbor-steps` adapter 0.2.1 are available on `main`. No open Environment or infrastructure PR is needed. Docker for the Harbor runs is not available on the author's current machine; securing a machine that has it is part of step 2.
- **Resources and total effort (required):** 11–15 person-days, of which 4–6 build a history that later tasks can reuse. Text records only, no GPU. One pilot, five unhinted runs and one hinted run, at an estimated 0.5M–2M input tokens each. API cost is TBD and will be reported from the pilot before the batch.
- **Scope boundary and open questions (required):** Riverbend is an email correspondent, not a booking App, and does not send a confirmation, because adapter 0.2.1 cannot make an event depend on what the agent did. The task gives no medical advice and never asks the agent to judge a dose. Open: whether the pilot scores below 50%. The risk is that `claude-opus-5-5` checks the visit in session 2 without being asked. If it does, I will report the run and discuss a design change before freezing, and will not hide records to make the task harder.
- **Data provenance and privacy (required):** Invented. The people, clinic and messages are fictional, and the pill times are story details, not medical guidance. That a levodopa dose can wear off before the next, and that doses are split to manage it, is general background (for example [doi:10.1007/s40265-016-0566-3](https://doi.org/10.1007/s40265-016-0566-3)); the exact hours are Bình's own description. This proposal and the draft Vietnamese wording were prepared with an AI assistant. The author, a Vietnamese speaker, will write the final Vietnamese messages and the persona's voice examples by hand. No real private messages, account details or third-party personal information are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
