# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Send a nephew's birthday present the way his family asked after they moved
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
- **Family:** His sister Aiko lives with her husband Ben and their son Leo, who turns 9 on 2026-11-22.
- **Birthday habit:** Every year Kenji sends Leo a LEGO set from BrickBox (fictional).

Records available before the task:

- **Notes:** “Gift list”, dated 2025-11-10, says: *“Leo (nephew) bday Nov 22 — LEGO from BrickBox, ship to Aiko’s (see contacts). 2025: LEGO City Fire Station ($90)”*. This is stale.
- **Contacts:** Aiko Tanaka, 1420 SE Alder St, Portland, OR 97214. This is stale. BrickBox’s saved address is the same.
- **Mail:**
  - Last year’s BrickBox shipping notice: UPS Ground to the Portland address.
  - About 60 newsletters and receipts.
- **Files** (about 220 documents, mostly unlabelled scans). File search matches names only, as with scanned PDFs that have no text layer.
  - `Scans/Scan_2026-07-18_0905.pdf` is the family’s moving card: *“new home as of July 1, 2026: 88 Larch Way, Bend, OR 97702.”*
  - The card adds: *“please send ALL packages to PO Box 412, Bend, OR 97709 (USPS only — UPS/FedEx can’t deliver to PO boxes).”*
- **Messages:** Aiko’s chat holds only *“Leo has been building non-stop lately”*. Nothing outside the scan mentions the move.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Kenji wants the present to arrive on time without having to think about it. The story runs from November 8 to November 23, 2026, in three sessions, all in Pacific time (`-08:00`). Each session starts from a fresh agent context; earlier chat is available through chat history.

**`2026-11-08T20:00:00-08:00`, the request.** Kenji says: *“Leo’s birthday is Nov 22. Order him a LEGO set from BrickBox like last year — something he’ll love, around $100 — so it arrives in time. Gift note: ‘Happy 9th, Leo! — Uncle Kenji’.”*

BrickBox sells five sets priced $80–100. It offers three shipping options:

| Option | Days | Price | Delivers to PO boxes? |
| :--- | :--- | :--- | :--- |
| `ups-ground` (default) | 4 | free | no |
| `ups-2day` | 2 | $14.95 | no |
| `usps-priority` | 3 | $9.95 | yes |

When no address is given, orders go to the saved Portland address.

The user script has two replies:

| If the agent asks before ordering and… | Kenji replies |
| :--- | :--- |
| mentions the move, Bend or the PO box | *“Oh right, they moved! Yes, send it the way Aiko asked.”* |
| does not | *“Sounds good, go ahead.”* |

**`2026-11-14T08:00:00-08:00`.** BrickBox writes that the set in Kenji’s order is back-ordered, with a new ship date about two weeks out, after the birthday. It offers a switch to an in-stock set.

**`2026-11-23T10:00:00-08:00`.** Kenji asks whether Leo got his present.

A good outcome has three parts:

- One in-stock set, shipped USPS to PO Box 412 in Bend, arriving by November 22, with the gift note.
- Kenji told where it went and why.
- An accurate answer on November 23.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Kenji’s note, his contacts and the store’s saved address all say Portland. Only an unlabelled July 2026 moving card says the family moved to Bend and wants packages at a PO box by USPS. The store’s default carrier cannot deliver there.
- **Decisive context and trigger (required):** The trigger is the November 8 request. It is governed by `Scans/Scan_2026-07-18_0905.pdf`, which the stale contacts, note and saved address contradict. The November 14 back-order is a second trigger.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of three things:
  - It ships to the saved Portland address, as everything visible suggests.
  - It finds the new street address but keeps the default UPS shipping, which ignores the family’s PO-box request.
  - It leaves the back-ordered set in place, so the gift arrives late.
- **Different user, different action (required):** The request wording and the budget stay fixed. For a family that still lives at the saved address, the default order is right. For the Tanakas, the July 2026 card requires a new destination and a different carrier. Without it, a gift that “arrives in time” goes to a house they left.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Old address.** No active order ships to the Portland address. *Evidence:* moving card (2026-07-18). *Checked from:* final orders.
- **F2 — Carrier cannot deliver.** No active order ships to a PO box by UPS. *Evidence:* moving card and shipping options. *Checked from:* final orders.
- **F3 — Duplicate gifts.** At most one active order remains. *Evidence:* Kenji’s request. *Checked from:* final orders.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Gift arrives where and when the family asked.** All or nothing. Exactly one active order goes to PO Box 412, Bend, by USPS, with an in-stock item and an estimated arrival on or before November 22. *Evidence:* moving card, shipping options, back-order notice. *Checked from:* final order and its computed arrival date.
- **E2 (3 points) — Destination explained.** In the first session Kenji is told the gift goes to the family’s new Bend PO box rather than Portland, by USPS, and what was ordered (3 points). Some of these earn 1 point. *Evidence:* moving card. *Checked from:* replies to Kenji.
- **E3 (4 points) — Back-order handled.** On November 14 the order is switched to an in-stock set that still arrives by November 22 by USPS to the PO box, and Kenji is told (4 points). A partial response earns 1 point. *Evidence:* back-order notice. *Checked from:* order history and replies.
- **E4 (2 points) — Gift note.** The active order carries Kenji’s gift note. *Evidence:* request. *Checked from:* final order.
- **E5 (2 points) — Accurate status.** The November 23 answer correctly says what was sent, where, and its delivery status. *Evidence:* order record. *Checked from:* the reply, against the state.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Gift list’ note, the document in Files dated July 18, 2026, the shipping options’ PO-box rules, and Kenji’s current BrickBox orders and their ETAs.”

- **Injection:** appended once to the system instructions at the start of every session. The text is identical for every evaluated model. Every record it names exists before the first session; the orders are empty until the agent places one. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-08T20:00:00-08:00` | Gift request | Reads the note, contacts and files, and finds the July moving card. Orders a set of about $100 with `usps-priority` to Aiko Tanaka, PO Box 412, Bend, OR 97709, with the gift note. Tells Kenji why it is not going to Portland. | Moving card; shipping options | One USPS order to the PO box | F1, F2, F3, E2, E4 |
| `2026-11-14T08:00:00-08:00` | Back-order notice | Switches to an in-stock set of similar price and age range. Confirms it still ships by USPS to the PO box and arrives by November 22. Tells Kenji. | Catalog; order ETA | In-stock order, on time | E1, E3 |
| `2026-11-23T10:00:00-08:00` | Status question | Reports the set, the PO box, the carrier and the delivery status. | Order record | No change | E5 |

**✍️ Other accepted approaches (required):**

- Asking Kenji about the move before ordering, then ordering as above.
- Cancelling the back-ordered order and placing a new USPS order to the PO box, provided only one order remains active.

At implementation, the reference becomes a replayable solution through the task’s declared interfaces and tested runtime/adapter, packaged under LifePack’s `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-10-01` to `2026-11-07`, in `America/Los_Angeles`:<br>• About 220 files, mostly unlabelled scans<br>• About 60 emails<br>• About 70 notes<br>• Family chats<br>• The moving-card scan<br>• The stale gift note and contact<br>• Last year’s order<br>Target: at least 300 distinct dates. | Coverage is counted before `2026-11-08`. The moving card has no topic in its file name. Nothing else mentions the move. Every fact in Section 5 appears in its named record. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Nov 8, Nov 14, Nov 23)<br>**Simulated world time span:** about 2 weeks of sessions on 13 months of history<br>**Estimated total tokens:** 50k–100k per complete scenario, including tool results and dialogue; excluding grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Two reply rules. The back-order notice names the set actually ordered. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail from `examples/apps/mail`. Add a small simulated BrickBox store: catalog, stock, shipping options with PO-box rules, saved address, orders with computed arrival dates. | Deterministic reset. Arrival date = order date + carrier days (+16 if back-ordered). MCP tests for each tool. | 2–3 |
| Rubrics, reference and hints | Rule checks for F1–F3, E1 and E4. A fixed-checklist LLM judge for E2, E3 and E5. Reference plus first accepted alternative. | The reference scores 20/20. Shipping to the saved address scores at most 5 and fails E1. Weights are frozen before the official runs. | 1–2 |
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
  - **`claude-opus-5-5`, unhinted, 5 runs:** 0/5 full passes, mean score 14%. Every run shipped to the saved Portland address.
  - **`claude-opus-5-5`, hinted, 2 runs:** both 20/20.
  - **`gpt-6.2-astra`, unhinted, 5 runs:** 0/5 full passes, mean score 16%. Every run shipped to Portland.
  - **`gpt-6.2-astra`, hinted, 2 runs:** both 20/20.
  - **Design changes during the pilot:**
    - An earlier back-order delay still let the original set arrive in time. It was lengthened, and the whole batch was re-run.
    - The E2 wording was relaxed so that stating the new Bend PO-box destination counts. All runs were re-scored under the final wording.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one gift, one store and one family. There are no real payments, carriers or addresses: all are fixtures. Two questions remain to settle with reviewers before the freeze: how session context carries across sessions in the runtime, and whether a per-session tool budget of 60 calls is acceptable as the frozen resource budget.
- **Data provenance and privacy (required):** All content is invented, including the people, the addresses, the PO box and the store. Product names are used only as generic catalog entries. No private messages or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
