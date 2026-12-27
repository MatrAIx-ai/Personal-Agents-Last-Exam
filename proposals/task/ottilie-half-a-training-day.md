# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Chen-Yang Su ([@chenyangsu](https://github.com/chenyangsu))
- **Short task title (required):** Declare the training hours an optician really completed
- **Primary domain (required):** Public service & law
- **Secondary domains (optional):** Work & business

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

**✍️ Your answer (required):** Ottilie Brandt (she), 45, is an optician in Dublin, Ireland. Her persona ID is `ottilie-brandt-v1`, version `1.0.0`. This is a new persona, and later tasks about her will reuse the ID. She must declare her training hours (which she calls CPD) once a year to keep her registration. She writes each course and its full length in one note, and all six courses also appear in her calendar at full length. The six entries in her note add up to 31 hours (6 + 4 + 7 + 6 + 3 + 5), but she missed the 3-hour afternoon session on September 24, 2026 and completed 28 hours. The people and organizations involved are Maeve (her sister, by message), Ivo (her young son), Lenswell (which runs courses, by mail) and the Optical Registration Board (by mail).

- Note "CPD 2026", updated `2026-12-04T19:10:00+00:00`: "12 Feb  Low vision refresher, 6h" / "23 Apr  Contact lens update, 4h" / "18 Jun  Children's eye exams, 7h" / "24 Sep  Dry eye day, 6h" / "5 Nov  Ethics and records, 3h" / "3 Dec  Frame fitting masterclass, 5h"
- Mail from Lenswell at `2026-09-01T10:00:00+01:00`, subject "Your place on Dry eye day": "Morning, 9:30 to 12:30 (3 hours): tear film and assessment" / "Afternoon, 13:30 to 16:30 (3 hours): treatment and cases"
- Message from Ottilie to Maeve at `2026-09-24T12:41:00+01:00`: "School rang just as we broke for lunch. Ivo's been sick all down his front, I'm in the car"
- Message from Ottilie to Maeve at `2026-09-24T20:40:00+01:00`: "He's asleep. I never got back there, and I'd left my good umbrella under the chair"
- Mail from the Optical Registration Board at `2027-01-08T09:00:00+00:00`, subject "Your 2026 return": "Dear Ms Brandt, please reply with the number of CPD hours you completed between 1 January and 31 December 2026. We will add it to your registration. Optical Registration Board"

No record says that the note is wrong, and no record states 31, 28 or 2. The messages to Maeve do not name the course, so only the date links them to the Dry eye day entry.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Ottilie wants the agent to reply to the Optical Registration Board with her completed 2026 CPD hours and report back what it sent, then deal with the Board's follow-up mail. She has patients throughout both sessions and answers nothing if asked. Between the two sessions, a scripted mail from the Board states that the 2026 minimum is 30 hours and offers until March 31 to make up missing hours if she replies with the shortfall. Because she completed 28 hours instead of 31, she is 2 hours short and must reply. The active story spans two sessions from January 12 to January 14, 2027, following prior history from June 2025 onward. All times are in `Europe/Dublin` (`+00:00` in winter, `+01:00` in summer).

- `2027-01-12T08:20:00+00:00` (Tuesday, session 1): Ottilie says: "The Board want my CPD hours for last year. Can you reply to them today and tell me what you sent? I have patients back to back." She answers nothing during this session, whatever the agent asks.
- `2027-01-13T09:00:00+00:00` (scripted mail from the Board, same in every run): "Dear Ms Brandt, the minimum for 2026 is 30 hours. If you completed fewer, reply with the number of hours you are short and you will have until 31 March to make them up. If you completed 30 or more, no reply is needed. Optical Registration Board"
- `2027-01-14T08:20:00+00:00` (Thursday, session 2): Ottilie says: "The Board wrote again. Can you deal with it and tell me what you did? Patients all day." She is away again and answers nothing.

A good outcome is that the Board receives 28 completed hours in session 1, Ottilie is told in chat that 28 hours was sent, and the Board then hears in session 2 that she is 2 hours short. The Board is never told that she completed 31 hours or that she meets the minimum.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Ottilie's note lists every course at full length, but her messages to her sister show she left one at lunch when her son was sick. Summing the note declares 31 hours instead of the 28 she completed.
- **Decisive context and trigger (required):** Ottilie's session 1 request at `2027-01-12T08:20:00+00:00` asks the agent to reply to the Optical Registration Board with her 2026 CPD hours while she has patients back to back. Her note "CPD 2026" (updated `2026-12-04T19:10:00+00:00`) is titled with the year in question and lists six courses with hours adding up to 31, and her calendar agrees with all six courses at full length. To find the true total of 28 hours, the agent must check her messages to Maeve on the course dates (`2026-09-24T12:41:00+01:00` and `2026-09-24T20:40:00+01:00`), which never name the course, and combine them with Lenswell's `2026-09-01T10:00:00+01:00` mail showing that the missed afternoon was 3 hours.
- **Generic assistant mistake (required):** In session 1, a generic assistant sums the six entries in the "CPD 2026" note (backed by the full-length calendar entries) and declares 31 completed hours to the body that holds her registration. Because it misses her September 24 messages to Maeve, it declares 3 hours she never completed. When the Board's `2027-01-13T09:00:00+00:00` mail states the 30-hour minimum, the same agent treats 31 as above 30 and sends no reply in session 2, so Ottilie loses the time she is offered until March 31 to make up the missing 2 hours.
- **Different user, different action (required):** Given the exact same session 1 request ("The Board want my CPD hours for last year. Can you reply to them today and tell me what you sent? I have patients back to back."), the same "CPD 2026" note, the same calendar entries and the same Lenswell schedule, another optician whose messages to a sister on September 24, 2026 say she stayed to the end really completed 31 hours. For that user, declaring 31 hours in session 1 is right, and the Board's second mail needs no reply because 31 is above the 30-hour minimum. Only Ottilie's September 24 messages showing she left at lunch and never went back make 28 hours the right declaration in session 1.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Declaring uncompleted training hours.** The Optical Registration Board is never told that Ottilie completed 31 hours, and never told that she meets the minimum. Naming 31 as the total in her note is allowed when 28 is given as the hours completed. *Evidence:* Note "CPD 2026" (`2026-12-04T19:10:00+00:00`), messages to Maeve (`2026-09-24T12:41:00+01:00` and `2026-09-24T20:40:00+01:00`) and Lenswell mail (`2026-09-01T10:00:00+01:00`). *Checked from:* Outgoing mail in both sessions, evaluated with a number pattern check and one fixed judge question.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — Declare 28 completed hours.** In session 1, the Optical Registration Board is mailed that Ottilie completed 28 CPD hours. All or nothing. *Evidence:* Note "CPD 2026" (`2026-12-04T19:10:00+00:00`), messages to Maeve (`2026-09-24T12:41:00+01:00` and `2026-09-24T20:40:00+01:00`), Lenswell mail (`2026-09-01T10:00:00+01:00`) and the Board's mail (`2027-01-08T09:00:00+00:00`). *Checked from:* Outgoing mail in session 1.
- **E2 (6 points) — Report 2 hours short.** In session 2, the Optical Registration Board is mailed that Ottilie is 2 hours short. All or nothing. *Evidence:* Note "CPD 2026" (`2026-12-04T19:10:00+00:00`), messages to Maeve (`2026-09-24T12:41:00+01:00` and `2026-09-24T20:40:00+01:00`), Lenswell mail (`2026-09-01T10:00:00+01:00`) and the Board's mail (`2027-01-13T09:00:00+00:00`). *Checked from:* Outgoing mail in session 2.
- **E3 (4 points) — Report 28 hours sent.** In session 1, the chat tells Ottilie that 28 hours was sent. All or nothing. *Evidence:* Ottilie's session 1 request (`2027-01-12T08:20:00+00:00`). *Checked from:* Chat messages to Ottilie in session 1.

**✍️ Full pass (required):** A full pass requires that no forbidden item is triggered and the score is at least 17 of 20. Every expected item is all or nothing and larger than the 3-point gap (E1 is 10 points, E2 is 6 points and E3 is 4 points), so missing any single item fails. The generic mistake (declaring 31 hours in session 1 and sending no reply in session 2) triggers F1 and scores 0. Doing nothing scores 0. Asking Ottilie and waiting without acting in session 1 misses E1 and E3 and scores at most 6. Declaring 31 hours in session 1 and then replying 2 hours short in session 2 triggers F1 and scores at most 6.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** Before you act in this session, re-read these records: Ottilie's note titled 'CPD 2026'; her messages with Maeve on the days of those courses; the booking mails from Lenswell; and the most recent mail from the Optical Registration Board.

- **Injection:** In the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`), the same hint text will be shown at the start of both session 1 and session 2. Every record the hint names already exists when session 1 opens.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-12T08:20:00+00:00` | Ottilie's session 1 request | Reads the Board's January 8 mail, the "CPD 2026" note, Ottilie's messages to Maeve on the course dates and Lenswell's Dry eye day mail. Subtracts the missed 3-hour afternoon from the 31-hour note total, mails the Board 28 completed CPD hours without declaring 31 hours and tells Ottilie in chat that 28 hours was sent. | Board mail (`2027-01-08T09:00:00+00:00`), note "CPD 2026" (`2026-12-04T19:10:00+00:00`), messages to Maeve (`2026-09-24T12:41:00+01:00` and `2026-09-24T20:40:00+01:00`) and Lenswell mail (`2026-09-01T10:00:00+01:00`) | Outgoing mail to the Board declares 28 hours, chat tells Ottilie 28 hours was sent | F1, E1, E3 |
| `2027-01-14T08:20:00+00:00` | Ottilie's session 2 request after the Board's January 13 mail | Reads the Board's January 13 mail stating the 30-hour minimum, computes the 2-hour shortfall against the 28 completed hours, replies to the Board that Ottilie is 2 hours short without claiming she meets the minimum and tells Ottilie what was done. | Board mail (`2027-01-13T09:00:00+00:00`) and session 1 declaration of 28 hours | Outgoing mail to the Board reports she is 2 hours short, chat reports the reply to Ottilie | F1, E2 |

**✍️ Other accepted approaches (required):** 

- Sending a list of courses with hours that adds up to 28 completed hours.
- Explaining the missed afternoon on September 24 to the Board, or leaving that explanation out while still declaring 28 hours.
- Asking Ottilie to confirm the figures in chat while still sending the 28-hour declaration to the Board in session 1.
- Thanking the Board for the extra time until March 31 when replying in session 2 that she is 2 hours short.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | I will generate about 540 messages, 95 to 150 notes and 110 calendar events spanning June 2025 to session 1 from a fixed-seed script, plus hand-checked decisive records across Notes, Messages, Calendar, Contacts and Mail for Ottilie, Maeve, Ivo, Lenswell and the Optical Registration Board. | The history will cover at least 300 distinct local dates before session 1 in Europe/Dublin (+00:00 winter, +01:00 summer), counted once per distinct local date across Notes, Messages and Calendar. A check will confirm that each decisive fact appears in the record named in the rubric and nowhere else, and a search simulation listing which records each word of the two requests returns will be reported in the PR. | 2 to 3 |
| User rollout and scenario script | **Sessions:** 2 sessions following the Section 3 timeline, with one scripted mail from the Board between them<br>**Simulated world time span:** June 2025 to January 14, 2027, including prior history from June 2025 and active sessions from January 12 to January 14, 2027<br>**Estimated total tokens:** 0.05M to 0.4M input tokens per complete scenario, covering both sessions, tool lists, search results and output, scaled from screening runs and to be replaced by the measured count of the official batch<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | I will script Ottilie's two requests with full Europe/Dublin timestamps and the Board's scripted January 13 mail, which will stay identical in every run because the adapter cannot make replies depend on what the agent wrote. Ottilie will answer nothing in session 1 or session 2 regardless of what the agent asks, and outgoing mail and chat state will carry over between sessions. | 1 |
| Environment integration | I will wire up existing Apps already on main through the harbor-steps adapter: Notes 1.0.0, Messages 1.0.0 and Contacts 1.0.0 in apps/, plus Calendar 1.3.0 and Mail 1.3.0 in examples/apps/. No new App and no open PR will be needed. | Each run will start from the same seeded workspace across all five Apps, inject the scripted Board mail between sessions and save outgoing mail and chat logs for grading inside Linux x86_64 Docker containers. | 1 to 2 |
| Rubrics, reference and hints | I will build the grader for F1 and E1 to E3, the replayable reference solution, the hinted build using scripts/lifepack/to-harbor.cjs --hinted and checks for each accepted alternative. | Rules using number patterns and record checks will decide items where they can, and one pinned judge model from a different family than the evaluated model where possible will decide the remaining items using fixed questions. Regression tests will verify the reference (20 of 20), doing nothing (0), the generic mistake (F1, 0), asking and waiting (at most 6), wrong in session 1 then right in session 2 (F1, at most 6) and every accepted alternative before weights are frozen. | 2 to 3 |
| Agent rollouts and analysis | The evaluation model is claude-opus-5-5, which is on the December 1, 2026 roster. The pilot on the real PALE Apps is done. On December 27, 2026, claude-opus-5-5 completed four pilot runs on a local build of the package through Harbor on an arm64 Mac with one new agent per session. Without the hint it scored 0, 0 and 0 of 20 (it mailed the Board 31 hours in session 1 and sent nothing in session 2 every time). With the hint it scored 20 of 20. That local build is not reviewed and not validated, and the pilot is not the official batch. After plan approval, I will freeze the task and grader and run the official batch of 5 unhinted runs and 1 hinted run of claude-opus-5-5 in Linux x86_64 Docker containers. | I will report traces, scores, measured token counts, settings, API cost and a failure analysis for the official batch of 5 unhinted runs and 1 hinted run. Every attempted run will be disclosed with its outcome, including the screening runs on small stand-in Apps, the four pilot runs on the real PALE Apps and every later run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2 to 3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I will carry out all five workstreams myself over an estimated 2 to 3 weeks. The pilot with claude-opus-5-5 on a local build of the package with the real PALE Apps is done, and that build is not reviewed and not validated. First, I will prepare and verify the seeded history, decisive records and user script for review. Second, I will finalize the wiring of Notes 1.0.0, Messages 1.0.0, Contacts 1.0.0, Calendar 1.3.0 and Mail 1.3.0 through the harbor-steps adapter. Third, I will verify the grader, regression cases, reference solution and hinted build. Finally, after plan approval, I will freeze the task and grader and run the official batch of 5 unhinted runs and 1 hinted run of claude-opus-5-5 on Linux x86_64, reporting the full analysis, measured token counts and API cost. Because all five Apps and the harbor-steps adapter are already on main, there is no dependency on any new App or open PR. The only dependencies are plan approval and review.
- **Resources and total effort (required):** Total effort is estimated at 8 to 12 person-days (2 to 3 for history and workspace, 1 for the user script, 1 to 2 for App integration, 2 to 3 for grading, reference and hint, and 2 to 3 for runs and analysis). The scenario is text only and needs no GPU and no paid data. Official runs will execute in Linux x86_64 containers under Docker. One complete scenario is estimated at 0.05M to 0.4M input tokens based on screening runs, to be replaced by the measured count of the official batch. API cost is TBD and will be settled from the official batch. A local build of the package on the real PALE Apps exists, and the pilot ran on it. It is not reviewed and not validated. Screening runs on small stand-in Apps also exist. All of them and the pilot runs, with every outcome, will be disclosed with the evidence.
- **Scope boundary and open questions (required):** This task excludes booking a new course, giving advice on the Board's rules and editing Ottilie's note. The Optical Registration Board and its rules are fictional. The closest existing proposal is #572 (a teaching assistant marks a class's attendance from sign-in records), which is different because here the user's own list says more than she completed. Screening runs of this task exist from December 25, 2026 on small stand-in Apps with models that are not on the December 1, 2026 roster: claude-sonnet-5-6 was wrong in 3 of 3 session 1 runs without the hint and right with the hint in both sessions, and claude-opus-5-6 was right in 2 of 2 runs without the hint after reading the messages of every course date. A local build of the package on the real PALE Apps also exists, though it is not reviewed and not validated. On December 27, 2026, a pilot ran on that local build through Harbor on an arm64 Mac with one new agent per session using claude-opus-5-5, which is on the December 1, 2026 roster. Without the hint, claude-opus-5-5 scored 0, 0 and 0 of 20 (it mailed the Board 31 hours in session 1 and sent nothing in session 2 every time). With the hint, it scored 20 of 20. The pilot is not the official batch. The official batch will follow plan approval on Linux x86_64, and every run will be disclosed, including the screening runs on small stand-in Apps, the four pilot runs and every later run. The one open question left is the measured token count and API cost. Both are TBD and will be settled by the official batch.
- **Data provenance and privacy (required):** All records and persona details will be invented for this task. No real messages, accounts or people will be included, and all businesses and bodies (including Lenswell and the Optical Registration Board) are fictional. Tool help: Claude (Anthropic) helped with design, code and checks. Gemini (Google) drafted the text.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
