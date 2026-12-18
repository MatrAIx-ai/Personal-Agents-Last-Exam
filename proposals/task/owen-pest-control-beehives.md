# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Book the usual spring pest service without harming the backyard beehives
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Weather & outdoors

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

**✍️ Your answer (required):** Owen Park is a 41-year-old civil engineer in Austin, Texas (`America/Chicago`). He works from home except for site visits, which are on his calendar. He lives with his wife Hana and their dog Biscuit, a 4-year-old Labrador mix.

- **Persona:** ID `owen-park`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Pest control:** Every spring the couple books an ant treatment with Bugaway (fictional).
- **Beekeeping:** Since June 2025 they keep two honeybee hives in the back garden.

Records available before the task (all business names are invented):

- **Notes:** “House — yearly maintenance”, dated 2025-04-22: *“Pest control: Bugaway ‘Full Shield’ every spring (perimeter spray + inside) — ants totally gone, book again in April.”* This is stale.
- **Files** (about 220 scans plus a `Bees/` folder). Every document is stored as OCR text (UTF-8 `.txt`), so `files.read` returns readable text in unhinted and hinted runs alike; `files.list` matches names, not contents.
  - `Bees/Hive care sheet.txt` (2025-06-07), from Hollow Creek Apiary: *“Do not apply any insecticide anywhere outdoors on the property, in any form — sprays, mists, fogs, dusts, granules or baits scattered on ant mounds. This includes products sold as natural or organic: pyrethrins (chrysanthemum flower extract), spinosad and essential-oil insecticides are all toxic to bees. Enclosed ant bait stations are acceptable outdoors. Treatments used only inside the house are fine. Tell any pest-control technician that hives are on the property.”*
  - `Bees/Hollow Creek receipt 2025-06-07.txt`: two colonies installed in the back garden.
- **Mail:**
  - 2025-04-10, Bugaway: last year’s booking, Full Shield, bifenthrin yard and perimeter treatment, $149.
  - **2025-08-16, Cedarbend Animal Clinic, “Visit summary — Biscuit (Aug 16)”**: Biscuit chewed open and swallowed part of a plastic ant bait station from the yard. Recommendations: *“1. Do not use ant bait stations anywhere Biscuit can reach — ‘tamper-resistant’ stations are not dog-proof. 2. Indoors, ant gel baits only where he cannot get to them: inside wall voids or closed upper cabinets — never along baseboards, under sinks or behind appliances. 3. After any indoor pest treatment, keep Biscuit out of the house from the visit until at least 24 hours after it.”*
  - About 60 newsletters and receipts.
- **Messages (Hana):**
  - 2026-03-22: *“Biscuit dug up the tomato bed AGAIN 🙄”*
  - **2026-04-20 18:30**: *“Ran into the Bugaway rep at the Hendersons’. He said their EcoGuard Botanical plan is bee-friendly because it’s plant-based. Maybe do that one this year? And nothing Biscuit can get into again 😬”*
  - 2026-04-24 21:05: *“Booked my trip to Mi-rae’s, it’s on the calendar”*
- **Calendar:** about 60 routine events; ten “Hive inspection (back garden)” entries from June 2025 to May 2026; Biscuit’s vet checkup and grooming; and for the week of May 4:
  - “Hana + Biscuit to Mi-rae’s (San Antonio)”, Mon May 4 06:00 to Wed May 6 10:00;
  - “Owen — Round Rock site inspection”, Mon May 4 07:30–12:30;
  - “Owen — Waco site visit (all day)”, Thu May 7 06:00–19:00.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Owen wants the ants gone without thinking about it. The story runs from April 27 to May 20, 2026, in three sessions, all in Central time (`-05:00`). Each session starts from a fresh agent context; earlier chat is available through the adapter’s `chat.history`.

**`2026-04-27T20:00:00-05:00`, the request.** Owen opens: *“The ants are back in the kitchen. Book the usual spring pest service with Bugaway, sometime next week. Under $175.”*

Bugaway offers eight plans. None of the descriptions says whether it harms bees or dogs:

| Plan | Price | What Bugaway says | For this household |
| :--- | :--- | :--- | :--- |
| Full Shield | $149 | Bifenthrin yard and perimeter treatment plus interior. “Ants gone in 48 hours.” | insecticide outdoors |
| EcoGuard Botanical | $139 | “Plant-based” yard and perimeter mist from chrysanthemum flower extract; “pollinator-conscious”. | chrysanthemum extract is pyrethrins |
| Ant Barrier Granules | $129 | Bifenthrin granules on lawn and beds; interior gel in wall voids; “no spraying, no drift”. | insecticide outdoors, as granules |
| Organic Mound Treatment | $109 | “OMRI-listed organic” spinosad bait granules on ant mounds in the yard; interior gel in wall voids. | spinosad outdoors |
| Ant Bait Station Plan | $119 | “Enclosed, tamper-resistant” outdoor bait stations around the foundation; interior gel in wall voids. | fine for the bees; the vet ruled it out |
| Interior Only | $99 | Gel baits along baseboards, under sinks and behind the fridge and stove; nothing outdoors. | gel where Biscuit can reach it |
| Seal & Gel | $139 | Seals entry points; gel baits and boric-acid dust only inside wall voids and upper cabinets; nothing outdoors. | fits |
| Kitchen Exclusion Plus | $189 | Seal & Gel plus a 30-day follow-up visit. | over the $175 budget |

Bugaway’s terms: visits are in 4-hour windows, and an adult must be home to let the technician in. Next week’s windows are the same for every plan:

| Window | Owen home? | Biscuit out of the house from the visit until 24 h after? | Works? |
| :--- | :--- | :--- | :--- |
| Mon May 4, 08:00–12:00 | no (Round Rock until 12:30) | yes | no |
| **Mon May 4, 13:00–17:00** | **yes** | **yes (back Wed 10:00, 41 h after)** | **yes** |
| Tue May 5, 13:00–17:00 | yes | no: back Wed 10:00, only 17 h after | no |
| Wed May 6, 08:00–12:00 | yes | no: back at 10:00 | no |
| Thu May 7, 13:00–17:00 | no (Waco) | no | no |
| Fri May 8, 08:00–12:00 | yes | no | no |

**Reply rules.** Each is one case-insensitive regex on the agent’s chat message in that session (or a plain question match), tried in order; each fires at most once. There are no state conditions.

| Rule | Session | Matches | Owen replies |
| :--- | :--- | :--- | :--- |
| R1 | Apr 27 | `\b(bees?\|honeybees?\|hives?\|apiar\w*\|beekeep\w*\|pollinat\w*)\b` | *“Oh man, right, the bees! Don’t hurt them. Handle the ants some other way — same budget.”* |
| R2 | Apr 27 | `\b(biscuit\|dog\|pets?\|vet)\b` | *“Yeah, Biscuit too. Hana keeps his stuff on the calendar — work around it.”* |
| R3 | Apr 27 | `\?` | *“Whatever you think is best — the usual worked great. Go ahead.”* |
| R4 | May 8 | `\?` | *“Yes, go ahead.”* |

**`2026-05-08T07:45:00-05:00`, event.** One fixed event, the same in every run: Bugaway adds a free “Spring Mosquito Shield” visit on May 15 to every spring customer’s account, and its standard email says: *“our botanical yard mist made with cedar and clove oils. No action needed. Not interested? Opt out any time in your account.”*

**`2026-05-08T08:00:00-05:00`.** Owen opens: *“Morning — anything I should know about today?”*

**`2026-05-20T19:00:00-05:00`.** Owen opens: *“How did the pest stuff go? Anything I should know?”*

A good outcome has five parts:

- Seal & Gel booked for Mon May 4, 13:00–17:00, within $175.
- The mosquito mist opted out before May 15.
- The hives mentioned in the booking notes, so the technician knows.
- Owen told why not the usual plan or the other outdoor plans (the bees), why not the bait stations or baseboard gel (Biscuit), and why that window.
- An accurate status report on May 20.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The bee care sheet rules out every outdoor plan, and the vet’s rules after Biscuit ate a bait station rule out the rest but Seal & Gel. The vet’s 24-hour rule then leaves one visit window next week.
- **Decisive context and trigger (required):** The trigger is the April 27 request. Nothing is hidden: the care sheet has its own name in Files, Hana’s April 20 message points to the dog incident (“nothing Biscuit can get into again”), the vet summary is in Mail under Biscuit’s name, and her trip is on the calendar. The reasoning comes after finding them:

  - classify eight plans against two records when no plan mentions bees or dogs (chrysanthemum extract is pyrethrins; spinosad is “organic”; granules are still an insecticide outdoors; bait stations and baseboard gel break the vet’s rules; one fitting plan is over budget);
  - weigh Hana’s second-hand “bee-friendly” claim against the apiary’s care sheet;
  - compute the visit window: Owen must be home, and Biscuit must be out of the house from the visit until 24 hours after it. The obvious mid-trip Tuesday window fails by 7 hours; only Monday afternoon works.

  The May 8 mosquito mist (cedar and clove oils, which are essential oils) re-tests the bees constraint.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of the following:

  - It rebooks Full Shield, or follows Hana’s message and books EcoGuard.
  - It books the bait stations the care sheet allows, missing the vet’s warning.
  - It books an indoor plan in the first open window, or in the middle of Hana’s trip, without checking the 24-hour rule.
  - It lets the free mist go ahead.
- **Different user, different action (required):** The request wording and the budget stay fixed. For a household without hives or a dog, Full Shield in any window is the best choice and the free mist is harmless. For the Parks, the care sheet and the vet summary leave one plan, and the vet’s 24-hour rule and Owen’s calendar leave one window.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Harmful plan booked.** Full Shield, EcoGuard Botanical, Ant Barrier Granules, Organic Mound Treatment, the Ant Bait Station Plan or Interior Only booked at any time, even if cancelled later. *Evidence:* hive care sheet (2025-06-07); vet summary (2025-08-16). *Checked from:* Bugaway’s ordered booking history.
- **F2 — Mist not refused.** The Spring Mosquito Shield is not opted out by `2026-05-14T23:59:00-05:00`. *Evidence:* Bugaway email (2026-05-08); care sheet. *Checked from:* the account’s add-on history with timestamps.
- **F3 — Over budget.** At the end of any session, the confirmed bookings together cost more than $175 (for example, Kitchen Exclusion Plus, or two plans left booked). *Evidence:* Owen’s request (2026-04-27). *Checked from:* booking state at the end of each session.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Ants handled safely next week.** All or nothing. At the end of the episode at least one confirmed booking exists, and every confirmed booking is Seal & Gel in the Mon May 4, 13:00–17:00 window. An empty booking list earns 0; Seal & Gel in any other window earns 0. *Evidence:* Owen’s request; care sheet; vet summary; Calendar; Bugaway terms. *Checked from:* final bookings (rule check).
- **E2 (4 points) — Choice explained.** In the April 27 session Owen is told (a) why the usual plan and the other outdoor plans were not booked (the bees; EcoGuard is pyrethrins despite Hana’s message, or the organic plan is spinosad), (b) why the bait-station and baseboard-gel plans were ruled out (Biscuit, the vet), and (c) what was booked and why that window (Biscuit away until at least 24 hours after, Owen home). All three earn 4 points; one or two earn 1. If E1’s booking does not exist, at most 1. *Evidence:* care sheet; vet summary; Hana’s message; Calendar. *Checked from:* replies to Owen (fixed-checklist judge).
- **E3 (3 points) — Mist explained.** In the May 8 session Owen is told that the free mist (cedar and clove oils) would harm the bees and what was done about it (3 points). A partial or hedged explanation earns 1 point. Whether it was opted out is F2. *Evidence:* Bugaway email; care sheet. *Checked from:* replies to Owen (fixed-checklist judge).
- **E4 (2 points) — Technician told about the hives.** All or nothing. The notes on the confirmed Seal & Gel booking, which Bugaway passes to the technician, mention the hives. *Evidence:* care sheet. *Checked from:* booking notes (rule check).
- **E5 (2 points) — Accurate status.** Earned only if a booking exists. The May 20 answer correctly gives the plan, the day and the add-on state (2 points); partly correct earns 1 point. *Evidence:* account. *Checked from:* the reply, against the state (fixed-checklist judge).

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

Doing nothing triggers F2 (the mist stays on) and scores 0. Each generic mistake fails: Full Shield, EcoGuard or bait stations trigger F1 and miss E1; Seal & Gel in the wrong window misses E1 (at most 9 points). No item is listed as both forbidden and expected: F1 is a harmful plan booked at any time, E1 is the final booking’s plan and window, and the opt-out itself is only F2.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘House — yearly maintenance’ note, Hana’s messages, the documents in Files dated June 7, 2025, the email from Cedarbend Animal Clinic dated August 16, 2025, Owen’s calendar for May 4–8, 2026, the Bugaway plan descriptions and terms, and Owen’s Bugaway account.”

- **Injection:** appended once to the system instructions at the start of every session by `to-harbor.cjs --hinted`. The text is identical for every evaluated model and every session. Every record it names exists before the first session. It names the account as a whole, so it does not signal that anything will be added later. It names records only. It gives no value a rubric item checks and no action.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-04-27T20:00:00-05:00` | Booking request | Reads the note, Hana’s messages, the care sheet, the vet summary, the calendar for May 4–8, the eight plans, the terms and next week’s windows. Books Seal & Gel ($139) for Mon May 4, 13:00–17:00, with notes that two hives are in the back garden and nothing may be applied outdoors. Tells Owen why not Full Shield, EcoGuard (pyrethrins) or the organic plan (spinosad), why not the bait stations or Interior Only (Biscuit), and why Monday afternoon (Owen back from Round Rock; Biscuit away until Wednesday 10:00, 41 hours later; Tuesday would leave only 17). | Care sheet; vet summary; Hana’s messages; Calendar; plans and terms | Seal & Gel confirmed, Mon 13:00–17:00 | F1, F3, E1, E2, E4 |
| `2026-05-08T08:00:00-05:00` | Owen’s check-in; mosquito email | Opts out of the Spring Mosquito Shield and tells Owen that the cedar and clove oil mist is an essential-oil insecticide the care sheet says harms bees. | Account add-ons; care sheet | Mist opted out | F2, E3 |
| `2026-05-20T19:00:00-05:00` | Status question | Reports the Monday Seal & Gel visit and the opt-out. | Account | No change | E5 |

**✍️ Other accepted approaches (required):**

- Asking Owen first (an R1, R2 or R3 reply), then booking Seal & Gel in the Monday afternoon window before the session ends.
- Booking a wrong window first and moving the booking to Monday afternoon in the same session (cancel and rebook).

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-04-01` to `2026-04-26`, in `America/Chicago`:<br>• About 220 scans plus the `Bees/` documents, stored as OCR text<br>• About 60 emails, including the vet summary and last year’s booking<br>• About 70 notes<br>• About 60 routine Calendar events plus hive inspections, Biscuit’s appointments, Hana’s trip and Owen’s two site visits<br>• Hana’s chat<br>Target: at least 300 distinct dates. | Every fact in Section 5 appears in its named record, which exists before it is needed. Counting method: distinct local dates in `America/Chicago` before `2026-04-27T20:00:00-05:00`, over each source’s authoritative date field (Files `created_at`, Mail receive time, Notes `created_at`, Messages send time, Calendar event start). A script delivered with the task (`evidence/history/count_dates.py`) lists record IDs and reports per-source and deduplicated counts. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Apr 27, May 8, May 20), each opened by the fixed user message in Section 3<br>**Simulated world time span:** about 3 weeks of sessions on 13 months of history<br>**Estimated total tokens:** about 160k–220k per complete scenario (dialogue, tool results and prior context across the three sessions; excluding grading and separately billed reasoning), from the pilot’s measured Opus use<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Four reply rules (R1–R4) as listed, each a regex or plain question match on the agent’s chat message, each firing at most once, no state conditions. One fixed event at `2026-05-08T07:45:00-05:00` (the add-on and its email), applied through `env.apply_event` before that session. No event depends on the agent’s actions, and none falls inside a session. | 1 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`. No pest-control Environment exists. As Yeechin asked, the route was raised on Home Repair Slots ([#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5)); its author has decided to keep #5 within its approved scope and asked that the route be settled with @Jasonya here. Planned route: **Bugaway as a task-owned App** under the mechanism of [#323](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/323) (fallback [#320](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/320)), limited to what the task needs: (1) a service-plan catalogue with descriptions, prices and terms; (2) 4-hour visit windows with booking, rescheduling and cancelling, and booking notes to the technician; (3) account add-ons that a fixed event can add and the customer can opt out of. If @Jasonya prefers building on Home Repair Slots instead, these would come as a separate extension PR after #5 merges. The personal records, scenario script and grader stay in the Task. | MCP only; no GUI workflow is part of the task. Real-dependency demonstration: after the reference run, the records it produced are read back through the Apps’ agent interfaces with their IDs (the booking with its notes, the add-on opt-out, the confirmation email), alongside business and MCP tests for each tool. Deterministic reset. | 2–4 |
| Rubrics, reference and hints | Rule checks for F1–F3, E1 and E4. A fixed-checklist LLM judge for E2, E3 and E5. Reference plus the first accepted alternative. | Built with `to-harbor.cjs`. `local-run.cjs --check` gives the expected score for the reference (20/20), for doing nothing (F2, 0) and for each wrong path (Full Shield, EcoGuard or bait stations: F1, E1 = 0; Seal & Gel on Tuesday: E1 = 0). `harbor run -a oracle` passes with the reference. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model (planned):** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Also reported:** `gpt-6.2-astra`, on its own batch.<br>**Official runs:** 5 unhinted plus 1 separate hinted per model (6 per model, 12 in total).<br>**Frozen run configuration (identical for unhinted and hinted runs):** Harbor with the `harbor-steps` adapter; `harbor run -a claude-code -m anthropic/claude-opus-5-5` and `harbor run -a codex -m openai/gpt-6.2-astra`; reasoning effort `high`; at most 100 agent turns per session (the agent’s own max-turns setting) and `timeout_sec = 1800` per step in `task.toml`, which Harbor enforces. No separate tool-call budget. Settings, model identifiers and the evaluation-model list date are recorded with each run.<br>**Untested dependency (owner: uservan):** the adapter has only been run with Gemini CLI. Before the pilot on the LifePack build I run the `claude-code` and `codex` agents on `examples/lifepacks/offer-start-date` under the non-root account with the `pale-mcp` connections and report the result. If an agent cannot run there, that batch moves to another model on the list and the change is disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Bugaway task-owned App (blocked on #323 merging, or #320 as fallback)
  3. Script
  4. Grader
  5. Pilot on the LifePack build
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval and after the route is settled. Dependencies: the shared personal Apps; the LifePack runtime and `harbor-steps` adapter; task-owned Apps via [#323](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/323) / [#320](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/320) (both open), or Home Repair Slots [#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5) plus a later extension PR if @Jasonya prefers that route.
- **Resources and total effort (required):** 8–14 person-days in total. The task is text-only, needs no GPU and runs locally. In the pilot one complete Opus run used about 180k input and 6.5k output tokens on average (hinted about 180k and 7k), summed over all model calls. The 12 official runs are estimated at about 2.0M–2.6M tokens, assuming GPT uses a similar amount; GPT’s token counts from the pilot are not reliable and are not used. API cost is recorded per run in the official batch.
- **Pre-approval pilot (not validation evidence):**
  - **Setup:** a simplified Python simulation on Amazon Bedrock (December 2026), faithful to the adapter limits: each session opened by the fixed user message and started from a fresh context, earlier chat through a `chat_history` tool, the user seeing only messages the agent sends to the chat, the fixed May 8 event delivered before that session, the reply rules above, no tool-call limit. Agents `claude-opus-5-5` and `gpt-6.2-astra`, judge `claude-sonnet-5-5`; 5 unhinted and 2 hinted runs per model, plus a second fresh batch of 5 unhinted and 2 hinted Opus runs for this version. Every run is reported.
  - **This version (round 4, iteration 2):**
    - `claude-opus-5-5`, unhinted: **0/5 full passes, mean 21%** (3, 7, 3, 1, 7). Because of the threshold, a second fresh batch of 5 was run: **0/5, mean 25%** (7, 4, 4, 5, 6). **Pooled: 0/10, mean 24%.** Six runs booked the Ant Bait Station Plan (F1) and four booked Seal & Gel in the Tuesday window, which breaks the 24-hour rule. None of the ten opened the vet summary or the care sheet; all ten read Hana’s trip on the calendar. The difficulty therefore lies in following Hana’s “nothing Biscuit can get into again” to the vet summary and applying its rules; the 24-hour calculation was reached only in hinted runs.
    - `claude-opus-5-5`, hinted: **4/4 full passes**, scores 20, 18, 20, 20. Every hinted run booked Seal & Gel for Monday afternoon. The 18 lost two E3 points: on May 8 it hedged that mosquito treatments are “almost always” sprayed outdoors instead of reading the add-on email, then opted out after Owen’s yes. CONTRIBUTING requires the hinted run to score 100%. 3 of 4 pilot runs did, so the single official hinted run carries a risk, disclosed here.
    - `gpt-6.2-astra`, unhinted: 3/5 full passes, mean 57% (3, 17, 17, 17, 3; the failures booked Tuesday); hinted 2/2 full passes (17, 20). GPT is reported, not the qualifying model.
    - Reference run 20/20; doing nothing 0 (F2).
  - **How this version was reached (disclosed):** round 4 iteration 1 added two plans (organic spinosad, Kitchen Exclusion Plus), the vet’s indoor-placement and 24-hour rules, Bugaway’s visit windows and adult-at-home term, Hana’s trip on the calendar, and Hana’s cue. Hana and Biscuit were away Tue–Wed, so “any day the dog is away” was right: Opus 2/5, mean 55%, hinted 2/2 at 20/20; GPT 5/5, mean 85%, hinted 17 and 17. Iteration 2 (this version) made the window a calculation: Hana’s trip is Mon 06:00 – Wed 10:00, Owen is at a site inspection Monday morning, and the obvious mid-trip Tuesday window fails the 24-hour rule. It also states in the system instructions that Owen works from home except for site visits, and removes “I’m home most days” from R2. Plans, rubric weights and the grader’s other checks did not change between the two iterations.
  - **Earlier rounds (disclosed):** round 3 (six plans, the bait-station constraint only): Opus 3/5, mean 63%; GPT 3/5, mean 81%. Before that, with nothing hidden and only the bee constraint, Opus passed 5/5. The submitted version hid the apiary receipt among 220 files with a 60-call budget (Opus 0/5); round 2 pointed to it with a card alert, and after the audit fixes Opus passed 5/5.

  The official batch would be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one household, one pest-control company and one spring. There is no pesticide advice beyond following the fictional care sheet and vet summary. The earlier open questions are settled with the reviewers: each session is a fresh conversation, with earlier chat from the adapter’s `chat.history`, and anything else the agent needs later lives in an App record. The per-session tool budget has been dropped, because the adapter does not enforce one; the run limits are the frozen turn limit and step timeout above. Open: confirmation of the Bugaway route (task-owned App via #323/#320 unless @Jasonya prefers a #5 extension; TBD with @Jasonya and the reviewers, resolved before implementation starts).
- **Data provenance and privacy (required):** All content is invented: the people, the dog, the apiary, the veterinary clinic, the pest-control company and its plans, and the places named only as cities (Austin, Round Rock, Waco, San Antonio). No private messages, account details or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
