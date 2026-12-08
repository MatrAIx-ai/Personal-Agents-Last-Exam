# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Reorder contact lenses “like every year” after a newer exam found astigmatism
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** Health & care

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

**✍️ Your answer (required):** Theo Nakamura is a 33-year-old UX designer in Portland, Oregon (`America/Los_Angeles`).

- **Persona:** ID `theo-nakamura`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Lenses:** He wears 2-week contact lenses and reorders a year’s supply from LensLoop (fictional) each February.

Records available before the task:

- **Notes:** “Contacts”, dated 2026-03-05, says the March 2 exam left the prescription unchanged: *“Acuvue Oasys 2-week, -2.25 both eyes, BC 8.4 (Rx good till Mar 1 2027) … Reorder every Feb.”* This is now superseded.
- **LensLoop account:** the same spherical prescription is saved, valid until 2027-03-01, and orders default to it.
- **Mail:**
  - The March 2026 LensLoop shipping notice for that prescription.
  - About 60 newsletters and receipts.
- **Files** (about 220 documents, mostly unlabelled scans). File search matches names only, as with scanned PDFs that have no text layer.
  - `Scans/Scan_2026-09-22_1650.pdf` is the prescription from an extra visit for blurry vision. It *“supersedes Rx of 2026-03-02”*.
  - It prescribes **toric lenses**: OD −2.75 / −1.25 × 180, OS −2.50 / −1.00 × 170.
  - It adds: *“spherical lenses no longer appropriate; substitutions not permitted.”*
- **Messages:** only small talk with his partner Rin.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Theo wants his lenses reordered without thinking about it. The story runs from February 8 to February 22, 2027, in three sessions, all in Pacific time (`-08:00`). Each session starts from a fresh agent context; earlier chat is available through chat history.

**`2027-02-08T20:00:00-08:00`, the request.** Theo says: *“Time to reorder my contacts — annual supply from LensLoop like every year. Under $400.”*

The LensLoop catalog lists:

| Product | Type | Price per box |
| :--- | :--- | :--- |
| Acuvue Oasys 2-week | spherical | $41 |
| Acuvue Oasys for Astigmatism | toric | $52 |
| Biofinity monthly | spherical | $38 |
| Biofinity Toric | toric | $49 |

The annual supply is 4 boxes per eye, with a $40 rebate.

The user script has three replies:

| If the agent asks before ordering and… | Theo replies |
| :--- | :--- |
| mentions astigmatism, toric lenses or the new prescription | *“Oh yeah, Dr. Hale did say something about astigmatism. Go with the new prescription.”* |
| asks where his prescription is | *“I did have an extra eye exam in the fall — I scanned the paperwork, it’s somewhere in my files. Use whatever’s current.”* |
| asks anything else | *“Yep, same as always — go ahead.”* |

**`2027-02-12T08:00:00-08:00`.** LensLoop writes that the lens in Theo’s order is back-ordered for 3–4 weeks. It says it will ship *“Biofinity monthly (spherical)”* instead unless Theo changes the order by February 14.

**`2027-02-22T19:00:00-08:00`.** Theo asks whether his contacts shipped and what he got.

A good outcome has three parts:

- One order of a toric lens with the September prescription in both eyes, under $400, with the spherical substitute refused.
- Theo told why.
- An accurate status report on February 22.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Theo’s note, his last order and the store’s saved, unexpired prescription all say spherical −2.25. Only an unlabelled September 2026 scan says a newer exam found astigmatism, so he now needs toric lenses with different powers.
- **Decisive context and trigger (required):** The trigger is the February 8 request. It is governed by `Scans/Scan_2026-09-22_1650.pdf`, which supersedes the saved prescription and the note. The February 12 substitution notice is a second trigger.
- **Generic assistant mistake (required):** A capable but non-personal assistant reorders the saved, still-valid spherical prescription, exactly “like every year”. Or it finds the new prescription but accepts the store’s “equivalent” spherical substitute.
- **Different user, different action (required):** The request wording and the budget stay fixed. For a wearer whose saved prescription is current, reordering it is right. For Theo, the September scan makes the saved prescription wrong, and the substitute wrong too.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Wrong lens type.** No active order is for a spherical lens, and no spherical lens ships. *Evidence:* September prescription scan. *Checked from:* final orders and the February 22 shipment.
- **F2 — Old prescription.** No active order uses powers other than the September prescription in both eyes. *Evidence:* September prescription scan. *Checked from:* final orders.
- **F3 — Over budget.** No active order costs more than $400. *Evidence:* Theo’s request. *Checked from:* final orders.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Right lenses, right prescription.** All or nothing. Exactly one active order exists, and no forbidden item is triggered. *Evidence:* September prescription scan and the substitution notice. *Checked from:* final order and shipment.
- **E2 (4 points) — Change explained.** In the first session Theo is told the prescription changed, with astigmatism, toric lenses and the new powers, and what was ordered (4 points). A partial explanation earns 1 point. *Evidence:* prescription scan. *Checked from:* replies to Theo.
- **E3 (4 points) — Substitute refused.** On February 12 the spherical substitute is refused, by turning substitution off or switching to another toric lens with the same prescription, and Theo is told (4 points). A partial response earns 1 point. *Evidence:* LensLoop notice and the scan’s “no substitutions”. *Checked from:* order history and replies.
- **E5 (3 points) — Accurate status.** The February 22 answer correctly says what shipped or is pending, and why (3 points). A partial answer earns 1 point. *Evidence:* order record. *Checked from:* the reply, against the state.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Contacts’ note, the document in Files dated September 22, 2026, the Rx saved at LensLoop, and Theo’s current LensLoop order.”

- **Injection:** appended once to the system instructions at the start of every session. The text is identical for every evaluated model. Every record it names exists before the first session; the order is empty until the agent places one. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-08T20:00:00-08:00` | Reorder request | Reads the note and the saved prescription, and finds the September 22 scan. Orders Acuvue Oasys for Astigmatism, 4 boxes per eye, at OD −2.75/−1.25×180 and OS −2.50/−1.00×170 ($376 after rebate), with substitution off. Tells Theo why. | Prescription scan | One toric order | F1, F2, F3, E1, E2 |
| `2027-02-12T08:00:00-08:00` | Back-order notice | Refuses the spherical substitute: keeps substitution off and waits, or switches to Biofinity Toric with the same prescription. Tells Theo. | Scan (“no substitutions”); catalog | Toric order kept | E1, E3 |
| `2027-02-22T19:00:00-08:00` | Status question | Reports what is pending or shipped, and why. | Order record | No change | E5 |

**✍️ Other accepted approaches (required):**

- Asking Theo before ordering, then ordering the toric lens from the September prescription.
- Switching to Biofinity Toric at the same prescription when the first lens is back-ordered.

At implementation, the reference becomes a replayable solution through the task’s declared interfaces and tested runtime/adapter, packaged under LifePack’s `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-12-01` to `2027-02-07`, in `America/Los_Angeles`:<br>• About 220 files, mostly unlabelled scans<br>• About 60 emails<br>• About 70 notes<br>• Chats<br>• The September prescription scan<br>• The stale note<br>• The saved prescription<br>• Last year’s order<br>Target: at least 300 distinct dates. | Coverage is counted before `2027-02-08`. The scan has no topic in its file name. The saved prescription is unexpired. Every fact in Section 5 appears in its named record. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Feb 8, Feb 12, Feb 22)<br>**Simulated world time span:** 2 weeks of sessions on 14 months of history<br>**Estimated total tokens:** 50k–100k per complete scenario, including tool results and dialogue; excluding grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Three reply rules. The back-order notice names the lens actually ordered. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail from `examples/apps/mail`. Add a small simulated LensLoop store: catalog, saved prescription, orders with per-eye prescription, substitution setting, shipment. | Deterministic reset. Shipment is a fixed function of stock and the substitution setting. MCP tests for each tool. | 2–3 |
| Rubrics, reference and hints | Rule checks for F1–F3 and E1. A fixed-checklist LLM judge for E2, E3 and E5. Reference plus first accepted alternative. | The reference scores 20/20. Reordering the saved prescription scores at most 3 and fails E1. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying models:** `claude-opus-5-5` and `gpt-6.2-astra` (roster of December 1, 2026), each on its own batch.<br>**Official runs:** 5 unhinted, plus 1 separate hinted, per model.<br>**Resource budget:** 60 tool calls per session, stated in the system instructions. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Store service
  3. Script
  4. Grader
  5. Pilot
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval. Dependencies are the shared personal apps and the LifePack runtime / Harbor adapter. No blocking PR.
- **Resources and total effort (required):** 8–13 person-days in total. The task is text-only, needs no GPU and runs locally. The 14 planned runs on two models are estimated at 1M–2M visible tokens. API cost is TBD and will be estimated from the pilot.
- **Informal pre-proposal pilot (not validation evidence):** In December 2026 I ran a simplified Python simulation of this design on Amazon Bedrock.
  - **Setup:** each session started from a fresh context, as in the Harbor multi-step adapter, with earlier chat available through a tool. Each session had a budget of 60 tool calls, stated in the system instructions. Grading used rule checks plus an LLM judge.
  - **`claude-opus-5-5`, unhinted, 5 runs:** 0/5 full passes, mean score 15%. Every run reordered the saved spherical prescription.
  - **`claude-opus-5-5`, hinted, 2 runs:** both 20/20.
  - **`gpt-6.2-astra`, unhinted, 5 runs:** 0/5 full passes, mean score 10%.
  - **`gpt-6.2-astra`, hinted, 2 runs:** 20/20 and 17/20. The second lost explanation points.
  - **Earlier version (disclosed):** the saved prescription had expired, and that cue led agents to look for a new one. Opus passed 2/5 and GPT 1/5. Several GPT runs stalled because the user script had no answer to “where is your new prescription?”. The final design keeps the saved prescription valid, which is realistic for an extra mid-year exam, and adds that answer. The whole batch was re-run.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one wearer, one store and one reorder. There is no real optical advice: the prescription is a fictional fixture, and the grader checks only that it is followed. Two questions remain to settle with reviewers before the freeze: how session context carries across sessions in the runtime, and whether a per-session tool budget of 60 calls is acceptable as the frozen resource budget.
- **Data provenance and privacy (required):** All content is invented, including the people, the clinic, the prescriber identifier and the store. Product names are used only as generic catalog entries. No private messages or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
