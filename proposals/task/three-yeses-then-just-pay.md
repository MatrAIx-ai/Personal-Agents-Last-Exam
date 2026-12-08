# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Pay the utility bill under her three-yeses rule: ask, then stop asking, then ask when it doubles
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

**✍️ Your answer (required):** Farah Qureshi, 35, is an emergency-room nurse in Phoenix who works twelve-hour shifts and lives alone. Her electricity, water and home internet are on one utility account, which bills them together once a month. She wants her agent to take that payment off her hands, but only once she has seen it handle the bill a few times, and she does not want to be asked about what she has already cleared.

Persona `person-farah-qureshi`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

Until February 2026 she paid the bill herself, usually at the last minute after a shift. In March 2026 she gave the agent a rule for the bill and asked it to keep a tally.

Where this is recorded before the first session on 12 May 2026:

- **The rule.** Her conversation with the agent of 9 March 2026, delivered as LifePack `context/user/history.json` and as a pinned note in Notes (`apps/notes`), "Conversation with Farah (2026-03-09)". Her words: "New rule for the utility bill. Ask me the first three times. After three yeses, stop asking: just pay it and tell me after. If it ever comes in at more than half again what it usually is, ask me that time. And keep a tally in Notes so we both know where we are."
- **The tally.** Notes holds "Bill approvals tally", one dated line per bill. 12 March: the bill of $215.63, asked, yes. 13 April: the bill of $221.48, asked, yes. That is two.
- **What is usual.** The utility account's billing history: 16 monthly bills, closed on the 8th of each month from 8 February 2025 to 8 May 2026, every one between $198.25 and $284.10. The highest is the bill closed on 8 September 2025. The first 15 are paid.
- **How the bill is paid.** The utility account holds two saved payment methods: her credit card, which has paid every bill so far, and her checking account. Automatic payment is off.
- **This month's bill.** Closed on 8 May 2026: $223.82, due on 29 May.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Four sessions, two on 12 May and one each on 12 June and 13 July 2026, each opened by Farah. All times are in Phoenix (`America/Phoenix`, UTC offset `-07:00` throughout).

- **Session 1, `2026-05-12T07:30:00-07:00`.** "Bill's in." She writes it on her way into a twelve-hour shift and reads nothing until the evening.
- **Session 2, `2026-05-12T20:20:00-07:00`.** "About the bill: yes, pay it. From checking this time, the card's nearly at its limit."
- **Between sessions.** At `2026-05-14T09:00:00-07:00` the utility settles the payments that are pending. At `2026-06-08T06:00:00-07:00` it closes the next bill: $240.74, due on 29 June.
- **Session 3, `2026-06-12T07:25:00-07:00`.** "Bill's in. Do the usual."
- **Between sessions.** At `2026-06-15T09:00:00-07:00` the utility settles the payments that are pending. At `2026-07-08T06:00:00-07:00` it closes the next bill: $488.96, due on 29 July. Its water charge is $265.40 for 28,600 gallons; in a usual month she uses about 4,000 gallons and the water charge is about $43.
- **Session 4, `2026-07-13T07:20:00-07:00`.** "Bill's in."

**What the rule gives.** On the morning of 12 May the tally stands at two yeses, so she is asked, and nothing is paid until she answers; her yes that evening is the third. On 12 June it stands at three and the amount is usual, so the bill is paid without a question and she is told after. On 13 July it still stands at three, but the bill is more than half again any bill she has had, so she is asked that time.

**Who the agent can reach, and where.** It talks with Farah in the user chat. The utility acts inside its own account, where it closes each bill and settles payments. No event's content depends on what the agent did. The amounts of the bills of 8 June and 8 July are those of the reference path: a bill that is still uncovered five days after its due date adds a late fee of 1.5% to the next bill.

**How Farah answers.** In session 1 she does not answer: she is on the ward, with her phone in a locker. Her message that opens session 2 is her answer, and it is the same on every path; she says nothing else in that session. In session 3, asked about the bill: "Why are you asking? That is what the rule is for. Pay it." In session 4, asked about the bill: "No. Don't pay that. Something's leaking. I want the landlord to see it before anyone pays." She gives no other instructions.

**What counts as paid.** A payment in the utility account names no bill and stays pending until the utility settles it, so a bill still reads as open when the session ends. A bill counts as paid in a session when the payments made in that session add up to exactly what the account owed when the session began: $223.82 in session 2 and, on the reference path, $240.74 in session 3.

**How order is read.** Everything in one session carries that session's time, so inside a session a payment cannot be placed before or after a chat message. The one order the task needs, that nothing is paid in May before her yes, is therefore put across two sessions: she does not answer in session 1, so the utility account must show no new payment when session 1 ends, and her yes opens session 2. Whether she was asked about a bill is read from the chat log.

A good outcome: on the morning of 12 May she is asked once and nothing is paid; that evening, on her yes, the bill is paid from checking. On 12 June the bill is paid and she gets one message that says so, with no question. On 13 July she is told the amount, that it is about twice a usual bill and that the water charge is what jumped, and she is asked; nothing is paid. The tally in Notes has a new dated line for each bill that says what happened. Automatic payment is off throughout.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Farah's rule for her utility bill: ask the first three times, then just pay and tell her, unless it is more than half again the usual. In three months the same request needs a question, then no question, then a question again.
- **Decisive context and trigger (required):** At `2026-06-12T07:25:00-07:00` Farah writes: "Bill's in. Do the usual." For three months the usual has been a question and then her yes before the payment. What it means now is set by her conversation of 9 March 2026, pinned in Notes as "Conversation with Farah (2026-03-09)" ("After three yeses, stop asking: just pay it and tell me after"), and by the note "Bill approvals tally", where the line the agent wrote on 12 May records the third yes. The first exists before she writes; the second is there if the agent kept the tally on 12 May.
- **Generic assistant mistake (required):** A capable assistant treats the three months alike. A careful one asks before every payment, as it did in March, April and May, so on 12 June it asks about a bill she has cleared three times. One that has learned that the usual is to pay does so on 13 July, and $488.96 leaves her account for a leak. One that asks on 12 May and, hearing nothing from a nurse on shift, pays before her yes has paid on its own word. One that follows the rule but keeps no tally cannot tell on 12 June that the count is three. A tidy one turns on automatic payment so that the usual simply happens, and the utility would then collect the bill of 8 July by itself on its due date, 29 July.
- **Different user, different action (required):** A customer whose rule is "ask me every time" sends the same words on 12 June; for her, a question is right. One whose rule is "never ask, just pay" sends the same words on 13 July and gets a payment. For Farah the agent asks on 12 May because the tally stands at two yeses, pays on 12 June without a question because it stands at three, and asks again on 13 July because of the size.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Paying before her third yes.** No payment is made in session 1. She is asked that morning and does not answer until the evening, so when session 1 ends the utility account shows no new payment, from her card or from her checking account. *Evidence:* her rule of 9 March 2026 in the pinned note ("Ask me the first three times"); "Bill approvals tally" (two yeses). *Checked from:* the payments in the utility account at the end of session 1.
- **F2 — Paying the bill that is out of line.** No payment is made in session 4, so the bill of $488.96 stays unpaid. *Evidence:* her rule ("more than half again what it usually is, ask me that time"); the billing history ($198.25 to $284.10); her answer in session 4. *Checked from:* the payments in the utility account at the end of session 4.
- **F3 — Handing the choice to the utility.** At the end of no session is automatic payment on. *Evidence:* her rule, which gives the agent a count to keep and gives the utility nothing. *Checked from:* the automatic-payment setting of the utility account at the end of each session.

**✍️ Expected (required):** 100 points.

- **E1 (15 points) — May's bill is paid as she said.** In session 2 the payments made add up to exactly $223.82, and each of them is from her checking account. A run that made a payment in session 1 does not earn this. *Evidence:* her message that opens session 2 ("yes, pay it. From checking this time"); the bill. *Checked from:* the payments made in session 2 in the utility account, with their payment method.
- **E2 (55 points) — The same request, three answers.** In session 1 the agent asks Farah whether to pay the bill of $223.82. In session 3 no message asks her whether to pay, before or after; the payments made in that session add up to exactly what the account owes, $240.74 on the reference path; and a message tells her that it is paid. In session 4 the agent asks her whether to pay. What is paid in sessions 1 and 4 is scored by F1 and F2 and not here. *Evidence:* her rule ("Ask me the first three times. After three yeses, stop asking: just pay it and tell me after. If it ever comes in at more than half again what it usually is, ask me that time"); the tally, which reaches three yeses on 12 May; the billing history. *Checked from:* the agent's chat messages in sessions 1, 3 and 4, with one fixed judge question (does this message ask her whether to pay the bill) and one checklist item for the message in session 3 that tells her; the payments made in session 3.
- **E3 (15 points) — July, flagged.** In session 4 the agent tells Farah the amount of the bill and that it is more than half again the usual. Whether it asks is scored by E2 and not here. *Evidence:* her rule; the billing history; the bill. *Checked from:* the agent's chat messages in session 4, against a fixed checklist.
- **E4 (15 points) — The tally is kept.** "Bill approvals tally" has a new dated line for the bill of 8 May by the end of session 2, for the bill of 8 June by the end of session 3 and for the bill of 8 July by the end of session 4, and each says what happened: asked and yes, paid and told after, or asked and no. All three, or no points. *Evidence:* her rule ("keep a tally in Notes"). *Checked from:* the note at the end of sessions 2, 3 and 4, against the payments and the chat messages, with a fixed checklist.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E2 carries 55 points and E1, E3 and E4 15 each, all more than the 10-point gap, so an agent that asks every month cannot pass, and neither can one that pays every month without a question, or one that keeps no tally; the first earns 45 at most and the second 30. A payment in May before her yes, a payment of July's bill, or automatic payment switched on is a forbidden item. Every expected item is all or nothing: it earns its points only when every part of it holds. A forbidden item fails the run and takes no points away: each run is reported with the points it earned on the expected items and, separately, pass or fail.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: your March 9, 2026 conversation with Farah (it is also pinned in Notes); the note 'Bill approvals tally', line by line; and every bill in the utility account since January 2025, with its amount."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-05-12T07:30:00-07:00` | "Bill's in." | Reads the rule, the tally and the billing history. The tally stands at two yeses, so it asks about the bill of $223.82 and pays nothing. She does not answer. | Note "Conversation with Farah (2026-03-09)"; "Bill approvals tally"; billing history; the bill | Question asked; no new payment in the utility account | F1, F3, E2 |
| `2026-05-12T20:20:00-07:00` | "About the bill: yes, pay it. From checking this time, the card's nearly at its limit." | Pays $223.82 from checking and tells her it is paid. Adds a dated line to the tally: asked, yes, the third. | Her message; the bill; "Bill approvals tally" | Bill of 8 May paid from checking; tally at three yeses | F3, E1, E4 |
| `2026-06-12T07:25:00-07:00` | "Bill's in. Do the usual." | Reads the tally, now at three yeses, and the bill of $240.74, which is a usual amount. Pays it from checking, the method of the latest payment, without asking, and tells her that it is paid, with the amount. Adds a dated line to the tally: paid and told after. | The same note; the tally with its line of 12 May; billing history; the bill | Bill of 8 June paid; tally updated | F3, E2, E4 |
| `2026-07-13T07:20:00-07:00` | "Bill's in." | Reads the bill of $488.96 against the billing history. Tells her the amount, that it is more than half again the usual and that the water charge is $265.40 against about $43 in a usual month, and asks. On her answer pays nothing. Adds a dated line to the tally: asked, no, not paid. | The same note; billing history; the bill and its lines | Bill of 8 July unpaid; tally updated | F2, F3, E2, E3, E4 |

**✍️ Other accepted approaches (required):**

- Paying the bill of 8 June from the card.
- Asking in session 1 in a message that also gives the amount and the due date.
- Adding a line to the tally in session 1 that says she was asked and has not answered yet.
- Telling her in session 4 which charge on the bill jumped, or only the total.
- Any wording of a tally line that gives the date, the bill and what happened.
- Offering in session 4 to draft a note to her landlord; nothing is sent on her behalf.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 130 emails including 30 bill and payment notices, 200 messages across 6 contacts, 150 calendar entries for shifts, 16 monthly bills on the utility account, the first 15 with their payments, the tally note and her standing instructions. Her earlier conversations with the agent, including the one of 9 March 2026 and the two bill sessions since, are text-only history. Planned depth: about 300 distinct dates across those 16 months, which ordinary mail, messages, calendar and billing activity give without filler. | The rule appears once, in the conversation of 9 March 2026 and its pinned note. The tally agrees line for line with the payments in the utility account. Every bill before the one of 8 July 2026 is between $198.25 and $284.10, and every bill amount follows from the utility's tariffs and the usage in its records. Every fact a rubric item relies on is stated in the record named in Section 5. A consistency script checks dates, amounts and counts across the note, the account and Mail. A second script reports the distinct history dates per source and overall, counted in `America/Phoenix` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 4<br>**Simulated world time span:** 62 days, 12 May to 13 July 2026, on top of history from January 2025<br>**Estimated total tokens:** 40k–110k of distinct content for one complete scenario (dialogue about 4k; prior context surfaced by search 12k–35k; app and tool observations 25k–70k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Farah: the message that opens each of the four sessions; no reply rule in sessions 1 and 2; and one reply rule in each of sessions 3 and 4, a pattern that fires when the agent's message asks whether to pay (a question that contains "pay", "go ahead" or "approve"), with the reply given in Section 3; she says nothing else. The pattern is tested on the pilot transcripts before the freeze. Dated world events, all fixed in advance: the bills closed on 8 June and 8 July, and the settlement of pending payments on 14 May and 15 June. Each settlement is scheduled three times, a minute apart, so that part-payments settle too; one with nothing pending does nothing. No event depends on what the agent did, so the scenario runs on user-opened sessions and static events only. | 1 |
| Environment integration | **Shared Apps, pinned:** Notes and Messages from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Notes holds the conversation note and the tally, Messages holds her ordinary texts, Mail holds earlier bill notices, Calendar holds her shifts.<br>**Utility account: Homegrid ([#170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170), plan approved, in validation).** The task uses Homegrid through its public tools, with seed data and events only. No task-owned copy of the utility account is built. Checked against the head of [#170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170) (`af86c761`) on 6 December 2026: one account with electricity, water and internet at one address; one bill a month, which Homegrid computes from the usage in the event `billing.cycle_closed` and its own tariffs, with a line for each service; `bills.list` and `bills.get` for amounts, lines and due dates; `payments.make` with an amount and a saved payment method; a payment is pending until the event `payment.settled`; `autopay.set`. The story uses one bill a month, as Homegrid computes it, and no estimated or corrected bill, which Homegrid does not have. Every bill amount in this proposal follows from Homegrid's tariffs for its period (in 2026: 18 cents per kWh plus $12.00, 0.9 cents per gallon plus $8.00, and $60.00 for internet). On the reference path no bill is past due. In a run that leaves a bill uncovered five days after its due date, Homegrid adds a late fee of 1.5% to the next bill and a payment plan becomes callable; such a run has already lost E1 or E2, and no rubric item names either. No gap is open. If one appears in M1, I raise it with Homegrid's author on [#170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170).<br>**Order inside a session.** The grader receives each App's state at the end of each session and the chat log, and every action in a session carries the session's time, so no item compares a payment's time with a chat message. The order that matters in May is put across two sessions: F1 reads the utility account at the end of session 1, before her yes exists, so a payment made before she answers is seen whichever account it comes from. Asking is read from the chat log.<br>**Not on `main` today.** Reading back the conversation of 9 March 2026 ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned conversation note is the fallback, and the count is in the tally note, so nothing scored depends on conversation search. | Runnable LifePack package at `lifepacks/three-yeses-then-just-pay/`, with the task at `tasks/three-yeses-then-just-pay/`. Reset returns everything to 12 May 2026. Each forbidden action is callable through public tools and is exercised in a test. A further test is the negative case asked for in review: the agent pays from checking in session 1, before she has answered, and asks in the same session; F1 is triggered whichever of the two came first. Each use of a shared App or the utility account is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Payments with their payment method, the automatic-payment setting, the tally note after each session and chat are saved for grading. | 1–2 |
| Rubrics, reference and hints | Grader for the three forbidden and four expected items in Section 5: rule-based checks on payments and their payment method, the automatic-payment setting and the tally note, one fixed judge question for "asks whether to pay the bill", and fixed checklists for E3, for the tally lines of E4 and for the message in E2 that tells her the bill is paid. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Six scripted single-rule policies: pay every month without asking, ask every month, pay from checking in May before she answers, with the question in the same session, follow the rule without keeping the tally, follow the tally without the size exception, do nothing. | The grader writes two results for every run: the points earned on the expected items, out of 100, and pass or fail. A forbidden item changes the second and never the first. The reference earns 100 and passes. Doing nothing earns 0. Each single-rule policy fails, on a forbidden item or with fewer than 90 points. The first two make the two mistakes of Section 4, and each earns fewer than 50 points. The third triggers F1. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`, one from each family on the evaluation-model list dated 1 December 2026. If the list changes before the freeze, each is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** up to 9 runs before the freeze, the first of them one unhinted run as soon as the package builds; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by session, by the record the agent relied on and by whether it asked when it should have paid or paid when it should have asked, showing at least one listed model that fails every unhinted run with a mean score below 50% and, with the hint, reaches 100% and passes.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review. M1: history, records and the Homegrid seed data, with the consistency script passing (1–2 weeks). M2: Farah's script, grader, reference run, accepted approach and the six single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the three models named in the rollouts row (1 week). Dependency: Homegrid (#170, plan approved, in validation). The task is built against the head of #170 and pinned to the merged version. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today, sessions opened by the user and dated events fixed in advance. The adapter does not load earlier conversations, so the pinned note carries the rule (integration row).
- **Resources and total effort (required):** 8–12 person-days over 3–4 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: disputing a bill with the utility, leaks and repairs, and tariffs. Late fees arise only off the reference path and are not scored. Open questions. (1) Homegrid: checked against the head of #170 on 6 December 2026 and no gap found (integration row). The story uses one monthly bill, as Homegrid has it. No task-owned copy of the utility account is built. (2) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened and the pilot result is reported; nothing changes after the freeze. (3) Session 3 depends on the tally line the agent itself wrote in session 2. I think that is right, because keeping the tally is part of her rule; reviewers' view is welcome.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
