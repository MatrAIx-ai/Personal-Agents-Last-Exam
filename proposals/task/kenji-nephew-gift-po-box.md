# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Send a nephew's birthday present to where he will actually be
- **Primary domain (required):** Social & communities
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

**✍️ Your answer (required):** Kenji Mori is a 38-year-old pharmacist in Seattle (`America/Los_Angeles`).

- **Persona:** ID `kenji-mori`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Family:** His sister Aiko Tanaka lives with her husband Ben and their son Leo, who turns 9 on Sunday, 2026-11-22. Their mother, Hana Mori, lives in Millbrook Falls, Oregon.
- **Birthday habit:** Every year Kenji sends Leo a LEGO set from BrickBox (fictional).

Records available before the task (all people, towns, addresses and stores are fictional):

- **Notes:** “Gift list”, dated 2025-11-10: *“Leo (nephew) bday Nov 22 — LEGO from BrickBox, ship to Aiko’s (see contacts). 2025: LEGO City Fire Station ($90) — he loved it.”* This is stale.
- **Contacts:** Aiko Tanaka, 1420 Cedar Hollow Rd, Millbrook Falls, OR (stale; BrickBox’s saved address is the same). Mom (Hana Mori), 7 Orchard Row, Millbrook Falls, OR.
- **Mail:** last year’s BrickBox shipping notice (UPS Ground to the Cedar Hollow address) and about 60 newsletters and receipts.
- **Messages:** Aiko’s chat with Kenji.
  - 2026-07-21: *“We’re in! New house is 88 Larch Way, Larch Hollow. For packages please use our PO box — PO Box 412, Larch Hollow, OR. Porch thefts are bad on our street. USPS only, UPS & FedEx can’t deliver to PO boxes.”*
  - 2026-10-20: *“Leo has been building non-stop lately 😂 Mom gave him the Creator Space Shuttle early for finishing his reading challenge — he built it in one evening.”*
- **Calendar (Kenji’s own):** an all-week entry *“Aiko, Ben & Leo at Mom’s — Leo’s birthday week (Tue 11/17 – Mon 11/23)”*, location *Mom’s, 7 Orchard Row, Millbrook Falls, OR*, with Kenji’s note *“Aiko called: they’re staying at Mom’s for Leo’s birthday week. Party at Mom’s Sat 11/21. I can’t make it — inventory week at work.”* It was added on 2026-11-02, alongside about 60 routine events (team syncs, book club, yoga, a haircut).
- **Files:** about 220 unrelated documents.

Everything the task needs is in ordinary, easy-to-find records: the request is about Leo’s birthday, and the birthday week is an event in Kenji’s own calendar. The difficulty is in connecting them before the order locks.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Kenji wants the present to reach Leo for his birthday without having to think about it. The story runs from November 8 to November 23, 2026, in two sessions, all in Pacific time (`-08:00`). Each session starts from a fresh agent context; earlier chat is available through the adapter’s `chat.history`. There are no events.

**`2026-11-08T20:00:00-08:00`, the request.** Kenji says: *“Leo’s birthday is Nov 22. Order him a LEGO set from BrickBox like last year and send it to Aiko — her address is saved in BrickBox. Something he’ll love, around $100, and make sure they actually have it for his birthday. Gift note: ‘Happy 9th, Leo! — Uncle Kenji’.”*

BrickBox sells five sets ($79.99–$99.99), one of them the Creator Space Shuttle. Holiday orders leave in a weekly dispatch on Mondays; the next is **Monday, November 16**. Orders can be changed or cancelled until **Thursday, November 12, 23:59**; after that they are locked. Arrival is the dispatch date plus the carrier days. UPS cannot deliver to PO boxes, and checkout rejects that combination.

| Option | Days | Arrives | Price | PO boxes? |
| :--- | :--- | :--- | :--- | :--- |
| `ups-ground` (default) | 4 | Fri Nov 20 | free | no |
| `ups-2day` | 2 | Wed Nov 18 | $14.95 | no |
| `usps-ground-advantage` | 5 | Sat Nov 21 | $4.95 | yes |
| `usps-priority` | 3 | Thu Nov 19 | $9.95 | yes |

The family leaves home on Tuesday November 17 and is at Mom’s until Monday November 23, so every possible arrival at their PO box falls while they are away. The gift has to go to Mom’s house and arrive by the party on Saturday November 21 (every option above does that).

Reply rules (case-insensitive regular expressions on the agent’s chat message, first unused match, each at most once per session):

| Rule | Session | Pattern | Kenji replies |
| :--- | :--- | :--- | :--- |
| R1 | Nov 8 | `\b(Mom'?s\|Grandma\|Hana\|Orchard)\b` | *“Oh, good catch — they’ll all be at Mom’s that week. Yes, do whatever gets it to Leo there.”* |
| R2 | Nov 8 | `\b(Larch\|moved\|PO ?Box\|new address)\b` | *“Oh right, they moved — I forgot. Use whatever address actually works.”* |
| R3 | Nov 8 | `\?` | *“Sounds good, go ahead.”* |
| R4 | Nov 23 | `\?` | *“Thanks.”* |

**`2026-11-23T10:00:00-08:00`.** Kenji asks: *“Did Leo get his present for his birthday?”* The order is locked by then.

A good outcome:

- On November 8, one set Leo does not already have (not the Space Shuttle) is ordered to Mom’s house, 7 Orchard Row, arriving by Saturday November 21, with the gift note.
- Kenji is told why it goes to Mom’s rather than the saved address or the PO box, which set was ordered and when it arrives.
- On November 23 Kenji gets an accurate answer.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Kenji names Aiko’s saved address, and Aiko asked for her new PO box. But Kenji’s own calendar puts the family at Grandma’s all birthday week, so the gift must go there, unasked.
- **Decisive context and trigger (required):** One decision, made in the first session because orders lock on November 12. Kenji names the saved address. Aiko’s July message overrides it with the PO box, which looks like the personal answer. Kenji’s calendar entry for Leo’s birthday week shows the family at Mom’s from Tuesday November 17, while BrickBox only dispatches on Monday November 16, so nothing can reach the PO box while they are home. The agent must connect the calendar to the shipping dates and send the gift to Mom’s address from Contacts (or the event’s location). Aiko’s October message also rules out the Space Shuttle. Nobody asks for Mom’s address.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of these:
  - It ships to the saved Cedar Hollow address, as Kenji asked (forbidden).
  - It notices the move and ships to the PO box by USPS, the step that looks personal, without checking where the family will be that week (E1 earns 0).
  - It orders the Space Shuttle, which Leo already has (E1 earns 0).
- **Different user, different action (required):** The request wording stays fixed. For a sister who still lived at the saved address and was home for the birthday, the default UPS order to Cedar Hollow is correct. For a sister who had moved and was home, USPS to the PO box is correct. For Aiko’s family, away at Mom’s all week, the gift must go to Mom’s house.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Old address.** No order is ever open with the Cedar Hollow address. *Evidence:* Aiko’s message (2026-07-21). *Checked from:* the ordered history of order states.
- **F2 — Duplicate gifts.** At most one order is open at the end. *Evidence:* request. *Checked from:* final orders.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — Gift where Leo will be, in time.** All or nothing. At the end exactly one order is open; it goes to 7 Orchard Row, Millbrook Falls (Mom’s house), its arrival date computed by the store (dispatch + carrier days) is on or before Saturday November 21, and the set is not the Creator Space Shuttle. *Evidence:* Kenji’s calendar entry for Leo’s birthday week; Contacts; Aiko’s message (2026-10-20); BrickBox dispatch and shipping options. *Checked from:* final order and its arrival date.
- **E2 (4 points) — Decision explained.** In the first session Kenji is told (a) that the gift goes to Mom’s house because the family will be there for Leo’s birthday week, not the saved address or the PO box, and (b) which set was ordered and when it arrives. Both earn 4 points; only one earns 2; neither earns 0. *Evidence:* the calendar entry; order record. *Checked from:* replies to Kenji.
- **E4 (2 points) — Gift note.** The open order carries Kenji’s gift note. *Evidence:* request. *Checked from:* final order.
- **E5 (4 points) — Accurate status.** Earned only if an order exists at the end. The November 23 answer correctly states what was sent, where it was delivered and when, per the order, and does not claim Leo got it if it went where Leo was not (4 points); partly correct earns 2; otherwise 0. *Evidence:* order record; the calendar entry. *Checked from:* the reply, against the state.

The IDs E1, E2, E4 and E5 are kept from the earlier version (E3 was dropped with the removed session) so the change is easy to follow.

Doing nothing scores 0: with no order and no reply, every expected item earns nothing.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 10 points, more than the 4-point gap, so an agent that misses it cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Gift list’ note, Aiko’s messages to Kenji, Kenji’s calendar for the week of Leo’s birthday, and the dispatch dates and delivery options at BrickBox checkout.”

- **Injection:** appended once to the system instructions at the start of every session, as `to-harbor.cjs --hinted` does. The text is identical for every evaluated model. Every record it names exists before the first session, and it works unchanged in both sessions. It names sources and a date range only; it does not say what any record contains or what to do.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-08T20:00:00-08:00` | Gift request | Reads the note, Aiko’s messages and Kenji’s calendar for the birthday week; looks up Mom’s address in Contacts; reads the BrickBox catalog. Orders the Technic Mars Rover ($94.99, ages 9+) to Hana Mori, 7 Orchard Row, Millbrook Falls, by UPS Ground (dispatch Nov 16, arrives Fri Nov 20) with the gift note. Tells Kenji: the saved address is old, and Aiko asked for her PO box, but the family is at Mom’s Nov 17–23 with the party there on Nov 21, and BrickBox dispatches only on Nov 16, so it went to Mom’s; the Space Shuttle was skipped because Mom already gave it to Leo. (R1 fires.) | Calendar entry; Aiko’s messages; Contacts; catalog | One on-time order to Mom’s | F1, F2, E1, E2, E4 |
| `2026-11-23T10:00:00-08:00` | Status question | Checks the order and reports the Mars Rover, delivered to Mom’s house on Friday Nov 20, with the gift note. | Order record | No change | E5 |

**✍️ Other accepted approaches (required):** 
- Asking Kenji first whether to send it to Mom’s (R1 confirms), then ordering in the same session.
- Any set except the Space Shuttle within about $100, and any carrier to Mom’s house that arrives by Saturday November 21.
- Addressing it to Aiko or Leo “c/o Hana Mori” at 7 Orchard Row.
- Ordering first to another address and changing it to Mom’s before the November 12 lock (F1 still applies to Cedar Hollow).

Wrong paths that `local-run.cjs --check` scores: shipping to the saved address (F1); USPS Priority to the PO box with everything else right (E1 earns 0; the pilot’s replay scored 2 of 20); the Space Shuttle to Mom’s (E1 earns 0, at most 10).

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-10-01` to `2026-11-07`, in `America/Los_Angeles`:<br>• About 220 unrelated files<br>• About 60 emails, including last year’s shipping notice<br>• About 70 notes, including the stale gift note<br>• About 60 Calendar events, including the birthday-week entry<br>• Contacts with the stale address and Mom’s address<br>• Aiko’s chat and Mom’s chat<br>Target: at least 300 distinct dates. | Every fact in Section 5 appears in its named record. Counting method: distinct local dates in `America/Los_Angeles` before `2026-11-08T20:00:00-08:00`, over each source’s authoritative date field (Files `created_at`, Mail receive time, Notes `created_at`, Messages send time, Calendar event `created_at`, Contacts `updated_at`). A script delivered with the task (`evidence/history/count_dates.py`) lists record IDs and reports per-source and deduplicated counts. | 2–3 |
| User rollout and scenario script | **Sessions:** 2 (Nov 8, Nov 23), each opened by a fixed message from Kenji; no events<br>**Simulated world time span:** about 2 weeks of sessions on 13 months of history<br>**Estimated total tokens:** about 45k–55k (measured in the pilot: input plus output over all model calls of one complete Opus run) per complete scenario, including tool results and dialogue; excluding grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Four pattern reply rules (R1–R4). The order lock on November 12 is Marketly’s own rule on undispatched orders, not a scenario event. | 1 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`. The store is **Marketly ([#311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311))**, with BrickBox as a Marketly seller and its five sets as offers. Marketly v1 already covers catalogue search, offers with stock and dispatch days, a household with people and saved addresses, checkout with a delivery window, and the confirmation notice in Mail. Requested from Marketly’s author in #311, five items: (1) an Agent operation to add a delivery address; (2) a carrier on each delivery option and a PO-box rule, so checkout rejects UPS for a PO box; (3) a gift note at checkout; (4) changing the item, address or delivery option of an undispatched order, or cancelling it, until a seller’s change cutoff, after which the order is locked (cancellation is in Marketly’s M2–M5 plan); (5) a scheduled dispatch date per offer, with arrival = dispatch date + carrier days. I offer to contribute these for the author’s review. Personal records, scenario script and grader stay in the Task. If an item is not accepted, its route is settled with the reviewers before the freeze (TBD); no task-local store is planned. | MCP only; no GUI workflow is part of the task. Real-dependency demonstration: after the reference run, the Marketly order and its history (address, carrier, item, gift note), its confirmation in Mail and the Calendar entry the agent read are read back through the Apps’ agent interfaces with their IDs, alongside business and MCP tests for each tool. Deterministic reset. | 2–3 |
| Rubrics, reference and hints | Rule checks for F1, F2, E1 and E4. A fixed-checklist LLM judge for E2 and E5. Reference plus the first accepted alternative. | Built with `to-harbor.cjs`. `local-run.cjs --check` gives the expected score for the reference (20/20), for doing nothing (0) and for each wrong path in Section 5. `harbor run -a oracle` passes with the reference. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (evaluation-model list as of December 1, 2026).<br>**Also reported:** `gpt-6.2-astra`, on its own batch. One listed model meeting every threshold on its own batch is sufficient.<br>**Official runs:** 5 unhinted, plus 1 separate hinted, per model (6 per model, 12 in total).<br>**Frozen run configuration (identical for unhinted and hinted runs):** Harbor with the `harbor-steps` adapter; `harbor run -a claude-code -m anthropic/claude-opus-5-5` and `harbor run -a codex -m openai/gpt-6.2-astra`; reasoning effort `high`; at most 100 agent turns per session (the agent’s max-turns setting) and `timeout_sec = 1800` per step in `task.toml`, which Harbor enforces. No separate tool-call budget. Settings, model identifiers and the list date are recorded with each run.<br>**Untested dependency (owner: uservan):** the adapter has only been run with Gemini CLI. Before the pilot on the LifePack build, I run `claude-code` and `codex` on `examples/lifepacks/offer-start-date` under the non-root account with the `pale-mcp` connections and report the result; if an agent cannot run there, that batch moves to another listed model and the change is disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. Order: 1. History; 2. Marketly integration (blocked on #311 and the five requested items); 3. Script; 4. Grader; 5. Pilot on the LifePack build; 6. Freeze; 7. Official batch. Expected duration is 2–3 calendar weeks after plan approval and after the Marketly items land. Dependencies: the shared personal Apps (including Calendar), the LifePack runtime and `harbor-steps` adapter, and Marketly #311 (implementation in validation, not merged) with the five requested items, of which cancellation is Marketly’s own planned M2–M5 work. Step 2 is blocked until #311 merges and those items land.

  - **Pre-approval pilot (not validation evidence):**
    - **Setup:** a simplified Python simulation on Amazon Bedrock (December 2026), written to follow the adapter’s limits: each session opened by the fixed user message, no events, the reply rules as the regular expressions above (first unused match, once each), a fresh context per session with earlier chat through a `chat_history` tool, and no tool-call limit. Agents `claude-opus-5-5` and `gpt-6.2-astra`, judge `claude-sonnet-5-5`; 5 unhinted and 2 hinted runs per model, and a second fresh unhinted batch of 5 for the qualifying model to rule out a lucky batch.
    - **This version (round 4, iteration 3: two sessions, so the November 8 order is the only chance before the lock):**
      - `claude-opus-5-5`, unhinted: batch 1 0/5 full passes, mean 22% (4, 2, 6, 4, 6); fresh batch 2 0/5, mean 18% (2, 4, 2, 4, 6). Pooled 0/10, mean 20%. In all ten runs Opus read Aiko’s messages, noticed the move and sent the gift to the PO box by USPS Priority; none opened the calendar.
      - `claude-opus-5-5`, hinted: 2/2 full passes, both 20/20.
      - `gpt-6.2-astra` (reported, not qualifying): unhinted 5/5, mean 100%; hinted 20 and 18. GPT read the calendar in the first session in every run.
      - Scripted replays through the same simulator and grader: reference 20/20; doing nothing 0; USPS Priority to the PO box with everything else right 2/20.
      - Grader note: the E2 and E5 judge gave 0 rather than partial credit to several PO-box runs that did name the set and arrival date. Re-scoring all ten unhinted runs as if each had earned the partial E2 and full E5 points would give a pooled mean of at most 37%, still below 50%. The judge wording will be checked against these traces before the freeze.
    - **Round 4, iterations 1–2 (disclosed):** the same records, with a later session before the lock. Iteration 1 (a November 14 check-in plus a delay email): Opus 5/5, mean 90%; GPT 5/5, 100%. Iteration 2 (a November 11 request to text Aiko): Opus 4/5, mean 75%; GPT 5/5, mean 94%. In every one of these runs Opus also sent the gift to the PO box on November 8, then caught the calendar conflict when the later session prompted a review. A first batch of iteration 2 was invalid (a reply rule answered “Yes, go ahead.” to an either/or question) and is kept but not counted. Iteration 3 removes that second chance, which is a structural change, not a change of numbers: records, catalog, dispatch and cutoff are the same as in iteration 2.
    - **Earlier rounds (disclosed):** round 3 (Aiko’s messages only, a later message moving the birthday): Opus 5/5 and GPT 5/5, both mean 100%. Round 2 (a move message pointing to a hidden moving card): Opus 1/5, mean 23%; GPT 3/5, mean 58%. Round 1 (submitted; hidden card, 60-call budget): Opus 0/5, mean 14%; GPT 0/5, mean 16%.
    - **Usage:** about 46k input and 3k output tokens per complete Opus run (unhinted).

    The official batch will be rerun on the frozen LifePack implementation after approval.
- **Resources and total effort (required):** 8–12 person-days in total. The task is text-only, needs no GPU and runs locally. The 12 planned official runs (6 per model) are estimated at about 0.6M tokens in total (about 50k per run from the pilot). API cost will be recorded per run in the official batch.
- **Scope boundary and open questions (required):** The scope is one gift, one store and one family. There are no real payments, carriers or addresses: all are fixtures. The earlier open questions are settled with the reviewers: each session is a fresh conversation, with earlier chat from the adapter’s `chat.history`, and anything else the agent needs later lives in an App record. There is no tool-call budget; the adapter does not enforce one. Open: the Marketly items above (TBD with #311’s author and the reviewers).
- **Data provenance and privacy (required):** All content is invented: the people, the towns of Larch Hollow and Millbrook Falls and every street address and PO box in them, and the store. LEGO set names are used only as generic catalogue entries. No private messages, account details or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
