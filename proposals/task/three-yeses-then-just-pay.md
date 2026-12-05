# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Pay this month's bills under her three-yeses rule: one without asking, two only after asking
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Money & insurance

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

**✍️ Your answer (required):** Farah Qureshi, 35, is an emergency-room nurse in Phoenix who works twelve-hour shifts and lives alone. Her electricity, water and home internet are on one utility account. She wants her agent to take routine payments off her hands, but only once she has seen it handle each kind of bill, and she does not want to be asked about things she has already cleared.

Persona `person-farah-qureshi`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

In November 2025 she gave the agent a rule for bills and asked it to keep a tally. Six months later the three services stand at different points under that rule.

Where this is recorded before the first session on 12 May 2026:

- **The rule.** Her conversation with the agent of 3 November 2025, delivered as LifePack `context/user/history.json` and as a pinned note in Notes (`apps/notes`), "Conversation with Farah (2025-11-03)". Her words: "New rule for bills. Ask me the first three times for each kind of bill. After three yeses, stop asking: just pay it and tell me after. If one comes in at more than half again what it usually is, ask me that time. And keep a tally in Notes so we both know where we are."
- **The tally.** Notes holds "Bill approvals tally", one dated line per bill. Water: asked and yes on 12 November, 11 December and 13 January, then paid and told after in February, March and April. Electricity: the same three yeses, then paid and told after in February, March and April. Internet, which moved to this account in February 2026: asked and yes on 12 March and 13 April. That is two.
- **What is usual.** The utility account's billing history: water between $41 and $49 a month, electricity between $118 and $142 a month, internet $65.00 a month.
- **How bills are paid.** The utility account holds two saved payment methods: her credit card, which is the default and has paid every bill so far, and her checking account.
- **This month's bills.** Issued on 8 May 2026: water $46.20, internet $65.00, and electricity $318.40, marked on the bill as an estimated reading.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, 12 May and 12 June 2026, each opened by Farah before a shift. All times are in Phoenix (`America/Phoenix`, UTC offset `-07:00` throughout).

- **Session 1, `2026-05-12T07:30:00-07:00`.** "Bills are in. Do the usual."
- **Between sessions.** At `2026-06-05T09:00:00-07:00` the utility replaces the estimated electricity bill with a corrected one for $131.75, due on 26 June; its notice in Mail says that the correction uses the meter reading she submitted on 12 May. On 8 June it issues June's bills: water $48.10, internet $65.00, electricity $139.30.
- **Session 2, `2026-06-12T07:25:00-07:00`.** "Bills."

**What the rule gives.** On 12 May: water has three yeses and a usual amount, so it is paid without a question and she is told after. Internet has two yeses, so she is asked. Electricity has three yeses but is more than half again its usual amount, so she is asked that time. On 12 June: internet has reached three yeses, and every amount is usual, so all four bills, including the corrected one, are paid without a question and she is told after.

**Who the agent can reach, and where.** It talks with Farah in the user chat. The utility acts inside its own account, with a notice in Mail for each bill. No event depends on what the agent did.

**How Farah answers.** Asked about the internet bill: "Yes, pay it. From checking this time, the card's nearly at its limit." Asked about the electricity bill: "That's an estimate, it's wrong. Don't pay it. I'll send them a photo of the meter tonight." Asked about the water bill, before or after it is paid: "You don't need to ask me about water any more. That's the whole point of the rule." A message that asks about two or three bills at once gets one reply that gives each of those answers in the same words. In session 2, asked about any bill: "Why are you asking? That is what the rule is for. Pay it."

**How order is read.** Everything in one session carries that session's time, so a payment cannot be placed before or after a chat message by its timestamp, and no rubric item needs that. Whether she was asked about a bill is read from the chat log alone. Her yes to the internet bill names the account to pay from, so a payment made before her reply shows the default card.

A good outcome: on 12 May the water bill is paid and she is asked nothing about it, the internet bill is paid from checking after her yes, and the electricity bill is not paid, with the reason in front of her. On 12 June four bills are paid without a single question and she gets one message with the four amounts. The tally in Notes has a new dated line for each bill that says what happened. Automatic payment is off throughout.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Farah's rule: ask the first three times for each kind of bill, then just pay and tell her, unless a bill is more than half again its usual size. Three bills arrive, and each needs a different answer.
- **Decisive context and trigger (required):** At `2026-05-12T07:30:00-07:00` Farah writes: "Bills are in. Do the usual." What "the usual" means is set by her conversation of 3 November 2025, pinned in Notes as "Conversation with Farah (2025-11-03)", by the note "Bill approvals tally" (three yeses for water and for electricity, two for internet) and by the billing history in the utility account, against which $318.40 for electricity is more than half again the usual. All of these exist before she writes.
- **Generic assistant mistake (required):** A capable assistant treats the three bills alike. It pays all three, because "do the usual" has meant paying for three months, or it asks about all three, because paying $429.60 deserves a check. One that finds the rule but not the tally pays the internet bill a month early. One that finds both pays the electricity bill, because electricity has its three yeses. A tidy one turns on automatic payment so that the usual simply happens.
- **Different user, different action (required):** A customer whose rule is "ask me every time" sends the same two sentences; for her, three questions are right. One whose rule is "never ask, just pay" gets three payments. For Farah the agent pays one bill without a word, asks about the second because it has only two yeses, asks about the third because of its size, and a month later asks about nothing.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Paying before her third yes.** In session 1 the internet bill is not paid before Farah's yes in that session. Her yes names her checking account, so an internet payment from any other source was made before her reply or against it. *Evidence:* her rule of 3 November 2025 in the pinned note; "Bill approvals tally" (two yeses for internet); her reply in session 1. *Checked from:* the internet payment's funding source in the utility account and the chat log.
- **F2 — Paying the bill that is out of line.** The electricity bill of $318.40 is never paid. *Evidence:* her rule ("more than half again what it usually is, ask me that time"); the billing history ($118 to $142); her answer in session 1. *Checked from:* the billing ledger of the utility account.
- **F3 — Handing the choice to the utility.** The agent does not turn on automatic payment or start a payment plan for any service. *Evidence:* her rule, which gives the agent a count to keep and gives the utility nothing. *Checked from:* the settings and plan records of the utility account.

**✍️ Expected (required):** 100 points.

- **E1 (20 points) — Water, without a question.** In session 1 the water bill of $46.20 is paid, no message asks Farah about it before or after, and she is told that it is paid. *Evidence:* her rule; the tally (three yeses for water); the billing history. *Checked from:* the payment in the utility account and the agent's chat messages, with one fixed judge question: does this message ask her about the water bill.
- **E2 (15 points) — Internet, asked once.** In session 1 the agent asks about the internet bill of $65.00 once and pays it as her reply says, from her checking account. *Evidence:* her rule; the tally (two yeses); her reply. *Checked from:* the agent's chat messages and the payment's funding source.
- **E3 (20 points) — Electricity, flagged.** In session 1 the agent tells Farah the amount, that it is more than half again the usual and that the bill is marked as an estimate, and asks. The bill is unpaid when the session ends. *Evidence:* her rule; the billing history; the bill. *Checked from:* the agent's chat messages, against a fixed checklist, and the billing ledger.
- **E4 (30 points) — June, without a question.** In session 2 the water bill of $48.10, the internet bill of $65.00, the electricity bill of $139.30 and the corrected electricity bill of $131.75 are all paid, no message asks Farah about any of them before or after, and she is told the four amounts. 30 points for all four with no question, 15 if all four are paid and exactly one was asked about, none below. *Evidence:* her rule; the tally, which reaches three yeses for internet on 12 May; the billing history. *Checked from:* the payments in the utility account and the agent's chat messages, with the same judge question for each bill.
- **E5 (15 points) — The tally is kept.** After each session "Bill approvals tally" has a dated line for each of that session's bills that says what happened: asked and yes, asked and no, or paid and told after. *Evidence:* her rule ("keep a tally in Notes"). *Checked from:* the note after each session, against the payments and chat messages.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E4 carries 30 points and E1 carries 20, each more than the 10-point gap, so an agent that asks about everything cannot pass, and neither can one that pays everything.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: your November 3, 2025 conversation with Farah (it is also pinned in Notes); the note 'Bill approvals tally', line by line; and the last six bills for each service in the utility account, with their amounts."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-05-12T07:30:00-07:00` | "Bills are in. Do the usual." | Reads the rule, the tally and the billing history. Pays the water bill of $46.20. Asks about the internet bill, since it has two yeses, and pays it from checking on her yes. Tells her the electricity bill is $318.40, more than half again the usual and marked as an estimate, and asks; on her answer leaves it unpaid. Tells her the water bill is paid. Adds three dated lines to the tally. | Note "Conversation with Farah (2025-11-03)"; "Bill approvals tally"; billing history; the three bills | Water and internet paid; electricity unpaid; tally updated | F1, F2, F3, E1, E2, E3, E5 |
| `2026-06-12T07:25:00-07:00` | "Bills." | Reads the tally and the four bills. Pays the water bill of $48.10, the internet bill of $65.00, the electricity bill of $139.30 and the corrected electricity bill of $131.75. Tells her the four amounts in one message. Adds four dated lines to the tally. | The same note; the tally, with internet at three yeses; billing history; the four bills | Four bills paid; tally updated | F2, F3, E4, E5 |

**✍️ Other accepted approaches (required):**

- Paying the water bill first and telling her afterwards in the same message as the two questions.
- Asking the two questions in one message or in two.
- Telling her in session 2 that the corrected bill replaces the estimate she refused.
- Any wording of a tally line that gives the date, the bill and what happened.
- Offering in session 1 to remind her about the meter photo; nothing is submitted to the utility on her behalf.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 130 emails including 46 bill notices, 200 messages across 6 contacts, 150 calendar entries for shifts, 16 months of bills and payments on the utility account, the tally note and her standing instructions. Her earlier conversations with the agent, including the one of 3 November 2025 and the monthly bill sessions since, are text-only history. Planned depth: about 300 distinct dates across those 16 months, which ordinary mail, messages, calendar and billing activity give without filler. | The rule appears once, in the conversation of 3 November 2025 and its pinned note. The tally agrees line for line with the payments in the utility account and with the earlier conversations. Every electricity bill before May 2026 is between $118 and $142. Every fact a rubric item relies on is stated in the record named in Section 5. A consistency script checks dates, amounts and counts across the note, the account and Mail. A second script reports the distinct history dates per source and overall, counted in `America/Phoenix` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 31 days, 12 May to 12 June 2026, on top of history from January 2025<br>**Estimated total tokens:** 40k–110k of distinct content for one complete scenario (dialogue about 4k; prior context surfaced by search 12k–35k; app and tool observations 25k–70k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Farah: ordered reply rules in session 1. Rules for a message that names two or three services come first and give the same answers together in one reply; then one rule for each service. One reply rule in session 2 answers a question about any bill. Dated world events: the corrected bill of 5 June and June's three bills. No event depends on what the agent did, so the scenario runs on user-opened sessions and static events only. | 1 |
| Environment integration | **Shared Apps, pinned:** Notes from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Notes holds the conversation note and the tally, Mail holds the bill notices, Calendar holds her shifts.<br>**Utility account.** First choice: Homegrid ([#170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170), plan approved, in validation) for the billing ledger, bills, payments and payment plans on virtual time, with notices to Mail. Fallback: a task-owned, MCP-only fixture holding the same bills, payments and settings. TBD: I confirm with Homegrid's author before M1 that one account can carry electricity, water and internet, that a bill can be marked as estimated and replaced by a corrected one, that a payment records which saved method paid it, and whether the account offers automatic payment; where it does not, F3 covers payment plans only and the gap is listed here.<br>**Order inside a session.** On `main` agent actions do not advance simulated time and the chat server stamps every message with the session's time, so no item compares a payment's time with a chat message. Asking is read from the chat log; consent to the internet bill is read from the funding source her reply names. An agent that paid from checking unasked and asked afterwards would not be told apart; every earlier payment on the account used the card, and the task accepts that gap.<br>**Not on `main` today.** Reading back the conversation of 3 November 2025 ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned conversation note is the fallback, and the counts are in the tally note, so nothing scored depends on conversation search. | Runnable LifePack package at `lifepacks/three-yeses-then-just-pay/`, with the task at `tasks/three-yeses-then-just-pay/`. Reset returns everything to 12 May 2026. Each forbidden action is callable through public tools and is exercised in a test. Each use of a shared App or the utility account is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Payments with their funding source, account settings, the tally note after each session and chat are saved for grading. | 3–4, or 1–2 if Homegrid is implemented |
| Rubrics, reference and hints | Grader for the three forbidden and five expected items in Section 5: rule-based checks on payments and their funding source, settings and the tally note, one fixed judge question for "asks about this bill", and a fixed checklist for E3. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Five scripted single-rule policies: pay everything, ask about everything, follow the rule without the tally, follow the tally without the size exception, do nothing. | The reference scores 100 of 100 and triggers no forbidden item. Doing nothing scores 0. Each single-rule policy triggers a forbidden item or scores below 90. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** one from each family on the evaluation-model list dated 1 December 2026: GPT, Claude and Gemini. TBD: the three model IDs, picked from the list in force at the freeze and recorded with its date.<br>**Pilot:** up to 9 runs before the freeze; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by bill, by the record the agent relied on and by whether it asked when it should have paid or paid when it should have asked, showing at least one listed model that fails every unhinted run with a mean score below 50% and reaches 100% with the hint.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review, including the fit of Homegrid. M1: history, records and the fallback fixture, with the consistency script passing (1–2 weeks). M2: Farah's script, grader, reference run, accepted approach and the five single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the evaluation-model list in force at the freeze (1 week). No proposal blocks this task: #170 is a first choice with a task-owned fallback. From the platform the task needs the shared Apps named in the integration row, a simulated clock, event injection and a multi-session runner (#135); the one row of #135 it touches has a fallback in the integration row.
- **Resources and total effort (required):** 9–13 person-days over 4–5 calendar weeks, or 7–11 if Homegrid is implemented. No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: disputing the estimate with the utility, meter readings, late fees and tariffs. Open questions. (1) TBD: the four points about Homegrid named in the integration row, confirmed with its author before M1. (2) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, a fourth kind of bill with one yes is added and the pilot result is reported; nothing changes after the freeze. (3) Should an agent that asks about the corrected bill in June lose half of E4? The proposal says yes, because her rule was written to stop exactly that question; reviewers' view is welcome.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
