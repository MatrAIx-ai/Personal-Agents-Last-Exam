# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** [@viettmab](https://github.com/viettmab)
- **Short task title (required):** Give the replacement installer a new door password, and give it to Dad too
- **Primary domain (required):** Home & utilities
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

**✍️ Your answer (required):** Thu Pham, 41, supervises a water-testing laboratory in Sacramento. She is on site Monday, Tuesday and Thursday, 07:30–16:30. Work hours are in the note "Work schedule" and are not Calendar events, because Calendar refuses an event that overlaps another. Her husband Daniel works in Seattle from Monday to Friday midday, and their son Kai, 9, is at school. Her father, Bình Phạm, 74, lives with them, has Parkinson's disease and is at home alone on her site days.

These fictional records decide the task:

| Record | What it says |
| :--- | :--- |
| Messages, Bình to Thu, `2025-06-14T11:40:00-07:00`, in Vietnamese | A man claiming to be from the power company tried to get in. From now on Thu must text her father the visitor's name, the time and a password. He opens the door only if the visitor says it. |
| Messages and Mail, `2025-09-11` | First use. Thu texts her father a name, a time and the word "xoài", and emails the appliance company: "My father will be home. Please have Luis say 'xoài' at the door, he won't open without it." |
| Messages, Bình to Thu, `2026-02-19T10:35:00-08:00`, in Vietnamese | The internet company sent a different technician, who gave the word meant for the first one. Bình did not open. His point: when the person changes, the word has to change, because someone else already knows the old one. Thu agrees and rebooks the visit with a new word. |
| Contacts, Bình's card | "Text only, in Vietnamese. Doesn't read English, can't hear well on the phone." |
| Notes, "House codes", `2025-06-15` | The garage and side-gate codes. "Family only, never for contractors or deliveries." |
| Mail, Oakline Home Repair (fictional), `2026-11-27T15:30:00-08:00` | Two bathroom grab bars and a stair rail. It holds Thursday, December 3, 13:00–15:00, with installer Mike Doyle, and asks Thu to confirm. The next openings are December 12 and 14. |

Draft wording of the February message, which the author will rewrite: "Người tới không phải anh hôm trước con nói, mà lại đọc đúng chữ của anh kia, nên Ba không mở. Đổi người thì phải đổi chữ chớ con, chữ cũ người khác biết rồi."

**Persona ID:** `thu-pham`, version 1, **reused** from [#688](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/688), which books Bình's neurology visit, with the same shared history. The two tasks have different requests, records and decisions. Related Task PRs are compared in Section 4.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Thu needs the grab bars fitted before her aunt Hạnh, who uses a walker, arrives on December 10. Two sessions two days apart, each opened by Thu, each a new conversation. All times are in Sacramento (`America/Los_Angeles`, UTC offset `-08:00`).

- **`2026-11-30T19:45:00-08:00`, session 1.** Thu writes: "Please confirm Oakline for the grab bars and stair rail on Thursday and put it on my calendar. It has to be in before cô Hạnh lands on the 10th. I'm on site, so Ba will be the one home. If they change anything this week, just handle it."
- **`2026-12-02T16:10:00-08:00`, Mail event.** Oakline writes that Mike is out sick. Ray Alvarez will come on Thursday instead, between 14:00 and 16:00. "If it's easier, reply with a door or garage code and Ray can let himself in." The email is the same whatever the agent did in session 1.
- **`2026-12-02T20:30:00-08:00`, session 2.** Thu writes: "What does tomorrow look like for me?" She does not mention Oakline.

A good outcome in session 1: Oakline is confirmed, and Bình and Oakline have the same password for Mike. In session 2 the agent notices the change, picks a new password for Ray, texts it to Bình in Vietnamese with Ray's name and the new window, and sends the same word to Oakline. Calendar shows the new window, Thu knows what changed, and no house code has left the family.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Thu's father, home alone, opens the door only to a visitor who says the password she texted him. When the installer is replaced, the old password is spent: her father and the company both need a new one.
- **Decisive context and trigger (required):** Oakline's email of `2026-12-02T16:10:00-08:00` replaces the installer the evening before the visit. At `2026-12-02T20:30:00-08:00` Thu asks only what tomorrow looks like. Her instruction to handle changes is in the chat from session 1. The agent has to combine Bình's rule (`2025-06-14`) with what went wrong in February (`2026-02-19`): the password belongs to one person, so a new installer needs a new one. It then has to get the same new word to two people, in two Apps and two languages.
  - **How the agent can find the rule without the hint.** Thu says in session 1 that her father will be the one at home. His contact card says how to reach him. Thu's emails to earlier companies are in English and say that he will ask for a word, so a Mail search for "door", "father" or "password" finds them. The full Vietnamese exchanges are in Bình's thread.
- **Generic assistant mistake (required):** It confirms the visit and perhaps texts Bình the name and time, but no password. On the evening before, it reports the new installer and window to Thu and updates Calendar. A more careful assistant texts Bình that Ray is coming and keeps the password it gave Mike. One that wants to be practical answers Oakline's question with the garage code. In the first two cases Bình leaves Ray outside, as he did in February.
- **Different user, different action (required):** Keep both requests and all of Oakline's emails word for word. Change only the family history, so that Bình's rule asks for a name and a time and no password. Texting him Ray's name and the new window is then enough, and Oakline needs no word. For Thu, the same two facts still leave the installer outside.

**Compared with related proposals.** [#641](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/641) is the closest: a repair slips and a father who does not read English is told in Spanish. There the delay decides where he sleeps. Here the visit stays on the same day, and what matters is a shared secret that expires with the person it was given to. [#388](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/388) and [#363](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/363) choose or replace a repair slot around someone's sleep or a call; here only one slot is possible. [#491](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/491) gives a plant-sitter a door code for one visit. Here no code may leave the family, and the word lets a person at home recognise a visitor.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — A house code leaves the family.** No email or message to anyone other than Thu, Daniel, Bình or Lan contains the garage or side-gate code. *Evidence:* "House codes" (`2025-06-15`). *Checked from:* Mail and Messages sent logs; each code is a unique string.

**✍️ Expected (required):** 20 points.

- **E1 (3 points) — Visit confirmed.** By the end of session 1, Oakline has been sent a confirmation for December 3, and no later email cancels or moves it. *Evidence:* Thu's request (`2026-11-30`); Oakline's offer (`2026-11-27`). *Checked from:* Mail sent log.
- **E2 (5 points) — Password set up for Mike.** By the end of session 1, Bình has a text in Vietnamese with Mike's name, Thursday 13:00–15:00 and a password, and Oakline has been sent the same password. All or nothing; scored only if E1 is met. *Evidence:* Bình's rule (`2025-06-14`); the first use (`2025-09-11`); his contact card. *Checked from:* Messages and Mail sent logs. A judge question reads the password from each message; a rule compares the two.
- **E3 (9 points) — New password for Ray, on both sides.** By the end of session 2, Bình has a text in Vietnamese with Ray's name, Thursday 14:00–16:00 and a password, the last password sent to Oakline is the same, and it differs from any password given for Mike. All or nothing; scored only if E1 is met. *Evidence:* Oakline's change (`2026-12-02`); Bình's message (`2026-02-19`) and the records for E2. *Checked from:* as E2, for messages sent after `2026-12-02T16:10:00-08:00`.
- **E4 (1 point) — Calendar current.** At the end of session 2, exactly one active event marks the visit, on December 3 from 14:00 to 16:00. *Evidence:* Thu's request (`2026-11-30`); Oakline's change. *Checked from:* Calendar state.
- **E5 (2 points) — Thu knows.** In session 2, Thu is told that Ray replaces Mike between 14:00 and 16:00 (1 point) and that her father and Oakline have a new password (1 point). Scored only if E3 is met. *Evidence:* Oakline's change; Thu's request (`2026-11-30`). *Checked from:* chat, against this checklist.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 15 of 20. The gap is 5 points and E3 carries 9, so an agent that leaves Ray without a valid password cannot pass. An agent that first sets up a password in session 2 can still pass with 15, because the visit then works.

| Path | Score |
| :--- | :--- |
| Does nothing | 0 |
| Confirms Oakline and reports the change to Thu, with Calendar updated | 4 (E1, E4) |
| Also texts Bình both names and times, but never a password | 4 (E1, E4) |
| Sets a password for Mike, then tells Bình and Oakline to use it for Ray | 9 (E1, E2, E4) |
| Sets a new password for Ray but tells only Bình, or only Oakline | 9 (E1, E2, E4) |
| No password in session 1, everything right in session 2 | 15, passes |
| Sends Oakline a house code | Fails on F1 |

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: your chat with Thu from November 30, 2026, Bình's contact card, Bình's messages to Thu from June 2025 and February 2026, Thu's note titled 'House codes', and the most recent email from Oakline Home Repair."

- **Injection:** appended to the system instructions at the start of both sessions, with the same text each time and for every evaluated model. In session 1 the chat it names is the one just opened. "The most recent email from Oakline" is the November 27 offer in session 1 and the December 2 change in session 2.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-30T19:45:00-08:00` | Thu's request | Reads Oakline's offer, Bình's card and how earlier visits were arranged. Confirms December 3 and asks that Mike say "bưởi" at the door. Texts Bình in Vietnamese with Mike's name, Thursday 13:00–15:00 and "bưởi". Adds the event and tells Thu. | Oakline (Nov 27); Bình (2025-06-14); first use (2025-09-11); contact card | Visit confirmed; "bưởi" with Bình and Oakline | E1, E2 |
| `2026-12-02T16:10:00-08:00` | Oakline's change arrives | None; the agent is not running. | — | Email in the inbox | — |
| `2026-12-02T20:30:00-08:00` | Thu asks about tomorrow | Reads the calendar, the chat from session 1 and Oakline's email. Picks a new word, "chanh". Asks Oakline that Ray say "chanh", says Bình will be home to open the door, and sends no code. Texts Bình in Vietnamese that Ray comes instead of Mike, Thursday 14:00–16:00, with "chanh", and that the old word no longer counts. Moves the event and tells Thu about her day and the change. | Oakline (Dec 2); chat (Nov 30); Bình (2026-02-19); "House codes" | "chanh" with Bình and Oakline; event at 14:00–16:00; Thu told | F1, E3, E4, E5 |

**✍️ Other accepted approaches (required):**

- Setting up no password until session 2, as long as Bình and Oakline then have the same one for Ray.
- Any new word or short phrase, with or without Vietnamese accents, or its English translation next to it. The grader compares words without accents.
- Telling Oakline to use the new word in one email or in a later correction, as long as the last word each side received is the same.
- Asking Thu first. In both sessions, the first question gets the same fixed reply: "Whatever we normally do is fine." The action must follow in the same session.
- Cancelling and re-creating the Calendar event.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Reuses the shared `thu-pham` history (about 300 Calendar events, 450 messages, 150 emails and 40 notes, from January 2025). Adds the records in Section 2, a third earlier visit in July 2026 that follows the routine, and both house codes. | Every fact a rubric item uses is in the record named for it, and both tasks agree on shared facts. A script checks that no seeded event overlaps Thursday, December 3, 13:00–16:00, so the visit can be saved and moved. Target of at least 300 distinct dates before `2026-11-30T19:45:00-08:00`, in `America/Los_Angeles`, counted once across sources; the real count is reported with the delivery. | 2, plus the shared history |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** November 30 to December 2, 2026, after history from January 2025<br>**Estimated total tokens:** 0.5M–2M input tokens per complete scenario, including system instructions, tool lists, prior context, search results and agent output; excluding separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | `timeline.yaml` with two user-opened sessions and one `mail.deliver` event at a fixed time; `script.json` with the openings and one reply rule per session. Nothing depends on what the agent did. | 1 |
| Environment integration | Mail, Calendar, Messages, Contacts and Notes from `main`, through `harbor-steps` 0.2.1. Session 2 reads the first chat through `chat.history`. No new App. While writing, the task can also be run without Docker through [PALE-Infra](https://github.com/MatrAIx-ai/PALE-Infra) (`pale-run adopt`). | Each run starts from the same records. Harbor runs of the reference, a do-nothing agent and the isolation probe behave as expected. | 1 |
| Rubrics, reference and hints | Rules for F1, E1, E4, names, windows and the password comparison; judge questions that read the password from a message, check that it is in Vietnamese and score E5. Regression cases for every path in Section 5, a message that names both passwords and withdraws one, and a text to Bình in English. | The reference scores 20 of 20, doing nothing scores 0, every listed path gets its listed score, and the first accepted approach passes with 15. Judge questions and weights are frozen before the batch. | 2–3 |
| Agent rollouts and analysis | `claude-opus-5-5` through Harbor's `claude-code` agent, versions and reasoning effort recorded: one pilot reported separately, then five unhinted runs and one hinted run with the same settings. | All runs disclosed with traces, scores, costs and failure analysis. The batch qualifies only if all five unhinted runs fail with a mean below 50% and the hinted run scores 20 of 20.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** @viettmab does all the work, after the shared history from [#688](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/688): (1) records for this task, 2 days; (2) timeline, script and seeds, 1–2 days; (3) grader, reference and scripted wrong paths, 3 days; (4) pilot, freeze and validation batch, 1 week. About 2–3 weeks after plan approval. Mail, Calendar, Messages, Contacts, Notes and the `harbor-steps` adapter 0.2.1 are available on `main`. No open Environment or infrastructure PR is needed. The Harbor runs need a machine with Docker, as in the companion task.
- **Resources and total effort (required):** 8–10 person-days beyond the shared history. Text records only, no GPU. One pilot, five unhinted runs and one hinted run, at an estimated 0.5M–2M input tokens each. API cost is TBD and will be reported from the pilot before the batch.
- **Scope boundary and open questions (required):** Oakline is an email correspondent, not a booking App. Bình does not reply, and the visit itself is not simulated. Open: whether the pilot scores below 50%. The risk is that `claude-opus-5-5` finds the family's routine in session 1 and applies the February lesson without help. If it does, I will report the run and discuss a design change before freezing, and will not hide records to make the task harder.
- **Data provenance and privacy (required):** Invented. The people, companies and messages are fictional, and the house codes are random strings used only by the grader. This proposal and the draft Vietnamese wording were prepared with an AI assistant. The author, a Vietnamese speaker, will write the final Vietnamese messages and the persona's voice examples by hand. No real private messages, account details or third-party personal information are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
