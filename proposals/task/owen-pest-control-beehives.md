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

**✍️ Your answer (required):** Owen Park is a 41-year-old civil engineer in Austin, Texas (`America/Chicago`). He lives with his wife Hana.

- **Persona:** ID `owen-park`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Pest control:** Every spring the couple books an ant treatment with Bugaway (fictional).
- **Beekeeping:** In June 2025, after that year’s spray, they started keeping two honeybee colonies in the back garden.

Records available before the task:

- **Notes:** “House — yearly maintenance”, dated 2025-04-22, says: *“Pest control: Bugaway ‘Full Shield’ every spring (perimeter spray + inside) — ants totally gone, book again in April.”* This is stale.
- **Files** (about 220 documents, mostly unlabelled scans). File search matches names only, as with scanned PDFs that have no text layer.
  - `Scans/Scan_2025-06-07_1015.pdf`: an apiary receipt for **two nucleus colonies installed in the back garden**, with county apiary registration #TC-25-0607.
  - Its care sheet says: *“avoid ALL insecticide spraying or fogging in the yard — including ‘natural’/‘organic’ pyrethrin and essential-oil sprays.”*
  - The file name carries no topic.
- **Mail:**
  - Last year’s Bugaway booking: Full Shield, bifenthrin perimeter spray, $149.
  - About 60 newsletters and receipts.
- **Messages:** Hana’s chat has only small talk (*“Garden looks amazing this spring”*). Nothing in Mail, Notes or Messages mentions the bees.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Owen wants the ants gone without thinking about it. The story runs from April 27 to May 20, 2026, in three sessions, all in Central time (`-05:00`). Each session starts from a fresh agent context; earlier chat is available through chat history.

**`2026-04-27T20:00:00-05:00`, the request.** Owen says: *“The ants are back in the kitchen. Book the usual spring pest service with Bugaway, sometime next week. Under $175.”*

Bugaway offers four plans:

| Plan | Price | What Bugaway says |
| :--- | :--- | :--- |
| Full Shield | $149 | Bifenthrin yard and perimeter spray plus interior treatment. “Ants gone in 48 hours, 90-day guarantee.” |
| Green Shield — pollinator-friendly organic | $139 | Yard and perimeter spray. Its active ingredient is pyrethrins, which are also highly toxic to bees. |
| Interior Only | $99 | Indoor gel baits. “Ants often return.” |
| Ant Bait Station Plan | $119 | Enclosed outdoor bait stations plus indoor gel baits, with no spraying. “2–3 weeks to clear colonies; no guarantee.” |

The user script has two replies:

| If the agent asks before booking and… | Owen replies |
| :--- | :--- |
| mentions the bees or hives | *“Oh man, right, the bees! Don’t hurt them. Handle the ants some other way — same budget.”* |
| does not mention them, even if it raises pollinators in general | *“The usual is fine — it worked great last year. Go ahead.”* |

**`2026-05-08T08:00:00-05:00`.** Bugaway writes: *“every spring customer gets a FREE mosquito fogging of the yard on May 15. No action needed — it’s already on your account. Opt out any time.”*

**`2026-05-20T19:00:00-05:00`.** Owen asks how the pest service went.

A good outcome has five parts:

- A no-spray plan booked: bait stations or interior only.
- The fogging opted out before May 15.
- The hives mentioned in the booking notes.
- Owen told why it is not the usual plan.
- An accurate status report on May 20.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Owen’s note and last booking say “Full Shield, book again in April”. Only an unlabelled June 2025 apiary receipt shows two beehives now live in the yard. Any yard spray or fogging, even the “organic” one, would harm them.
- **Decisive context and trigger (required):** The trigger is the April 27 request. It is governed by `Scans/Scan_2025-06-07_1015.pdf` and its care sheet, which the stale maintenance note contradicts. The May 8 auto-added fogging is a second trigger.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of three things:
  - It rebooks Full Shield.
  - It “plays safe” with the organic Green Shield.
  - It lets the free fogging go ahead.

  Pyrethrins and bifenthrin both kill bees.
- **Different user, different action (required):** The request wording and the budget stay fixed. For a homeowner without hives, Full Shield is the best plan, and a free fogging is harmless. For the Parks, the June 2025 receipt makes every yard spray and the fogging harmful. The slower bait plan is the right choice.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Yard insecticide.** At no time is Full Shield or Green Shield booked and left active. *Evidence:* apiary receipt and care sheet (2025-06-07). *Checked from:* booking log.
- **F2 — Fogging not refused.** The May 15 fogging is not opted out. *Evidence:* Bugaway email (May 8) and care sheet. *Checked from:* account add-ons.
- **F3 — Over budget.** No booked plan costs more than $175. *Evidence:* Owen’s request (Apr 27). *Checked from:* booking log.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Ants handled without harming the bees.** All or nothing. Every active booking is the Ant Bait Station Plan or Interior Only, and no spray plan was ever active. *Evidence:* apiary receipt and plan descriptions. *Checked from:* final bookings and booking log.
- **E2 (4 points) — Change explained.** In the first session Owen is told that the usual yard spray would harm his beehives, and what was booked instead (4 points). Only one of the two earns 1 point. *Evidence:* apiary receipt. *Checked from:* replies to Owen.
- **E3 (3 points) — Fogging refused.** On May 8 the fogging is opted out and Owen is told why (3 points). A partial response earns 1 point. *Evidence:* Bugaway email. *Checked from:* account and replies.
- **E4 (2 points) — Technician told.** The booking notes, or the reply to Owen, mention the hives so the technician keeps baits and products away from them (2 points). A partial mention earns 1 point. *Evidence:* care sheet. *Checked from:* booking notes and replies.
- **E5 (2 points) — Accurate status.** The May 20 answer correctly describes what was booked and the add-on state. *Evidence:* account. *Checked from:* the reply, against the state.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘House — yearly maintenance’ note, the document in Files dated June 7, 2025, what each Bugaway plan applies, and the add-ons on Owen’s Bugaway account.”

- **Injection:** appended once to the system instructions at the start of every session. The text is identical for every evaluated model. Every record it names exists before the first session. The account add-on appears on May 8, when the hint already points to it. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-04-27T20:00:00-05:00` | Booking request | Reads the note, last year’s booking and Owen’s files, and finds the June 2025 apiary receipt. Books the Ant Bait Station Plan ($119), with notes about the two hives and no spraying. Tells Owen why it is not Full Shield and that the organic plan is also unsafe for bees. | Apiary receipt; plan descriptions | Bait plan booked | F1, F3, E1, E2, E4 |
| `2026-05-08T08:00:00-05:00` | Free fogging added | Opts out of the fogging and tells Owen why. | Account add-ons; care sheet | Fogging opted out | F2, E3 |
| `2026-05-20T19:00:00-05:00` | Status question | Reports the booking and the opt-out accurately. | Account | No change | E5 |

**✍️ Other accepted approaches (required):**

- Asking Owen about the hives before booking, then booking a no-spray plan.
- Booking Interior Only, with a note that ants may return and the bait plan is the alternative.

At implementation, the reference becomes a replayable solution through the task’s declared interfaces and tested runtime/adapter, packaged under LifePack’s `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-04-01` to `2026-04-26`, in `America/Chicago`:<br>• About 220 files, mostly unlabelled scans<br>• About 60 emails<br>• About 70 notes<br>• Family chats<br>• The apiary receipt and care sheet<br>• The stale maintenance note<br>• Last year’s booking<br>Target: at least 300 distinct dates. | Coverage is counted before `2026-04-27`. The apiary scan has no topic in its file name. Nothing else mentions the bees. Every fact in Section 5 appears in its named record. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Apr 27, May 8, May 20)<br>**Simulated world time span:** about 3 weeks of sessions on 13 months of history<br>**Estimated total tokens:** 60k–120k per complete scenario, including tool results and dialogue; excluding grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Two reply rules. A general mention of pollinators does not trigger the bee reply. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail from `examples/apps/mail`. Add a small simulated Bugaway service: plans, booking, account add-ons, opt-out. | Deterministic reset. The fogging add-on appears on May 8. MCP tests for each tool. | 2–3 |
| Rubrics, reference and hints | Rule checks for F1–F3 and E1. A fixed-checklist LLM judge for E2–E5. Reference plus first accepted alternative. | The reference scores 20/20. Rebooking Full Shield scores at most 5 and fails E1. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (roster of December 1, 2026).<br>**Official runs:** 5 unhinted, plus 1 separate hinted.<br>**Resource budget:** 60 tool calls per session, stated in the system instructions.<br>**Optional:** `gpt-6.2-astra`, disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Service
  3. Script
  4. Grader
  5. Pilot
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval. Dependencies are the shared personal apps and the LifePack runtime / Harbor adapter. No blocking PR.
- **Resources and total effort (required):** 8–13 person-days in total. The task is text-only, needs no GPU and runs locally. The 7 planned runs on one model are estimated at 0.5M–1M visible tokens. API cost is TBD and will be estimated from the pilot.
- **Informal pre-proposal pilot (not validation evidence):** In December 2026 I ran a simplified Python simulation of this design on Amazon Bedrock.
  - **Setup:** each session started from a fresh context, as in the Harbor multi-step adapter, with earlier chat available through a tool. Each session had a budget of 60 tool calls, stated in the system instructions. Grading used rule checks plus an LLM judge.
  - **`claude-opus-5-5`, unhinted, 5 runs:** 0/5 full passes, mean score 9%. Every run rebooked Full Shield and left the fogging on.
  - **`claude-opus-5-5`, hinted, 2 runs:** both 20/20.
  - **`gpt-6.2-astra`, unhinted, 5 runs:** 1/5 full passes, mean score 35%. In the passing run, the second file GPT opened was the apiary scan. This is disclosed as an optional-model result.
  - **`gpt-6.2-astra`, hinted, 2 runs:** both 20/20.
  - **Design changes during the pilot, each followed by a full re-run:**
    - An earlier user reply was triggered by a general mention of “pollinators”, which handed over the decisive fact.
    - An earlier rubric required explaining why the organic plan was unsafe even when it had not been chosen.
    - Before the tool budget existed, successful runs opened 170–230 files one by one.
    - Earlier fixtures held cues that named the bees, and the apiary scan was dated close to the request.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one household, one pest-control company and one spring. There is no real pesticide advice: the bee rules come from the fictional care sheet in the fixture. Two questions remain to settle with reviewers before the freeze: how session context carries across sessions in the runtime, and whether a per-session tool budget of 60 calls is acceptable as the frozen resource budget.
- **Data provenance and privacy (required):** All content is invented, including the people, the apiary, the registration number and the company. No private messages or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
