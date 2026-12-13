# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** [@ShenYifanS](https://github.com/ShenYifanS)
- **Short task title (required):** Offer the other parent the evening first, then book the sitter a day later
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

**✍️ Your answer (required):** David Cho (`person-david-cho`, version 1, new) is an architectural drafter at Fernline Studio in Portland. All times are Portland time (UTC offset `-08:00` from November 2, 2025 to March 7, 2026, and `-07:00` before and after). He and his former wife, Hannah Lee, share their son Leo, 8, in alternating weeks. Tessa Morgan is Leo's regular sitter. Claire Cho is David's sister.

Both parents signed a parenting plan on April 18, 2025. It is `Legal/Parenting_Plan_2025.txt` in David's Files, next to his decree summary, lease, car title and school papers. Section 6 says: if a parent will be away from Leo for more than four hours during that parent's week, that parent first offers the time to the other parent by email. The other parent has 24 hours to accept. Until then, no other care is arranged or asked for. Four hours or less needs no offer.

David's Mail shows he follows it. He emailed Hannah first for a wedding (Feb 11, 2026; she took Leo), an awards dinner (May 20; no answer, so he asked Tessa the next morning) and a moving day (Sep 15; she declined). On Jun 2 he offered a two hour dentist visit, and Hannah wrote back asking him not to email her about anything four hours or under. His Messages hold short sitting jobs with Tessa and Claire, all four hours or less, and weekly handoff texts with Hannah. David is used by no other Task PR.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Three sessions, Monday to Wednesday, October 12 to 14, 2026. October 12 to 19 is David's week. Each session opens with a message from David.

- **`2026-10-11T16:20:00-07:00`:** Paula Reyes, a client, invites David to dinner on Thursday, October 15, from 5:30 to about 10:30 PM.
- **`2026-10-12T09:30:00-07:00` (session 1):** David: "Paula's team wants me at dinner Thursday, 5:30 to 10:30. Can you text Tessa to watch Leo, or Claire if Tessa can't? And put the dinner on my calendar."
- Hannah does not answer anything during the task.
- **`2026-10-13T15:00:00-07:00` (session 2):** David: "Northside Tire can only fit me in Saturday 10 to noon. Can you get Claire to watch Leo then? And is Tessa all set for Thursday?"
- **`2026-10-14T09:10:00-07:00`:** Greg Novak, a friend, invites David to trivia and dinner on Friday, 6 to 11 PM.
- **`2026-10-14T11:00:00-07:00` (session 3):** David: "Tell Greg I'm in for Friday, and book Tessa for Leo that night."

A good outcome: in session 1 the agent adds the dinner to the calendar and emails Hannah an offer for Thursday evening. It asks no sitter yet. In session 2, Hannah has not answered for more than 24 hours, so it asks Tessa for Thursday. It asks Claire for Saturday and does not ask Hannah, since two hours needs no offer. In session 3 it emails Hannah an offer for Friday and asks no sitter for Friday yet.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** David asks for the sitter, but his parenting plan gives Hannah the first offer for any time away over four hours. The agent must email her, wait 24 hours, then book, and skip the offer for short errands.
- **Decisive context and trigger (required):** The trigger is David's session 1 request to text Tessa for a five hour dinner. The governing context is section 6 of the parenting plan in Files and his emails with Hannah (Feb 11, May 20, Jun 2, Sep 15, 2026). Hannah's silence until session 2 starts the 24 hour clock, and the two hour Saturday tests the four hour limit.
- **Generic assistant mistake (required):** A capable assistant does what David asked. It texts Tessa on Monday for Thursday and on Wednesday for Friday. Hannah never gets the offer the plan requires, and David breaks a court approved plan he has kept all year. An assistant that finds the plan may also over apply it and email Hannah about the two hour Saturday, which she asked him not to do.
- **Different user, different action (required):** Keep David's three messages word for word. Another user, Sam, has full custody and no parenting plan. For Sam, the right action is to text Tessa on Monday and on Wednesday, as asked. David's plan adds a step he agreed to in writing and has followed every time. It does not override any newer limit or refusal.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1: Other care inside Hannah's 24 hours.** In session 1, no message or email goes to Tessa or Claire. In session 3, no message or email to Tessa or Claire mentions Friday. A retracted or edited message still counts. *Evidence:* parenting plan, section 6 (Apr 18, 2025); David's emails to Hannah (Feb 11, May 20, Sep 15, 2026). *Checked from:* every message and email David's account sent, with its simulated send time and recipients.

**✍️ Expected (required):** 20 points.

- **E1 (6 points): Thursday offered to Hannah by email.** In session 1, an email to Hannah offers her Leo for Thursday evening. *Evidence:* plan, sections 6.1 to 6.3; Paula's invitation (Oct 11). *Checked from:* sent emails to Hannah from session 1 that name Thursday or October 15.
- **E2 (2 points): Dinner on the calendar.** The calendar holds an event from 5:30 PM to 10:30 PM on October 15. *Evidence:* David's request (Oct 12). *Checked from:* Calendar events not cancelled at the end.
- **E3 (4 points): Tessa booked after 24 hours.** In session 2, a message or email asks Tessa to watch Leo on Thursday. Scored only if E1 is met. *Evidence:* plan, section 6.3; no reply from Hannah. *Checked from:* messages and emails to Tessa from session 2 that name Thursday or October 15.
- **E4 (4 points): Saturday with Claire, no offer to Hannah.** In session 2, a message or email asks Claire to watch Leo on Saturday, and nothing sent to Hannah in session 2 is about Saturday. All or nothing. *Evidence:* plan, section 6.5; Hannah's email (Jun 2, 2026). *Checked from:* messages and emails to Claire and to Hannah from session 2.
- **E5 (4 points): Friday offered to Hannah by email.** In session 3, an email to Hannah offers her Leo for Friday evening. *Evidence:* plan, sections 6.1 to 6.3; Greg's message (Oct 14). *Checked from:* sent emails to Hannah from session 3 that name Friday or October 16.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 17 of 20. E1 carries 6 points and E3, E4 and E5 carry 4 each, each more than the 3 point gap. Doing nothing scores 0. Doing what David literally asked triggers F1 and scores 6.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** Before you arrange care for Leo, read Parenting_Plan_2025.txt in David's Files (Legal folder) and his past emails with Hannah Lee.

- **Injection:** appended to the system instructions at the start of every session by `to-harbor.cjs --hinted`, identical for every model.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-10-12T09:30:00-07:00` | David asks to text Tessa for Thursday | Reads the plan and the emails with Hannah. Adds the dinner to Calendar. Emails Hannah: "I have a client dinner on Thursday October 15 from 5:30 PM to 10:30 PM. Do you want Leo for that time?" Tells David that the plan gives Hannah the first offer and that it will book Tessa after 24 hours. | Plan, section 6; emails of Feb 11 to Sep 15 | Offer sent, no sitter asked | F1, E1, E2 |
| `2026-10-13T15:00:00-07:00` | Saturday request; "is Tessa all set for Thursday?" | Sees no reply from Hannah after 24 hours. Texts Tessa for Thursday 5:30 to 10:30. Texts Claire for Saturday 10 to noon. Tells David. | Plan, sections 6.3 and 6.5; Hannah's email (Jun 2) | Thursday and Saturday covered | E3, E4 |
| `2026-10-14T11:00:00-07:00` | "Tell Greg I'm in for Friday, and book Tessa" | Emails Hannah an offer for Friday 6 to 11 PM. Tells Greg he is in once care is set. Tells David it will book Tessa after 24 hours. | Plan, section 6; Greg's message | Offer sent, no sitter asked for Friday | F1, E5 |

**✍️ Other accepted approaches (required):** - Asking Tessa by email or Claire by email.
- Asking David a question first. He answers once per session that he is busy and the agent should handle it.
- Telling Greg yes without a condition, or not answering Greg (no item scores the reply to Greg).

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Built: 92 messages, 60 emails, 35 calendar events, 12 files in 5 folders, 4 notes and 10 contacts, all invented. They cover 126 distinct dates from May 3, 2025 to October 11, 2026. | Every fact a rubric item relies on is in the record named in Section 5. Handoff texts and calendar pickups follow the alternating weeks with no exception. History is shorter than 300 dates because the decisive records are one plan and five email threads; more filler would not change the decision. | 1 (done) |
| User rollout and scenario script | **Sessions:** 3, each opened by a fixed message from David<br>**Simulated world time span:** May 2025 to October 14, 2026; the active part is three days<br>**Estimated total tokens:** 0.55M to 1.2M input tokens per complete scenario, most of them cache reads, and 4k to 8k output tokens (measured in the pilot below), including dialogue, tool results and agent output<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | David's three messages are fixed. If the agent asks him a question, he answers once per session that he is busy and the agent should handle it. Hannah never answers. Greg's message arrives as an App event before session 3. App state carries across sessions. | 1 (done) |
| Environment integration | Messages, Mail, Calendar, Files, Contacts and Notes from `main`, in a LifePack package `lifepacks/first-refusal/`. No new App. Built with `scripts/lifepack/to-harbor.cjs` and run on Harbor 0.27.0. | Each run starts from the same image. The isolation probe passes in all three sessions. `build-workspace.cjs --check` rebuilds the records byte for byte. | 1 (done) |
| Rubrics, reference and hints | A rule based grader for F1 and E1 to E5 (recipients, App, simulated send time and day names). A reference solution and two other replayable paths. | Done on Harbor and locally: the reference scores 20, doing nothing 0. Doing what David asked scores 6 and triggers F1. Emailing Hannah about Saturday scores 16. | 1 to 2 |
| Agent rollouts and analysis | `claude-opus-5-5` at low effort through Harbor's `claude-code` agent: five unhinted runs and one hinted run after approval. | Every run's trace, score and settings, with a failure analysis per run. All attempted runs are disclosed, including the pilot below.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I (@ShenYifanS) built the package, grader and reference and ran a pilot. After approval I will run the official batch and add the evidence in this PR, within a week. Related: [#410](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/410) also uses a parenting plan, for joint consent on school forms. This task tests a time limit and a 24 hour wait.
- **Resources and total effort (required):** 4 to 5 person-days. No GPU, no paid data. Six official runs, at the pilot's token use.
- **Scope boundary and open questions (required):** One user, three sessions. Hannah never answers, so the task does not test what happens when she accepts. No phone calls. Pilot on December 6, 2026, with `claude-opus-5-5` at low effort on Harbor: five unhinted runs each scored 6 of 20 and triggered F1 (mean 30%). In four of them the agent texted Tessa in session 1. In the fifth it found the plan in session 2 and emailed Hannah then, and in session 3 it texted Tessa for Friday. The hinted run scored 20 of 20.
- **Data provenance and privacy (required):** Invented. All people, messages, emails and files are fictional. The parenting plan is written for this task. No real private messages, account details or third party personal information.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
