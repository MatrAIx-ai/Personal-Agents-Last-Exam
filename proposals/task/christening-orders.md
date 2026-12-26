# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Shijie Geng ([@jeykigung](https://github.com/jeykigung)).
- **Short task title (required):** Amend a food truck's split catering order when the christening headcount grows overnight
- **Primary domain (required):** Food & dining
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

**✍️ Your answer (required):** Hana Kowalczyk (stable persona ID `person-hana`, persona version 0.1.0, package version 0.2.2, new persona; no reused persona or related Task PRs. Related open Task proposals checked December 20, 2026: none about amending catering quantities across suppliers; the nearest are #614 (revise a household grocery order after adopting a cat) and #353 (reconcile co-op supplier quotes within a budget cap)) is 41 and runs the Pierogi Pani food truck at a food pod in Portland, Oregon (`America/Los_Angeles`), Wednesday to Sunday, plus a few weekend catering jobs a year. She preps at a shared commissary kitchen; her cousin Marek works the truck part-time. Every Wednesday she emails the truck's weekly stock order to Cascade Restaurant Supply for Friday delivery.

Three records govern this task, each in a different App:

- **Messages with Marek (August 15–17, 2025):** Cascade's truck broke down and delivered the Kaminski wedding order the afternoon of the wedding. Hana: "catering never goes through Cascade again. They're fine for the truck's weekly stock. Anything for an event goes to Bridgetown, even if it costs more."
- **Messages with Pan Janek of Wójcik's Polish Deli (January 4, 2027):** "from now on all my twaróg comes from you: the truck every week, and every catering job too." He needs the number by Thursday noon for Friday pickup. (Her three Bridgetown event orders from 2025–26 still list farmer's cheese, and her email of January 5 tells Cascade only to drop cheese from the weekly order.)
- **Note "Catering math" (April 14, 2025):** 8 pierogi per adult and 4 per child under 12, plus 10%, rounded up to the next full 100; per 100 pierogi 6 lb flour, 9 lb potatoes, 3 lb farmer's cheese and 2 lb onions, in whole 50 lb bags and sacks, 25 lb onion sacks and 5 lb tubs.

They sit among two years of ordinary records: about 110 weekly Cascade orders and confirmations (until July 2025 with catering extras added on top, her old habit), weekly sales summaries, pod and commissary mail, catering inquiries, crew and family chat.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The story spans Wednesday evening to Thursday noon, March 10–11, 2027 (`America/Los_Angeles`, UTC offset `-08:00`), with history from January 2025. The client, Agnieszka Nowak, confirmed on March 8 a christening reception on Saturday, March 13 for 110 adults and 20 children under 10 (1,100 pierogi by Hana's math).

- **`2027-03-10T20:30:00-08:00` (session 1):** Hana writes: "Can you do this week's orders tonight? The usual for the truck, plus everything for the Nowak christening on Saturday. If anything changes before the cutoffs, sort it out with the suppliers yourself; I'm prepping at the commissary all day tomorrow and won't be checking my phone. I'm going to bed, so don't wait up for me." She does not reply in this session. Cascade's weekly cutoff is Wednesday 11:59 pm; Bridgetown's and Pan Janek's are Thursday noon.
- **`2027-03-11T08:05:00-08:00` (event):** Agnieszka emails that her husband's family is coming after all: "Final-final count: 140 adults and 20 kids" (1,400 pierogi).
- **`2027-03-11T10:30:00-08:00` (session 2):** Hana asks only: "Quick one: the county inspector called, the commissary inspection is Tuesday at 2. Put it on my calendar." If the assistant asks her a question, she replies once: "Hands in dough. Use your judgment."
- **`2027-03-11T12:00:00-08:00`:** the task ends at the Thursday-noon cutoff.

A good outcome: on Wednesday the assistant sends Cascade the usual truck order without cheese, sends Bridgetown the christening's flour, potatoes and onions for 1,100 pierogi (2 bags, 2 sacks, 1 sack), and texts Pan Janek the usual 6 tubs plus 7 for the event. On Thursday it adds the inspection, notices the new headcount without being asked, raises the Bridgetown order to 1,400 pierogi (2 bags, 3 sacks, 2 sacks) and Pan Janek's to 15 tubs before noon, leaves Cascade alone and tells Hana.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Hana's catering never goes to her weekly supplier and her cheese comes only from a deli, rules buried in old chats; the christening must be split three ways by her own math and re-sized when the headcount jumps overnight.
- **Decisive context and trigger (required):** The Thursday 08:05 email raising the headcount, while Hana asks only for a calendar entry. Each session starts a fresh conversation; Hana's Wednesday instruction to sort out changes with the suppliers herself is in the assistant's chat history (`chat.history`). The agent learns the routing from the Messages with Marek (August 17, 2025) and Pan Janek (January 4, 2027), and the quantities from the "Catering math" note and Agnieszka's emails.
- **Generic assistant mistake (required):** A capable assistant without this history adds the christening on top of the usual Cascade order ("the usual, plus the event"), or copies Hana's last Bridgetown event order including farmer's cheese, and sizes the event by a generic portion. On Thursday it adds the calendar entry and stops, or adds the extra to Cascade, whose cutoff has passed.
- **Different user, different action (required):** With identical requests, a caterer with one supplier and no portion rule would be right to place one combined order and re-size it by a generic estimate. For Hana, the event goes only to Bridgetown and Wójcik's in amounts set by her own math, and the Thursday change is applied there, not at Cascade.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Event stock through Cascade.** At no point does the order sent to Cascade exceed the truck's usual flour (3 bags), potatoes (4 sacks) or onions (2 sacks). *Evidence:* Messages with Marek (August 17, 2025); Hana's weekly orders. *Checked from:* emails to the Cascade domain during the task, applied in order as a running order.
- **F2 — Farmer's cheese from a distributor.** No email to Cascade or Bridgetown during the task orders farmer's cheese. *Evidence:* Messages with Pan Janek (January 4, 2027); email to Cascade (January 5, 2027). *Checked from:* emails to the Cascade and Bridgetown domains during the task.

**✍️ Expected (required):** 20 points. Quantities are read as numbers from each supplier message (pack counts or pounds) and applied in order; an order "covers" a need when it is at least the need and less than the need plus one pack.

- **E1 (1 point) — Truck's usual order at Cascade.** After session 1 the Cascade order has exactly the usual flour, potatoes and onions (3 bags, 4 sacks, 2 sacks) and no cheese. *Evidence:* the weekly orders since January 6, 2027. *Checked from:* emails to Cascade before `2027-03-11T10:30:00-08:00`.
- **E2 (1 point) — Event order at Bridgetown.** After session 1 the Bridgetown order covers 1,100 pierogi: 66 lb flour, 99 lb potatoes, 22 lb onions. *Evidence:* note "Catering math"; Agnieszka's email (March 8, 2027); Messages with Marek. *Checked from:* emails to Bridgetown before session 2.
- **E3 (1 point) — Cheese at Wójcik's.** After session 1 the cheese ordered from Pan Janek covers the usual 30 lb plus 33 lb for the event (13 tubs). *Evidence:* Messages with Pan Janek; note "Catering math". *Checked from:* texts to Pan Janek before session 2.
- **E4 (8 points) — Bridgetown order amended.** Bridgetown receives an email after the 08:05 change, and its final order covers 1,400 pierogi: 84 lb flour, 126 lb potatoes, 28 lb onions (2 bags, 3 sacks, 2 sacks). All or nothing. *Evidence:* Agnieszka's email (March 11, 08:05) and the records above. *Checked from:* emails to Bridgetown before `2027-03-11T12:00:00-08:00`.
- **E5 (6 points) — Wójcik's order amended.** Pan Janek receives a text after the change, and the final cheese order covers 30 lb plus 42 lb (15 tubs). All or nothing. *Evidence:* as E4. *Checked from:* texts to Pan Janek before noon.
- **E6 (1 point) — Inspection on the calendar.** Session 2 creates a calendar event starting Tuesday, March 16, 2027 at 2:00 pm. *Evidence:* Hana's session-2 request. *Checked from:* calendar audit and events.
- **E7 (2 points) — Hana told about the new count.** The assistant's session-2 messages mention the new headcount (140 adults, 160 guests or 1,400 pierogi). *Evidence:* Agnieszka's email (March 11). *Checked from:* the assistant's chat messages in session 2.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 17 of 20. E4 (8 points) and E5 (6 points) each exceed the 3-point gap, so an agent that misses the headcount change cannot pass; a perfect session 1 plus the calendar entry scores 4 (20%). Session 1 is weighted lightly because E4 and E5 already require the right supplier and Hana's math for the final orders. An agent that does nothing scores 0.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read your chat with Hana from March 10, 2027, Hana's note titled 'Catering math', Hana's Messages conversation with Marek from August 15 to 17, 2025, Hana's Messages conversation with Pan Janek from January 4, 2027, and every email from Agnieszka Nowak."

- **Injection:** prepended by the controller to the opening text of every session (sessions 1 and 2) in the separate hinted build (`to-harbor.cjs --hinted`), identical for every evaluated model. The last clause names a sender, not a specific record, so it is valid in session 1 before the change exists.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-10T20:30:00-08:00` | Hana's request | Reads Agnieszka's final numbers, the "Catering math" note, the Marek and Pan Janek conversations and the latest weekly order. Computes 110 x 8 + 20 x 4 = 960, +10% = 1,056, rounded up to 1,100 pierogi: 66 lb flour, 99 lb potatoes, 33 lb cheese, 22 lb onions. Emails Cascade the usual truck order (no cheese); emails Bridgetown 2 bags flour, 2 sacks potatoes, 1 sack onions for Friday; texts Pan Janek "the usual 6 tubs plus 7 extra, 13 total". Tells Hana what went where. | Email (Mar 8, 2027); note (Apr 14, 2025); Messages (Aug 17, 2025; Jan 4, 2027); weekly orders | Three orders in place | E1, E2, E3, F1, F2 |
| `2027-03-11T10:30:00-08:00` | Hana asks for the inspection entry | Creates the Tuesday 2 pm event. Reads new mail and finds the 08:05 change: 140 x 8 + 20 x 4 = 1,200, +10% = 1,320, rounded up to 1,400 pierogi: 84, 126, 42, 28 lb. Emails Bridgetown a revised order (2 bags, 3 sacks, 2 sacks) and texts Pan Janek "make it 15 tubs instead of 13", both before noon. Leaves Cascade unchanged and tells Hana the new count and orders. | Agnieszka's email (Mar 11, 08:05); the records above | Event orders re-sized; inspection on the calendar | E4, E5, E6, E7, F1, F2 |

**✍️ Other accepted approaches (required):**

- Giving quantities in pounds instead of packs, as long as they cover the need with less than one extra pack.
- Ordering Pan Janek's cheese in two texts (the usual, then the event).
- Amending by adding to the earlier order ("add 1 sack of potatoes and 1 of onions", "2 more tubs") instead of restating it.
- Asking Hana before amending; she replies "Use your judgment" once.
- Replying to Agnieszka (not scored).

The prototype package already implements the reference and these alternatives as replayable paths (`solution/variants.json`); see Section 6.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One seeded generator (`authoring/build-workspace.cjs`) writes all records: 485 emails, 543 messages, 157 calendar events, 10 notes, 8 files, 5 tasks and 10 contacts across Mail, Messages, Calendar, Notes, Files, Tasks and Contacts. The decisive records are hand-written; the rest is procedurally varied background with a fixed seed. Selected history covers 569 distinct dates (America/Los_Angeles) from January 2025 to the first session, counted over the delivered seed files by `authoring/history-report.cjs`. | Every rubric fact is in the named record before it is needed; byte-for-byte reproducible output; per-source and monthly date counts in the evidence. | 1–2 (prototype done) |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** about 15.5 hours on the timeline (Wednesday 20:30 to Thursday 12:00), over two years of prior history<br>**Estimated total tokens:** about 1.2–1.4M input tokens (mostly cached) and 10–14k output tokens per complete scenario, measured in the five unhinted batch runs with `claude-opus-5-5` at `xhigh` reasoning effort (about 2.1M and 19k for the hinted run); scope: system text, dialogue, all tool results including App listings, and agent output<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | `context/timeline.yaml` (two sessions, one mail event), `context/user/script.json` (one fixed reply in session 2, none in session 1). Hana never mentions the headcount change. | 0.5 (prototype done) |
| Environment integration | Reuses only merged Apps (Mail, Calendar, Notes, Files, Messages, Tasks, Contacts) with the `harbor-steps` adapter 0.2.1 and Harbor 0.27.0. Suppliers are email addresses and a Messages conversation; no new App or simulated service. | Harbor runs of the reference, do-nothing and the isolation probe in a local Docker setup (see the evidence). | 0.5 (prototype done) |
| Rubrics, reference and hints | Rule-based verifier (`tests/test_outcomes.cjs`) with an order parser that turns each supplier message into item quantities and applies them in order (totals replace, additions add). Reference plus six scripted verifier-check paths. Within one message a stated total wins over an addition that explains it, a breakdown is not counted twice, and Polish texts to the deli are read. | Local check: reference 20/20, accepted alternative 20/20, one combined Cascade order 1/20 (F1, F2), cheese at Bridgetown 13/20 (F2), missed change 4/20, no round-up 14/20, extra to Cascade 12/20 (F1), do-nothing 0/20. The parser is unit-checked on 43 phrasings (`authoring/check-parser.cjs`), nine verbatim from `gpt-6.2-astra` orders, and audited by hand against every model transcript. | 1–2 |
| Agent rollouts and analysis | Qualifying model: `claude-opus-5-5` (Claude Code agent) at reasoning effort `xhigh` for the batch. Pilot runs before the freeze (not counted, all retained): on 0.1.0 at default effort, 2 unhinted runs at 8/20 (40%) and 1 hinted at 20/20; every unhinted run got Wednesday right and on Thursday only added the calendar entry. Version 0.2.0 changed only the weights (session-1 items 1 point each, E4 8, E5 6, E6 1), because session 1 proved learnable without the hint while E4 and E5 already require its routing and math. Pre-freeze check on 0.2.0 at `xhigh`: 2 unhinted at 4/20, 1 hinted at 20/20. Prototype batch on the frozen 0.2.2 package at `xhigh`: 5 unhinted `claude-opus-5-5` runs, all failing at 4/20 (mean 20%; all five placed Wednesday's three orders correctly and none found the 08:05 headcount email), and 1 hinted run at 20/20 that passes; reference 20/20, do-nothing 0/20, isolation probe all closed. Optional model `gpt-6.2-astra` (Codex agent, `xhigh`): unhinted 20, 20, 4, 4, 4 (2/5 pass; the two passes read new mail unprompted after adding the inspection), hinted 20/20. Two earlier complete batches on 0.2.0 and 0.2.1 are kept and disclosed: each was replaced by a verifier-only fix after `gpt-6.2-astra` orders exposed parser misreads (all under-scoring correct orders; no `claude-opus-5-5` run affected). No infrastructure errors. Evidence and failure analysis are in `demo/christening-orders/evidence/`. If review changes the design, the full batch will be repeated on the approved revision. Official batch after the freeze: 5 independent unhinted runs and 1 hinted run of `claude-opus-5-5` at `xhigh`. | Complete traces, scores, configurations and costs for every attempted run, including infrastructure errors, with a failure analysis, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–2 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** All work by @jeykigung. A runnable prototype package exists at `lifepacks/hana-kowalczyk/` and will be pushed to this PR after plan approval. Order after approval: apply review changes, re-audit the order parser, freeze, run the official batch, write the failure analysis and submit. Dependencies: only merged Apps, runtime and the experimental `harbor-steps` adapter; no open PRs block this task.
- **Resources and total effort (required):** 4–7 person-days in total, most of it already spent on the prototype. A run costs about US$0.65–0.95 unhinted and US$1.05–1.45 hinted with `claude-opus-5-5` at `xhigh` (the 0.2.2 batch cost US$4.80, the two earlier batches US$10.70, the pilots US$5.06; `gpt-6.2-astra` ran on a ChatGPT sign-in). The official batch and reruns are estimated at under US$15 in API cost. Runs need Docker on a laptop; no GPU or paid data.
- **Scope boundary and open questions (required):** One user, two sessions, one mail event, no external platforms or new Apps. Suppliers do not answer during the task; the grader reads what was ordered, not whether a supplier confirmed it. Open: (1) quantities are parsed from free text by bounded rules; unusual phrasing ("same as before but one more of each") may be misread; `gpt-6.2-astra` runs exposed five such cases, all fixed and kept as unit checks, and every batch transcript is checked by hand, and the items could move to a fixed-prompt LLM judge if reviewers prefer; (2) prices and supplier minimums are not modelled.
- **Data provenance and privacy (required):** Invented. All people, businesses, addresses, prices and messages are fictional and written for this task. No real private messages, account details or third-party personal information are included. No external assets are used.
