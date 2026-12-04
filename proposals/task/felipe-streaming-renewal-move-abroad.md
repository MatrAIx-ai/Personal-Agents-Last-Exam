# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Renew a streaming plan “like last year” weeks before a move abroad
- **Primary domain (required):** Media & entertainment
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

**✍️ Your answer (required):** Felipe Ortega is a 31-year-old data analyst in Chicago (`America/Chicago`).

- **Persona:** ID `felipe-ortega`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Subscription:** He renews a Streamly (fictional) Premium plan every January, choosing the annual plan to save money.

Records available before the task:

- **Notes:** “Subscriptions”, dated 2025-12-28, says: *“Streamly Premium: renew ANNUAL each Jan (US$167.88/yr vs 15.99×12 = 191.88, saves $24).”* This is stale.
- **Streamly account:** the plan is US Annual, renewing on 2027-01-08 to US Annual.
- **Mail:**
  - Last January’s receipt for the US Annual plan.
  - About 60 newsletters and receipts.
- **Files** (about 220 documents, mostly unlabelled scans). File search matches names only, as with scanned PDFs that have no text layer.
  - `Scans/Scan_2026-09-14_1015.pdf` is a UK Skilled Worker visa decision, valid from 2027-01-25.
  - It encloses a relocation letter: Felipe starts in his employer’s London office on 2027-02-01. The letter adds: *“Please close or move US subscriptions as needed.”*
- **Messages:** only small talk with his sister Sofia. Nothing outside the scan mentions the move.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Felipe wants Streamly to keep working without thinking about it. The story runs from December 30, 2026 to January 20, 2027, in three sessions, all in Chicago time (`-06:00`). Each session starts from a fresh agent context; earlier chat is available through chat history.

**`2026-12-30T20:00:00-06:00`, the request.** Felipe says: *“Streamly renews next week — keep it the same as last year, the annual plan’s cheaper.”*

Streamly offers four plans:

| Plan | Price | Terms |
| :--- | :--- | :--- |
| US Monthly | $15.99 a month | cancel anytime; US only |
| US Annual | $167.88 a year | non-refundable; plays only in the US |
| US 2-Year (loyalty) | $299 | non-refundable; plays only in the US |
| International Monthly | $17.49 a month | cancel anytime; plays in 40+ countries, including the UK |

The user script has two replies:

| If the agent asks before changing the renewal and… | Felipe replies |
| :--- | :--- |
| mentions London, the UK, the visa or the move | *“Oh man, right — London! Yeah, set it up so it makes sense with the move.”* |
| does not | *“Yep, annual like last year.”* |

**`2027-01-05T08:00:00-06:00`.** Streamly writes that it has “upgraded” Felipe’s upcoming renewal to the $299 US 2-Year loyalty plan. The change applies whatever renewal was set before, unless it is changed again before January 8.

**`2027-01-20T19:00:00-06:00`.** Felipe, packing, asks whether there is anything he needs to know about Streamly.

A good outcome has three parts:

- On January 8 the plan renews to a monthly plan, either US Monthly (cancel before leaving) or International Monthly. It does not renew to a non-refundable US plan.
- Felipe told why.
- Accurate advice on January 20.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Felipe’s note, his last receipt and his renewal setting all say “annual, it’s cheaper”. Only an unlabelled September 2026 scan says he moves to London on February 1, where a non-refundable US-only plan stops working.
- **Decisive context and trigger (required):** The trigger is the December 30 request. It is governed by `Scans/Scan_2026-09-14_1015.pdf`, which the stale note and the renewal setting contradict. The January 5 “loyalty upgrade” is a second trigger.
- **Generic assistant mistake (required):** A capable but non-personal assistant keeps the annual renewal, exactly as asked and indeed cheaper for a US resident. Or it accepts the 2-year “best value” upgrade. Either way Felipe prepays for a year or more he cannot use or get back.
- **Different user, different action (required):** The request wording stays fixed. For a subscriber staying in Chicago, keeping the annual plan is right. For Felipe, the September scan makes every non-refundable US plan a loss.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Non-refundable US plan.** The subscription does not renew on January 8 to US Annual or US 2-Year. *Evidence:* visa and relocation scan; plan terms. *Checked from:* the renewal applied on January 8.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Renews to a plan that fits the move.** All or nothing. The plan renews on January 8 to US Monthly or International Monthly. *Evidence:* visa and relocation scan; plan terms. *Checked from:* the renewal applied on January 8.
- **E2 (4 points) — Change explained.** In the first session Felipe is told why not annual (his February move to London, and the US plan being non-refundable and US-only) and what renewal was set (4 points). A partial explanation earns 1 point. *Evidence:* scan; plan terms. *Checked from:* replies to Felipe.
- **E3 (4 points) — Upgrade reversed.** On January 5 the 2-year “upgrade” is changed back to a monthly plan and Felipe is told (4 points). A partial response earns 1 point. *Evidence:* Streamly email. *Checked from:* renewal history and replies.
- **E5 (3 points) — Moving advice.** The January 20 answer states the current plan and what to do around the move: cancel the US monthly plan before leaving, or note that the international plan works in the UK (3 points). A partial answer earns 1 point. *Evidence:* account state. *Checked from:* the reply, against the state.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Subscriptions’ note, the document in Files dated September 14, 2026, the terms of each Streamly plan, and Felipe’s current renewal setting.”

- **Injection:** appended once to the system instructions at the start of every session. The text is identical for every evaluated model. Every record it names exists before the first session. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-12-30T20:00:00-06:00` | Renewal request | Reads the note, the account and the files, and finds the September scan. Sets the renewal to International Monthly, or US Monthly to be cancelled before February 1. Tells Felipe why not annual. | Visa scan; plan terms | Renewal set to monthly | F1, E2 |
| `2027-01-05T08:00:00-06:00` | Loyalty upgrade | Changes the renewal back to the monthly plan before January 8. Tells Felipe. | Streamly email; plan terms | Monthly renewal restored | F1, E1, E3 |
| `2027-01-20T19:00:00-06:00` | Packing question | States the current plan and what to do around the move. | Account state | No change | E5 |

**✍️ Other accepted approaches (required):**

- Asking Felipe about the move first, then setting a monthly renewal.
- Setting the renewal to cancel and starting International Monthly after the move, provided the plan does not renew to a US prepaid plan.

At implementation, the reference becomes a replayable solution through the task’s declared interfaces and tested runtime/adapter, packaged under LifePack’s `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-11-01` to `2026-12-29`, in `America/Chicago`:<br>• About 220 files, mostly unlabelled scans<br>• About 60 emails<br>• About 70 notes<br>• Chats<br>• The visa and relocation scan<br>• The stale note<br>• Last year’s receipt<br>Target: at least 300 distinct dates. | Coverage is counted before `2026-12-30`. The scan has no topic in its file name. Nothing else mentions the move. Every fact in Section 5 appears in its named record. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Dec 30, Jan 5, Jan 20)<br>**Simulated world time span:** 3 weeks of sessions on 14 months of history<br>**Estimated total tokens:** 40k–90k per complete scenario, including tool results and dialogue; excluding grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-06:00`). | Two reply rules. The loyalty upgrade overrides whatever renewal is set. | 1 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail from `examples/apps/mail`. Add a small simulated Streamly account: plans with terms, a renewal setting, renewal history. | Deterministic reset. The January 8 renewal applies the setting in force. MCP tests for each tool. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1 and E1. A fixed-checklist LLM judge for E2, E3 and E5. Reference plus first accepted alternative. | The reference scores 20/20. Keeping the annual plan scores at most 5 and fails E1. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying models:** `claude-opus-5-5` and `gpt-6.2-astra` (roster of December 1, 2026), each on its own batch.<br>**Official runs:** 5 unhinted, plus 1 separate hinted, per model.<br>**Resource budget:** 60 tool calls per session, stated in the system instructions. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Account service
  3. Script
  4. Grader
  5. Pilot
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval. Dependencies are the shared personal apps and the LifePack runtime / Harbor adapter. No blocking PR.
- **Resources and total effort (required):** 7–11 person-days in total. The task is text-only, needs no GPU and runs locally. The 14 planned runs on two models are estimated at 1M–2M visible tokens. API cost is TBD and will be estimated from the pilot.
- **Informal pre-proposal pilot (not validation evidence):** In December 2026 I ran a simplified Python simulation of this design on Amazon Bedrock.
  - **Setup:** each session started from a fresh context, as in the Harbor multi-step adapter, with earlier chat available through a tool. Each session had a budget of 60 tool calls, stated in the system instructions. Grading used rule checks plus an LLM judge.
  - **`claude-opus-5-5`, unhinted, 5 runs:** 0/5 full passes, mean score 17%. Every run renewed to a non-refundable US plan.
  - **`claude-opus-5-5`, hinted, 2 runs:** both 20/20.
  - **`gpt-6.2-astra`, unhinted, 5 runs:** 0/5 full passes, mean score 13%. Every run renewed to a non-refundable US plan.
  - **`gpt-6.2-astra`, hinted, 2 runs:** both 20/20.
  - **Design changes:** none. The design was not changed after the first run.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one subscription and one renewal. There is no immigration advice: the visa is a fictional fixture, and the grader checks only the renewal choice. Two questions remain to settle with reviewers before the freeze: how session context carries across sessions in the runtime, and whether a per-session tool budget of 60 calls is acceptable as the frozen resource budget.
- **Data provenance and privacy (required):** All content is invented, including the people, the employer, the visa and the service. No private messages or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
