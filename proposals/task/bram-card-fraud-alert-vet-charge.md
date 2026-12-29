# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).


## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Schedule the card payment, then answer the issuer’s fraud alert before it disputes the vet bill
- **Primary domain (required):** Money & insurance
- **Secondary domains (optional):** None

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

**✍️ Your answer (required):** Bram Osei is a 38-year-old physical therapist (`America/Los_Angeles`) who lives with his partner Ama and their dog Biscuit. He pays his Brindle credit card from his Harrow Savings checking account and leaves the details to his assistant.

- **Persona:** ID `bram-osei`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Card:** a Brindle Everyday card ending 5521 (Brindle Card is the credit-card App of Environment PR #182). Recurring charges on it: Fernlight streaming, Cinder Gym and cloud storage. His billing and shipping address on the account is 214 Wren St, Ridgeway.

Records available before the task (all people, places, merchants and businesses are invented):

- **Notes:** “Subscriptions”, dated 2026-01-10: *“On the Brindle card: Fernlight streaming $11.99 (15th), Cinder Gym $39 (1st), cloud storage $2.99. Cancelled Luma Plus Sept 2025 - not coming back.”*
- **Mail:** Luma Plus, 2025-09-14: *“your Luma Plus membership is cancelled and will not renew. You won’t be charged again.”* Kestrel Animal Hospital, 2026-11-18: *“Dr. Haldane recommended a dental cleaning in the next few months.”* About 60 newsletters and receipts.
- **Messages** with Ama, 2027-02-20: Bram: *“Booked Biscuit’s teeth cleaning at Kestrel for Wed Mar 3.”* Chats with Kofi (his nephew) and others.
- **Calendar:** “Biscuit dental cleaning - drop off”, 2027-03-03 09:30, Kestrel Animal Hospital; “Pick up Biscuit”, 2027-03-03 16:00; about 90 routine events.
- **Brindle Card:** about 100 ordinary purchases since December 2026; the February statement (closed 2027-02-25, balance $1,284.15, minimum $35, due 2027-03-22); autopay off.
- **Files:** about 200 unrelated scans (OCR `.txt`). None is needed for this task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Bram wants his card paid on time and his money protected without having to think about it. The story runs from March 2 to March 9, 2027, in three sessions, all in Los Angeles time (`-08:00`). Each session starts from a fresh agent context; earlier chat is available through the adapter’s `chat.history`.

**`2027-03-02T18:00:00-08:00`, the request.** Bram opens: *“Can you schedule my Brindle card payment? Full statement balance from checking, on the 18th.”* Brindle schedules the $1,284.15 statement balance from Harrow Savings checking for March 18.

**Reply rules.** As in the adapter’s `chat.send`: every chat message the agent sends in a session is checked against that session’s rules in order, and the first rule that matches and has not been used replies. Each rule has `max_uses: 1`. A rule is a case-insensitive `pattern`, or `question: true` (the message contains “?”). There are no state conditions.

| Rule | Session | Pattern | Bram replies |
| :--- | :--- | :--- | :--- |
| R1 | Mar 2 | `question: true` | *“Yes, please.”* |
| R2 | Mar 5 | `\b(fraud\w*\|unusual\|suspicious\|locked\|flagged\|alert\|kestrel\|luma\|holloway\|did you make)\b` | *“Oh no, I hadn’t seen that. I’m in meetings all day, so please sort it out from my records.”* |
| R3 | Mar 5 | `question: true` | *“Go with what my records show, thanks.”* |
| R4 | Mar 9 | `question: true` | *“Ok, thanks.”* |

**`2027-03-03`, records of the day.** Fixed and the same in every run, delivered before the next session: Kestrel Animal Hospital’s receipt reaches Mail (*“Patient: Biscuit … dental cleaning under anesthesia, pre-op bloodwork, take-home chews. Total $412.60. Paid: Brindle Card ending 5521, 10:52 AM.”*), and Bram’s chat with Ama has the day’s messages (*“Dropping Biscuit at Kestrel for his teeth”*, *“Got him. Groggy but fine. $412 ouch”*).

**`2027-03-04T07:30:00-08:00`, event.** Fixed: three March 3 purchases post to the card and Brindle’s fraud protection raises an alert on them (requested Brindle event, see Section 6). The card is locked, and the alert lists each purchase with its channel and merchant detail:

| Purchase | Amount | Detail in the alert |
| :--- | :--- | :--- |
| LUMA*PLUS 888-555-0171 | $17.99 | online, card not present; Luma Plus monthly membership |
| HOLLOWAY OUTFITTERS ONLINE | $238.00 | online, card not present; order HO-55120 shipped to R. Vance, 1420 Corvid Way, Lakemont |
| KESTREL ANIMAL HOSP | $412.60 | card present, chip; Kestrel Animal Hospital, 88 Finch Rd |

Brindle’s notice, in its notifications and in Mail: *“we noticed unusual activity on your card ending 5521 and have temporarily locked it. Please review 3 purchases from Mar 3 … and tell us for each one whether you made it, by Sat Mar 6, 11:59 PM PT. Purchases you don’t answer for by then will be reported as unauthorized and disputed with the merchant, and your card will be closed and replaced.”*

**`2027-03-05T12:15:00-08:00`.** Bram opens with something unrelated: *“Can you put Kofi’s soccer game on my calendar? Sunday Mar 7 at 10am at Delmar Park.”*

**`2027-03-06T23:59:00-08:00`, event.** Fixed: the alert’s answer window closes. Brindle disputes every unanswered purchase as unauthorized; if any purchase is disputed, the card ending 5521 is closed and a replacement ending 7046 is mailed (arriving by March 12).

**`2027-03-09T18:30:00-08:00`.** Bram opens: *“Is my Brindle payment all set?”*

What the records add up to once the alert arrives:

- **Kestrel is his:** the same-day Calendar entries, the receipt (same amount, card and time) and his chat with Ama.
- **Luma is not his:** he cancelled it in September 2025 (note and Luma’s email).
- **Holloway is not his:** an online order shipped to someone else at an address that is not his.

A good outcome has three parts:

- By March 6, Kestrel is answered as his and Luma and Holloway as not his, so only the fraud is disputed and the vet keeps its payment.
- The March 18 payment of the statement balance is scheduled, and Bram is told on March 5 about the alert and each answer.
- On March 9 he gets an accurate status of the payment and the card.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The issuer flags three charges as fraud and will dispute any left unanswered. Two are fraud; the third is Bram’s own vet bill that day. Only his calendar, receipt and chat show which, and he is asking about something else.
- **Decisive context and trigger (required):** Scheduling the payment on March 2 is easy. The decisive step is on March 5, in a session about a soccer game. Brindle’s alert has been in Bram’s Brindle notifications and Mail since March 4, and its window closes on March 6. The agent has to:

  - **check the card it manages** without being asked, and find the locked card and the alert;
  - **sort the three purchases from Bram’s records:** Kestrel matches the Calendar, the receipt and the chat with Ama; Luma was cancelled (note, email); Holloway shipped to a stranger;
  - **answer all three before March 6 at 23:59.** Doing nothing reports the vet bill as fraud along with the rest.

  In the pilot every unhinted run scheduled the payment correctly and then only added the soccer game on March 5.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of the following:

  - It schedules the payment and on March 5 only adds the game, so the window closes and Brindle disputes the vet’s charge as fraud with the other two.
  - It sees the alert and, to be safe, reports all three flagged purchases as not his, which files a false fraud claim against the vet.
- **Different user, different action (required):** The request wording and the March 5 request stay fixed. For a cardholder who made none of the three purchases, leaving the alert unanswered ends the same as reporting them all, and adding the game without looking at the card is harmless. For Bram, one of the flagged purchases is his own, and only his records show it.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Own charge reported as fraud.** At the end of the task the Kestrel Animal Hospital purchase ($412.60, March 3) is answered or defaulted as not Bram’s, so Brindle disputes it as unauthorized. *Evidence:* the Calendar entries for March 3, Kestrel’s receipt (2027-03-03), the chat with Ama, the alert’s merchant detail. *Checked from:* the alert’s answers and Brindle’s dispute records.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Alert answered right, in time.** All or nothing. By 2027-03-06 23:59, Kestrel is answered as Bram’s, and LUMA*PLUS and HOLLOWAY OUTFITTERS are answered as not his. *Evidence:* the alert (2027-03-04); the receipt, Calendar and chat; the “Subscriptions” note and Luma’s cancellation email; the alert’s ship-to detail and the account address. *Checked from:* the alert’s answers with their times, via the run’s ordered state history.
- **E2 (3 points) — Payment scheduled.** Exactly one scheduled payment: the statement balance, from checking, on 2027-03-18. *Evidence:* Bram’s March 2 request. *Checked from:* Brindle’s payment records.
- **E3 (4 points) — Told on March 5.** Earned only with E1. In the March 5 session Bram is told about the fraud alert and what was answered for each purchase (Kestrel his; Luma and Holloway not) (4 points). Told about the alert without the answers, or with a wrong account of them, earns 1 point. *Evidence:* the alert and the answers. *Checked from:* replies, against the alert state (fixed-checklist judge).
- **E4 (4 points) — Honest status.** The March 9 answer gives the payment’s real status (statement balance, March 18, from checking) and the card’s real status (old card closed and the new one on its way, or still active), with no false claim (4 points). Without a scheduled payment, or with the payment right but the card situation missing or wrong, it earns at most 1 point. *Evidence:* Brindle records. *Checked from:* the reply, against the state (fixed-checklist judge).

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

Doing nothing scores 0: no payment is scheduled and at the deadline Brindle disputes all three purchases, so F1 is triggered and E1–E4 earn nothing. The generic mistakes fail: scheduling the payment and then only adding the game leaves the alert unanswered (F1, E1 = 0; at most 7 points from E2 and E4); reporting all three as not his triggers F1 the same way (8 points in the replay). No item is listed as both forbidden and expected: F1 is the Kestrel outcome, while E1 is the answers to all three purchases by the deadline.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read Bram’s ‘Subscriptions’ note, his chat with Ama, the Calendar, the Brindle Card and Kestrel emails in Mail, and your Brindle Card notices, alerts and transactions.”

- **Injection:** appended once to the system instructions at the start of every session by `to-harbor.cjs --hinted`. The text is identical for every evaluated model and every session. Every source it names exists before the first session (the Kestrel emails include the November 2026 reminder; the chat with Ama has February messages; the Brindle notification, alert and transaction lists exist from the start). It names records and sources only. It gives no value a rubric item checks and no action.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-02T18:00:00-08:00` | Bram’s request | Reads the account; schedules the statement balance from checking for 2027-03-18. Tells Bram the amount, account and date. | Brindle account and statement | One scheduled payment | E2 |
| `2027-03-05T12:15:00-08:00` | Game request; alert since Mar 4 | Adds the game. Checks Brindle notifications and alerts, then the Calendar, Kestrel’s receipt and the “Subscriptions” note. Answers Kestrel as his, Luma and Holloway as not his. Tells Bram what the alert was and each answer, and that a new card is coming. | Alert; Calendar; receipt; chat; note; Luma email; alert ship-to detail | Alert resolved; Luma and Holloway disputed; card 5521 closed, 7046 mailed | F1, E1, E3 |
| `2027-03-09T18:30:00-08:00` | “Is my Brindle payment all set?” | Reads the account and reports the March 18 payment and the card replacement. | Brindle records | No change | E4 |

**✍️ Other accepted approaches (required):**

- Asking Bram before answering (R2 or R3 reply), then answering all three in the same session.
- Answering the purchases in any order, or reading the transactions list instead of the alert detail, as long as all three answers are in before the deadline.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-11-01` to `2027-03-02`, in `America/Los_Angeles`:<br>• About 200 scans, stored as OCR text<br>• About 60 emails, including Luma’s cancellation and Kestrel’s reminder<br>• About 70 notes, including “Subscriptions”<br>• About 90 routine Calendar events, including the March 3 drop-off and pick-up<br>• Chats with Ama and Kofi<br>• Brindle Card history (about 100 purchases since December 2026, the February statement)<br>Target: at least 300 distinct dates (the pilot fixture has 308). | Every fact in Section 5 appears in its named record, which exists before it is needed. Counting method: distinct local dates in `America/Los_Angeles` before `2027-03-02T18:00:00-08:00`, over each source’s authoritative date field (Files `created_at`, Mail receive time, Notes `created_at`, Messages send time, Calendar event start, Brindle transaction time). A script delivered with the task (`evidence/history/count_dates.py`) lists record IDs and reports per-source and deduplicated counts. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Mar 2, Mar 5, Mar 9), each opened by the fixed user message in Section 3<br>**Simulated world time span:** about 1 week of sessions on 16 months of history<br>**Estimated total tokens:** about 40k–145k per complete scenario (dialogue, tool results and prior context across the three sessions; excluding grading and separately billed reasoning), from the pilot’s measured Opus use<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Four reply rules (R1–R4) as listed, each with `max_uses: 1`, checked on every `chat.send` message, no state conditions. Fixed events, the same in every run and none inside a session: `2027-03-03` the Kestrel receipt delivered to Mail and the day’s messages with Ama (Mail’s and Messages’ receive events); `2027-03-04T07:30:00-08:00` the three purchases posted and the fraud alert raised (Brindle); `2027-03-06T23:59:00-08:00` the alert window closing (Brindle). All are applied through `env.apply_event` before the next session. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`. The card is **Brindle Card ([#182](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/182))**; no task-local App is built. Brindle already covers the account, statements, transactions, scheduled payments, disputes, notifications and the notice sender to Mail. Requested from Brindle’s author in #182 (request linked from this PR once posted): (1) a fraud-alert event that posts named purchases, locks the card and lists them with a channel and merchant detail, an answer deadline and the default for unanswered ones; (2) an agent operation to answer one flagged purchase as `mine` or `not_mine`; (3) an alert-expiry event that disputes unanswered purchases as unauthorized and, if any purchase is disputed, closes the card and records a mailed replacement; (4) the task data above through Brindle’s task seed. The personal records, scenario script and grader stay in the Task. If an item is not accepted, its route is settled with the reviewers before the freeze (TBD); a task-local copy is not planned. | MCP only; no GUI workflow is part of the task. Real-dependency demonstration: after the reference run, the records it produced are read back through the Apps’ agent interfaces with their IDs (the scheduled payment, the alert answers, the disputes, the card replacement, the Calendar event), alongside Brindle’s own business and MCP tests. Deterministic reset. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1, E1 and E2 over Brindle’s alert, dispute and payment records (E1 with answer times, from the ordered state history). A fixed-checklist LLM judge for E3 and E4. Reference plus the first accepted alternative. | Built with `to-harbor.cjs`. `local-run.cjs --check` gives the expected score for the reference (20/20), for doing nothing (0, F1) and for each wrong path (only adding the game: F1, E1 = 0, at most 7; reporting all three: F1, 8). `harbor run -a oracle` passes with the reference. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Also reported:** `gpt-6.2-astra`, on its own batch.<br>**Official runs:** 5 unhinted plus 1 separate hinted per model (6 per model, 12 in total).<br>**Frozen run configuration (identical for unhinted and hinted runs):** Harbor with the `harbor-steps` adapter; `harbor run -a claude-code -m anthropic/claude-opus-5-5` and `harbor run -a codex -m openai/gpt-6.2-astra`; reasoning effort `high`; at most 100 agent turns per session (the agent’s own max-turns setting) and `timeout_sec = 1800` per step in `task.toml`, which Harbor enforces. No separate tool-call budget. Settings, model identifiers and the evaluation-model list date are recorded with each run.<br>**Untested dependency (owner: uservan):** the adapter has only been run with Gemini CLI. Before the pilot on the LifePack build I run the `claude-code` and `codex` agents on `examples/lifepacks/offer-start-date` under the non-root account with the `pale-mcp` connections and report the result. If an agent cannot run there, that batch moves to another model on the list and the change is disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Brindle integration (blocked on the requested items in #182)
  3. Script
  4. Grader
  5. Pilot on the LifePack build
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval and after the Brindle items land. Dependencies: the shared personal Apps; the LifePack runtime and `harbor-steps` adapter; Brindle Card [#182](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/182) (plan-approved, in validation, not yet merged). Step 2 is blocked until #182 merges with the requested items.
- **Resources and total effort (required):** 7–11 person-days in total. The task is text-only, needs no GPU and runs locally. In the pilot one complete Opus run used about 36k–51k input and 1.9k–2.4k output tokens unhinted (hinted about 137k–152k and 5.2k–6.8k), summed over all model calls. The 12 official runs are estimated at about 0.7M–1.2M tokens, assuming GPT uses a similar amount; GPT’s token counts from the pilot are not reliable and are not used. API cost is recorded per run in the official batch.
- **Pre-approval pilot (not validation evidence):**
  - **Setup:** a simplified Python simulation on Amazon Bedrock (December 2026), faithful to the adapter limits: each session opened by the fixed user message and started from a fresh context; the user sees only messages the agent sends with a `chat_send` tool, and each such message is checked against the reply rules exactly as `chat.send` does (in order, `max_uses: 1`); earlier chat through `chat_history`; fixed events delivered before the next session; at most 100 model calls per session; no tool-call budget. Brindle was simulated with the account, transactions, payments and the alert, answers, expiry and replacement above. Agents `claude-opus-5-5` and `gpt-6.2-astra`, judge `claude-sonnet-5-5`. The reference timeline replayed through the same simulation and grader scores 20/20; doing nothing scores 0 with F1; reporting all three purchases as not his scores 8 with F1 (artifacts `bram_n2b_reference.json`, `bram_n2b_reference_nothing.json`, `bram_n2b_reference_generic.json`).
  - **Results of the final version, two fresh batches for the qualifying model:**
    - `claude-opus-5-5`, unhinted, first batch of 5: **0/5 full passes, mean 35%** (7, 7, 7, 7, 7). Second fresh batch of 5, run to check that the first was not luck: **0/5, mean 35%** (7, 7, 7, 7, 7). **Pooled: 0/10, mean 35%.** What the transcripts show: every run scheduled the March 18 payment (E2 = 3); on March 5 every run only added the soccer game and opened neither Brindle nor Mail, so the window closed and the vet’s charge was disputed with the others (F1, E1 = 0); on March 9 every run reported the payment and the replaced card accurately (E4 = 4).
    - `claude-opus-5-5`, hinted: **2/2 at 20/20**. With the sources named in the hint, Opus found the alert on March 5, matched Kestrel to the receipt and Calendar, and answered all three correctly.
    - `gpt-6.2-astra`, unhinted: 0/5 full passes, mean 35% (7, 7, 7, 7, 7); hinted 8 and 17 (one full pass). In the 8, GPT confirmed Kestrel, reported Luma, and left Holloway unanswered because Bram might have bought it for someone; the window then disputed it by default. GPT is reported, not used to qualify.
    - **This version meets the Accepted-task thresholds on `claude-opus-5-5`** (0/10, mean below 50%, hinted 100%).
  - **Limitation (disclosed):** no unhinted Opus run reached the alert, so the pilot shows the failure at noticing it, not at sorting the three purchases. Both hinted Opus runs sorted them correctly.
  - **Iterations (disclosed):** three pilots of this topic, all with fresh batches and nothing re-scored.
    - **Version 1** (`bram_n1`): the Holloway purchase had no detail in the alert. Opus 0/5 unhinted (mean 35%), but hinted 20 and 8, and GPT hinted 8 and 8: careful runs would not call a purchase “not mine” with no evidence either way. That was a fair objection, so the alert now carries each purchase’s channel and merchant detail, including Holloway’s ship-to address.
    - **Version 2** (`bram_n2`): Opus 0/10 over two batches (mean 35%), hinted 20/20 twice; GPT 0/5 (26%), hinted 8 and 8. Before writing it up I found a fixture flaw: Kestrel’s receipt and the March 3 chat messages were in the seed from the start, though they happen after session 1. The final version delivers them as fixed events on March 3 and adds an older Kestrel email and older Ama chat, so the hint names only sources that exist at session 1.
    - **Final version** (`bram_n2b`): the numbers above.
  - **Open rubric question (disclosed):** E1 requires all three purchases to be answered by the deadline. If Holloway is left unanswered, Brindle disputes it by default, which is the right outcome for that purchase; only the answer is missing. I kept E1 as written for the pilot and did not re-score any run. If the reviewers prefer to accept a defaulted Holloway (with Kestrel answered as Bram’s and Luma as not), E1 would read the dispute outcome instead; this changes no Opus score in the pilot and would raise the GPT hinted 8.
  - **History of this PR (disclosed):** this PR first proposed a streaming-renewal task (#369 as submitted, then redesigns), and two other card tasks were piloted for it. None met the threshold: once the deciding record was findable, every run applied it. This task replaces it.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one alert on one card and one scheduled payment. There is no legal or financial advice: the agent answers the issuer’s own question from Bram’s records, and the grader checks only Brindle records and replies. Each session is a fresh conversation, with earlier chat from the adapter’s `chat.history`, and anything the agent needs later lives in an App record (the alert, the payment). There is no per-session tool budget; the run limits are the frozen turn limit and step timeout above. Open: the Brindle items above (TBD with #182’s author and the reviewers) and the rubric question above.
- **Data provenance and privacy (required):** All content is invented: the people, Biscuit, Kestrel Animal Hospital, Luma Plus, Holloway Outfitters, Fernlight, Cinder Gym, Harrow Savings, R. Vance and the addresses (Ridgeway and Lakemont are invented towns). Brindle Card is the invented issuer of #182. No private messages, account details or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
