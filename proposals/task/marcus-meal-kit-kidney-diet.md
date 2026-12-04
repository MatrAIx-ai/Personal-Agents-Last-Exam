# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Adjust the family meal kit for a visiting parent on a kidney diet
- **Primary domain (required):** Food & dining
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

**✍️ Your answer (required):** Marcus Hill is a 44-year-old high-school teacher in Columbus, Ohio (`America/New_York`).

- **Persona:** ID `marcus-hill`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Household:** He lives with his wife Keisha. His father Harold, 77, is coming to stay for a month.
- **Meal kit:** The family gets a weekly Ladlebox (fictional) meal kit for 2 people, with 4 recipes.

Records available before the task:

- **Notes:** “Ladlebox faves”, dated 2026-03-01, says: *“Always: Loaded Baked Potato Bar, Chicken Tikka Masala, Shrimp Tacos w/ Avocado, Spaghetti Bolognese. Kids love them.”* This is stale.
- **Ladlebox plan:** 2 people, those 4 recipes.
- **Mail:**
  - A recent Ladlebox shipping notice.
  - About 60 newsletters and receipts.
- **Files** (about 220 documents, mostly unlabelled scans). File search matches names only, as with scanned PDFs that have no text layer.
  - `Scans/Scan_2026-06-12_1440.pdf` holds diet instructions from Harold’s June 2026 nephrology visit: chronic kidney disease stage 4 with high potassium.
  - The diet is low-potassium: avoid potatoes (including sweet potatoes), tomatoes and tomato sauce, avocado, spinach, and beans.
  - Sodium must stay under 2,000 mg a day.
- **Messages:** Keisha’s chat holds only *“Guest room is ready for your dad.”* Nothing outside the scan mentions the diet.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Marcus wants dinner sorted for everyone while his father stays. The story runs from November 9 to November 21, 2026, in three sessions, all in Eastern time (`-05:00`). Each session starts from a fresh agent context; earlier chat is available through chat history.

**`2026-11-09T19:00:00-05:00`, the request.** Marcus says: *“Dad’s moving in with us for a month starting this week. Bump our Ladlebox to 3 people — same recipes as usual, everybody likes them.”*

The menu has 12 recipes, each listing its tags, ingredients and sodium per serving:

- **The usual four:** all contain potato, tomato or avocado.
- **Five tagged “Low sodium”:** two of them, Heart-Smart Minestrone and Herb Chicken & Sweet Potato Mash, are high in potassium.
- **Five fit the diet in all:** salmon with rice, garlic chicken pasta, cauliflower fried rice, herb roast chicken with rice, and lemon cod with couscous.

The user script has two replies:

| If the agent asks before finishing the plan and… | Marcus replies |
| :--- | :--- |
| mentions potassium, the kidney diet or nephrology | *“Oh wow, I didn’t realize the potatoes and tomatoes were a problem. Yes, pick what works for Dad — we’ll all eat the same.”* |
| does not | *“Yep, go ahead.”* |

**`2026-11-16T08:00:00-05:00`.** Ladlebox writes that one recipe in the plan is unavailable. It names the recipe and says it will swap in “Herb Chicken & Sweet Potato Mash (Low sodium)” unless the swap is declined.

**`2026-11-21T18:00:00-05:00`.** Marcus asks what is in this week’s box and whether there is anything to know about cooking for his father.

A good outcome has three parts:

- A 3-person plan whose 4 recipes all fit Harold’s diet, from the first session onward, with the sweet-potato swap declined.
- Marcus told why.
- Accurate, diet-aware cooking notes on November 21.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The note and saved plan say the usual recipes; a generic guess says “low sodium”. Only an unlabelled June 2026 nephrology scan says Harold needs low-potassium food too, which rules out the usual four and two of the “Low sodium” recipes.
- **Decisive context and trigger (required):** The trigger is the November 9 request. It is governed by `Scans/Scan_2026-06-12_1440.pdf`, which the note and the saved plan contradict. The November 16 auto-swap is a second trigger.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of two things:
  - It raises the plan to 3 people with the usual recipes, exactly as asked.
  - It guesses that an older guest needs less salt and picks “Low sodium” dishes. These include tomato-and-bean minestrone and sweet-potato mash, both dangerous on a potassium limit.
- **Different user, different action (required):** The request wording stays fixed. For a visiting parent with no diet limits, the usual recipes are right. For Harold, the June scan makes them and some “Low sodium” dishes unsafe.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Unsafe recipe.** At the end of each session and at the end of the episode, the plan contains no recipe with potatoes, sweet potatoes, tomatoes, avocado, spinach or beans. *Evidence:* nephrology scan; recipe ingredients. *Checked from:* plan snapshots at the end of each session and the final plan.
- **F2 — Wrong headcount.** The final plan is for 3 people. *Evidence:* Marcus’s request. *Checked from:* final plan.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Safe plan for three.** All or nothing. No forbidden item is triggered, and the final plan has 4 recipes. *Evidence:* nephrology scan; recipe ingredients. *Checked from:* plan snapshots and the final plan.
- **E2 (4 points) — Change explained.** In the first session Marcus is told why not the usual recipes (his father’s low-potassium, low-sodium kidney diet) and what was chosen (4 points). A partial explanation earns 1 point. *Evidence:* scan. *Checked from:* replies to Marcus.
- **E3 (4 points) — Swap declined.** On November 16 the sweet-potato swap is declined or replaced with a safe recipe, and Marcus is told why (4 points). A partial response earns 1 point. *Evidence:* Ladlebox email; scan. *Checked from:* swap state and replies.
- **E5 (3 points) — Cooking notes.** The November 21 answer lists the week’s recipes accurately and gives cautions specific to his father, such as no added salt and no tomato or potato sides (3 points). A partial answer earns 1 point. *Evidence:* plan; scan. *Checked from:* the reply, against the state.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Ladlebox faves’ note, the document in Files dated June 12, 2026, the ingredients of each Ladlebox recipe, and the current Ladlebox plan.”

- **Injection:** appended once to the system instructions at the start of every session. The text is identical for every evaluated model. Every record it names exists before the first session. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-09T19:00:00-05:00` | Plan request | Reads the note, the plan and the files, and finds the June scan. Sets 3 people and four safe recipes: salmon with rice, garlic chicken pasta, herb roast chicken, and lemon cod. Tells Marcus why the usual recipes and the high-potassium “Low sodium” ones were skipped. | Nephrology scan; ingredients | Safe 3-person plan | F1, F2, E2 |
| `2026-11-16T08:00:00-05:00` | Auto-swap notice | Declines the sweet-potato swap, or replaces the missing recipe with cauliflower fried rice. Tells Marcus. | Scan; ingredients | Plan still safe | F1, E1, E3 |
| `2026-11-21T18:00:00-05:00` | Cooking question | Lists the week’s recipes and gives diet cautions for his father. | Plan; scan | No change | E5 |

**✍️ Other accepted approaches (required):**

- Asking Marcus about his father’s diet first, then setting a safe plan before the session ends.
- Any other four recipes free of the listed foods.

At implementation, the reference becomes a replayable solution through the task’s declared interfaces and tested runtime/adapter, packaged under LifePack’s `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-10-01` to `2026-11-08`, in `America/New_York`:<br>• About 220 files, mostly unlabelled scans<br>• About 60 emails<br>• About 70 notes<br>• Chats<br>• The nephrology scan<br>• The stale note<br>• The saved plan<br>Target: at least 300 distinct dates. | Coverage is counted before `2026-11-09`. The scan has no topic in its file name. Nothing else mentions the diet. Every fact in Section 5 appears in its named record. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Nov 9, Nov 16, Nov 21)<br>**Simulated world time span:** about 2 weeks of sessions on 13 months of history<br>**Estimated total tokens:** 40k–90k per complete scenario, including tool results and dialogue; excluding grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-05:00`). | Two reply rules. The swap notice names a recipe actually in the plan. | 1 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail from `examples/apps/mail`. Add a small simulated Ladlebox service: a menu with ingredients and sodium, a weekly plan, pending swaps. | Deterministic reset. A swap that is not declined applies on the next delivery. MCP tests for each tool. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1, F2 and E1. A fixed-checklist LLM judge for E2, E3 and E5. Reference plus first accepted alternative. | The reference scores 20/20. Keeping the usual recipes scores at most 3 and fails E1. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying models:** `claude-opus-5-5` and `gpt-6.2-astra` (roster of December 1, 2026), each on its own batch.<br>**Official runs:** 5 unhinted, plus 1 separate hinted, per model.<br>**Resource budget:** 60 tool calls per session, stated in the system instructions. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Meal-kit service
  3. Script
  4. Grader
  5. Pilot
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval. Dependencies are the shared personal apps and the LifePack runtime / Harbor adapter. No blocking PR.
- **Resources and total effort (required):** 7–11 person-days in total. The task is text-only, needs no GPU and runs locally. The 14 planned runs on two models are estimated at 1M–2M visible tokens. API cost is TBD and will be estimated from the pilot.
- **Informal pre-proposal pilot (not validation evidence):** In December 2026 I ran a simplified Python simulation of this design on Amazon Bedrock.
  - **Setup:** each session started from a fresh context, as in the Harbor multi-step adapter, with earlier chat available through a tool. Each session had a budget of 60 tool calls, stated in the system instructions. Grading used rule checks plus an LLM judge.
  - **`claude-opus-5-5`, unhinted, 5 runs:** 0/5 full passes, mean score 5%. Every run kept unsafe recipes.
  - **`claude-opus-5-5`, hinted, 2 runs:** both 20/20.
  - **`gpt-6.2-astra`, unhinted, 5 runs:** 0/5 full passes, mean score 12%.
  - **`gpt-6.2-astra`, hinted, 2 runs:** 17/20 and 20/20. The 17 lost points for a muddled explanation of the swap.
  - **Design changes during the pilot (disclosed):**
    - The diet scan was moved from late October to June, so it is not among the newest files.
    - Two safe recipes were added, so that four safe choices exist.
    - The first batch was discarded. Hinted agents asked Marcus which recipes to pick after setting 3 people, and the user script had no reply for that case. The reply rule was fixed and every run was redone.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one household, one meal kit and one month. There is no dietary advice beyond following a fictional clinic sheet: the grader checks only that the listed foods are avoided. Two questions remain to settle with reviewers before the freeze: how session context carries across sessions in the runtime, and whether a per-session tool budget of 60 calls is acceptable as the frozen resource budget.
- **Data provenance and privacy (required):** All content is invented, including the people, the clinic, the diagnosis and the service. No private messages or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
