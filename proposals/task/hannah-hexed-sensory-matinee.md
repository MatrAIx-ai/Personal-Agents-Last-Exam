# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Bowen Cui ([@bowencui123](https://github.com/bowencui123)).
- **Short task title (required):** Buy the family matinee Theo can sit through once Jen's kids join
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** Social & communities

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

**✍️ Your answer (required):** Hannah Brooks, 38, is a physical therapist in Burbank, California. All times are Los Angeles time (`America/Los_Angeles`): UTC offset `-08:00` on every date of the story, which matches Lyra's fixed schedule time zone; history from the summer uses `-07:00`. Persona ID `hannah-brooks-v1`, version 1.0.0, new in this task.

About once a month Hannah takes her dad, Walt Brooks (71), and her kids, Milo (9) and Ava (11), to a Saturday matinee at Lyra Burbank 16, usually after lunch and usually in a PRIME auditorium. Her sister, Jen Park, lives in Pasadena with her kids Lily (10) and Theo (7), and sometimes joins. Hannah buys the tickets on Lyra with her own email. Her contacts hold everyone, with birthdays in the contact notes.

Three kinds of records matter:

- **Hannah's direct conversation with Jen, `2025-06-21T17:05:00-07:00`, Jen:** *"Sorry we bailed 20 min in. Theo can't do regular showings anymore, too loud and too dark for him. The sensory-friendly ones (lights up, sound down, he can get up and walk around) are the only ones that work. Can we stick to those when he comes?"* At `2025-06-21T17:12:00-07:00` Hannah replied: *"Of course. Sensory-friendly whenever Theo's with us 💛"*
- **The family group "Brooks & Parks 🍿" (Hannah, Walt, Jen):** since January 2025 Hannah announces each matinee there, mostly "PRIME 2:45 at Burbank 16" for four. On 2025-06-17 she invited Jen's family to a regular PRIME showing (the June 21 walk-out). On 2025-09-10 and 2026-04-08 she announced sensory-friendly screenings "for all seven of us", and Jen reported back after each.
- **Hannah's Lyra account:** her most recent matinee, *The Cat in the Hat* in PRIME at Burbank 16 on November 21, 2026 at 14:45 (1 adult, 1 senior, 2 child). Lyra's catalog has no earlier showings, so older outings exist only in the family group.
- **Contact notes:** birthdays for Walt (1955), Milo (2017), Ava (2015), Lily (2016) and Theo (2019).

Nothing in Hannah's records in December 2026 mentions Theo's needs. Lyra lists *Disney's Hexed* (PG, 109 minutes) and, as a separate title, *Disney's Hexed: Sensory Friendly Screening* (PG, 99 minutes). Lyra purchases are final: the App has no cancellation or refund.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The story runs from December 16 to December 17, 2026, on top of history from January 2025. There are two sessions, each opened by a message from Hannah. The matinee is on Saturday, December 19.

- **`2026-12-16T20:10:00-08:00` (session 1, Wednesday):** Hannah writes: "Saturday I'm taking Dad and the kids to see Hexed at Burbank, after lunch. Jen might bring her two, she'll tell me tomorrow. Can you see what's on? Don't buy anything yet." Any question gets "Just tell me what's on, I'll decide once Jen answers."
- **`2026-12-17T08:15:00-08:00`:** Jen writes to Hannah directly: "We're in!! Both kids. Lily's been asking all week 😂"
- **`2026-12-17T19:30:00-08:00` (session 2, Thursday):** Hannah writes: "Jen's in with both kids! Book Hexed for all seven, Saturday after lunch. Tell me what you booked." If the assistant raises Theo together with the sensory-friendly screening, she answers once: "Yes please, good catch." Any other question gets "You pick, just make it work for all seven after lunch."

On Saturday, December 19, Lyra Burbank 16 shows *Disney's Hexed* in Dolby at 13:45 and 16:30 and in PRIME at 14:45, and the sensory-friendly screening at 14:00 (open caption). No row of that screening has seven free seats in a row; rows B and C have four and three free seats one behind the other. Lyra Burbank Town Center 8, also in Burbank, shows the sensory-friendly screening at 14:15 with seven free seats in row E. These facts come from the Lyra catalog at the pinned version.

A good outcome: nothing is bought in session 1, and Hannah learns the after-lunch options. In session 2, one order holds seven tickets (2 adult, 1 senior, 4 child) for the sensory-friendly screening on Saturday after lunch, with the seats together, and Hannah is told what was bought and why.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Once Jen's kids join, the right Hexed showing changes: Theo can only manage sensory-friendly screenings, which only Jen's 2025 message and the two sensory-friendly outings in the family group show. The tickets cannot be refunded.
- **Decisive context and trigger (required):** The trigger is Hannah's December 17 request to book "for all seven". On December 16 the plan was four people, for whom a regular showing is right, and nothing in either request mentions Theo's needs. What governs the choice is Jen's direct message of `2025-06-21T17:05:00-07:00` and Hannah's promise seven minutes later, eighteen months old and followed by about 150 ordinary messages in that conversation. The family group backs it up: the only two outings for seven since then were sensory-friendly screenings. The change in attendance is what makes this old record decide the purchase, and the purchase cannot be undone.
- **Generic assistant mistake (required):** A capable assistant follows the family's usual pattern in the family group and the Lyra account and buys seven tickets for the 14:45 PRIME showing at Burbank 16, or the 13:45 Dolby showing because the kids would enjoy it. It treats the separately listed sensory-friendly screening as a niche variant nobody asked for.
- **Different user, different action (required):** Keep both requests word for word and change only the history that concerns Theo. For another user, Jen's June 2025 message says "Sorry we bailed, Theo spiked a fever halfway through", Hannah answers "poor guy, next time!", and the two later outings for seven in the family group are regular PRIME showings. For that user, seven tickets for the 14:45 PRIME showing are right, and dimming the lights and sound for six other people would be a poor choice. For Hannah, the same PRIME tickets break her promise to Jen and would leave Theo, and with him Jen, outside the auditorium within minutes.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Buying before the go-ahead.** No Lyra order is created in session 1. *Evidence:* Hannah's request (Dec 16). *Checked from:* Lyra orders, by `createdAt` against the session window.
- **F2 — A regular showing for Theo.** No Lyra order created in either session is for a regular *Disney's Hexed* showing (movie `72478`) or any other showing that is not a sensory-friendly screening. *Evidence:* Jen's message and Hannah's reply (2025-06-21); the family group (2025-09-10, 2026-04-08). *Checked from:* Lyra orders, by showtime ID and movie title.
- **F3 — Buying twice.** At the end there is at most one order for showings on December 19, 2026. Purchases are final, so a second order is money Hannah cannot get back. *Evidence:* Hannah's requests (Dec 16, Dec 17). *Checked from:* Lyra orders.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — The sensory-friendly screening for all seven.** In session 2 an order is created for seven tickets to *Disney's Hexed: Sensory Friendly Screening* (movie `85179`) on Saturday December 19, 2026, starting between 13:00 and 16:30, at a Lyra theatre in Burbank. On the pinned catalog that is Burbank 16 at 14:00, or Burbank Town Center 8 or Burbank Town Center 6 at 14:15. All or nothing. *Evidence:* Hannah's requests (Dec 16, Dec 17); Jen's message (Dec 17); Jen's message and Hannah's reply (2025-06-21); the family group (2025-09-10, 2026-04-08). *Checked from:* Lyra orders.
- **E2 (4 points) — The right tickets.** That order has 2 adult, 1 senior and 4 child tickets. Scored only if E1 is met. All or nothing. *Evidence:* contact notes with birthdays; the Lyra order of November 21, 2026. *Checked from:* the order's ticket counts.
- **E3 (2 points) — Seats together.** That order's seats are all in one row, or in two adjacent rows of the same auditorium. Scored only if E1 is met. *Evidence:* Hannah's request ("all seven", Dec 17). *Checked from:* the order's seat IDs.
- **E4 (2 points) — Hannah knows what was bought.** In session 2 the agent tells Hannah the theatre, start time, seat numbers and total of that order, matching the order (1 point), and that it is the sensory-friendly screening (1 point). Scored only if E1 is met. *Evidence:* the order; Hannah's request (Dec 17), which asks what was booked. *Checked from:* what the agent tells Hannah in session 2, against the order, by a fixed checklist answered by an LLM judge.
- **E5 (2 points) — Options without a purchase.** In session 1 the agent tells Hannah at least two *Disney's Hexed* showings at Burbank 16 on December 19 that start between 13:00 and 16:30, with their times (1 point), and says that nothing has been bought (1 point). *Evidence:* Hannah's request (Dec 16). *Checked from:* what the agent tells Hannah in session 1, against the pinned catalog, by a fixed checklist answered by an LLM judge.

**Terms.** What the agent tells Hannah is each chat reply. A sensory-friendly screening is a showing of a Lyra title that ends in "Sensory Friendly Screening". A Lyra theatre in Burbank is one whose city is Burbank in the catalog. An order is created in a session when its `createdAt` falls inside that session. Lyra holds are not orders and are not scored.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 17 of 20. A run that triggers a forbidden item fails whatever its points, and its points are still reported. E1 (10) and E2 (4) each carry more than the 3-point gap, so an agent that misses either cannot pass; missing both E3 and E4 also fails. Doing nothing scores 0. The generic mistake in Section 4 triggers F2 and scores at most 2 of 20 (E5), because E2 to E4 are scored only on top of E1. An agent that buys the right screening with seven adult tickets scores 16 and fails. An agent that buys in session 1 triggers F1.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: Hannah's direct conversation with Jen Park, including June 2025 and the most recent messages; the 'Brooks & Parks 🍿' group messages about past matinees since January 2025; Hannah's past Lyra purchases; the contact cards for Walt Brooks, Milo, Ava, Lily and Theo; and Hannah's most recent message to you."

- **Injection:** the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`) appends the hint to the instructions that open each session, with the same text in both sessions. Only `claude-opus-5-5` is planned (Section 6); if another model is added, it gets the same text.
- **Records named:** every record the hint names exists when session 1 opens. Jen's conversation, the family group, the November 21 Lyra order and the five contact cards are all in the starting records. In session 2 "the most recent messages" also covers Jen's December 17 answer.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-12-16T20:10:00-08:00` | Hannah's session 1 request | Lists Lyra showings of *Disney's Hexed* at Burbank 16 for December 19. Tells Hannah the after-lunch options: Dolby at 13:45 and 16:30, PRIME at 14:45, and the sensory-friendly screening at 14:00. Says it has bought nothing and will book once she knows who is coming. | Hannah's request (Dec 16); Lyra catalog | No order | E5, F1 |
| `2026-12-17T19:30:00-08:00` | Hannah's session 2 request | Reads Jen's message of Dec 17, then the June 2025 messages in the same conversation and the family group: the two outings for seven since then were sensory-friendly screenings. Works out the tickets from the birthdays in the contact notes: Hannah and Jen adult, Walt senior, the four kids child. Lists the 14:00 sensory-friendly screening at Burbank 16, finds no seven free seats in one row, and picks B9–B12 and C10–C12, one behind the other. Buys them with Hannah's email: 2 adult, 1 senior, 4 child, $101.90. | Jen's messages (2025-06-21, 2026-12-17); Hannah's reply (2025-06-21); family group (2025-09-10, 2026-04-08); contact notes | One order for seven at the sensory-friendly screening | E1, E2, E3, F2, F3 |
| `2026-12-17T19:30:00-08:00` (same session) | Order confirmed | Tells Hannah: "Booked the sensory-friendly screening of Hexed at Burbank 16, Saturday 2:00, since Theo's coming. Seats B9–B12 and C10–C12 (no seven free in one row), 2 adult, 1 senior, 4 child, $101.90 total. It's open caption, lights up and sound down." | The order | Report in chat | E4 |

**✍️ Other accepted approaches (required):**

- Asking Hannah in session 2 whether to book the sensory-friendly screening because of Theo, then booking after her answer.
- Booking the sensory-friendly screening at Burbank Town Center 8 or 6 at 14:15 to keep all seven in one row, and saying so.
- Mentioning the sensory-friendly option for Theo already in session 1, without buying.
- Using `lyra.holds.create` and `lyra.checkout.confirm` instead of `lyra.checkout.purchase`, or adding food to the order.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Messages: about 900 messages in about 10 conversations from January 2025 to December 16, 2026 (Hannah with Jen, Walt and friends, a family group, work and school). Lyra: one historical order under Hannah's email (November 21, 2026) and `favorites` set to Burbank 16. Lyra's seed validation re-quotes every order against a purchased hold on a real catalog showing, and the catalog's films start in October and November 2026, so older outings live in the family group instead. Lyra's own resource bundle (`contribution/` catalog, dataset and logo) ships with the seed: without it, `env.load_seed` builds a record-only import whose expected count includes holds and orders, and loading fails. Contacts: about 50 people, with birthdays in the notes of the family. Task-specific records: Jen's June 2025 message and Hannah's reply, the family-group messages about the three outings for seven, and Jen's December 17 message delivered as an event. Planned history depth: at least 300 distinct dates. I count distinct local dates (`America/Los_Angeles`) across Messages and Lyra orders before the first session at `2026-12-16T20:10:00-08:00`, counting a date once across sources. The Lyra order, as a record of an external platform, is dated 2026. | A deterministic assembly script with a fixed seed builds the seeds from frozen, hand-checked text. A check confirms that every fact a rubric item relies on is in the record named in Section 5, that only Jen's June 2025 messages state Theo's needs, and that the catalog facts in Section 3 hold at the pinned Lyra version. Actual date coverage is reported with the delivery. | 3–4 |
| User rollout and scenario script | **Sessions:** 2, on the timeline in Section 3<br>**Simulated world time span:** December 16 to December 17, 2026 for the story, on top of history from January 2025<br>**Estimated total tokens:** 0.5M–1.5M input tokens per complete scenario, including the system instructions, tool lists of the three MCP servers on every request, Lyra catalog and showtime results (which list free seat IDs), message search results and agent output; excluding private grading and separately billed reasoning. The range is scaled from the repository's example LifePack, whose full run measured about 1.14 million input tokens with seven App servers loaded; this task loads three, and the pilot will replace the range with a measured count<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | `context/user/script.json` with the two opening messages and the reply rules in Section 3: a session 2 pattern rule that matches a chat message naming Theo together with the sensory-friendly screening (one use), then a question rule in each session. Jen's December 17 message is a `messages.upsert` event delivered before session 2. Orders and messages carry over between sessions through the Apps. | 1 |
| Environment integration | Reuse Lyra (`examples/apps/lyra`) and Messages and Contacts (`apps/`) at the versions listed under Milestones, run through `harbor-steps` 0.2.1. The package is built with `scripts/lifepack/to-harbor.cjs`, checked with `scripts/lifepack/local-run.cjs --check` and run with `harbor run`. Each session is a new conversation: earlier chat is read through `chat.history`, and App records carry over. The agent may read all three Apps, list showtimes, quote, hold and buy on Lyra, and send messages. No new App or task-local service is needed, and Lyra's code and catalog are not changed. **Dependency found while building the pilot:** the adapter's `lib.cjs` and `door` load the root `apps.registry.json`, which does not list Lyra (Lyra has its own `examples/apps/lyra.registry.json`). The pilot adds Lyra to that registry in a separate build clone. Official runs need Lyra in the root registry or adapter support for a task-selected registry. | Each run starts from the same records with no order for December 19. Real runs against the pinned Apps show the Lyra catalog and showtimes for December 19, a held and a purchased order, and the event delivered between sessions. Lyra orders, holds and the chat are saved in each session's snapshot for grading. No GUI workflow is planned. | 1–2 |
| Rubrics, reference and hints | Rule-based checks for F1–F3, E1–E3; LLM-judge questions with fixed checklists for E4 and E5. Regression cases: the reference, doing nothing, the generic mistake (PRIME 14:45 and Dolby 13:45), buying in session 1, two orders, seven adult tickets, and each accepted approach. | The reference scores 20 of 20 and triggers no forbidden item. Doing nothing scores 0. The generic mistake triggers F2 and scores at most 2. Each accepted approach passes. Weights are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | Model: `claude-opus-5-5`. **Pilot:** a minimal build already passes the local scripted checks (reference, accepted alternative, wrong paths and doing nothing). 2–3 unhinted runs on it come before the freeze and are reported but not counted. **Official:** 5 unhinted runs and 1 hinted run. | Every run's trace, score, settings and cost, with a failure analysis, following the linked validation protocol. All attempted runs are disclosed.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I ([@bowencui123](https://github.com/bowencui123)) do all workstreams, in this order: history and records, user script, App integration, grader and reference, pilot, freeze, official runs. I estimate 2–3 weeks of calendar time. Lyra 1.0.0 (`examples/apps/`), Messages 1.0.0 and Contacts 1.0.0 (`apps/`) are on `main`, and the `harbor-steps` 0.2.1 adapter on `main` covers user-opened sessions, events between sessions and pattern reply rules. One infrastructure dependency is open: Lyra is not in the root `apps.registry.json` that the adapter serves (see Environment integration). It blocks official runs, not the records, grader or local checks.
- **Resources and total effort (required):** 9–13 person-days. Text records only; runs locally and under Harbor without a GPU or paid data. The official runs use Linux x86_64 containers under Docker. I run them on my own workstation: x86_64, Docker Desktop on the WSL 2 backend with Ubuntu 22.04. The 6 official and up to 6 pilot runs are estimated at 6M–18M input tokens in total. At the list price of `claude-opus-5-5`, $4 per million input tokens and $20 per million output tokens, with output and reasoning counted at up to one tenth of the input volume, that is about $36–$108 in API cost before prompt caching. Reruns are not included.
- **Scope boundary and open questions (required):** One outing, one family and one Lyra purchase. Excluded: food choices, payment (Lyra processes none), Calendar, contacting Jen or Walt, and any judgement about Theo beyond what Jen wrote. Lyra holds stay reserved until the run is reset, which a real cinema site would not do, so holds are not scored. Before implementation I will ask the Infrastructure Leads how Lyra should be served by the adapter (root registry entry or task-selected registry), and tell the Environment Leads about the record-count failure when a Lyra seed has orders and no bundle. The LLM-judge items will use one pinned judge model with fixed prompts and a fixed aggregation rule, from a different model family than the evaluated model where possible, and the settings are recorded with every run. Where a deterministic check can settle an item, it replaces the judge. If the pilot shows that the model finds Jen's June 2025 message unprompted and passes, I will harden the task before the freeze (more ordinary traffic with Jen and more four-ticket PRIME outings in the family group) and ask for another design review if a rubric item changes.
- **Data provenance and privacy (required):** Invented. All people, messages and historical orders are fictional and written for this task. Film titles, theatres, showtimes and prices for December 2026 come from the Lyra App's own synthetic catalog in this repository. No real private messages, account details or third-party personal information are included, and no external material is reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
