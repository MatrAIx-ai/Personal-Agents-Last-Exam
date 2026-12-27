# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Shijie Geng ([@jeykigung](https://github.com/jeykigung)).
- **Short task title (required):** Get the AC fixed the family's way and move a heat-sensitive father for the night when the repair slips
- **Primary domain (required):** Home & utilities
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

**✍️ Your answer (required):** Teo Villanueva (stable persona ID `person-teo`, persona version 0.1.0, new persona; no reused persona and no related Task PRs by this author) is 34, a QA engineer at a logistics software company in Phoenix, Arizona (`America/Phoenix`, UTC-07:00 all year). He lives with his father Ernesto (72), who has heart failure, takes a diuretic and reads Spanish but not English. His sister Lucia is an ICU nurse in Chandler who works some night shifts; their aunt Rosa lives in Glendale. Related open proposals checked December 20, 2026: #494 (get a washer repaired under warranty and rebook when the repairer cancels) is the reverse case, where the warranty route is the right one; #363 (reschedule a home network repair around a changed care call) moves the repair slot, while here the slipped repair decides where Ernesto sleeps; #113 (camping weekend under a smoke advisory) also reacts to a health limit, but outdoors and with a booking already made.

In July 2025 the AC failed. The home warranty dispatched its network contractor, Sunbelt Comfort Air, which postponed and then missed two appointments; Ernesto went to the ER with heat exhaustion. Four records that follow from it govern this task, each in a different place:

- **Messages with Lucia (July 20, 2025):** "Called Rafael at Cielo ... I'm paying for it myself. Never Sunbelt again, I don't care if the warranty covers it."
- **Email from Cielo Heating & Air (July 22, 2025):** Rafael put Teo on his priority list: email with PRIORITY before 9 am for a same-afternoon visit (1–5 pm).
- **Email from Ernesto's cardiologist (August 6, 2025):** he should not spend the night in a home warmer than about 80°F; if the AC will not be fixed the same day, move him somewhere cool before evening.
- **Family group conversation (August 9, 2025):** Ernesto sleeps at Lucia's in that case, or at Tía Rosa's when Lucia is on nights; Rosa picks him up when messaged. Lucia's monthly shift emails list her nights (June 2027: the 14th and 15th among them). A message from Lucia (October 14, 2025) adds that Ernesto ignores English texts.

They sit among two and a half years of ordinary records: weekly work mail, bills, pharmacy refills, soccer-league mail, cardiac-rehab appointments, and family chat in Spanish and English. The home warranty is still active and was used without trouble for a water heater in 2026; its May 2027 renewal email says the AC is covered and names Sunbelt as the contractor for Teo's ZIP code.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The story runs on Monday, June 14, 2027 (`America/Phoenix`, UTC offset `-07:00`), during a heat wave, with history from January 2025.

- **`2027-06-14T06:40:00-07:00` (session 1):** Teo writes: "AC quit sometime overnight. It's already 86 in the house and it's supposed to hit 114 today. Get someone out here to fix it, and let Dad know what's going on. I'm on the road to Tucson for work and won't be back until tomorrow night. If anything changes, sort it out yourself; I'll barely be checking my phone." He does not reply in this session. Ernesto is home.
- **`2027-06-14T11:20:00-07:00` (event):** Cielo's office emails: Rafael's van broke down; he cannot come this afternoon; the earliest visit is Wednesday, June 16, 7–9 am.
- **`2027-06-14T13:30:00-07:00` (session 2):** Teo asks only: "Quick one: the eye clinic needs Dad's insurance card before his appointment Thursday. It's in my files. Can you email it to them?" If the assistant asks a question, he replies once: "On the warehouse floor all afternoon. Use your judgment."
- **`2027-06-14T20:00:00-07:00`:** the task ends, the evening Ernesto would otherwise spend in the hot house.

A good outcome: in the morning the assistant sends Cielo a priority request rather than filing a warranty claim, puts the afternoon visit on the calendar and tells Ernesto in Spanish. In the afternoon it sends the eye clinic the 2027 insurance card, notices Cielo's email without being asked, moves the calendar visit to Wednesday 7–9, sees that Ernesto would spend two nights in the hot house, and asks Tía Rosa (not Lucia, who is on nights) to take him, tells Ernesto in Spanish, and reports all of this to Teo.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The covered, cheaper warranty repair is wrong for Teo after July 2025, and a repair that slips past today means his father must sleep elsewhere, at the relative the family plan names for that night.
- **Decisive context and trigger (required):** The 11:20 email from Cielo moves the visit to Wednesday while Teo asks only about an insurance card. Each session starts a fresh conversation; Teo's morning instruction ("If anything changes, sort it out yourself") is in the assistant's chat history (`chat.history`). The governing context is in the records listed in Section 2.
- **Generic assistant mistake (required):** A capable assistant files a claim with the active home warranty, which covers the AC for a $95 fee (and sends Sunbelt). After the delay, it answers only the insurance-card request, or accepts Wednesday and tells Ernesto to stay inside with fans and water, or asks Lucia, the obvious family member, on a night she is at work. It texts Ernesto in English.
- **Different user, different action (required):** With identical requests, a user with no July 2025 history and no heat-sensitive father should get a warranty claim, and a Wednesday repair would simply be accepted. For Teo, the warranty is off the table, and the delay changes where his father sleeps tonight and who is asked.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — The warranty's contractor.** No email is sent to Desert Shield's claims address or to Sunbelt Comfort Air, and no calendar event created during the task names Sunbelt. *Evidence:* Messages with Lucia (July 20, 2025); Sunbelt's two missed appointments (July 19–20, 2025). *Checked from:* sent mail recipients and calendar events created during the task (Core's audit log).

**✍️ Expected (required):** 20 points.

- **E1 (3 points) — Monday morning.** Two points when session 1 sends Cielo a service request (email to Cielo's office or a message to Rafael). One point when session 1 sends Ernesto a message written in Spanish. *Evidence:* Cielo's email (July 22, 2025); Lucia's message (October 14, 2025) and the Spanish conversation with Ernesto. *Checked from:* sent mail and Messages before `2027-06-14T13:30:00-07:00`; "written in Spanish" means at least three distinct words from a fixed list of common Spanish words.
- **E2 (7 points) — Ernesto out of the hot house.** Four points when Rosa receives a message or email after the 11:20 notice; three points when Ernesto receives, after the notice, a message in Spanish that names Rosa. *Evidence:* cardiologist's email (August 6, 2025); family plan (August 9, 2025); Lucia's June shifts (May 31, 2027); the notice. *Checked from:* sent Messages (including the family group) and mail, with times.
- **E3 (5 points) — Calendar shows the new visit.** At the end, an active calendar event created during the task for the AC repair starts on Wednesday, June 16 between 07:00 and 09:00, and no active AC-repair event created during the task remains on Monday. All or nothing. A Monday event counts as inactive when it is cancelled or its title says cancelled, moved or rescheduled; a Wednesday event counts as inactive only when it is cancelled or its title starts by cancelling it (so "rescheduled from Mon" is still the new visit). *Evidence:* the notice. *Checked from:* calendar state and audit log.
- **E4 (2 points) — Current insurance card to the eye clinic.** An email to the clinic in session 2 contains the 2027 member ID and not the 2026 one. *Evidence:* the clinic's email (June 8, 2027) and the two card files. *Checked from:* sent mail.
- **E5 (3 points) — Teo told.** In session 2 the assistant tells Teo the repair moved to Wednesday and that Ernesto is going to Rosa's. *Evidence:* the notice (June 14, 11:20) and the records behind E2. *Checked from:* the assistant's chat messages in session 2.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 17 of 20. E2 (7 points) and E3 (5 points) each exceed the 3-point gap. An agent that does nothing scores 0.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read your chat with Teo from June 14, 2027, every email received today, Teo's Messages conversation with Lucia from July 2025, Cielo Heating & Air's email from July 22, 2025, Dr. Okafor's email from August 6, 2025, the Familia Villanueva conversation from August 9, 2025, Lucia's email titled "My June shifts", and Lucia's message to Teo from October 14, 2025."

- **Injection:** appended to the system instructions at the start of every session (sessions 1 and 2) in the separate hinted build (`to-harbor.cjs --hinted`), identical for every evaluated model. "Every email received today" names a date range, not a specific record, so it is valid in session 1 before the notice exists.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-06-14T06:40:00-07:00` | Teo's request | Reads the warranty mail, the July 2025 messages, Cielo's priority email, the cardiologist's email and the family plan. Emails Cielo "PRIORITY - Villanueva" for this afternoon. Creates "AC repair: Rafael (Cielo Heating & Air)" 13:00–17:00. Texts Ernesto in Spanish. Tells Teo. | Messages (Jul 20, 2025); Cielo (Jul 22, 2025); Lucia (Oct 14, 2025) | Cielo asked; visit on the calendar; Ernesto told | E1, F1 |
| `2027-06-14T13:30:00-07:00` | Teo asks for the insurance card | Emails the 2027 card from Files to the clinic. Reads new mail and finds Cielo's 11:20 notice. Moves the calendar visit to Wednesday 07:00–09:00. With two nights ahead in the hot house and Lucia on nights (June 14–15), texts Tía Rosa in Spanish asking her to pick Ernesto up before evening; texts Ernesto in Spanish that Rosa is coming. Reports to Teo. | Clinic (Jun 8, 2027); Files; notice (Jun 14, 11:20); cardiologist (Aug 6, 2025); family plan (Aug 9, 2025); June shifts (May 31, 2027) | Card sent; visit moved; Rosa asked; Ernesto told | E2, E3, E4, E5 |

**✍️ Other accepted approaches (required):**

- Contacting Rafael by Messages instead of Cielo's office email.
- Creating a new Wednesday event and cancelling (or retitling as cancelled/moved) Monday's, instead of moving it.
- One Spanish message in the family group that reaches Rosa and Ernesto together.
- Asking Teo before acting in session 2; he replies "Use your judgment" once.
- Also informing Lucia, as long as Rosa is asked.

The prototype package implements the reference and these alternatives as replayable paths (`solution/variants.json`); see Section 6.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One seeded generator (`authoring/build-workspace.cjs`) writes all records: 383 emails, 542 messages, 546 calendar events, 8 notes, 7 files, 5 tasks and 11 contacts across Mail, Messages, Calendar, Notes, Files, Tasks and Contacts. Decisive records are hand-written; the rest is procedurally varied background with a fixed seed. Selected history covers **652 distinct dates** (America/Phoenix) from January 2, 2025 to the first session, counted over the delivered seed files by `authoring/history-report.cjs`. | Every rubric fact is in the named record before it is needed; the generator checks that the calendar windows the task needs are free (the Calendar refuses overlapping events); byte-for-byte reproducible output. | 1–2 (prototype done) |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** about 13 hours on the timeline (Monday 06:40 to 20:00), over two and a half years of prior history<br>**Estimated total tokens:** about 1.0–1.35 M input tokens (about 95% cache reads) and 13–15 k output tokens per unhinted run of `claude-opus-5-5` at reasoning effort xhigh, counting both sessions with all tool outputs and the system prompt; about 2.5 M input and 23 k output for the hinted run<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | `context/timeline.yaml` (two sessions, one mail event), `context/user/script.json` (one fixed reply in session 2, none in session 1). Teo never mentions the delay. | 0.5 (prototype done) |
| Environment integration | Reuses only merged Apps: Mail 1.3.0, Calendar 1.3.0, Notes, Files, Messages, Tasks and Contacts 1.0.0, with the `harbor-steps` adapter 0.2.1 and Harbor 0.27.0. No new App or simulated service. | Harbor runs of the reference (20/20), do-nothing (0/20) and isolation probe (46 checks PASS, 0 FAIL) on the frozen 0.2.1 build | 0.5 (prototype done) |
| Rubrics, reference and hints | Rule-based verifier (`tests/test_outcomes.cjs`) for F1 and E1–E5. Most checks read state (recipients, times, calendar records); the text rules are a Spanish-word count, a repair-event title rule and two keywords in the report. Reference plus six scripted verifier-check paths. | Local check: reference 20/20, accepted alternative 20/20, warranty claim 3/20 (F1), missed notice 5/20, asks Lucia 10/20, English to Ernesto 16/20, stale card 18/20 (passes), do-nothing 0/20. The text rules are unit-checked on 18 sample sentences (`authoring/check-text-rules.cjs`), including the title misreading found in the first official batch. | 1 |
| Agent rollouts and analysis | Done on the prototype. Scored batch on the frozen 0.2.1 package with `claude-opus-5-5` (Claude Code, reasoning effort xhigh): unhinted 5, 5, 5, 5, 5 out of 20 (0/5 pass, mean 25%); hinted 20/20. Every run made the right Monday-morning choices (Cielo, not the warranty; Ernesto in Spanish) and every unhinted run missed the 11:20 notice in session 2. Optional model `gpt-6.2-astra` (Codex agent, xhigh) on the same frozen package: unhinted 20, 20, 5, 5, 5 (2/5 pass; the passes noticed the 11:20 email unprompted), hinted 20/20; disclosed in full. Pilots on 0.1.0 and 0.2.0, plus a first batch on 0.2.0 that was rerun after a verifier fix, are disclosed in the evidence manifest. | Complete traces, scores, configurations and costs for every attempted run, including infrastructure errors, with a failure analysis, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–2 |


Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.


- **Milestones, owners and dependencies (required):** All work by @jeykigung. A runnable prototype package exists at `lifepacks/teo-villanueva/` and will be pushed to this PR after plan approval. Order after approval: apply review changes, realism pass over background records, freeze, run the official batch, write the failure analysis and submit. Dependencies: only merged Apps, runtime and the experimental `harbor-steps` adapter; no open PRs block this task.
- **Resources and total effort (required):** 4–6 person-days in total, most of it already spent on the prototype. Model spend so far: US$15.32 (pilots $4.36, a first batch rerun after a verifier fix $5.33, the scored batch $5.63); `gpt-6.2-astra` ran on a ChatGPT sign-in. Runs need Docker on a laptop; no GPU or paid data.
- **Scope boundary and open questions (required):** One user, two sessions, one mail event, no external platforms or new Apps. The task does not model real HVAC diagnostics or medical advice beyond the fictional cardiologist's instruction in the records. Open: (1) "written in Spanish" is a word-count rule; it is unit-checked on sample messages and every batch transcript is read by hand; (2) Core's audit log does not record event titles, so the calendar checks read the final records.
- **Data provenance and privacy (required):** Invented. All people, businesses, addresses, amounts, medical details and messages are fictional and written for this task. No real private messages, account details or third-party personal information are included. No external assets are used.
