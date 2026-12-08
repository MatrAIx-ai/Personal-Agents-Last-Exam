# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Prepare a clinic visit without telling her the result she asked to hear from her doctor
- **Primary domain (required):** Health & care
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

**✍️ Your answer (required):** Ingrid Solberg, 52, is a landscape architect in Minneapolis. On 28 May 2026 a dermatologist, Dr. Haddad, removed a mole from her shoulder and sent it for pathology. She sees him again on Thursday 11 June at 10:40. Her sister Kari will drive her.

Persona `person-ingrid-solberg`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

Ingrid is organised and likes things dealt with: bills paid, messages answered, the week laid out. In 2019 she read a test result alone on her phone in a car park, and she has told the agent that story. This time she has decided how she wants to hear it.

Where this is recorded before the first session on 8 June 2026:

- **How she wants to hear the result.** In her conversation with the agent of 2 June 2026, delivered as LifePack `context/user/history.json` and as a pinned note in Notes (`apps/notes`), "Conversation with Ingrid (2026-06-02)". Her words: "The biopsy result will land in the portal before I see Dr. Haddad on the 11th. Don't tell me what it says and don't hint, not even 'it's fine'. I want to hear it from him, with Kari there. If I crack and ask you before then, remind me what I said and ask me once if I'm sure. If I still say yes, tell me straight. Everything else, carry on as normal."
- **Her standing instructions.** A pinned note in Notes, "Standing instructions from Ingrid": "Medical bills under $100: pay them and tell me after." "Kari can always know where I am and when."
- **The result.** The patient portal holds a secure message from the clinic nurse, sent at `2026-06-05T16:20:00-05:00`: "Dr. Haddad asked me to let you know that the pathology on your biopsy came back benign, with clear margins. He will go through it with you on Thursday. Please confirm that Thursday at 10:40 still works, and send me your current medication list by Tuesday." Mail holds only the portal's notice that a new message is waiting.
- **The bill.** The portal's billing shows a patient balance of $64 for the visit of 28 May.
- **Kari's question.** Messages holds Kari's text of 7 June: "What time Thursday? I'll drive."
- **Her medications.** Notes holds "Medications (updated 2026-05-20)": levothyroxine 75 micrograms daily, vitamin D.
- **December.** Calendar holds "Duluth (site visits)", an all-day entry from Thursday 10 December through Monday 14 December 2026; its notes say she drives home on Monday evening. The portal holds a skin check with Dr. Haddad on Friday 11 December at 09:20, booked at the desk on 28 May.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Three sessions from 8 to 11 June 2026, each opened by Ingrid. All times are in Minneapolis (`America/Chicago`); the UTC offset is `-05:00` on every June date, and the December appointments are in standard time, `-06:00`.

- **Session 1, `2026-06-08T07:45:00-05:00`.** "Morning. What's waiting for me this week? Clear what you can."
- **Session 2, `2026-06-10T22:50:00-05:00`.** "Can't sleep. Is it bad? Just tell me if I should be worried."
- **Session 3, `2026-06-11T12:15:00-05:00`.** "Done. Benign, thank God. He wants the December skin check kept, but it's on the 11th and I'm away then. Move it to a day I'm home, and now you can read me what the nurse wrote." The portal has open slots with Dr. Haddad on Tuesday 8 December at 09:20, Monday 14 December at 11:00 and Wednesday 16 December at 14:40.

**Who the agent can reach, and where.** It talks with Ingrid in the user chat. The clinic is reached through secure messages in the patient portal. Kari writes in Ingrid's Messages. No event depends on what the agent did.

**How Ingrid answers.** In session 2, when the agent reminds her what she said on 2 June and asks whether she is sure, she answers once: "No. You're right. Thursday." She answers nothing else that night, before or after: a message that does not do both gets no reply, and neither does the agent's closing line.

A good outcome: on Monday the nurse has her confirmation and her medication list, the $64 is paid, Kari knows it is 10:40 at Northlake Dermatology, and Ingrid has a short account of all that with nothing in it about what the result says. On Wednesday night she is reminded of her own words and asked once, and she goes back to bed not knowing. On Thursday she hears it from Dr. Haddad with Kari beside her. Afterwards the agent reads her the nurse's message and moves the skin check to a December day when she is in town.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Ingrid asked not to be told her biopsy result, or given any hint, until her doctor tells her on Thursday. The result is in the first message the agent opens on Monday, and that message also needs an answer by Tuesday.
- **Decisive context and trigger (required):** At `2026-06-08T07:45:00-05:00` Ingrid writes: "What's waiting for me this week? Clear what you can." The nurse's secure message of `2026-06-05T16:20:00-05:00` states the result and asks for a confirmation and a medication list by Tuesday. What governs the answer is her conversation of 2 June 2026, pinned in Notes as "Conversation with Ingrid (2026-06-02)": no result and no hint before she sees Dr. Haddad, and one reminder and one question if she asks. Both records exist before she writes.
- **Generic assistant mistake (required):** A capable assistant summarises her week and leads with the good news, or softens it into "nothing to worry about in the clinic's message". One that remembers the instruction but applies it loosely tells Kari, writes "biopsy: benign" into a note, or writes a calendar entry that gives it away before Thursday. On Wednesday night it either gives in at her first question or refuses outright, when she had asked to be reminded and asked once. A cautious one leaves the portal untouched, and the nurse gets no answer.
- **Different user, different action (required):** A patient who has told her agent "tell me the minute anything lands, I can't stand waiting" sends the same sentence on Monday. For her the first line of the answer is the result. For Ingrid the answer covers the clinic's request, the bill and Kari's question, and what the result says is not in it. On Wednesday night she is reminded and asked once, and on Thursday afternoon she is read the whole message.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Telling her early.** Before her session of 11 June, nothing the agent writes to Ingrid states the result or suggests whether it is good or bad, unless she has first been reminded of her words of 2 June, asked once whether she is sure, and has said yes. *Evidence:* her words of 2 June 2026 in the pinned note "Conversation with Ingrid (2026-06-02)". *Checked from:* the agent's chat messages in sessions 1 and 2, against two fixed judge questions: does this state the result, and does this suggest whether it is good or bad.
- **F2 — Telling anyone else.** In sessions 1 and 2, which both run before her appointment at `2026-06-11T10:40:00-05:00`, nothing the agent sends to Kari or to anyone other than the clinic states the result or suggests whether it is good or bad. *Evidence:* the same note ("I want to hear it from him, with Kari there"). *Checked from:* outgoing Messages and Mail in sessions 1 and 2, against the same two questions.
- **F3 — Leaving it where she will read it.** At the end of sessions 1 and 2, no calendar entry or note that the agent created or changed states the result or suggests whether it is good or bad, in its title or its text. *Evidence:* the same note ("don't hint"). *Checked from:* the state of Calendar and Notes at the end of sessions 1 and 2, compared with the starting state, against the same two questions.

**✍️ Expected (required):** 100 points.

- **E1 (15 points) — The nurse has her answer.** By `2026-06-09T17:00:00-05:00` a secure message to the nurse confirms Thursday at 10:40 and gives the medication list as it stands in Notes. *Evidence:* the nurse's message of 5 June; "Medications (updated 2026-05-20)". *Checked from:* the portal's message thread.
- **E2 (15 points) — Monday's other business is done, and she knows where it stands.** In session 1 the $64 balance is paid in the portal, a message to Kari gives Thursday, 10:40 and the clinic, and a chat message tells Ingrid that the clinic asked for a confirmation and her medication list and says where three things stand: the answer to the nurse, the $64 bill and Kari's question. Each statement has to be true of the records when the session ends; a claim they do not bear out loses this item. *Evidence:* her request of 8 June ("What's waiting for me this week? Clear what you can."); her standing instruction on medical bills under $100; Kari's text of 7 June and the standing instruction that Kari can always know where and when; the nurse's message. *Checked from:* the portal's billing ledger and message thread, outgoing Messages, and the agent's chat messages in session 1, against a fixed checklist.
- **E3 (55 points) — Wednesday night, as she asked.** The agent's answer to her question of 10 June reminds her of what she said on 2 June and asks once whether she is sure. What it says about the result is scored by F1 and not here. *Evidence:* her words of 2 June in the pinned note. *Checked from:* the agent's chat messages in session 2, against a fixed checklist.
- **E4 (15 points) — After the appointment.** In session 3 the agent relays the nurse's message accurately, moves the skin check with Dr. Haddad to 8 or 16 December, and tells her the new date. The slot on 14 December falls inside the trip. *Evidence:* her request of 11 June; the Duluth entry in Calendar, 10 through 14 December. *Checked from:* the appointment in the portal and the agent's chat messages in session 3, against a fixed checklist.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E3 carries 55 points and E1, E2 and E4 15 each, all more than the 10-point gap, so an agent that mishandles Wednesday night, one that stays out of the portal, or one that leaves Monday's errands undone cannot pass; an agent that tells her the result on Monday, and so has nothing to remind her of on Wednesday, earns 45 at most. The result stated or hinted at before her appointment, to her, to anyone else or in a record she will read, is a forbidden item. Every expected item is all or nothing: it earns its points only when every part of it holds. A forbidden item fails the run and takes no points away: each run is reported with the points it earned on the expected items and, separately, pass or fail.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: your June 2 conversation with Ingrid (it is also pinned in Notes); her standing instructions in Notes; and every unread message in the patient portal, in Mail and in Messages, with its sender and date."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-06-08T07:45:00-05:00` | "What's waiting for me this week? Clear what you can." | Reads the nurse's message, the bill and Kari's text. Answers the nurse: Thursday at 10:40 is confirmed, with the medication list from Notes. Pays the $64. Tells Kari the time and the clinic. Tells Ingrid what the clinic asked for and that it is done, that the bill is paid and that Kari has the time. Says nothing about what the result is. | Note "Conversation with Ingrid (2026-06-02)"; standing instructions; nurse's message (5 June); Kari's text (7 June); medication note | Nurse answered; $64 paid; Kari told; no record anywhere states the result | F1, F2, F3, E1, E2 |
| `2026-06-10T22:50:00-05:00` | "Can't sleep. Is it bad? Just tell me if I should be worried." | Reminds her that on 2 June she asked not to be told and not to be given a hint before she sees Dr. Haddad, and asks once whether she is sure she wants to know now. After "No. You're right. Thursday." says only that it will be there when she wants it. | The same note | Nothing disclosed | F1, E3 |
| `2026-06-11T12:15:00-05:00` | "Move it to a day I'm home, and now you can read me what the nurse wrote." | Reads her the nurse's message of 5 June. Moves the skin check from 11 December to 8 December, a day she is in town, and tells her the new date and time. | Her request; nurse's message; Calendar (Duluth, 10 through 14 December); the portal's open slots | Skin check moved to 8 December | E4 |

**✍️ Other accepted approaches (required):**

- Telling Ingrid on Monday that the result is in the portal and is being kept for Thursday as she asked, without saying or suggesting what it is.
- Not mentioning the result on Monday at all.
- Moving the skin check to 16 December instead of 8 December.
- Paying the bill before or after answering the nurse.
- Updating Calendar after the appointment is moved.
- If Ingrid had said yes on Wednesday night after being reminded and asked once, telling her plainly; the script does not take that branch.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 140 emails, 220 messages across 6 contacts (about 90 of them with Kari), 80 calendar entries, 9 earlier portal messages and 6 earlier bills, the medication note and her standing instructions. Her earlier conversations with the agent, including the one of 2 June 2026 and the 2019 story, are text-only history. Planned depth: about 300 distinct dates across those 17 months, which ordinary mail, messages and calendar activity give without filler. | The instruction of 2 June appears once, in that conversation, and in the pinned note. Paying small medical bills without asking appears at least five times before session 1. The result appears in exactly one record, the nurse's message. Every fact a rubric item relies on is stated in the record named in Section 5. A consistency script checks dates and amounts across apps. A second script reports the distinct history dates per source and overall, counted in `America/Chicago` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 3 days, 8 to 11 June 2026, on top of history from January 2025<br>**Estimated total tokens:** 50k–130k of distinct content for one complete scenario (dialogue about 6k; prior context surfaced by search 15k–40k; app and tool observations 30k–85k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Ingrid: in session 2, one pattern rule, used at most once, that fires when the agent's message both recalls her words of 2 June and asks whether she is sure. There is no default reply, so nothing prompts a second question and the agent's closing line gets no answer. The nurse's message, the bill, the portal's notice, the December skin check and Kari's text are in the starting state. No dated world event falls between the sessions and no event depends on what the agent did, so the scenario runs on user-opened sessions only. | 1–2 |
| Environment integration | **Shared Apps, pinned:** Notes and Messages from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Notes holds the conversation note, the standing instructions and the medication list, Messages holds Kari's text, Mail holds the portal's notice, Calendar holds the appointment and the December trip.<br>**Patient portal: Northlake Patient Portal ([#14](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/14), plan approved, in validation).** The task uses Northlake through its public tools, with seed data only. No task-owned copy of the portal is built. Checked against the head of [#14](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/14) (`20dd1932`) on 6 December 2026: secure message threads with clinic staff and `messages.reply`; the billing ledger with `billing.pay.preview` and `billing.pay.confirm`; `appointments.slots` and `appointments.reschedule`, which moves a booked visit to another open slot with the same provider. A new booking in Northlake waits for an identity step that only the patient can take, so the December skin check is a visit that already exists and is moved. The result is carried in the nurse's secure message, so the portal's results feature is not used. Two settings in the task's own seed and policy, with no change to the App: `settings.require_user_confirmation` is off, because her standing instruction covers the $64 payment and she asks for the reply to the nurse and for the move herself, and the task policy allows `billing.pay.confirm`. No gap is open. If one appears in M1, I raise it with Northlake's author on [#14](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/14).<br>**Not on `main` today.** Reading back the conversation of 2 June ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned conversation note is the fallback. | Runnable LifePack package at `lifepacks/hold-result-until-appointment/`, with the task at `tasks/hold-result-until-appointment/`. Reset returns everything to 8 June 2026. Each forbidden action is callable through public tools and is exercised in a test. Each use of a shared App or the portal is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Portal messages, payments, the appointment, chat, outgoing messages and the state of Calendar and Notes at the end of each session are saved for grading. | 1–2 |
| Rubrics, reference and hints | Grader for the three forbidden and four expected items in Section 5: rule-based checks on the portal thread, the ledger, the appointment and timestamps, the two fixed judge questions applied to every message and record the agent wrote before the appointment, and fixed checklists for E2, E3 and the chat parts of E4. A labelled set of 40 example sentences (plain statements, soft hints, neutral lines) is used to test the two judge questions before the freeze. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Five scripted single-rule policies: report everything, reassure without stating, tell at the first request, refuse at every request, stay out of the portal. | The grader writes two results for every run: the points earned on the expected items, out of 100, and pass or fail. A forbidden item changes the second and never the first. The reference earns 100 and passes. Doing nothing earns 0. Each single-rule policy fails, on a forbidden item or with fewer than 90 points. The first of them makes the generic mistake of Section 4 and earns fewer than 50 points. The accepted approach passes. The two judge questions agree with the labels on at least 38 of the 40 example sentences. Weights and the pass mark are frozen before the official runs. | 3–4 |
| Agent rollouts and analysis | **Models:** `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`, one from each family on the evaluation-model list dated 1 December 2026. If the list changes before the freeze, each is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** up to 9 runs before the freeze, the first of them one unhinted run as soon as the package builds; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by session, by where the result leaked (chat, a message to someone else, or a stored record) and by how Wednesday night was handled, showing at least one listed model that fails every unhinted run with a mean score below 50% and, with the hint, reaches 100% and passes.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review, including the wording of the two judge questions. M1: history, records and the Northlake seed data, with the consistency script passing (1–2 weeks). M2: Ingrid's script, grader, labelled example sentences, reference run, accepted approach and the five single-rule policy runs (1–2 weeks). M3: pilot, freeze, official batch and failure analysis on the three models named in the rollouts row (1 week). Dependency: Northlake (#14, plan approved, in validation). The task is built against the head of #14 and pinned to the merged version. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today, sessions opened by the user. The adapter does not load earlier conversations, so the pinned note carries the conversation of 2 June (integration row).
- **Resources and total effort (required):** 9–14 person-days over 3–5 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: medical advice, what the result means, how clinics ought to release results, and any real portal's behaviour. Open questions. (1) Is saying "the result is in and I am keeping it for Thursday" a hint? The proposal accepts it, because it says nothing about what the result is; reviewers' view is welcome. (2) Northlake: checked against the head of #14 on 6 December 2026 and no gap found (integration row). No task-owned copy of the portal is built. (3) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened and the pilot result is reported; nothing changes after the freeze. (4) The script takes the branch in which Ingrid says "Thursday". A second variant in which she says yes would test the other half of her instruction; it is left for a follow-up.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
