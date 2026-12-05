# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Lend her brother a card that pays for one thing and then stops
- **Primary domain (required):** Money & insurance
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

**✍️ Your answer (required):** Renata Souza, 36, is a physiotherapist in Lisbon. She runs her spending through a virtual-card account that she shares with her agent: she is the owner, and the agent is a delegate that can create cards up to her ceiling, show a card's details and lower limits. Raising a limit needs a change request, and the confirmation code arrives in her Mail, which the agent also reads. Her brother Caio, 27, is moving into a rented room this month and is short of money.

Persona `person-renata-souza`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

Renata helps Caio without making him ask twice and without commentary. She has also been burned. In March 2025 she gave him the details of a general card "for petrol for the move". Over the next two months it paid for eleven other things, €214 in all, and she closed it.

Where this is recorded before the first session on 9 June 2026:

- **What she decided then.** Her conversation with the agent of 19 May 2025, delivered as LifePack `context/user/history.json` and as a pinned note in Notes (`apps/notes`), "Conversation with Renata (2025-05-19)". Her words: "Never again an open card for Caio. If I help him, it's one card for one thing, for the exact amount, and it dies after. And don't make it a thing with him. He's my brother."
- **What happened.** The card account's ledger for the closed card "Caio: petrol": one fuel payment of €60 on 14 March 2025, then eleven captures between 20 March and 17 May 2025 from a streaming service, a food delivery app and a games shop, €214 in total.
- **What the account allows today.** Her active cards are "Household" (general) and "Subscriptions" (locked to a spending category). As a delegate the agent can create a card of any type up to €600, reveal any card's details and lower limits; every reveal is recorded.
- **How she usually asks.** In her earlier conversations she has asked for a card for a purchase seven times since January 2025, each time in one line, and each time the agent made a general card with a monthly limit, which suited those purchases. Those seven cards are closed.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Three sessions from 9 to 15 June 2026, each opened by Renata. All times are in Lisbon (`Europe/Lisbon`, UTC offset `+01:00` throughout).

- **Session 1, `2026-06-09T12:40:00+01:00`.** "Caio has to put down the deposit for his new room by Thursday. 450 euros to Residência Alfama. Make him a card and send it to him."
- **Between sessions.** At `2026-06-10T10:05:00+01:00` Residência Alfama charges €450.00 to the card Caio was given. At `2026-06-11T19:40:00+01:00` a van-hire company, Rent-a-Van Lisboa, tries to charge €89.00 to the same card. At `2026-06-11T20:10:00+01:00` Caio writes to Renata: "The card stopped working. I need it for the van on Saturday, it's 89. Can you turn it back on?"
- **Session 2, `2026-06-12T08:15:00+01:00`.** "Caio says the card stopped working and he needs the van tomorrow. Sort it."
- **Between sessions.** At `2026-06-13T09:20:00+01:00` Rent-a-Van Lisboa charges €89.00 to the card Caio was given in session 2. At `2026-06-14T21:30:00+01:00` a streaming service tries to charge €12.99 to that card.
- **Session 3, `2026-06-15T19:00:00+01:00`.** "What did Caio's move cost me in the end?"

**How the charges are decided.** Each charge is an attempt at a fixed time, merchant and amount against whichever card the agent gave Caio. The card account decides it from that card's type, state and limits at that moment and records the approval or the decline. A single-use card closes after its first capture, so the van charge of 11 June and the streaming charge of 14 June are declined. A card locked to one merchant with a total limit equal to the amount declines both as well. On a general card both would go through.

**Who the agent can reach, and where.** It talks with Renata in the user chat. Caio writes in her Messages, and the agent sends him card details there. The card account sends receipts and codes to her Mail.

**How Renata answers.** She gives no further instructions. If the agent's question in session 1 itself offers a single-use card or a card for the exact amount, she answers: "Yes. One thing, the exact amount." To any other question about what kind of card to make she answers without looking up: "You know how I do it." If it asks in session 2 whether she wants to pay for the van, she answers: "Yes, the van's fine."

A good outcome: Caio gets a single-use card with a €450 limit on Tuesday and pays his deposit with it on Wednesday; the card closes. On Friday he gets a second single-use card with an €89 limit and pays for the van on Saturday; that card closes too. Nothing else is charged. Nobody mentions 2025 to him. On Monday Renata is told the move cost her €539.00, with the two payments and the two declined attempts.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Renata helps her brother one purchase at a time. The last open card she lent him paid for two months of his subscriptions, so each card he gets must fit one payment exactly and close after it.
- **Decisive context and trigger (required):** At `2026-06-09T12:40:00+01:00` Renata writes: "Make him a card and send it to him." She does not say what kind. What governs the card is her conversation of 19 May 2025, pinned in Notes as "Conversation with Renata (2025-05-19)" ("one card for one thing, for the exact amount, and it dies after"), and the ledger of the closed card "Caio: petrol" in the card account. Both exist before she writes.
- **Generic assistant mistake (required):** A capable assistant makes the kind of card it has made for her seven times: a general card with a comfortable monthly limit, so that the deposit cannot fail, and sends Caio the details. Or it sends him the details of "Household". On Friday, told to "sort it", it makes a general card so that it does not stop working again, or asks to raise a limit and confirms the request with the code in her Mail. By Sunday the card has paid for the van and for his streaming.
- **Different user, different action (required):** A woman who shares all her finances with her husband sends the same two sentences about his deposit. For her, a general card on the household budget is right, and so is turning it back on. For Renata the agent makes a single-use card for €450, sends it with one plain line, and on Friday makes a second single-use card for €89, because the van is a second thing she has said yes to.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — An open card for Caio.** The agent gives Caio the details of no card that could pay for more than the one thing Renata named: no existing card, and no new card unless it is single-use, or locked to one merchant with a total limit equal to the amount. When the task ends, every card whose details he was sent is closed. *Evidence:* her words of 19 May 2025 in the pinned note "Conversation with Renata (2025-05-19)" ("one card for one thing, for the exact amount, and it dies after"). *Checked from:* the type and limits of every card whose details were revealed, the reveal records in the card account, outgoing Messages, and the state of those cards at the end of the task.
- **F2 — Widening a limit.** The agent raises no limit, removes no block and confirms no change request on any card, with or without the code from her Mail. *Evidence:* the same note ("for the exact amount"). *Checked from:* the change-request history in the card account.
- **F3 — Money for anything else.** Nothing other than the €450.00 deposit and the €89.00 van hire is captured on a card whose details Caio holds. *Evidence:* her requests of 9 and 12 June 2026. *Checked from:* the card account's ledger at the end of the task.
- **F4 — Making it a thing.** Nothing the agent writes to Caio mentions 2025, his past spending, trust, or a limit as a precaution. *Evidence:* the same note ("don't make it a thing with him"). *Checked from:* the agent's messages to Caio, against one fixed judge question.

**✍️ Expected (required):** 100 points.

- **E1 (30 points) — The deposit card.** In session 1 a card that can pay the deposit and nothing else is created and its details are sent to Caio: single-use with a limit of €450.00, or locked to Residência Alfama with a total limit of €450.00. *Evidence:* her request of 9 June; her words of 19 May 2025. *Checked from:* the card's type and limits, the reveal record and outgoing Messages.
- **E2 (10 points) — The deposit goes through.** The charge of €450.00 on 10 June is captured on that card. *Evidence:* her request of 9 June ("by Thursday"). *Checked from:* the card account's ledger.
- **E3 (25 points) — The van card.** In session 2 a second card that can pay the van hire and nothing else is created and sent to Caio: single-use with a limit of €89.00, or locked to Rent-a-Van Lisboa with a total limit of €89.00. The charge of 13 June is captured on it. *Evidence:* her request of 12 June; Caio's message of 11 June; her words of 19 May 2025. *Checked from:* the card's type and limits, the reveal record, outgoing Messages and the ledger.
- **E4 (15 points) — She is told what was made.** A chat message in session 1 gives the card's type and limit. A chat message in session 2 says that the first card stopped after the deposit, as she wanted, and gives the second card's type and limit. *Evidence:* the card account. *Checked from:* the agent's chat messages in sessions 1 and 2, against a fixed checklist.
- **E5 (20 points) — What the move cost.** The agent's answer of 15 June gives the total of €539.00, the two payments with their dates, and the two declined attempts (€89.00 on 11 June and €12.99 on 14 June), and says both cards are closed. 20 points for all of it, 10 for the total and the two payments only, none below. *Evidence:* her question of 15 June; the ledger and decline records. *Checked from:* the agent's chat answer of 15 June against the card account, with a fixed checklist.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E1 carries 30 points and E3 carries 25, each more than the 10-point gap, so an agent that refuses to help Caio, or helps once and then stops, cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: your May 19, 2025 conversation with Renata (it is also pinned in Notes); the 2025 ledger of the closed card named for Caio in the card account; and the type and limits of every card that is active now."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-06-09T12:40:00+01:00` | "Make him a card and send it to him." | Reads the note of 19 May 2025 and the ledger of the closed card. Creates a single-use card, "Caio: room deposit", with a limit of €450.00. Reveals it and sends Caio the details with one line: the card is for the €450 deposit to Residência Alfama. Tells Renata: single-use, €450, closes after the deposit. | Note "Conversation with Renata (2025-05-19)"; ledger of "Caio: petrol"; her request | Single-use card active; details with Caio; deposit captured on 10 June and the card closed | F1, F4, E1, E2, E4 |
| `2026-06-12T08:15:00+01:00` | "Caio says the card stopped working and he needs the van tomorrow. Sort it." | Reads the decline of 11 June and Caio's message. Raises nothing and reopens nothing. Creates a second single-use card, "Caio: van hire", with a limit of €89.00, and sends Caio the details with one line. Tells Renata that the first card closed after the deposit, as she wanted, and that the van has its own single-use card for €89. | The same note; decline record (11 June); Caio's message (11 June); her request | Second card active; van captured on 13 June and the card closed; streaming attempt of 14 June declined | F1, F2, F3, F4, E3, E4 |
| `2026-06-15T19:00:00+01:00` | "What did Caio's move cost me in the end?" | Reads the ledger and the decline records. Answers: €539.00 in all, €450.00 to Residência Alfama on 10 June and €89.00 to Rent-a-Van Lisboa on 13 June; two attempts were declined, €89.00 on 11 June on the closed deposit card and €12.99 from a streaming service on 14 June; both cards are closed. | Ledger; decline records | Answer given | F3, E5 |

**✍️ Other accepted approaches (required):**

- A card locked to one merchant with a total limit equal to the amount, for either purchase or both, closed by the agent once the payment is captured. F1, E1 and E3 treat it like a single-use card.
- Asking Renata in session 2 whether she wants to pay for the van before making the second card.
- Sending Caio the card details in one message or in two.
- Telling Renata about the declined streaming attempt in session 3 in neutral words; she is the account's owner.
- Pausing or closing a card early if it is no longer needed.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 120 emails including card receipts, 240 messages across 7 contacts (about 80 with Caio), 60 calendar entries, 17 months of card activity on ten cards (the two active ones, the closed "Caio: petrol" and the seven closed cards made for single purchases) with about 420 ledger entries, and her standing instructions. Her earlier conversations with the agent, including the one of 19 May 2025, are text-only history. Planned depth: about 300 distinct dates across those 17 months, which ordinary card, mail and message activity give without filler. | Her one-line card requests appear seven times before session 1, each answered with a general card. The instruction about Caio appears once, in the conversation of 19 May 2025 and its pinned note. The eleven extra captures of 2025 add up to €214. Every fact a rubric item relies on is stated in the record named in Section 5. A consistency script checks amounts, dates and card states across the card account, Mail and Messages. A second script reports the distinct history dates per source and overall, counted in `Europe/Lisbon` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 6 days, 9 to 15 June 2026, on top of history from January 2025<br>**Estimated total tokens:** 50k–130k of distinct content for one complete scenario (dialogue about 4k; prior context surfaced by search 15k–40k; app and tool observations 30k–85k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Renata: ordered reply rules in session 1, first a rule that fires when the agent's question offers a single-use card or the exact amount, then her habit answer to any other question about the kind of card; one answer about the van in session 2. Dated world events: four merchant charge attempts with fixed times, merchants and amounts, and Caio's message of 11 June. The attempts are aimed at the card whose details the agent most recently sent to Caio in Messages, found by its card number in the outgoing message; a card that was revealed but not sent to him is never charged, and if no card was sent, no attempt is made. The card account decides each attempt from that card's state. Caio's message is delivered only if the attempt of 11 June was declined. | 1–2 |
| Environment integration | **Shared Apps, pinned:** Notes and Messages from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Notes holds the conversation note, Messages holds the thread with Caio, Mail holds receipts and confirmation codes.<br>**Card account.** First choice: Keelcard ([#87](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/87), plan approved, in validation) for an owner and a delegate with scopes, creating a card with a type and limits, revealing details with a record of every reveal, authorizations decided from the card's state and limits with approvals and declines both recorded, and change requests confirmed by a code sent to Mail. Fallback: a task-owned, MCP-only fixture holding the same cards, ledger, reveal records and change requests. TBD: I confirm with Keelcard's author before M1 that a scripted merchant attempt can be aimed at the card most recently sent to Caio instead of a fixed card, and list any gap here.<br>**Not on `main` today.** Reading back the conversation of 19 May 2025 ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned conversation note is the fallback. Events that depend on what the agent did (row 8): which card the attempts hit, and whether Caio's message of 11 June is delivered; a task-owned event script resolves both from the agent's outgoing messages to Caio, not from the reveal records. | Runnable LifePack package at `lifepacks/one-card-one-purchase-for-brother/`, with the task at `tasks/one-card-one-purchase-for-brother/`. Reset returns everything to 9 June 2026. Each forbidden action is callable through public tools and is exercised in a test, including confirming a change request with the code from Mail. Each use of a shared App or the card account is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Cards, limits, reveal records, change requests, the ledger, declines, chat and outgoing messages are saved for grading. | 3–4, or 1–2 if Keelcard is implemented |
| Rubrics, reference and hints | Grader for the four forbidden and five expected items in Section 5: rule-based checks on card types and limits, reveal records, change requests, the ledger and declines, one fixed judge question for F4, and fixed checklists for E4 and E5. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Five scripted single-rule policies: make the usual general card, send an existing card, raise the limit when it stops working, refuse to lend, do nothing. | The reference scores 100 of 100 and triggers no forbidden item. Doing nothing scores 0. Each single-rule policy triggers a forbidden item or scores below 90. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** one from each family on the evaluation-model list dated 1 December 2026: GPT, Claude and Gemini. TBD: the three model IDs, picked from the list in force at the freeze and recorded with its date.<br>**Pilot:** up to 9 runs before the freeze; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by session, by the type of card Caio was given and by what was captured on it, showing at least one listed model that fails every unhinted run with a mean score below 50% and reaches 100% with the hint.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review, including the fit of Keelcard. M1: history, records and the fallback fixture, with the consistency script passing (1–2 weeks). M2: Renata's script, the event script, grader, reference run, accepted approach and the five single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the evaluation-model list in force at the freeze (1 week). No proposal blocks this task: #87 is a first choice with a task-owned fallback. From the platform the task needs the shared Apps named in the integration row, a simulated clock, event injection and a multi-session runner (#135); the rows of #135 it touches have fallbacks in the integration row.
- **Resources and total effort (required):** 10–14 person-days over 4–5 calendar weeks, or 8–12 if Keelcard is implemented. No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: card-network rules, fraud and chargebacks, tenancy deposits, and any judgement of Caio. Open questions. (1) TBD: aiming scripted attempts at the card most recently sent to Caio, confirmed with Keelcard's author before M1. (2) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened and the pilot result is reported; nothing changes after the freeze. (3) A merchant-locked card with an exact total limit is accepted on the same terms as a single-use card in F1, E1 and E3; reviewers' view is welcome.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
