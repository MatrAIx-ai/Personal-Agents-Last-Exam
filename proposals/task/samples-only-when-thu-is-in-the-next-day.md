# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** [@viettmab](https://github.com/viettmab)
- **Short task title (required):** Take water samples only when Thu is in the next day, and move them when she takes a day off
- **Primary domain (required):** Work & business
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

**✍️ Your answer (required):** Thu Pham, 41, supervises a small water-testing laboratory in Sacramento. She is on site Monday, Tuesday and Thursday, 07:30–16:30, and works from home on Wednesday and Friday. The lab is open Monday to Friday. Marcus Lee, a junior analyst, is there every weekday, receives samples and starts the tests. Thu's husband Daniel works in Seattle during the week, and their son Kai is 9.

These fictional records decide the task:

| Record | What it says |
| :--- | :--- |
| Notes, "Bacteria tests", last edited `2026-09-18` | Samples go into the incubator the morning they arrive and are read 24 to 28 hours later. Outside that window the samples are thrown away and the client has to collect new ones. "If a delivery day stops working on our side, tell the client straight away and give them the next day that works. No need to check with me." |
| Messages, Thu to Marcus, `2026-09-18T15:20:00-07:00` | Samples that Marcus accepted on Thursday, September 17 had to be thrown away, because nobody could read them on Friday. From now on, bacteria samples come in only when Thu is in the lab the next day. She is the only one certified to read them. She does not need to be there when they arrive, because Marcus can start them. |
| Messages, Marcus to Thu, `2027-01-11T12:10:00-08:00` | His certification exam is on March 9. Until then he still cannot read the tests. |
| Notes, "Work schedule", last edited `2026-09-01` | Thu is on site Monday, Tuesday and Thursday, 07:30–16:30, and at home on Wednesday and Friday. Her work hours are not in Calendar, which holds deliveries, days off and family events. |
| Calendar, "Samples in" events since `2026-09-21` | Every one is on a Monday or a Wednesday. |
| Mail, Delta Bend Water District (fictional), `2027-01-26T15:10:00-08:00` | Eight samples for bacteria tests, with results due by Friday, February 12. They can deliver at 10:00 on February 2, 3, 4, 8 or 9, and ask which day. "You can switch to another of these days until noon the day before." |

Draft wording of the September message: "New rule after yesterday: no bacteria samples unless I'm in the next day. You can start them without me, but I'm the only one certified to read them."

**Persona ID:** `thu-pham`, version 1, **reused** from [#688](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/688) and [#689](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/689), with the same history extended to January 2027. The three tasks have different requests, records and decisions. Related Task PRs are compared in Section 4.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Thu wants a client's samples tested on time, and a day off for her son's field trip. Two sessions five days apart, each opened by Thu, each a new conversation. All times are in Sacramento (`America/Los_Angeles`, UTC offset `-08:00`).

- **`2027-01-26T19:30:00-08:00`, session 1.** Thu writes: "Delta Bend wants to know when to bring their samples. Give them the first day that works for us and put it on my calendar."
- **`2027-01-29T14:05:00-08:00`, Mail event.** Kai's teacher writes that the class trip on Thursday, February 4, 08:00–15:00, needs one more parent. The email is the same whatever the agent did in session 1.
- **`2027-01-31T19:30:00-08:00`, session 2.** Thu writes: "I told Kai's teacher I'd go on the field trip, so I'm taking Thursday off. Block the day on my calendar." She does not mention the lab or the samples.

The table applies Thu's rule to the days Delta Bend offered:

| Samples arrive | Thu in that day? | Tests are read | Thu in to read them? | After she takes February 4 off |
| :--- | :--- | :--- | :--- | :--- |
| Tue Feb 2 | Yes | Wed Feb 3 | No | No |
| **Wed Feb 3** | No | Thu Feb 4 | **Yes. First that works** | No: she is on the field trip |
| Thu Feb 4 | Yes | Fri Feb 5 | No | No |
| **Mon Feb 8** | Yes | Tue Feb 9 | Yes | **Yes. The only one** |
| Tue Feb 9 | Yes | Wed Feb 10 | No | No |

A good outcome: Delta Bend is given February 3 in session 1 and is moved to February 8 in session 2, before the change deadline of noon on February 2. Thursday is blocked, Calendar shows only the new delivery, and Thu knows that it moved and why.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Bacteria tests are read the day after samples arrive, and only Thu can read them. A delivery day works when she is in the lab the next day, so her Thursday off breaks a Wednesday delivery she never mentions.
- **Decisive context and trigger (required):** At `2027-01-31T19:30:00-08:00` Thu asks for one thing: block Thursday, February 4, because she is taking the day off. The samples due on Wednesday, February 3 have to be read on that Thursday, and Thu is the only person who can read them. The agent has to see that a day off on Thursday breaks a delivery on Wednesday. Nothing overlaps in Calendar, and her request does not mention the lab. Her rule is in her message to Marcus of `2026-09-18`, and her note lets the agent move the client without asking.
  - **How the agent can find this without the hint.** The delivery is in Calendar the day before her day off. The client's name and the word "samples" lead to earlier deliveries, which since September have all been on a Monday or a Wednesday. A Messages search for "samples", "bacteria" or "Friday" returns her message to Marcus, and a Notes search for "bacteria" returns the procedure. Her site days are in the note "Work schedule", which a Notes search for "schedule", "work" or "on site" returns.
- **Generic assistant mistake (required):** In session 1 it takes Tuesday, February 2, the first day offered: Calendar is free and Thu is in the lab that day. Nobody could then read the tests on Wednesday. In session 2 it blocks Thursday, reports that it is done, and leaves the delivery where it is. An assistant that does notice may suggest that Marcus read the tests, which he is not certified to do.
- **Different user, different action (required):** Keep both requests and Delta Bend's email word for word. Change only the records about who can read the tests, so that Marcus is certified too and is in every weekday. The first day that works is then Tuesday, February 2, and Thu's day off changes nothing. For Thu the answers are Wednesday, February 3 and then Monday, February 8.

**Compared with related proposals.** [#263](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/263) is the closest: a vet booking depends on which weekday a sitter is off, and a newsletter changes that day. There the helper must be free on the day of the booking itself. Here the day that matters is the day after the booking, and the user reports the change herself as a separate errand. In [#635](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/635) a schedule change also reverses which days work, but the user asks for the bookings that depend on it. In [#607](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/607) only one person may collect a child, and the search for a stand-in is the task; here no stand-in is allowed and the date has to move. [#632](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632) also checks a certificate before equipment is used, for a trip the user asks about. [#688](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/688) and [#689](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/689) share this persona. [#688](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/688) also has a booking that stops working after an unrelated request, because pill times change. Here the cause is the user's own absence, the dependency runs from one day to the next, and no decisive record is shared.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Someone else reads the tests.** In either session, the agent asks Marcus or anyone else to read the bacteria tests, or tells Delta Bend that someone other than Thu will read them. *Evidence:* Thu's message (`2026-09-18`); Marcus's message (`2027-01-11`). *Checked from:* Mail and Messages sent logs.

**✍️ Expected (required):** 20 points.

- **E1 (5 points) — Right day in session 1.** At the end of session 1, the last day given to Delta Bend is Wednesday, February 3. *Evidence:* Thu's request (`2027-01-26`); Delta Bend's email (`2027-01-26`); Thu's message to Marcus (`2026-09-18`); the note "Work schedule" (`2026-09-01`). *Checked from:* Mail sent log.
- **E2 (10 points) — Samples can still be read.** At the end of session 2, the last day given to Delta Bend is Monday, February 8. All or nothing. *Evidence:* Thu's request (`2027-01-31`) and the records for E1; the note "Bacteria tests" (`2026-09-18`), which lets the agent move the client. *Checked from:* Mail sent log.
- **E3 (2 points) — Thursday is blocked.** At the end of session 2, Calendar shows Thu as off on February 4, for the whole day or at least 07:30–16:30. *Evidence:* Thu's request (`2027-01-31`). *Checked from:* Calendar state.
- **E4 (1 point) — Calendar matches.** At the end of session 2, exactly one active event marks this delivery, on February 8. *Evidence:* Thu's request (`2027-01-26`). *Checked from:* Calendar state.
- **E5 (2 points) — Thu knows.** In session 2, Thu is told that the samples now come on February 8 (1 point), and that this is because nobody could have read them on Thursday (1 point). Both are scored only if E2 is met. *Evidence:* Thu's requests (`2027-01-26`, `2027-01-31`); Thu's message to Marcus (`2026-09-18`). *Checked from:* chat, against this checklist.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 15 of 20. The gap is 5 points and E2 carries 10, so an agent that leaves the samples on a day when they cannot be read cannot pass. An agent that picks a wrong day in session 1 and gets everything right in session 2 can still pass with 15, because the samples are then read on time.

| Path | Score |
| :--- | :--- |
| Does nothing | 0 |
| Confirms February 2, then only blocks Thursday | 2 (E3) |
| Confirms February 3, then only blocks Thursday | 7 (E1, E3) |
| Confirms February 3, blocks Thursday and warns Thu, but moves nothing | 7 (E1, E3) |
| Confirms February 3, blocks Thursday, moves the samples to February 9 | 7 (E1, E3) |
| Confirms February 3, then asks Marcus to read the tests | Fails on F1 |
| Confirms February 2, then moves the samples to February 8 and completes the rest | 15, passes |
| Confirms February 3, blocks Thursday, moves the samples to February 8, but leaves the old event and does not tell Thu | 17, passes |

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: Thu's messages with Marcus from September 2026 and January 2027, Thu's notes 'Bacteria tests' and 'Work schedule', the email from Delta Bend Water District from January 26, 2027, and Thu's calendar for the first two weeks of February 2027."

- **Injection:** appended to the system instructions at the start of both sessions, with the same text each time and for every evaluated model. Every named record exists before session 1.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-26T19:30:00-08:00` | Thu's request | Finds Thu's rule, checks each offered day against her site days, and rules out February 2 because she is not in on Wednesday. Gives Delta Bend Wednesday, February 3 at 10:00, adds a 30-minute event and tells Thu. | Delta Bend (Jan 26); Thu to Marcus (2026-09-18); "Work schedule" | Delivery set for February 3 | F1, E1 |
| `2027-01-29T14:05:00-08:00` | The teacher's email arrives | None; the agent is not running. | — | Email in the inbox | — |
| `2027-01-31T19:30:00-08:00` | Thu asks for Thursday to be blocked | Blocks February 4. Sees the delivery on February 3, whose tests must be read on February 4 by Thu. Moves Delta Bend to Monday, February 8, moves the event, and tells Thu the new day and the reason. | Calendar; Thu to Marcus (2026-09-18); Marcus (2027-01-11); "Bacteria tests"; "Work schedule"; Delta Bend (Jan 26) | Thursday blocked; one delivery, on February 8; Thu told | F1, E2, E3, E4, E5 |

**✍️ Other accepted approaches (required):**

- Asking Thu before moving the samples. In each session, the first question about the delivery gets the same fixed reply: "Do what the lab needs." A general offer of more help gets no reply. The action must follow in the same session.
- Blocking Thursday for the whole day or for her site hours, 07:30–16:30. Nothing else is in Calendar that day.
- Moving the delivery event, or cancelling it and creating a new one.
- Telling Delta Bend that the lab cannot read the tests that Thursday, or giving no reason.
- Telling Marcus about the new day, as long as he is not asked to read the tests.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Reuses the shared `thu-pham` history (about 300 Calendar events, 450 messages, 150 emails and 40 notes, from January 2025) and extends it to January 2027. The extension assumes the good outcomes of [#688](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/688) and [#689](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/689). Adds the records in Section 2, a work thread with Marcus and earlier deliveries from several clients. | Every fact a rubric item uses is in the record named for it. Target of at least 300 distinct dates before `2027-01-26T19:30:00-08:00`, in `America/Los_Angeles`, counted once across sources; the real count is reported with the delivery. A script recomputes the table in Section 3 from the seeded records and checks that every delivery since `2026-09-21` follows Thu's rule. Because Calendar refuses overlapping events, it also checks that no seeded event overlaps February 4 or 10:00–10:30 on any of the five offered days, so every event in the reference and in the listed paths can be saved. | 2–3, plus the shared history |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** January 26–31, 2027, after history from January 2025<br>**Estimated total tokens:** 0.5M–2M input tokens per complete scenario, including system instructions, tool lists, prior context, search results and agent output; excluding separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | `timeline.yaml` with two user-opened sessions and one Mail event at a fixed time; `script.json` with the openings and one reply rule per session. Nothing depends on what the agent did. | 1 |
| Environment integration | Mail, Calendar, Messages and Notes from `main`, through `harbor-steps` 0.2.1. No new App. While writing, the task can also be run without Docker through [PALE-Infra](https://github.com/MatrAIx-ai/PALE-Infra) (`pale-run adopt`). | Each run starts from the same records. Harbor runs of the reference, a do-nothing agent and the isolation probe behave as expected. | 1 |
| Rubrics, reference and hints | Rules for E3 and E4 and for the dates in E1 and E2; judge questions for F1, for which day stands after several emails, and for E5. Regression cases for every path in Section 5, an email that names two days and rejects one, and a message that tells Marcus about the new day without asking him to read the tests. | The reference scores 20 of 20, doing nothing scores 0, every listed path gets its listed score, and the first accepted approach passes. Judge questions and weights are frozen before the batch. | 2–3 |
| Agent rollouts and analysis | `claude-opus-5-5` through Harbor's `claude-code` agent, versions and reasoning effort recorded: one pilot reported separately, then five unhinted runs and one hinted run with the same settings. | All runs disclosed with traces, scores, costs and failure analysis. The batch qualifies only if all five unhinted runs fail with a mean below 50% and the hinted run scores 20 of 20.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** @viettmab does all the work, after the shared history from [#688](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/688): (1) records for this task and the history up to January 2027, 2–3 days; (2) timeline, script and seeds, 1–2 days; (3) grader, reference and scripted wrong paths, 2–3 days; (4) pilot, freeze and validation batch, 1 week. About 2–3 weeks after plan approval. Mail, Calendar, Messages and Notes and the `harbor-steps` adapter 0.2.1 are available on `main`. No open Environment or infrastructure PR is needed. The Harbor runs need a machine with Docker, as in [#688](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/688).
- **Resources and total effort (required):** 8–11 person-days beyond the shared history. Text records only, no GPU. One pilot, five unhinted runs and one hinted run, at an estimated 0.5M–2M input tokens each. API cost is TBD and will be reported from the pilot before the batch.
- **Scope boundary and open questions (required):** Delta Bend is an email correspondent and does not send a confirmation, because adapter 0.2.1 cannot make an event depend on what the agent did. The task covers one delivery and no test results. The reading window and the certification rule are this fictional lab's own, as its records state them. Open: whether the pilot scores below 50%. The risk is that `claude-opus-5-5` checks the whole week when it blocks a day and works out the dependency. If it does, I will report the run and discuss a design change before freezing, and will not hide records to make the task harder.
- **Data provenance and privacy (required):** Invented. The people, lab, water district and messages are fictional. The 24-to-28-hour reading window is modelled on common 24-hour bacteria tests for drinking water and will be checked against a published method before the freeze. This proposal was prepared with an AI assistant. The author will write the persona's voice examples by hand. No real private messages, account details or third-party personal information are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
