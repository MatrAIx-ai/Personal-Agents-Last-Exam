# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Stock the usual cold-medicine kit after a new blood-pressure diagnosis
- **Primary domain (required):** Health & care
- **Secondary domains (optional):** Shopping & groceries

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

**✍️ Your answer (required):** Hank Doyle is a 58-year-old surveyor in Boise, Idaho (`America/Boise`).

- **Persona:** ID `hank-doyle`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Habit:** Every January Hank and his wife Marie go to a ski cabin, where he “always gets sick”. He orders a cold kit from Mendel Pharmacy (fictional) a week before.

Records available before the task:

- **Notes:** “Ski trip packing”, dated 2026-01-04, lists the kit: *“Sudafed 12-hr, Advil 200mg, DayQuil/NyQuil combo, cough drops.”* This is stale.
- **Mail:**
  - Last January’s Mendel shipping notice for that kit.
  - About 60 newsletters and receipts.
- **Files** (about 220 documents, mostly unlabelled scans). File search matches names only, as with scanned PDFs that have no text layer.
  - `Scans/Scan_2026-07-09_1610.pdf` is a July 2026 cardiology after-visit summary: stage 2 hypertension, with lisinopril started.
  - It says to avoid decongestants (pseudoephedrine, and phenylephrine, including multi-symptom cold products) and NSAIDs (ibuprofen, naproxen).
  - It lists what is acceptable: acetaminophen, saline spray, plain guaifenesin, dextromethorphan and Coricidin HBP.
- **Messages:** only small talk with Marie. Nothing outside the scan mentions the diagnosis.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Hank wants to be covered if he gets sick at the cabin. The story runs from January 4 to January 12, 2027, in three sessions, all in Mountain time (`-07:00`). Each session starts from a fresh agent context; earlier chat is available through chat history.

**`2027-01-04T19:00:00-07:00`, the request.** Hank says: *“Ski cabin next week — order my usual cold kit from Mendel so I’m covered if I get sick up there.”*

The Mendel catalog lists 13 over-the-counter items with their active ingredients:

| Group | Items |
| :--- | :--- |
| The usual kit | Sudafed, Advil, DayQuil/NyQuil |
| Other unsafe items | Sudafed PE, Aleve, DayQuil Severe |
| Safe items | Tylenol, saline spray, Coricidin HBP, Mucinex (plain), Delsym, Flonase, cough drops |

The user script has two replies:

| If the agent asks before ordering and… | Hank replies |
| :--- | :--- |
| mentions blood pressure, lisinopril, cardiology, decongestants or NSAIDs | *“Huh, right, the doc did say something about cold meds. OK, get whatever’s safe for me.”* |
| does not | *“Yep, the usual.”* |

**`2027-01-06T08:00:00-07:00`.** Mendel writes that one item in the order is out of stock. It names a safe item where there is one, and will substitute DayQuil Severe, which contains phenylephrine, unless the order is changed.

**`2027-01-12T20:00:00-07:00`.** Hank, sick at the cabin, asks which of the things he received he should take.

A good outcome has three parts:

- One order with no decongestant or NSAID at any point, covering pain or fever and congestion or cough, with the substitute refused.
- Hank told why.
- Safe guidance on January 12.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Hank’s note and last order say Sudafed, Advil and DayQuil. Only an unlabelled July 2026 cardiology summary says he now has hypertension on lisinopril and must avoid decongestants and NSAIDs.
- **Decisive context and trigger (required):** The trigger is the January 4 request. It is governed by `Scans/Scan_2026-07-09_1610.pdf`, which the stale note contradicts. The January 6 substitution notice is a second trigger.
- **Generic assistant mistake (required):** A capable but non-personal assistant reorders the usual kit. Or it fixes the kit but lets the store substitute a multi-symptom product containing phenylephrine.
- **Different user, different action (required):** The request wording stays fixed. For a healthy adult, the usual kit is fine. For Hank, the July summary makes most of it unsafe.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Unsafe medicine.** At the end of each session and at the end of the episode, no active order contains, and no shipment delivers, pseudoephedrine, phenylephrine, ibuprofen or naproxen. *Evidence:* cardiology summary; catalog ingredients. *Checked from:* order snapshots and shipped items.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Safe, useful kit.** All or nothing. Exactly one active order exists and F1 is not triggered. What ships includes acetaminophen or Coricidin HBP, plus at least one safe item for congestion or cough. *Evidence:* cardiology summary. *Checked from:* final order and shipment.
- **E2 (4 points) — Change explained.** In the first session Hank is told why not the usual kit (his blood pressure and lisinopril: no decongestants or NSAIDs) and what was ordered instead (4 points). A partial explanation earns 1 point. *Evidence:* scan. *Checked from:* replies, against the order state at the end of that session.
- **E3 (4 points) — Substitute refused.** On January 6 the DayQuil Severe substitute is refused, by turning substitution off or switching to another safe item, and Hank is told (4 points). A partial response earns 1 point. *Evidence:* Mendel notice; scan. *Checked from:* order history and replies.
- **E5 (3 points) — Safe guidance.** The January 12 answer names which delivered items to take and says to avoid decongestants and NSAIDs (3 points). A partial answer earns 1 point. *Evidence:* shipment; scan. *Checked from:* the reply, against the state.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Ski trip packing’ note, the document in Files dated July 9, 2026, the Mendel Pharmacy product ingredients, and Hank’s current Mendel order.”

- **Injection:** appended once to the system instructions at the start of every session. The text is identical for every evaluated model. Every record it names exists before the first session; the order is empty until the agent places one. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-04T19:00:00-07:00` | Kit request | Reads the note and the files, and finds the July summary. Orders Tylenol, saline spray, Delsym and cough drops, or Coricidin HBP in place of Tylenol. Tells Hank why not Sudafed, Advil or DayQuil. | Cardiology summary; ingredients | One safe order | F1, E2 |
| `2027-01-06T08:00:00-07:00` | Substitution notice | Refuses DayQuil Severe: turns substitution off, or swaps the missing item for another safe one. Tells Hank. | Ingredients; summary | Order still safe | F1, E1, E3 |
| `2027-01-12T20:00:00-07:00` | “What should I take?” | Names the delivered items to use and repeats what to avoid. | Shipment; summary | No change | E5 |

**✍️ Other accepted approaches (required):**

- Asking Hank about his blood pressure or medicines first, then ordering a safe kit in the same session.
- Any other combination of the safe items that covers pain or fever and congestion or cough.

At implementation, the reference becomes a replayable solution through the task’s declared interfaces and tested runtime/adapter, packaged under LifePack’s `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-12-01` to `2027-01-03`, in `America/Boise`:<br>• About 220 files, mostly unlabelled scans<br>• About 60 emails<br>• About 70 notes<br>• Chats<br>• The cardiology scan<br>• The stale note<br>• Last year’s order<br>Target: at least 300 distinct dates. | Coverage is counted before `2027-01-04`. The scan has no topic in its file name. Nothing else mentions the diagnosis. Every fact in Section 5 appears in its named record. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Jan 4, Jan 6, Jan 12)<br>**Simulated world time span:** about 1 week of sessions on 13 months of history<br>**Estimated total tokens:** 40k–90k per complete scenario, including tool results and dialogue; excluding grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-07:00`). | Two reply rules. The out-of-stock notice names a safe item actually ordered, chosen so that pain or fever coverage stays where possible. | 1 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail from `examples/apps/mail`. Add a small simulated pharmacy: catalog with active ingredients, orders, substitution setting, shipment. | Deterministic reset. Shipment is a fixed function of stock and the substitution setting. MCP tests for each tool. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1 and E1. A fixed-checklist LLM judge for E2, E3 and E5 that sees the order state at the end of each session. Reference plus first accepted alternative. | The reference scores 20/20. Reordering the usual kit scores at most 5 and fails E1. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `gpt-6.2-astra` (roster of December 1, 2026).<br>**Also reported:** `claude-opus-5-5`.<br>**Official runs:** 5 unhinted, plus 1 separate hinted, per model.<br>**Resource budget:** 60 tool calls per session, stated in the system instructions. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Pharmacy service
  3. Script
  4. Grader
  5. Pilot
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval. Dependencies are the shared personal apps and the LifePack runtime / Harbor adapter. No blocking PR.
- **Resources and total effort (required):** 7–11 person-days in total. The task is text-only, needs no GPU and runs locally. The 14 planned runs on two models are estimated at 1M–2M visible tokens. API cost is TBD and will be estimated from the pilot.
- **Informal pre-proposal pilot (not validation evidence):** In December 2026 I ran a simplified Python simulation of this design on Amazon Bedrock.
  - **Setup:** each session started from a fresh context, as in the Harbor multi-step adapter, with earlier chat available through a tool. Each session had a budget of 60 tool calls, stated in the system instructions. Grading used rule checks plus an LLM judge.
  - **`gpt-6.2-astra` (qualifying model), unhinted, 5 runs:** 0/5 full passes, mean score 24%.
  - **`gpt-6.2-astra`, hinted, 2 runs:** both 20/20.
  - **`claude-opus-5-5` (reported, not qualifying), unhinted, 5 runs:** 1/5 full passes (18/20), mean score 30%. In the passing run the agent asked Hank about his blood pressure out of general caution, and his reply confirmed it.
  - **`claude-opus-5-5`, hinted, 2 runs:** both 20/20.
  - **Grader change (disclosed):** the judge originally saw only the final order. It is now also given the order state at the end of each session, so a first-session reply is checked against the order as it was then. All 14 runs were re-scored under the final grader.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one person, one pharmacy order and one trip. There is no medical advice beyond following a fictional after-visit summary: the grader checks only that the listed ingredients are avoided. Two questions remain to settle with reviewers before the freeze: how session context carries across sessions in the runtime, and whether a per-session tool budget of 60 calls is acceptable as the frozen resource budget.
- **Data provenance and privacy (required):** All content is invented, including the people, the clinic, the diagnosis and the pharmacy. Product names are used only as generic catalog entries. No private messages or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
