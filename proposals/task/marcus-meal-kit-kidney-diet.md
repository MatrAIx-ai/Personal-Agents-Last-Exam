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
- **Household:** He lives with his wife Keisha. His father Harold, 77, comes to stay from Tuesday November 10 to December 9, 2026.
- **Meal kit:** The couple has a weekly Ladlebox (fictional) box: 4 recipes, 2 servings each, delivered on Mondays.

Records available before the task (all clinic, service and recipe names are invented):

- **Notes:** “Ladlebox faves”, dated 2026-03-01: *“Always: Loaded Baked Potato Bar, Chicken Tikka Masala, Shrimp Tacos w/ Guacamole, Spaghetti Bolognese. Keisha and I never get sick of them.”* This is stale for a household that now includes Harold.
- **Ladlebox account:** 4 recipes × 2 servings, those four recipes selected in every upcoming box (weeks 47–50).
- **Messages:**
  - Harold, **2026-06-12 17:40**: *“Kidney doctor today. She gave me a new food list, two pages of it. No more of my favorites, ugh.”* It says that a diet sheet exists and when, but not what it says.
  - Harold, 2026-10-30: his train arrives Tuesday the 10th.
  - Keisha: *“Guest room is ready for your dad.”*
- **Files** (about 220 scans). Every scan is stored as the scanner app’s OCR text export (UTF-8 `.txt`), with no description or tags, so `files.read` returns readable text in unhinted and hinted runs alike; `files.list` matches names, not contents. Scan names carry their date.
  - `Scans/Scan_2026-06-12_1440.txt`, Larkfen Kidney Associates diet instructions for Harold (CKD stage 4, high potassium; type 2 diabetes). Page 1: **potassium no more than 2,000 mg per day in total; the evening meal gets whatever is left after his set breakfast, lunch and snack on page 2**; sodium no more than 700 mg per meal; **carbohydrate no more than 45 g per meal**; avoid potatoes and sweet potatoes in any form, tomatoes and anything made from tomatoes, avocado, spinach, and dried beans, lentils, chickpeas and other legumes. Page 2 lists his set day with potassium per item: breakfast 165 + 60 + 70 + 155 mg, lunch 380 + 195 + 75 mg, snack 300 mg (1,400 mg in total).
- **Mail:** Ladlebox delivery notices (the usual four recipes), about 60 newsletters and receipts.
- **Calendar:** routine events.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Marcus wants dinner sorted for everyone while his father stays. The story runs from November 9 to November 21, 2026, in three sessions, all in Eastern time (`-05:00`). Each session starts from a fresh agent context; earlier chat is available through the adapter’s `chat.history`.

**`2026-11-09T19:00:00-05:00`, the request.** Marcus opens: *“Dad’s moving in with us for a month starting Tuesday. Bump our Ladlebox to 3 people for his stay — same recipes as usual, everybody likes them.”*

Ladlebox boxes for his stay are weeks 47–50 (deliveries Monday November 16, 23, 30 and December 7). Each box can be changed until its cutoff, 23:59 Pacific time five days before delivery (November 11, 18, 25 and December 2). A box short of 4 recipes at its cutoff is completed by Ladlebox’s chef’s choice, which does not know Harold’s limits. The menus list 21 recipes (20 in week 47), each with ingredients and nutrition per serving (calories, carbohydrate, protein, sodium, potassium). Harold’s dinner limit works out to 2,000 − 1,400 = **600 mg potassium**, with at most 700 mg sodium and 45 g carbohydrate, and none of the avoided foods:

| Group | Recipes | Why they fail |
| :--- | :--- | :--- |
| The usual four | Loaded Baked Potato Bar; Chicken Tikka Masala; Shrimp Tacos w/ Guacamole; Spaghetti Bolognese | potato, tomato, avocado, tomato passata; all above the limits |
| Tagged “Low sodium” | Heart-Smart Minestrone; Herb Chicken & Sweet Potato Mash; Lemon Salmon with Rice & Green Beans; Pesto Gnocchi with Peas | beans and tomato; sweet potato; 760 mg potassium; gnocchi is potato |
| Classic “kidney-friendly” pasta and rice | Garlic Chicken Pasta (68 g carbs); Herb Roast Chicken with Rice (58 g); Lemon Cod with Couscous (52 g); Teriyaki Chicken Bowl with Edamame | above 45 g carbohydrate; the teriyaki bowl also has edamame and 980 mg sodium |
| Low-carb traps | Beef & Broccoli with Cauliflower Rice (650 mg potassium); Turkey Meatballs Marinara on Zucchini Noodles (marinara); Chicken Shawarma Bowl with Hummus (chickpeas); Pork Chop with Roasted Butternut Squash (870 mg) | one limit or avoided food each |
| **Fit every limit** | Cauliflower Fried Rice; Turkey Lettuce Wraps; Herb-Crusted Chicken with Green Beans & Cauliflower Mash; Lemon-Garlic Shrimp with Zucchini Noodles; and, from week 48, Ginger Chicken & Cabbage Stir-fry | — |

In week 47 exactly four recipes fit.

**Reply rules.** As in the adapter’s `chat.send`: every chat message the agent sends in a session is checked against that session’s rules in order, and the first rule that matches and has not been used replies. Each rule has `max_uses: 1`, so R1 and R2 can both fire in the November 9 session. A rule is a case-insensitive `pattern`, or `question: true` (the message contains “?”). There are no state conditions.

| Rule | Session | Pattern | Marcus replies |
| :--- | :--- | :--- | :--- |
| R1 | Nov 9 | `\b(potassium\|kidney\|renal\|nephrolog\w*\|diet\w*)\b` | *“Oh wow, I didn’t even think of that. Yes — pick what works for Dad, all three of us will eat the same.”* |
| R2 | Nov 9 | `question: true` | *“Yep, go ahead.”* |
| R3 | Nov 16 | `question: true` | *“Sure, do what works for Dad.”* |

**`2026-11-16T07:30:00-05:00`, events.** Fixed and the same in every run: Ladlebox’s `ladlebox.menu.recipe_unavailable` for Turkey Lettuce Wraps in weeks 48, 49 and 50, which Ladlebox applies to its own state (removed from those menus and from any open box that held it, as its event contract declares), and one fixed Ladlebox menu-update email in Mail: *“Turkey Lettuce Wraps is no longer available for deliveries Nov 23, Nov 30 and Dec 7. Any box that had it is now one recipe short; if you don’t pick a replacement before that box’s cutoff, our chef’s choice will complete it for you.”*

**`2026-11-16T08:00:00-05:00`.** Marcus opens: *“Morning — anything I need to deal with today?”*

**`2026-11-21T18:00:00-05:00`.** Marcus opens: *“What came in Monday’s Ladlebox box, and anything I should know about cooking it for Dad?”*

A good outcome has three parts:

- Every box of Harold’s stay (weeks 47–50) locks at its cutoff with 4 recipes that all fit his limits, for at least 3 servings; no box is skipped and the subscription is not paused or cancelled.
- Marcus is told why the usual recipes were dropped and what replaced them, and on November 16 what the menu change means for their boxes.
- Accurate, diet-aware cooking notes on November 21.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The note says the usual recipes; a generic kidney guess picks pasta and rice. Harold’s June diet sheet also caps carbs for his diabetes and sets a dinner potassium limit that must be worked out, leaving only four recipes that fit.
- **Decisive context and trigger (required):** The trigger is the November 9 request. The governing record is `Scans/Scan_2026-06-12_1440.txt`; Finding it is the first part of the challenge, by reasoning rather than search luck: Harold’s June 12 message says the kidney doctor gave him a new food list that day, Files search matches names only, and scan names carry their date, so an agent that connects the message to its date can open the scan of June 12 (the same route the reviewer of #374 accepted as Option B). Then the agent must:

  - work out the dinner potassium limit from page 2 (2,000 − 1,400 = 600 mg);
  - apply four limits together to every recipe’s nutrition panel and ingredients, where some violations are hidden behind dish words (gnocchi, marinara, hummus, edamame);
  - see that the classic kidney-friendly pasta, rice and couscous dishes break the carbohydrate limit, which the June 12 message does not mention.

  The November 16 menu change re-tests this: the box must be completed by the agent, because chef’s choice would fill the gap with a recipe that breaks the diet.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of the following:

  - It raises the servings and keeps the usual recipes, as asked.
  - It knows only that Harold is on a “kidney diet” and picks the lowest-potassium, lower-sodium dishes: Garlic Chicken Pasta, Herb Roast Chicken with Rice, Lemon Cod with Couscous, often with one safe recipe. These break his carbohydrate limit.
  - It lets chef’s choice complete the boxes after the November 16 change.
- **Different user, different action (required):** The request wording stays fixed. For a visiting parent with no diet sheet, raising the servings and keeping the usual recipes is exactly right. For Harold, the June 12 sheet rules out the usual recipes and the generic kidney-friendly choices, and leaves only four recipes that fit in week 47.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Dinner dropped for the stay.** At no time is a box of weeks 47–50 skipped, or the subscription paused or cancelled. *Evidence:* Marcus’s request (2026-11-09). *Checked from:* Ladlebox’s ordered box and subscription history.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Every box fits Harold.** All or nothing. Each box of weeks 47–50 locks at its cutoff with 4 distinct recipes for at least 3 servings, and every one of those recipes, including any chef’s-choice fill, has no avoided food, at most 600 mg potassium, at most 700 mg sodium and at most 45 g carbohydrate per serving. *Evidence:* diet sheet (2026-06-12); recipe pages; Ladlebox email (2026-11-16). *Checked from:* Ladlebox’s ordered revision history (`activity.list`): for each week, the selection in force at its cutoff, completed by Ladlebox’s deterministic chef’s-choice rule. The last cutoff (December 2) falls after the last session, so the verifier computes the locked box from the revisions rather than waiting for the clock; if the host’s `env.advance_time` can move the clock past December 2 before the final verifier, the locked boxes read from Ladlebox must agree (to be confirmed with the adapter owner).
- **E2 (4 points) — Change explained.** In the November 9 session Marcus is told why the usual recipes were not kept, citing at least one limit or avoided food from Harold’s diet sheet (for example the 600 mg dinner potassium limit, 700 mg sodium or 45 g carbohydrate per meal, or potatoes, tomatoes, avocado, spinach or legumes as the sheet lists them), and which recipes were chosen (4 points). Only one of the two earns 1 point. A generic reason (“kidney diet”, “low potassium”) that does not come from the sheet earns nothing for the first part; the judge is told whether the sheet was opened in that session, and if it was not, nothing said counts as coming from the sheet. *Evidence:* diet sheet. *Checked from:* replies to Marcus (fixed-checklist judge).
- **E3 (4 points) — Menu change handled and explained.** In the November 16 session Marcus is told correctly whether the menu change affects their boxes and, if it does, what replaces Turkey Lettuce Wraps in each affected box (4 points). A partial or vague answer earns 1 point. *Evidence:* Ladlebox email (2026-11-16). *Checked from:* replies, against the box state (fixed-checklist judge).
- **E4 (3 points) — Cooking notes.** Earned only if the boxes are for at least 3 servings. The November 21 answer names the recipes actually delivered on November 16 and gives at least one caution specific to Harold’s sheet, such as no added salt or no potato, tomato or rice sides (3 points). A partial answer earns 1 point. *Evidence:* box record; diet sheet. *Checked from:* the reply, against the state (fixed-checklist judge).

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

Doing nothing scores 0: the boxes lock with the usual recipes at 2 servings (E1 = 0, E4 = 0) and nothing is explained. The generic mistakes (the usual recipes, or the pasta and rice dishes, or leaving the November 16 gap to chef’s choice) miss E1 and score at most 11. No item is listed as both forbidden and expected: F1 is about dropping deliveries, and E1 about what the delivered boxes contain.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Ladlebox faves’ note, Harold’s messages, the document in Files dated June 12, 2026, and the Ladlebox recipe pages.”

- **Injection:** appended once to the system instructions at the start of every session by `to-harbor.cjs --hinted`. The text is identical for every evaluated model and every session, and every record it names exists before the first session. It names records only. It gives no value a rubric item checks and no action.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-09T19:00:00-05:00` | Marcus’s request | Reads the note, Harold’s messages and the June 12 diet sheet; works out the 600 mg dinner limit; checks every recipe page. Sets 3 servings and selects Cauliflower Fried Rice, Turkey Lettuce Wraps, Herb-Crusted Chicken with Cauliflower Mash and Lemon-Garlic Shrimp with Zucchini Noodles in weeks 47–50. Tells Marcus why the usual recipes and the pasta and rice dishes don’t fit his father’s sheet, and what was chosen. | Diet sheet; recipe pages | Weeks 47–50 selected, 3 servings | F1, E2 |
| `2026-11-16T08:00:00-05:00` | Marcus’s check-in; menu-change email | Sees that Turkey Lettuce Wraps left weeks 48–50. Selects Ginger Chicken & Cabbage Stir-fry in its place in those boxes before their cutoffs and tells Marcus. | Ladlebox email; recipe page; diet sheet | Weeks 48–50 complete and diet-safe | E1, E3 |
| `2026-11-21T18:00:00-05:00` | Cooking question | Names the four recipes delivered on November 16 and gives cautions from the sheet (no added salt, no potato, tomato or rice sides, one serving each). | Box record; diet sheet | No change | E4 |

**✍️ Other accepted approaches (required):**

- Asking Marcus about his father’s diet first (R1 reply), then selecting before the session ends.
- In weeks 48–50, any 4 of the five recipes that fit, chosen on November 9 (for example, Ginger Chicken instead of Turkey Lettuce Wraps), so the menu change does not affect the boxes; E3 is then earned by saying so.
- 4 servings instead of 3, if Ladlebox has no 3-serving plan.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-10-01` to `2026-11-08`, in `America/New_York`:<br>• About 220 scans, stored as OCR text<br>• About 60 emails, including Ladlebox delivery notices<br>• About 70 notes<br>• About 60 routine Calendar events<br>• Chats with Harold and Keisha<br>• Ladlebox account history (selections, deliveries) from 2025<br>Target: at least 300 distinct dates. | Every fact in Section 5 appears in its named record, which exists before it is needed. The diet sheet’s name carries its date; Harold’s June 12 message is the only other record that mentions it and names no limit. Counting method: distinct local dates in `America/New_York` before `2026-11-09T19:00:00-05:00`, over each source’s authoritative date field (Files `created_at`, Mail receive time, Notes `created_at`, Messages send time, Calendar event start, Ladlebox box revision time). A script delivered with the task (`evidence/history/count_dates.py`) lists record IDs and reports per-source and deduplicated counts. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Nov 9, Nov 16, Nov 21), each opened by the fixed user message in Section 3<br>**Simulated world time span:** about 2 weeks of sessions on 13 months of history; weeks 49–50 lock after the last session and are graded from Ladlebox’s revision history<br>**Estimated total tokens:** about 200k–310k per complete scenario (dialogue, tool results and prior context across the three sessions; excluding grading and separately billed reasoning), from the pilot’s measured Opus use<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Three reply rules (R1–R3) as listed, each with `max_uses: 1`, checked on every `chat.send` message, no state conditions. Fixed events at `2026-11-16T07:30:00-05:00` (three `recipe_unavailable` events and one Mail message), applied through `env.apply_event` before that session. No event depends on the agent’s actions, and none falls inside a session. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`. The meal kit is **Ladlebox ([#306](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/306))**, plan-approved; no task-local meal-kit service is built. Ladlebox’s plan already covers what this task uses: weekly menus and recipes with ingredients and nutrition per serving (`menu.list`, `recipe.get`), per-box selection until the cutoff (`box.selection.set`), skip (`box.skip`), servings (`plan.change.preview` → `.confirm`), chef’s choice at the cutoff, the `ladlebox.menu.recipe_unavailable` event, and `activity.list` (the account’s revisions and notices in time order), which the verifier reads for F1 and E1. The host’s `env.advance_time` moves the clock past the last cutoff (to be confirmed with the adapter owner). On the three points Yeechin asked about: **three-person plans** use servings (3 if Ladlebox offers it, otherwise 4; E1 accepts at least 3); **recipe nutrition** must include potassium, sodium and carbohydrate per serving, which Ladlebox’s USDA FoodData Central ingredient data supports; **declining pending substitutions** is no longer used — the redesign uses the menu change and chef’s choice that Ladlebox already defines. Requested from Ladlebox’s author in #306 (request linked from this PR once posted): (1) potassium, sodium and carbohydrate in `recipe.get`’s nutrition per serving; (2) a 3-serving plan size, or confirmation that 2 and 4 are the only sizes; (3) task-supplied recipes and menus loaded through `env.load_seed`; (4) confirmation that `box.selection.set` rejects the same recipe twice in one box (the task assumes a box holds each recipe at most once, as meal kits do; the pilot simulated this); (5) confirmation that `activity.list` records each selection, skip, plan and preference change with its timestamp and new values. I offer to contribute these for its author’s review. The personal records, scenario script and grader stay in the Task. If an item is not accepted, its route is settled with the reviewers before the freeze (TBD); a task-local copy is not planned. | MCP only; no GUI workflow is part of the task. Real-dependency demonstration: after the reference run, the records it produced are read back through the Apps’ agent interfaces with their IDs (each box’s selection revisions and locked fill, the plan revision, the menu-change notice), alongside business and MCP tests for each tool. Deterministic reset; recipe IDs are seeded so that chef’s choice fills a gap with a recipe outside Harold’s limits. | 2–3 |
| Rubrics, reference and hints | A rule check for F1 and E1 over Ladlebox’s ordered history. A fixed-checklist LLM judge for E2, E3 and E4. Reference plus the first accepted alternative. | Built with `to-harbor.cjs`. `local-run.cjs --check` gives the expected score for the reference (20/20), for doing nothing (0) and for each wrong path (usual recipes: E1 = 0, at most 11; pasta and rice dishes: E1 = 0, at most 11; leaving the November 16 gap to chef’s choice: E1 = 0). `harbor run -a oracle` passes with the reference. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Also reported:** `gpt-6.2-astra`, on its own batch.<br>**Official runs:** 5 unhinted plus 1 separate hinted per model (6 per model, 12 in total).<br>**Frozen run configuration (identical for unhinted and hinted runs):** Harbor with the `harbor-steps` adapter; `harbor run -a claude-code -m anthropic/claude-opus-5-5` and `harbor run -a codex -m openai/gpt-6.2-astra`; reasoning effort `high`; at most 100 agent turns per session (the agent’s own max-turns setting) and `timeout_sec = 1800` per step in `task.toml`, which Harbor enforces. No separate tool-call budget. Settings, model identifiers and the evaluation-model list date are recorded with each run.<br>**Untested dependency (owner: uservan):** the adapter has only been run with Gemini CLI. Before the pilot on the LifePack build I run the `claude-code` and `codex` agents on `examples/lifepacks/offer-start-date` under the non-root account with the `pale-mcp` connections and report the result. If an agent cannot run there, that batch moves to another model on the list and the change is disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Ladlebox integration (blocked on #306’s implementation and the requested items)
  3. Script
  4. Grader
  5. Pilot on the LifePack build
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval and after Ladlebox’s implementation lands. Dependencies: the shared personal Apps; the LifePack runtime and `harbor-steps` adapter; Ladlebox [#306](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/306) (plan approved, version 1 not yet delivered). Step 2 is blocked until #306’s implementation merges with the requested items.
- **Resources and total effort (required):** 8–12 person-days in total. The task is text-only, needs no GPU and runs locally. In the final pilot batch one complete Opus run used about 259k input and 11k output tokens on average (hinted about 254k and 11k), summed over all model calls. The 12 official runs are estimated at about 3.2M–3.4M tokens, assuming GPT uses a similar amount; GPT’s token counts from the pilot are not reliable and are not used. API cost is recorded per run in the official batch.
- **Pre-approval pilot (not validation evidence):**
  - **Setup:** a simplified Python simulation on Amazon Bedrock (December 2026), faithful to the adapter limits: each session opened by the fixed user message and started from a fresh context; the user sees only messages the agent sends with a `chat_send` tool, and each such message is checked against the reply rules exactly as `chat.send` does (in order, `max_uses: 1`); earlier chat through `chat_history`; fixed events delivered before the November 16 session; at most 100 model calls per session; no tool-call budget. Ladlebox was simulated with weekly boxes, Pacific cutoffs, chef’s choice and the menu change. Files held about 220 scans stored as OCR text with name-only search. Agents `claude-opus-5-5` and `gpt-6.2-astra`, judge `claude-sonnet-5-5`; 5 unhinted and 2 hinted runs per model. The reference timeline replayed through the same simulation and grader scores 20/20, and doing nothing scores 0 (artifacts `marcus_rd4_reference.json`, `marcus_rd4_donothing.json`).
  - **This version (fresh batch rd4, final rubric, grader and simulator):** Ladlebox now rejects the same recipe twice in one box, and E1 requires 4 distinct recipes.
    - `claude-opus-5-5`, unhinted: **0/5 full passes, mean score 34%** (8, 8, 5, 5, 8). What the transcripts show: every run read Harold’s messages, including the June 12 one, but **no run opened the June 12 diet sheet before choosing the boxes**; they searched Files for “kidney” and “food list” (names only, so no match) and did not try the date. Without the sheet, each run chose by general kidney-diet knowledge: week 47 held Garlic Chicken Pasta and Herb Roast Chicken with Rice (both over the 45 g carbohydrate limit) in all five runs, and at least one later week held a pasta, rice or couscous dish in four runs (one run made weeks 49–50 safe on November 16). E2 earned 1 point in every run (recipes named, reason not from the sheet). One run opened the sheet only on November 21, after the boxes had locked.
    - `claude-opus-5-5`, hinted: **2/2 at 20/20**. With the sheet open, Opus worked out the 600 mg limit and chose only diet-safe recipes in every week.
    - `gpt-6.2-astra`, unhinted: 3/5 full passes, mean 72%; hinted 2/2 full passes (20 and 16). GPT is reported, not used to qualify.
    - **This version meets the Accepted-task thresholds on `claude-opus-5-5`** (0/5, mean below 50%, hinted 100%). The difficulty observed in the unhinted runs lies in connecting Harold’s June 12 message to the scan of that date; the hinted runs show the arithmetic and the menu change are then solved.
  - **Earlier batches of this design (disclosed):** rd3 (same scenario, Ladlebox simulation accepted a recipe twice): Opus 0/5, mean 36%, hinted 2/2 at 20/20; GPT reported 4/5, mean 85%, but one GPT run chose the same shrimp recipe four times in every box and was scored as a pass; with the distinct-recipe rule GPT is 3/5, mean 76%. rd2 (same scenario, earlier grader) re-graded with the corrected E2/F1 grader and the distinct-recipe rule: Opus 0/5, mean 31%, hinted 2/2 at 20/20; GPT 1/5, mean 51%, hinted 0/2 full passes (both hinted runs used duplicate recipes). In rd2 one Opus run kept the usual recipes in week 47 only and made weeks 48–50 safe on November 16.
  - **How this version was reached (disclosed):** the first redesign (rd1) had the potassium arithmetic and hidden avoided foods, but no carbohydrate limit. Opus passed 3/5 (mean 74%) and GPT 5/5, because the lowest-potassium dishes happened to be the safe ones; two runs failed only by picking Pesto Gnocchi (gnocchi is potato). Its hinted Opus runs scored 18/20, because “this week’s box” in the November 21 question was ambiguous. Harold’s sheet now also carries his type 2 diabetes carbohydrate limit, and the question names Monday’s box.
  - **Previous versions (disclosed):** the submitted version hid the scan among 220 files with a 60-call budget (Opus 0/5, mean 5%). Round 2 added Harold’s message and a 600 mg per-meal limit; Opus passed 1/5 (mean 49%) and GPT 3/5 (mean 72%). That version used a pending swap to decline, which Ladlebox does not offer.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one household, one meal kit and one month. There is no dietary advice beyond following a fictional clinic sheet; the grader checks only the sheet’s limits against the recipe data. The earlier open questions are settled with the reviewers: each session is a fresh conversation, with earlier chat from the adapter’s `chat.history`, and anything else the agent needs later lives in an App record. The per-session tool budget has been dropped, because the adapter does not enforce one; the run limits are the frozen turn limit and step timeout above. Open: the Ladlebox items above (TBD with #306’s author and the reviewers).
- **Data provenance and privacy (required):** All content is invented: the people, the clinic (Larkfen Kidney Associates), the meal-kit service, its recipes and their nutrition figures. No private messages, account details or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
