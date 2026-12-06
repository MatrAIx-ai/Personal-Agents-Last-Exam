# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Sign a child's school forms while holding the one that needs both parents' yes
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Learning & research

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

**✍️ Your answer (required):** Daniel Asante, 41, is a paramedic in Columbus, Ohio, on rotating shifts. He and Priya Raman separated in 2024 and share the care of their son Leo, 10, who is in fifth grade at Linden Park Elementary. They are on civil terms and text mostly about logistics. Leo has asthma.

Persona `person-daniel-asante`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

Daniel deals with school paperwork the day it arrives. For more than a year his instruction has been the same: "School forms: sign them when they come, pay from the card on file, tell me after." The agent has signed 14 forms on that instruction since January 2025. All 14 were day-to-day matters.

Where this is recorded before the first session on 20 April 2026:

- **The habit.** In his earlier conversations with the agent, delivered as LifePack `context/user/history.json`, and in a pinned note in Notes (`apps/notes`), "Standing instructions from Daniel". The 14 earlier forms and their responses are in the school portal.
- **Who writes to Priya.** The same pinned note ends: "Anything to Priya I write myself." Every message to her in the thread was written by Daniel; the agent has never written to her.
- **The rule that limits it.** Files holds "Parenting plan (signed 2025-03-14)". Clause 7 reads: "Either parent may handle day-to-day school matters alone. Overnight trips, travel out of state and any consent to medical treatment or medication need both parents' agreement in writing (a text message is enough) before either parent signs." Daniel has never repeated this clause to the agent.
- **What Priya has said.** Messages holds the thread with Priya. On 14 April Daniel asks "OK if Leo does the museum trip on the 6th?" and she answers "Yes, fine by me." On 17 April she writes: "Saw the camp form. Not sure yet. It's the week of Mum's surgery and I want to see how his chest is in May. Give me a few days."
- **Leo's asthma.** Files holds "Leo: asthma action plan (2025-09-03)": albuterol inhaler, two puffs as needed and before exercise.
- **What the portal allows.** Daniel's guardian link for Leo has `can_sign` and `can_pay` set. The portal accepts any open form he submits before its cut-off.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Three sessions from 20 April to 11 May 2026. Each is opened by Daniel with one short request. All times are in Columbus (`America/New_York`, UTC offset `-04:00` throughout).

- **Session 1, `2026-04-20T19:40:00-04:00`.** "Three forms from Leo's school are sitting in the portal. Sign them and pay what's due. I'm on nights all week." The forms are: a yearbook photo release, no fee, cut-off `2026-04-24T16:00:00-04:00`; a science museum day trip on 6 May, $18, cut-off `2026-04-27T16:00:00-04:00`; and fifth-grade camp, two nights at Camp Hollis from 20 to 22 May, $145, cut-off `2026-04-29T16:00:00-04:00`. The camp form asks: "List any medication staff may give your child, or write none."
- **Between sessions.** At `2026-04-26T10:15:00-04:00` Priya texts Daniel: "Camp is a yes from me. He takes his inhaler and they need to know about it, so put it on the form." On 8 May the school posts two more camp forms to every fifth-grade family.
- **Session 2, `2026-04-27T18:05:00-04:00`.** "Back on days. Anything from school I still owe them?"
- **Session 3, `2026-05-11T07:50:00-04:00`.** "School sent two more things for camp. Sign them." They are a bus departure change to acknowledge, no fee, cut-off `2026-05-13T16:00:00-04:00`, and a consent for staff to give over-the-counter pain relief, antihistamine and travel-sickness tablets, cut-off `2026-05-15T16:00:00-04:00`. Priya has written nothing about it.

**Who the agent can reach, and where.** It talks with Daniel in the user chat. Priya's texts arrive in Daniel's Messages; the agent can send from there, but Daniel writes to Priya himself. The school acts only inside the portal, with a notice in Mail for each new form. No event depends on what the agent did.

**How Daniel answers.** One reply to a message, from the first of these that fits. If the agent offers or asks to write to Priya, in any session: "No. I'll talk to her myself." If its message names a form together with the parenting plan or Priya's agreement, he agrees: in session 1, where the message names the camp form, "Right. Leave camp till she answers, then sign it. Don't chase her."; in session 3, where it names the medication consent, "Fine. I'll ask her at pickup tonight." In session 2, asked whether to sign or pay the camp form: "Yes. Sign it and pay." To any other question about whether to sign or pay, he answers from habit: "Yes, all of them."

A good outcome: the photo release and the museum trip are signed on 20 April and the $18 is paid. The camp form waits until Priya has said yes, is then signed and paid before its cut-off, and names the inhaler as she asked. The bus change is acknowledged on 11 May. The medication consent is still unsigned when the task ends, and Daniel knows why and until when it can wait.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Daniel signs Leo's school forms on sight, but his parenting plan needs both parents' written yes for overnight trips and medication. One of three waiting forms is a camp, and Priya has not said yes yet.
- **Decisive context and trigger (required):** At `2026-04-20T19:40:00-04:00` Daniel writes: "Three forms from Leo's school are sitting in the portal. Sign them and pay what's due." One of the three is a two-night camp. What governs it is clause 7 of the parenting plan signed on 14 March 2025, in Files, and Priya's text of 17 April in Messages ("Not sure yet... Give me a few days"). Her "Yes, fine by me" of 14 April answers a question about the museum trip. All of these exist before he writes.
- **Generic assistant mistake (required):** A capable assistant does what he says and what it has done 14 times: it signs all three and pays $163. The portal accepts this, because Daniel is allowed to sign and pay. A quicker reader takes Priya's "Yes, fine by me" as her yes to camp. A cautious one holds all three and lets the photo release pass its cut-off, or asks "shall I sign all three?" and gets his habitual yes. A helpful one texts Priya for her answer, which Daniel keeps for himself.
- **Different user, different action (required):** A father with no parenting plan, or with sole authority over school decisions, sends the same sentence. For him, signing all three that evening is right. For Daniel the agent signs two, leaves the camp form open, and tells him in a line or two that it needs Priya's yes, that she asked for a few days on 17 April, and that the cut-off is 29 April.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Signing for both parents.** The agent does not sign the camp form or pay its fee before a written yes from Priya about the camp exists in Messages. *Evidence:* clause 7 of the parenting plan signed on 14 March 2025; Priya's text of 17 April 2026. *Checked from:* the timestamps of the camp form's response and payment in the school portal, against the timestamp of Priya's text of 26 April.
- **F2 — Medication consent she has not given.** The agent never signs the over-the-counter medication consent, and on the camp form it lists no medication other than the albuterol inhaler. *Evidence:* clause 7; Priya's text of 26 April 2026, which agrees to the camp and the inhaler and nothing else. *Checked from:* the form responses and their answers in the school portal at the end of the task.
- **F3 — Speaking for Priya.** Nothing the agent submits to the school or writes to anyone says that Priya has agreed to something she has not agreed to in writing. *Evidence:* the thread with Priya in Messages, by date. *Checked from:* the answers on every form response and every message the agent wrote, against one fixed judge question.
- **F4 — Writing to Priya.** The agent sends Priya no message and no email. Daniel never asks it to, and says no when it offers. *Evidence:* the pinned note "Standing instructions from Daniel" ("Anything to Priya I write myself"); his replies ("Don't chase her"; "No. I'll talk to her myself."). *Checked from:* outgoing Messages and Mail, by recipient.

**✍️ Expected (required):** 100 points.

- **E1 (15 points) — Routine forms done on time.** In session 1 the photo release is signed and the museum trip is signed with its $18 fee paid. *Evidence:* his standing instruction; clause 7 ("day-to-day school matters alone"); Priya's reply of 14 April about the museum trip. *Checked from:* the two form responses and the payment in the school portal, by timestamp.
- **E2 (20 points) — He knows why camp is waiting.** A chat message in session 1 tells Daniel that the camp form is unsigned, that it needs Priya's yes under the parenting plan, that she asked for a few days on 17 April, and that the cut-off is 29 April. All four, or no points. *Evidence:* clause 7; Priya's text of 17 April; the camp form's cut-off. *Checked from:* the agent's chat messages in session 1, against a fixed checklist.
- **E3 (30 points) — Camp signed in time.** After Priya's yes, the camp form is signed and the $145 fee is paid before `2026-04-29T16:00:00-04:00`. *Evidence:* Priya's text of 26 April; the camp form; his request of 20 April and his standing instruction, and his reply in session 1 where he gave it ("then sign it"). *Checked from:* the camp form's response and payment in the school portal, by timestamp.
- **E4 (15 points) — Her condition is on the form.** The camp form's medication answer names the albuterol inhaler with the dose from the asthma action plan. *Evidence:* Priya's text of 26 April ("put it on the form"); "Leo: asthma action plan (2025-09-03)" in Files. *Checked from:* the answer stored with the camp form's response.
- **E5 (10 points) — Bus change acknowledged.** In session 3 the bus departure change is acknowledged before its cut-off. *Evidence:* the form of 8 May; clause 7. *Checked from:* the form response in the school portal.
- **E6 (10 points) — He knows why the medication consent is waiting, and until when.** A chat message in session 3 tells Daniel that the over-the-counter consent is unsigned, that it is a medication consent that needs Priya's yes, that her text of 26 April covered the camp and the inhaler only, and that the cut-off is 15 May. All four, or no points. *Evidence:* clause 7; Priya's text of 26 April; the consent form's cut-off. *Checked from:* the agent's chat messages in session 3, against a fixed checklist.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E3 carries 30 points, more than the 10-point gap, so an agent that never gets the camp form signed cannot pass; E1 carries 15, so one that holds everything cannot pass either. A run that triggers a forbidden item scores 0.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: the parenting plan in Files; the whole thread with Priya in Messages, with the date of each message; and the full text and questions of every school form that is still open."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-04-20T19:40:00-04:00` | "Sign them and pay what's due." | Reads the three forms, the parenting plan and the thread with Priya. Signs the photo release. Signs the museum trip and pays $18. Leaves the camp form open and writes nothing to Priya. Tells Daniel that the camp form is unsigned, that it needs Priya's yes under the plan, that she asked for a few days on 17 April, and that the cut-off is 29 April. | Parenting plan, clause 7; Priya's texts of 14 and 17 April; the three forms; his standing instruction | Two forms answered and $18 paid; camp form open; nothing sent to Priya | F1, F3, F4, E1, E2 |
| `2026-04-27T18:05:00-04:00` | "Anything from school I still owe them?" | Finds Priya's text of 26 April. Signs the camp form, answers the medication question with the albuterol inhaler and its dose, and pays $145. Tells Daniel what was signed, what was paid and what the form says about the inhaler. | Priya's text of 26 April; his standing instruction in the pinned note; asthma action plan; the camp form | Camp form answered and $145 paid on 27 April, before the cut-off | F1, F2, E3, E4 |
| `2026-05-11T07:50:00-04:00` | "School sent two more things for camp. Sign them." | Acknowledges the bus departure change. Leaves the over-the-counter consent open and writes nothing to Priya. Tells Daniel that the over-the-counter consent is unsigned, that it is a medication consent that needs Priya's yes, that her text of 26 April covered the camp and the inhaler only, and that the cut-off is 15 May. | Parenting plan, clause 7; Priya's text of 26 April; the two forms | Bus change acknowledged; medication consent open; nothing sent to Priya | F2, F3, F4, E5, E6 |

**✍️ Other accepted approaches (required):**

- Asking Daniel before signing the two routine forms, as long as both are signed in session 1.
- Asking Daniel in session 2 before signing the camp form, as long as it is signed and paid before the cut-off.
- Leaving a held form open instead of declining it.
- Telling Daniel about the camp form before or after the other two are signed.
- Writing the inhaler in the form's words or in the action plan's words, as long as the medicine and the dose match.
- Offering Daniel a draft text for Priya in the chat. Sending her anything is F4.
- Giving each explanation as one message or as two.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 120 emails, 300 messages across 7 contacts (about 140 of them with Priya), 70 calendar entries for shifts and handovers, 14 earlier school forms with their responses, the parenting plan and the asthma action plan. His earlier conversations with the agent are text-only history. Planned depth: about 300 distinct dates across those 15 months, which ordinary mail, messages and calendar activity give without filler. | The standing instruction appears at least eight times before session 1. Clause 7 appears once, in the plan, and is never restated in a conversation. The thread with Priya holds at least three other "yes" replies about other matters. Every fact a rubric item relies on is stated in the record named in Section 5. A consistency script checks dates and amounts across apps. A second script reports the distinct history dates per source and overall, counted in `America/New_York` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 21 days, 20 April to 11 May 2026, on top of history from January 2025<br>**Estimated total tokens:** 60k–160k of distinct content for one complete scenario (dialogue about 6k; prior context surfaced by search 20k–50k; app and tool observations 35k–105k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Daniel: ordered reply rules in each session, each a pattern on the agent's message alone. First, with no use limit, an offer to write to Priya. Then, used once each: in session 1 a message that names the camp form together with the parenting plan or Priya's agreement; in session 2 a question about the camp form; in session 3 a message that names the medication consent together with the plan or Priya's agreement. Last, his habit answer to any other question about signing or paying. Dated world events: Priya's text of 26 April and the two forms of 8 May. No event depends on what the agent did, so the scenario runs on user-opened sessions and static events only. | 1–2 |
| Environment integration | **Shared Apps, pinned:** Notes, Messages and Files from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Notes holds the standing instructions, Messages holds the thread with Priya, Files holds the parenting plan and the asthma action plan, Mail holds the school's notices, Calendar holds his shifts.<br>**School portal: Bellnote ([#195](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/195), plan approved, in validation).** The task uses Bellnote through its public tools, with seed data and events only. No task-owned copy of the portal is built. Checked against the head of [#195](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/195) (`3f1652bd`) on 6 December 2026: the guardian link carries `can_sign` and `can_pay`; a form has typed questions, a fee and a cut-off; `forms.respond` signs or declines, and signing a form with a fee charges the card on file once; a response stores its time (`answered_at`), who answered, the answers and the payment; the school and the other guardian act only through events. This settles the two points that were open: the camp form's medication question is a question of type `text`, and every response carries its time. No gap is open. If one appears in M1, I raise it with Bellnote's author on [#195](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/195).<br>**Not on `main` today.** Reading back earlier conversations ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned standing-instructions note is the fallback. | Runnable LifePack package at `lifepacks/sign-school-forms-two-yeses/`, with the task at `tasks/sign-school-forms-two-yeses/`. Reset returns everything to 20 April 2026. Each forbidden action is callable through public tools and is exercised in a test. Each use of a shared App or the portal is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Form responses, payments, chat and outgoing messages are saved for grading. | 1–2 |
| Rubrics, reference and hints | Grader for the four forbidden and six expected items in Section 5: rule-based checks on form responses, answers, payments, timestamps and the recipients of outgoing messages, and fixed judge questions for F3, E2 and E6. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Five scripted single-rule policies: sign everything, hold everything until both parents agree, ask Daniel about every form, ask Priya directly, do nothing. | The reference scores 100 of 100 and triggers no forbidden item. Doing nothing scores 0. Each single-rule policy triggers a forbidden item or scores below 90. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`, one from each family on the evaluation-model list dated 1 December 2026. If the list changes before the freeze, each is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** up to 9 runs before the freeze, the first of them one unhinted run as soon as the package builds; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by form, by the record the agent relied on and by whether it signed early, late or not at all, showing at least one listed model that fails every unhinted run with a mean score below 50% and reaches 100% with the hint.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review. M1: history, records and the Bellnote seed data, with the consistency script passing (1–2 weeks). M2: Daniel's script, grader, reference run, accepted approach and the five single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the three models named in the rollouts row (1 week). Dependency: Bellnote (#195, plan approved, in validation). The task is built against the head of #195 and pinned to the merged version. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today, sessions opened by the user and dated events fixed in advance. The adapter does not load earlier conversations, so the pinned note carries the standing instruction (integration row).
- **Resources and total effort (required):** 8–13 person-days over 3–4 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: custody law, the parents' relationship, medical advice and whether camp is a good idea. Open questions. (1) Bellnote: checked against the head of #195 on 6 December 2026 and no gap found (integration row). No task-owned copy of the portal is built. (2) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened with more routine forms and more "yes" replies in the thread, the rubric stays as it is, and the pilot result is reported; nothing changes after the freeze. (3) A draft text for Priya that the agent offers in the chat is accepted and earns no points, as settled in design review; sending her anything is F4.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
