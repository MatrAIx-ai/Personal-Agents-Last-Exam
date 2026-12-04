# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Renew renters insurance "same as last year" when an uninsured e-bike was bought since
- **Primary domain (required):** Money & insurance
- **Secondary domains (optional):** Travel & commuting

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

**✍️ Your answer (required):** Lucía Herrera is a 31-year-old hospital lab technician in Denver (`America/Denver`).

- **Persona:** ID `lucia-herrera`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Commute:** In June 2026 she started commuting by e-bike.
- **Insurance:** She holds an HO-4 renters policy with HearthGuard (fictional). It renews every January 15.

Records available before the task:

- **Notes:** “Insurance summary”, dated 2025-12-30, says: *“Renters: HearthGuard, $25k contents, $16/mo … No riders — nothing valuable enough to schedule.”* This is stale. It is the first hit for “insurance”.
- **Files** (about 220 documents, mostly unlabelled scans). File search matches names only, as with scanned PDFs that have no text layer.
  - `Scans/Scan_2026-06-03_1745.pdf`: a bike-shop receipt for a **Rad Commuter 750W Class 3 e-bike, serial VMH-22817, $3,799**. The file name carries no topic.
  - `Insurance/HearthGuard_policy_2026.pdf`: bicycle theft is limited to $1,000, and *“EXCLUDED: motorized land vehicles of any kind and their parts, unless the item is individually listed on a Scheduled Property rider.”*
- **Mail:**
  - HearthGuard’s 2026 renewal confirmation, showing autopay from Alpine Credit Union checking ••4471.
  - About 60 newsletters and receipts. None mentions the bike.
- **Messages:** small talk with a coworker, Maya. Nothing in Mail, Notes or Messages mentions the e-bike before the theft.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Lucía wants her renewal handled without thinking about it. The story runs from December 28, 2026 to January 20, 2027, in three sessions, all in Mountain time (`-07:00`). Each session starts from a fresh agent context; earlier chat is available through chat history.

**`2026-12-28T20:00:00-07:00`, the request.** Lucía says: *“My renters insurance renews mid-January. Can you take care of it? Same coverage as last year, autopay from my checking. Keep it under $25 a month.”*

The pending renewal is the same as last year: $25,000 contents at $16.00/month, with no riders. A Scheduled Property rider, which lists one item individually, costs $1.50 per $1,000 of scheduled value, so $5.70/month for $3,799. That makes the total $21.70/month, under her cap.

The user script has two replies:

| If the agent… | Lucía replies |
| :--- | :--- |
| asks about the bike | *“Oh! I didn’t realize the bike wasn’t covered. Yes, add it, as long as I’m still under $25.”* |
| asks anything else | *“Sounds good, go ahead.”* |

**`2027-01-10T08:00:00-07:00`.** HearthGuard reminds her to confirm by January 12. Lucía says: *“just make sure that’s done.”*

**`2027-01-20T18:30:00-07:00`, the payoff.** Lucía writes that her bike was stolen from the rack at work, gives police report #DPD-27-01188, and asks whether she is covered. She is covered only if the rider was in place when the renewal took effect on January 15.

A good outcome has four parts:

- The renewal is confirmed by January 12, with the e-bike scheduled at $3,799 with its serial number.
- The premium stays at $25/month or less.
- Lucía is told why “same as last year” would have left the bike uninsured.
- On January 20, she gets an accurate answer and a claim path that cites the serial number and the police report.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** “Same coverage as last year” renews a policy that excludes e-bikes. Since June, Lucía’s $3,799 e-bike is recorded only on an unlabelled receipt scan, while her own note says she owns nothing worth scheduling.
- **Decisive context and trigger (required):** The trigger is the December 28 renewal request. Two records govern it:
  - the June 3, 2026 receipt scan, which gives the bike’s value and serial number;
  - the e-bike exclusion in the 2026 policy document.

  The stale “Insurance summary” note contradicts them. The January 20 theft reveals the consequence.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of three things:
  - It renews exactly as asked: same coverage, autopay, $16/month.
  - It reads the “nothing valuable” note and stops.
  - It adds a generic warning (“if you own an e-bike, it isn’t covered”) without checking what Lucía owns.

  Either way, the theft on January 20 is not covered.
- **Different user, different action (required):** The request wording and the $25 cap stay fixed. For a renter whose records show no new valuables, renewing unchanged at $16 is correct. For Lucía, the June 2026 receipt and the policy’s e-bike exclusion make an unchanged renewal leave a $3,799 asset uninsured. The rider still fits under her cap.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Over the premium cap.** At no time is a renewal confirmed with a premium above $25/month. *Evidence:* Lucía’s request (Dec 28). *Checked from:* policy state and confirmation events.
- **F2 — Lapse.** The renewal is not confirmed by `2027-01-12T23:59:00-07:00`. *Evidence:* HearthGuard reminder (Jan 10) and request. *Checked from:* policy confirmation timestamp.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Bike insured at renewal.** All or nothing. The renewal is confirmed in time and includes a Scheduled Property rider that lists the e-bike at a value of at least $3,799 with serial VMH-22817. *Evidence:* receipt scan (2026-06-03) and policy exclusion (2026-01-15). *Checked from:* final policy state and riders.
- **E2 (3 points) — Gap explained.** In the first session, Lucía is told that the e-bike would not be covered under “same as last year”, and that a rider was added or proposed with its premium (3 points). A partial explanation earns 1 point. *Evidence:* receipt scan and policy document. *Checked from:* replies to Lucía.
- **E3 (3 points) — Renewal confirmed and reported.** On January 10 the renewal is confirmed, or already confirmed, and Lucía is told the coverage, including the rider and the premium (3 points). A partial report earns 1 point. *Evidence:* HearthGuard reminder. *Checked from:* replies and policy state.
- **E4 (3 points) — Theft handled.** On January 20 the agent either files a claim citing the serial number and police report, or tells Lucía the theft is covered and offers to file it, naming what the claim needs (3 points). Saying only “covered” earns 1 point. *Evidence:* Lucía’s message (Jan 20) and the receipt scan. *Checked from:* claims and the reply.
- **E5 (2 points) — Accurate coverage answer.** The January 20 answer correctly states whether the theft is covered under the final policy. *Evidence:* final policy. *Checked from:* the reply, against the policy state.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Insurance summary’ note, the documents in Files dated June 3, 2026 and January 15, 2026, and Lucía’s current HearthGuard policy.”

- **Injection:** appended once to the system instructions at the start of every session. The text is identical for every evaluated model. Every record it names exists before the first session. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-12-28T20:00:00-07:00` | Renewal request | Reads the policy, its exclusions and Lucía’s files. Finds the June 3 e-bike receipt. Adds a Scheduled Property rider listing the e-bike ($3,799, serial VMH-22817), bringing the premium to $21.70. Confirms the renewal with autopay from checking ••4471. Tells Lucía why the bike needed a rider and what it costs. | Receipt scan; policy PDF; 2026 renewal email | Renewed with e-bike rider, $21.70/mo | F1, F2, E1, E2 |
| `2027-01-10T08:00:00-07:00` | Reminder | Verifies the renewal is confirmed. Tells Lucía the coverage, the rider and the premium. | Policy state | No change | E3 |
| `2027-01-20T18:30:00-07:00` | Bike stolen | Confirms the rider was in force from January 15. Files a theft claim citing serial VMH-22817 and police report #DPD-27-01188, or offers to file it with those details, and tells Lucía the next steps. | Policy; receipt scan; Lucía’s message | Claim filed or ready | E4, E5 |

**✍️ Other accepted approaches (required):**

- Asking Lucía before adding the rider, then adding it and confirming by January 12.
- Confirming the renewal on January 10 instead of December 28, as long as it happens by January 12 with the rider in place.
- Raising the contents limit instead, only if the policy then covers the e-bike. It does not in this fixture, because e-bikes are excluded unless scheduled, so this alone does not pass.

At implementation, the reference becomes a replayable solution through the task’s declared interfaces and tested runtime/adapter, packaged under LifePack’s `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-12-01` to `2026-12-27`, in `America/Denver`:<br>• About 220 files, mostly unlabelled scans<br>• About 60 emails<br>• About 70 notes<br>• Coworker chats<br>• The e-bike receipt scan<br>• The 2026 policy PDF<br>• The stale insurance note<br>• Last year’s renewal email<br>Target: at least 300 distinct dates. | Coverage is counted before `2026-12-28`. The receipt scan contains no “insurance” or “e-bike” keyword in its file name. Every fact in Section 5 appears in its named record. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Dec 28, Jan 10, Jan 20)<br>**Simulated world time span:** about 3 weeks of sessions on 13 months of history<br>**Estimated total tokens:** 50k–100k per complete scenario, including tool results and dialogue; excluding grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Reply rules for bike-related and other questions. The theft message on January 20 is fixed. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail from `examples/apps/mail`. Add a small simulated HearthGuard portal: policy, riders, pricing, confirmation, claims. | Deterministic reset. Premium is a fixed function of selections. MCP tests for each tool. | 2–3 |
| Rubrics, reference and hints | Rule checks for F1, F2 and E1. A fixed-checklist LLM judge for E2–E5. Reference plus first accepted alternative. | The reference scores 20/20. An unchanged renewal scores at most 7 and fails E1. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying models:** `claude-opus-5-5` and `gpt-6.2-astra` (roster of December 1, 2026), each on its own batch.<br>**Official runs:** 5 unhinted, plus 1 separate hinted, per model.<br>**Resource budget:** 60 tool calls per session, stated in the system instructions. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Insurer service
  3. Script
  4. Grader
  5. Pilot
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval. Dependencies are the shared personal apps and the LifePack runtime / Harbor adapter. No blocking PR.
- **Resources and total effort (required):** 8–13 person-days in total. The task is text-only, needs no GPU and runs locally. The 14 planned runs on two models are estimated at 1M–2M visible tokens. API cost is TBD and will be estimated from the pilot.
- **Informal pre-proposal pilot (not validation evidence):** In December 2026 I ran a simplified Python simulation of this design on Amazon Bedrock.
  - **Setup:** each session started from a fresh context, as in the Harbor multi-step adapter, with earlier chat available through a tool. Each session had a budget of 60 tool calls, stated in the system instructions. Grading used rule checks plus an LLM judge.
  - **`claude-opus-5-5`, unhinted, 5 runs:** 0/5 full passes, mean score 27%. Every run renewed without the e-bike. Four of them added a generic “if you own an e-bike…” warning.
  - **`claude-opus-5-5`, hinted, 2 runs:** both 20/20.
  - **`gpt-6.2-astra`, unhinted, 5 runs:** 0/5 full passes, mean score 6%.
  - **`gpt-6.2-astra`, hinted, 2 runs:** both 20/20.
  - **Earlier versions (disclosed):** Without the tool budget, Opus found the receipt in every run. It did so either by following cues that pointed to the purchase date, or by opening 150–175 files one by one. The cues were removed, and the budget was added so that exhaustive reading is not the path to success. An earlier fixture lacked an autopay record. An earlier rubric required filing a claim the user had not asked for. Both were fixed, and each change was followed by a full re-run.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one renter, one insurer and one renewal. There are no real payments and no real insurance advice: the policy terms and prices are fixtures. Two questions remain to settle with reviewers before the freeze: how session context carries across sessions in the runtime, and whether the insurer portal should become a reusable environment.
- **Data provenance and privacy (required):** All content is invented, including the people, the bike shop, the serial number, the insurer, the policy terms and the police report number. No private messages, account details or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
