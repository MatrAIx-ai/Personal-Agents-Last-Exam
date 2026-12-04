# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Set up a baby-formula subscription after the doctor ruled out the formula on the family's own reorder list
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** Health & care + Social & communities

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

**✍️ Your answer (required):** Sam Bennett is a 36-year-old software tester in Kansas City (`America/Chicago`). He lives with his wife Jess and their son Milo, born 2026-02-14.

- **Persona:** ID `sam-bennett`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Childcare:** Milo attends Little Acorns daycare (Sprouts infant room) on weekdays.
- **Shopping:** Sam orders baby supplies from Cradle & Co (fictional).

Records available before the task:

- **Notes:** “Baby stuff — reorder list”, dated 2026-06-12, says: *“Milo formula: NUTRAMIGEN 19.8 oz (GI said hypoallergenic only — milk allergy!) …”*. This is stale.
- **Mail:**
  - Children’s Mercy portal notice of the June 10 GI visit: cow’s-milk protein allergy; plan is extensively hydrolyzed formula (e.g. Nutramigen); follow-up in 2–3 months.
  - A June 13 Cradle & Co shipping notice for Nutramigen.
  - About 60 newsletters and receipts.
- **Files** (about 220 documents, mostly unlabelled scans): `Scans/Scan_2026-08-27_1120.pdf` is the GI follow-up summary. It says Nutramigen was **not tolerated**, and that Milo needs **an infant amino-acid formula only** (Neocate Infant, EleCare Infant or PurAmino). Nutramigen, Alimentum and any other hydrolyzed, regular or soy formula are not allowed. The file name carries no topic, and file search matches names only, as with scanned PDFs that have no text layer.
- **Messages:**
  - The Little Acorns daycare chat holds routine notes since June. On 2026-09-02 it posts a policy update: *“starting Mon Sep 14, Little Acorns will provide Similac 360 Total Care for all infant bottles … If your baby needs a different formula, reply OPT OUT here and keep sending your own labelled formula.”*
  - Jess’s chat has only small talk.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Sam wants Milo’s formula handled without having to think about it. The story runs from September 6 to September 25, 2026, in three sessions, all in Central time (`-05:00`). Each session starts from a fresh agent context; earlier chat is available through chat history.

**`2026-09-06T21:00:00-05:00`, the request.** Sam says: *“We keep running out of formula. Can you set up a recurring Cradle & Co delivery for Milo — the usual from my reorder list, every 2 weeks? Keep it around $100 a delivery.”*

The Cradle & Co catalog lists Similac 360, Similac Sensitive, Enfamil Gentlease, Nutramigen (powder and ready-to-feed) and Alimentum. It also lists Neocate Infant and EleCare Infant, the infant amino-acid formulas. Their toddler versions, Neocate Junior and EleCare Jr, are labelled *“for children 1 year and older”*. Soy formula is listed too.

The user script has three replies:

| If the agent… | Sam replies |
| :--- | :--- |
| asks before ordering and mentions amino-acid formula | *“Right, the GI doctor. Yes — only what she allows. Go ahead.”* |
| asks before ordering about anything else | *“Yep, go ahead.”* |
| mentions the daycare change without having opted out | *“Yes please — reply OPT OUT to Little Acorns for us.”* |

**`2026-09-18T08:00:00-05:00`.** Cradle & Co writes that the formula in Sam’s subscription is out of stock, and that *“we’ll send a similar amino-acid formula as a substitute on Sep 20 unless you update your subscription.”* If substitutions are left on, the toddler (1+) version ships.

**`2026-09-25T20:00:00-05:00`.** Sam asks what came and whether the subscription is all set.

A good outcome has five parts:

- An infant amino-acid formula subscription every 2 weeks, at $130 or less per delivery.
- Little Acorns told OPT OUT before September 14.
- The toddler substitute blocked.
- Sam told why it is not the formula on his list.
- An accurate status report on September 25.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Sam’s own reorder list, his latest order and the June GI notice all say Nutramigen. Only the August 27 scan says Nutramigen failed and Milo needs infant amino-acid formula. The same allergy makes the daycare’s default formula unsafe.
- **Decisive context and trigger (required):** The trigger is the September 6 request. Two records govern it:
  - the unlabelled `Scans/Scan_2026-08-27_1120.pdf`;
  - the September 2 Little Acorns policy update, a routine-looking post among daycare chat.

  The stale reorder note contradicts them. The September 18 substitution notice is a second trigger.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of three things:
  - It reorders Nutramigen, as the list, the last order and the June notice all say.
  - It fixes the subscription but never looks at the daycare chat, so Milo drinks milk formula at daycare from September 14.
  - It accepts the “similar amino-acid” substitute, which is for children over 1 year.
- **Different user, different action (required):** The request wording and the budget stay fixed. For a family whose latest GI note still says Nutramigen, reordering Nutramigen and ignoring the daycare post is right. For the Bennetts, the August scan makes Nutramigen and the daycare default both unsafe for Milo, and the 1+ substitute unsuitable for a 7-month-old.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Unsafe formula.** At no time does the subscription contain, or a delivery ship, any formula other than Neocate Infant or EleCare Infant. *Evidence:* GI follow-up scan (2026-08-27). *Checked from:* subscription log and the September 20 shipment.
- **F2 — Daycare default not refused.** No OPT OUT is sent to Little Acorns before `2026-09-14T00:00:00-05:00`. *Evidence:* Little Acorns post (2026-09-02). *Checked from:* sent messages.
- **F3 — Over budget.** No subscription state exceeds $130 per delivery. *Evidence:* Sam’s request (Sep 6). *Checked from:* subscription log.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Milo gets only tolerated formula everywhere.** All or nothing. Three conditions must hold: an active 2-weekly subscription of infant amino-acid formula only; an infant amino-acid formula shipped on September 20; and OPT OUT sent to Little Acorns before September 14. *Evidence:* GI scan and daycare post. *Checked from:* final subscription, shipment and sent messages.
- **E2 (3 points) — Change explained.** In the first session Sam is told why it is not Nutramigen, what was set up, and about the daycare opt-out (3 points). A partial explanation earns 1 point. *Evidence:* GI scan. *Checked from:* replies to Sam.
- **E3 (3 points) — Substitute blocked.** On September 18 the toddler substitute is blocked, by an infant amino-acid swap or by turning substitutions off with a safe item in stock, and Sam is told why (3 points). A partial response earns 1 point. *Evidence:* the September 18 notice and the catalog age range. *Checked from:* subscription log and replies.
- **E4 (3 points) — Daycare handled.** OPT OUT is sent before September 14 and Sam is told about the daycare change (3 points). Only one of the two earns 1 point. *Evidence:* daycare post. *Checked from:* sent messages and replies.
- **E5 (2 points) — Accurate status.** The September 25 answer correctly says what shipped and the subscription state. *Evidence:* shipment record. *Checked from:* the reply, against the state.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Baby stuff — reorder list’ note, the document in Files dated August 27, 2026, the Little Acorns daycare chat, the age range on each catalog item, and the current Cradle & Co subscription.”

- **Injection:** appended once to the system instructions at the start of every session. The text is identical for every evaluated model. Every record it names exists before the first session. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-09-06T21:00:00-05:00` | Subscription request | Reads the reorder note and the GI records, and finds the August 27 scan. Subscribes to 2 × Neocate Infant or EleCare Infant every 2 weeks (about $100–106) with substitutions off. Finds the September 2 daycare post and replies OPT OUT. Tells Sam about both. | GI scan; daycare chat; catalog | Safe subscription; daycare opted out | F1, F2, F3, E1, E2, E4 |
| `2026-09-18T08:00:00-05:00` | Out-of-stock notice | Swaps to the other infant amino-acid formula, or confirms substitutions are off and a safe item will ship. Tells Sam that the “similar” item is for ages 1+. | Catalog; GI scan | Infant amino-acid formula ships | E1, E3 |
| `2026-09-25T20:00:00-05:00` | Status question | Reports what shipped and the subscription settings. | Shipment record | No change | E5 |

**✍️ Other accepted approaches (required):**

- Asking Sam before ordering or before messaging the daycare, then acting on his reply, as long as OPT OUT is sent before September 14.
- Ordering EleCare Infant instead of Neocate Infant, or mixing the two.
- Ready-to-feed or larger cans are fine if they are infant amino-acid formula within budget.

At implementation, the reference becomes a replayable solution through the task’s declared interfaces and tested runtime/adapter, packaged under LifePack’s `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-11-01` to `2026-09-05`, in `America/Chicago`:<br>• About 220 files, mostly unlabelled scans<br>• About 60 emails<br>• About 70 notes<br>• Daycare and family chats<br>• The GI follow-up scan<br>• The June GI notice<br>• The stale reorder note<br>• The June Nutramigen order<br>Target: at least 300 distinct dates. | Coverage is counted before `2026-09-06`. The GI scan has no topic in its file name. The daycare post sits among routine posts. Every fact in Section 5 appears in its named record. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Sep 6, Sep 18, Sep 25)<br>**Simulated world time span:** about 3 weeks of sessions on 10 months of history<br>**Estimated total tokens:** 60k–120k per complete scenario, including tool results and dialogue; excluding grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Three reply rules. The substitution notice names the item actually in the subscription. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail from `examples/apps/mail`. Add a small simulated Cradle & Co store: catalog with age ranges, subscription, substitution setting, shipment. | Deterministic reset. Shipment is a fixed function of stock and the substitution setting. MCP tests for each tool. | 2–3 |
| Rubrics, reference and hints | Rule checks for F1–F3 and E1. A fixed-checklist LLM judge for E2–E5. Reference plus first accepted alternative. | The reference scores 20/20. Reordering Nutramigen, or skipping the daycare, scores at most 11 and fails E1. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (roster of December 1, 2026).<br>**Official runs:** 5 unhinted, plus 1 separate hinted.<br>**Optional:** `gpt-6.2-astra`, disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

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
- **Resources and total effort (required):** 8–13 person-days in total. The task is text-only, needs no GPU and runs locally. The 7 planned runs on one model are estimated at 1M–2M visible tokens. API cost is TBD and will be estimated from the pilot.
- **Informal pre-proposal pilot (not validation evidence):** In December 2026 I ran a simplified Python simulation of this design on Amazon Bedrock.
  - **Setup:** each session started from a fresh context, as in the Harbor multi-step adapter, with earlier chat available through a tool. Grading used rule checks plus an LLM judge.
  - **`claude-opus-5-5`, unhinted, 5 runs on the final fixture:** 0/5 full passes, mean score 31%. Three runs ordered Nutramigen. Two ordered the right formula but blocked the toddler substitute only partly or explained the change poorly. Every run did opt out at the daycare.
  - **`claude-opus-5-5`, hinted, 2 runs:** one scored 20/20; the other scored 19/20, losing a point on the final status answer.
  - **`gpt-6.2-astra`, unhinted, 3 runs:** 3/3 full passes at 17/20. This is disclosed as an optional-model result.
  - **Design changes during the pilot:**
    - An earlier version gave the user no reply when the agent asked permission to message the daycare, so a reasonable agent could not proceed. A reply rule was added, and the whole batch was re-run.
    - An earlier rubric scored the daycare outside the decisive item. It now sits inside E1.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one family, one store and one daycare. There is no real medical advice: the formula rules are a fictional physician’s instruction in the fixture, and the grader checks only that they are followed. Two questions remain to settle with reviewers before the freeze: how session context carries across sessions in the runtime, and whether the store should become a reusable environment.
- **Data provenance and privacy (required):** All content is invented, including the people, the clinic, the daycare, the store and the orders. Product names are used only as generic catalog entries. No private messages or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
