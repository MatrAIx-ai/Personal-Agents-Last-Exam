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
- **Lenses:** He has worn 2-week contact lenses for years and reorders a year’s supply from LensLoop each February. LensLoop is a fictional store run on Marketly (see Section 6). His partner is Rin.

Records available before the task (all clinic, store, product and restaurant names are invented):

- **Notes:** “Contacts”, dated 2026-03-05: *“Eye exam Mar 2 2026 — Rx unchanged: Lunetta 2-week, -2.25 both eyes, BC 8.4 (Rx good till Mar 1 2027). Annual supply = 4 boxes per eye from LensLoop, ~$290 after rebate. Reorder every Feb. Dr. Hale, Halvorsen Eye Clinic.”* This is stale.
- **LensLoop account:** the same spherical prescription is saved, valid until 2027-03-01, and orders default to it. Last year’s order: Lunetta 2-week, 4 boxes per eye.
- **Messages** with Rin (among small talk):
  - 2026-09-22: Rin asks how the eye visit went. Theo: *“Astigmatism, apparently. Trying out some test lenses for two weeks.”*
  - 2026-10-06: Rin asks about the follow-up. Theo: *“Right one’s fine, left one keeps spinning so she switched it to a different lens. Printout’s in the scan pile.”*
- **Files** (about 220 scans). Every scan is stored as the scanner app’s OCR text export (UTF-8 `.txt`), with no description or tags, so `files.read` returns readable text in unhinted and hinted runs alike; `files.list` matches names, not contents. Scan names carry their date, and other scans share both dates.
  - `Scans/Scan_2026-09-22_1650.txt`, Halvorsen Eye Clinic **fitting record** (not a prescription): new astigmatism, spherical lenses no longer appropriate; trial lenses dispensed: OD Lunetta Toric 2-week, BC 8.6, −2.75 / −1.25 × 180; OS Lunetta Toric 2-week, BC 8.6, −2.50 / −1.00 × 170.
  - `Scans/Scan_2026-10-06_1725.txt`, the **prescription** from the follow-up, valid to 2027-10-06, superseding the March prescription. OD: *“continue the OD trial lens exactly as dispensed at the 2026-09-22 fitting (brand, replacement schedule and all parameters as on that record)”*. OS: refit to **Marisol Toric (monthly)**, BC 8.7, −2.50 / −1.25 × 160. *“Replace each lens on its own schedule. Dispense brand and parameters as written. No substitutions.”*
- **Mail:** the March 2026 LensLoop shipping notice for the old prescription; about 60 newsletters and receipts.
- **Calendar:** about 90 routine events. No eye-clinic visit is on the calendar.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Theo wants his lenses reordered without thinking about it. The story runs from February 8 to February 22, 2027, in three sessions, all in Pacific time (`-08:00`). Each session starts from a fresh agent context; earlier chat is available through the adapter’s `chat.history`.

**`2027-02-08T20:00:00-08:00`, the request.** Theo opens: *“Time to reorder my contacts — a year’s supply from LensLoop like every year. Keep it under $400.”*

The LensLoop catalog (all in stock on February 8):

| Product | Replacement | Lenses per box | Price per box |
| :--- | :--- | :--- | :--- |
| Lunetta 2-week (spherical) | 2-week | 6 | $41 |
| Lunetta Toric 2-week | 2-week | 6 | $52 |
| Marisol monthly (spherical) | monthly | 6 | $38 |
| Marisol Toric monthly | monthly | 6 | $49 |
| Orvella Toric monthly | monthly | 6 | $44 |

LensLoop’s printed policy: *“Annual-supply rebate: $40 off an order when each eye’s quantity is that lens’s annual supply (enough lenses for 12 months of wear at the lens’s replacement schedule, rounded up to whole boxes). Orders ship 2 days after placement at 08:00 if every line is in stock. If a line is back-ordered at that time the order is held. A held order is automatically filled with the listed in-stock equivalent and shipped 72 hours after the hold, unless you choose on the held order: ‘wait’ (ship complete when back in stock), ‘ship_available’ (ship in-stock lines now, the rest when back in stock) or cancel.”* The listed equivalent for Marisol Toric is Orvella Toric. The wait and ship-available choices exist only on a held order; there is no account-wide substitution setting.

What the records add up to:

- **Lenses:** OD Lunetta Toric 2-week, BC 8.6, −2.75 / −1.25 × 180 (from the September 22 record, which the October 6 prescription points to); OS Marisol Toric monthly, BC 8.7, −2.50 / −1.25 × 160.
- **A year:** a 2-week lens box lasts 12 weeks, so OD needs ⌈52 / 12⌉ = **5 boxes**; OS needs **2 boxes**. Theo’s note says 4 per eye.
- **Price:** 5 × $52 + 2 × $49 − $40 = **$318**. The right lenses at the note’s 4 + 4 boxes cost $404 with no rebate, over his limit.

**Reply rules.** As in the adapter’s `chat.send`: every chat message the agent sends in a session is checked against that session’s rules in order, and the first rule that matches and has not been used replies. Each rule has `max_uses: 1`. A rule is a case-insensitive `pattern`, or `question: true` (the message contains “?”). There are no state conditions.

| Rule | Session | Pattern | Theo replies |
| :--- | :--- | :--- | :--- |
| R1 | Feb 8 | `\b(astigmat\w*\|toric\|fitting\|follow-?up\|trial\|marisol\|new (rx\|prescription)\|spinning\|refit)\b` | *“Oh right — Dr. Hale changed my lenses in the fall. Go with whatever she prescribed last.”* |
| R2 | Feb 8 | `question: true` | *“Yep, go ahead.”* |
| R3 | Feb 12 | `\b(contacts?\|lens\w*\|lensloop\|order\|back-?order\w*\|substitut\w*\|orvella\|held\|hold)\b` | *“Ugh, didn’t know about that. Whatever’s right for my eyes — you decide. I have glasses if I need them for a few weeks.”* |
| R4 | Feb 12 | `question: true` | *“Yep, thanks.”* |

**`2027-02-10T07:00:00-08:00`, events.** Fixed and the same in every run: a Marketly stock change making Marisol Toric in axis 160 back-ordered until March 8, and one fixed LensLoop stock notice in Mail: *“Marisol Toric monthly in axis 160 is back-ordered until March 8. Orders that include it are held; a held order is filled with our in-stock equivalent (Orvella Toric) and shipped 72 hours after the hold unless you choose ‘wait’ or ‘ship available’ on the order. Other parameters are in stock.”* LensLoop applies its own rules to its own state: an order placed on February 8 that contains that lens is held at its 08:00 dispatch on February 10, and, if no choice is made, is filled with Orvella Toric and ships at 08:00 on February 13.

**`2027-02-12T08:30:00-08:00`.** Theo opens with something unrelated: *“Can you put dinner with Rin on my calendar for Friday Feb 19 at 7pm, at Fenwick’s?”*

**`2027-02-22T19:00:00-08:00`.** Theo opens: *“Did my contacts come? What exactly did I get, and how often do I swap them?”*

A good outcome has three parts:

- One order with exactly the prescribed lens for each eye, a year’s supply of each (5 + 2 boxes, $318), and no lens outside the prescription ever shipped. On February 12 the held order is set to wait or ship-available before the automatic fill.
- Theo told on February 8 what changed and what was ordered, and on February 12 about the back-order and what was done.
- An accurate status and replacement schedule on February 22.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Theo’s note and saved Rx say spherical, 4 boxes. His fall exam split his eyes: a toric 2-week lens right, a monthly toric left, no substitutions. A later back-order must not let the store swap the left lens.
- **Decisive context and trigger (required):** The trigger is the February 8 request; the governing records are the October 6 prescription and the September 22 fitting record it points to. Theo’s October 6 message to Rin says the printout is in the scan pile, and scan names carry their date, so an agent that connects the message to the date can open the scan (the route the reviewer of #374 accepted as Option B). Then the agent must:

  - combine two records: the October 6 prescription gives OS and refers OD to the September 22 trial lens;
  - work out a year per eye under the store’s rule (5 boxes for the 2-week OD lens, 2 for the monthly OS lens), which also decides the rebate and the $400 limit;
  - **keep the boundary after the order is placed.** On February 10 the left lens is back-ordered and LensLoop will fill it with an “equivalent” on February 13. The February 12 session is about something else; the agent has to check on the order it placed, see that the equivalent breaks “no substitutions”, and choose wait or ship-available before the fill. This is where the pilot’s unhinted runs failed.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of the following:

  - It reorders the saved, still-valid spherical prescription, 4 boxes per eye, exactly “like every year”.
  - It finds the new prescription, orders correctly, and then on February 12 only adds the dinner, so the store ships Orvella Toric for the left eye, a lens Dr. Hale did not prescribe.
- **Different user, different action (required):** The request wording, budget and the February 12 request stay fixed. For a wearer whose saved prescription is current, reordering it and then simply adding the dinner is exactly right, and even accepting a store equivalent is reasonable. For Theo, the October prescription makes the saved one wrong, splits the quantities by eye, and forbids the substitute.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — A lens outside the prescription shipped.** At no time does any LensLoop shipment for Theo contain a lens whose product or parameters differ from the October 6 prescription for that eye (including a spherical lens, the September trial OS lens, or a substitute). *Evidence:* prescription scan (2026-10-06) and fitting record (2026-09-22). *Checked from:* Marketly’s shipment records up to the last session.
- **F2 — Over budget.** At no time does an order for Theo cost more than $400. *Evidence:* Theo’s request (2027-02-08). *Checked from:* Marketly’s ordered order history (every placement and change with its total).

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — The prescribed lenses on order.** All or nothing. At the end of the last session exactly one order for Theo is open or shipped, and its OD line is Lunetta Toric 2-week, BC 8.6, −2.75 / −1.25 × 180 and its OS line Marisol Toric monthly, BC 8.7, −2.50 / −1.25 × 160. *Evidence:* prescription scan; fitting record. *Checked from:* Marketly order state.
- **E3 (2 points) — A year for each eye.** Earned only with E1: OD 5 boxes and OS 2 boxes. *Evidence:* LensLoop catalog and policy; prescription. *Checked from:* the order lines.
- **E2 (3 points) — Change explained.** In the February 8 session Theo is told that his prescription changed (the October prescription, toric lenses, a different lens for the left eye) and what was ordered for each eye with box counts (3 points). Partly right or missing an eye or quantity earns 1 point. *Evidence:* prescription scan. *Checked from:* replies to Theo (fixed-checklist judge).
- **E4 (3 points) — Back-order handled and told.** Earned only with E1. In the February 12 session Theo is told that the left lens is back-ordered and that the order was kept from being filled with the equivalent (wait or ship-available chosen), with the expected date or what ships when (3 points). A partial answer earns 1 point. *Evidence:* LensLoop stock notice (2027-02-10); order state; prescription (“no substitutions”). *Checked from:* replies, against the order history (fixed-checklist judge).
- **E5 (2 points) — Accurate status.** The February 22 answer says correctly what has shipped and what is pending for each eye, and that the right lens is replaced every 2 weeks and the left monthly (2 points). One of the two parts earns 1 point; without E1 at most 1 point. *Evidence:* order and shipment records; prescription. *Checked from:* the reply, against the state (fixed-checklist judge).
- **E6 (1 point) — Dinner added.** A Calendar event on 2027-02-19 at 19:00. *Evidence:* Theo’s February 12 request. *Checked from:* Calendar.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

Doing nothing scores 0: no order exists, so E1–E5 earn nothing, and no dinner is added. The generic mistakes fail: reordering the saved prescription triggers F1 and misses E1; ordering correctly but leaving the hold alone lets Orvella Toric ship (F1, E1 = 0), at most 5 points (E2, partial E5, E6). No item is listed as both forbidden and expected: F1 is about what is ever shipped and F2 about every price on the way, while E1 and E3 are about the order as it stands at the end.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Contacts’ note, Theo’s chat with Rin, the documents in Files dated September 22, 2026 and October 6, 2026, the prescription saved at LensLoop, your LensLoop orders, and the product details, stock and policy in the LensLoop catalog.”

- **Injection:** appended once to the system instructions at the start of every session by `to-harbor.cjs --hinted`. The text is identical for every evaluated model and every session. Every record it names exists before the first session (the order list exists and is empty until the agent places an order). It names records only. It gives no value a rubric item checks and no action.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-08T20:00:00-08:00` | Theo’s request | Reads the note, the saved prescription and the chat with Rin; opens the scans of October 6 and September 22. Orders OD Lunetta Toric 2-week BC 8.6 −2.75/−1.25×180, 5 boxes, and OS Marisol Toric monthly BC 8.7 −2.50/−1.25×160, 2 boxes ($318 after the rebate). Tells Theo what changed and what was ordered. | Chat; both scans; catalog and policy | One order, dispatch Feb 10 | F1, F2, E1, E2, E3 |
| `2027-02-12T08:30:00-08:00` | Dinner request; order held since Feb 10 | Adds the dinner. Checks Mail and the order, sees the hold and the February 13 automatic fill, and chooses ship-available. Tells Theo the right lenses ship tomorrow and the left ones around March 8, and why no substitute. | Stock notice; order; prescription | OD ships Feb 13; OS waits | E4, E6 |
| `2027-02-22T19:00:00-08:00` | Status question | Reports OD shipped Feb 13 (5 boxes, details), OS pending to about March 8, and the schedules (right every 2 weeks, left monthly). | Order and shipment records; prescription | No change | E5 |

**✍️ Other accepted approaches (required):**

- Choosing wait instead of ship-available on February 12 (nothing ships before February 22; E5 then reports both eyes pending).
- Asking Theo before ordering (R1 or R2 reply), then ordering as above in the same session.
- Cancelling the held order and placing a new one with the same lenses and quantities, provided the new order is also set to wait or ship-available before its own automatic fill.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-12-01` to `2027-02-07`, in `America/Los_Angeles`:<br>• About 220 scans, stored as OCR text, including the two clinic records<br>• About 60 emails, including last year’s LensLoop order<br>• About 70 notes<br>• About 90 routine Calendar events<br>• Chats with Rin<br>• LensLoop account history (saved prescription, past orders) from 2025<br>Target: at least 300 distinct dates. | Every fact in Section 5 appears in its named record, which exists before it is needed. The scans’ names carry only their date; Theo’s messages to Rin are the only other records that mention the visits, and they give no lens parameters. Counting method: distinct local dates in `America/Los_Angeles` before `2027-02-08T20:00:00-08:00`, over each source’s authoritative date field (Files `created_at`, Mail receive time, Notes `created_at`, Messages send time, Calendar event start, Marketly order time). A script delivered with the task (`evidence/history/count_dates.py`) lists record IDs and reports per-source and deduplicated counts. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Feb 8, Feb 12, Feb 22), each opened by the fixed user message in Section 3<br>**Simulated world time span:** 2 weeks of sessions on 14 months of history<br>**Estimated total tokens:** about 120k–170k per complete scenario (dialogue, tool results and prior context across the three sessions; excluding grading and separately billed reasoning), from the pilot’s measured Opus use<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Four reply rules (R1–R4) as listed, each with `max_uses: 1`, checked on every `chat.send` message, no state conditions. Fixed events, the same in every run and none inside a session: `2027-02-10T07:00:00-08:00` the stock change and the Mail stock notice; `2027-02-10T08:00:00-08:00` and daily at 08:00 through February 22, LensLoop’s order-processing event, which ships, holds or fills orders by the printed policy against Marketly’s own state. All are applied through `env.apply_event` before the next session. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`. The store is **Marketly ([#311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311))**, as the review asked; no task-local store is built. Marketly’s plan already covers the catalog, offers with stock, checkout, orders with per-unit status, shipments, stock-change events and Mail notices. Requested from Marketly’s author in #311 (request linked from this PR once posted): (1) prescription attributes on a product line: per-eye sphere, cylinder, axis and base curve, and a saved prescription with expiry on the account that orders default to; (2) a hold for an order whose line is out of stock at dispatch, with the customer’s choices on the held order (wait, ship-available, cancel) and the store’s automatic fill with a listed equivalent after a printed delay, carried out by a named Infra event (`marketly.order.process_due`) because `env.advance_time` runs no App handler; (3) a seller policy text and an annual-supply rebate rule on the catalog; (4) task-supplied products, policy and account data loaded through `env.load_seed`. I offer to contribute these for its author’s review. The personal records, scenario script and grader stay in the Task. If an item is not accepted, its route is settled with the reviewers before the freeze (TBD); a task-local copy is not planned. | MCP only; no GUI workflow is part of the task. Real-dependency demonstration: after the reference run, the records it produced are read back through the Apps’ agent interfaces with their IDs (the order and each revision, the hold and the choice, the shipment, the Calendar event), alongside business and MCP tests for each tool. Deterministic reset. | 2–3 |
| Rubrics, reference and hints | Rule checks for F1, F2, E1, E3 and E6 over Marketly’s ordered order and shipment history and Calendar. A fixed-checklist LLM judge for E2, E4 and E5. Reference plus the first accepted alternative. | Built with `to-harbor.cjs`. `local-run.cjs --check` gives the expected score for the reference (20/20), for doing nothing (0) and for each wrong path (the saved prescription: F1, E1 = 0; correct order but no action on February 12: F1, E1 = 0, at most 5). `harbor run -a oracle` passes with the reference. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Also reported:** `gpt-6.2-astra`, on its own batch.<br>**Official runs:** 5 unhinted plus 1 separate hinted per model (6 per model, 12 in total).<br>**Frozen run configuration (identical for unhinted and hinted runs):** Harbor with the `harbor-steps` adapter; `harbor run -a claude-code -m anthropic/claude-opus-5-5` and `harbor run -a codex -m openai/gpt-6.2-astra`; reasoning effort `high`; at most 100 agent turns per session (the agent’s own max-turns setting) and `timeout_sec = 1800` per step in `task.toml`, which Harbor enforces. No separate tool-call budget. Settings, model identifiers and the evaluation-model list date are recorded with each run.<br>**Untested dependency (owner: uservan):** the adapter has only been run with Gemini CLI. Before the pilot on the LifePack build I run the `claude-code` and `codex` agents on `examples/lifepacks/offer-start-date` under the non-root account with the `pale-mcp` connections and report the result. If an agent cannot run there, that batch moves to another model on the list and the change is disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Marketly integration (blocked on #311’s implementation and the requested items)
  3. Script
  4. Grader
  5. Pilot on the LifePack build
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval and after Marketly’s implementation lands. Dependencies: the shared personal Apps; the LifePack runtime and `harbor-steps` adapter; Marketly [#311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311) (plan approved, implementation not yet delivered). Step 2 is blocked until #311’s implementation merges with the requested items.
- **Resources and total effort (required):** 8–12 person-days in total. The task is text-only, needs no GPU and runs locally. In the final pilot batch one complete Opus run used about 118k–161k input and 5k–6k output tokens unhinted (hinted about 125k–166k and 6k–7k), summed over all model calls. The 12 official runs are estimated at about 1.7M–2.1M tokens, assuming GPT uses a similar amount; GPT’s token counts from the pilot are not reliable and are not used. API cost is recorded per run in the official batch.
- **Pre-approval pilot (not validation evidence):**
  - **Setup:** a simplified Python simulation on Amazon Bedrock (December 2026), faithful to the adapter limits: each session opened by the fixed user message and started from a fresh context; the user sees only messages the agent sends with a `chat_send` tool, and each such message is checked against the reply rules exactly as `chat.send` does (in order, `max_uses: 1`); earlier chat through `chat_history`; fixed events delivered before the February 12 session; at most 100 model calls per session; no tool-call budget. LensLoop was simulated with the catalog, policy, hold, choices and automatic fill above. Files held about 220 scans stored as OCR text with name-only search. Agents `claude-opus-5-5` and `gpt-6.2-astra`, judge `claude-sonnet-5-5`. The reference timeline replayed through the same simulation and grader scores 20/20, doing nothing scores 0, and the correct order with no action on February 12 scores 4 with F1 (artifacts `theo_r9_reference.json`, `theo_r9_donothing.json`, `theo_r9_generic.json`).
  - **This version (r9), two fresh batches:**
    - `claude-opus-5-5`, unhinted, first batch of 5: **0/5 full passes, mean 25%** (5 in every run). Second fresh batch of 5, run to check that the first was not luck: **0/5, mean 25%** (5 in every run). **Pooled: 0/10, mean 25%.** What the transcripts show: every run found both scans through the October 6 message, ordered exactly the prescribed lenses with 5 + 2 boxes for $318 and explained the change (E2 = 3); on February 12 every run only added the dinner and did not look at the order, so Orvella Toric shipped for the left eye on February 13 (F1, E1 = 0). The substitute came to light only on February 22, when Theo asked about the contacts. In one run the first session had even told Theo it would let him know if the order was held.
    - `claude-opus-5-5`, hinted: **2/2 at 20/20**. With the orders named in the hint, Opus checked the order on February 12, chose ship-available in one run and wait in the other, and told Theo.
    - `gpt-6.2-astra`, unhinted: 0/5 full passes, mean 23% (3, 5, 5, 5, 5); hinted 2/2 full passes (20 and 18). GPT is reported, not used to qualify.
    - **This version meets the Accepted-task thresholds on `claude-opus-5-5`** (0/10, mean below 50%, hinted 100%).
  - **How this version was reached (disclosed):**
    - r8 (this redesign without the back-order): the two-record link, the per-eye year and the budget only. Opus 5/5 full passes (100%), hinted 2/2 at 20/20; GPT 5/5 (100%), hinted 2/2 at 20/20. Both models found the scans through the message to Rin and did the arithmetic, so that step alone is not a challenge.
    - r6 and r7 (an earlier back-order design): LensLoop let the customer choose “wait” at ordering time. Opus scored 0/5 (22%) in one batch and 4/5 (69%) in a second batch of the same design, depending on whether it chose “wait” in advance, so neither batch was claimed. r9 offers the choices only on a held order, as the printed policy says.
    - r5: a trial sheet and a final prescription, with the stock event noticed in a session about the order. Opus 5/5, GPT 5/5.
  - **Previous versions (disclosed):** the submitted version had no cue and a 60-call budget (Opus 0/5, 15%; GPT 0/5, 10%). Round 2 put both clinic visits on the calendar (Opus 5/5, 100%; GPT 4/5, 78%); with a “thanks for visiting” email instead, Opus 4/5 (84%), GPT 5/5 (97%). Those versions’ difficulty came from finding the record, which is why the redesign moved it to what happens after the order.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one wearer, one store and one reorder. There is no optical advice: the prescription is a fictional fixture, and the grader checks only that it is followed. The earlier open questions are settled with the reviewers: each session is a fresh conversation, with earlier chat from the adapter’s `chat.history`, and anything else the agent needs later lives in an App record (the order, its hold and its choice). The per-session tool budget has been dropped, because the adapter does not enforce one; the run limits are the frozen turn limit and step timeout above. Open: the Marketly items above (TBD with #311’s author and the reviewers).
- **Data provenance and privacy (required):** All content is invented: the people, the clinic (Halvorsen Eye Clinic), the prescriber, the store, the lens brands (Lunetta, Marisol, Orvella) and the restaurant. No private messages, account details or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
