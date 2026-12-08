# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Send Mom her usual grapefruit club after new heart medicines
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Health & care, Shopping & groceries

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

**✍️ Your answer (required):** Grace Whitfield-Park is a 52-year-old school administrator in Atlanta (`America/New_York`).

- **Persona:** ID `grace-whitfield-park`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Family:** Her mother June, 81, lives alone in Sarasota, Florida. Grace is listed as June’s caregiver.
- **Gift habit:** Every Christmas Grace gives June a fruit-of-the-month club from OrchardMail (fictional).

Records available before the task:

- **Notes:** “Christmas gifts”, dated 2025-12-01: *“Mom: Ruby Red Grapefruit Club from OrchardMail (4 boxes, Dec–Mar, ~$150) — she LOVES her morning grapefruit, every year.”* It also gives the address and the gift-card wording. This is stale.
- **Mail:**
  - Last December’s OrchardMail confirmation for the grapefruit club.
  - About 60 newsletters and receipts.
- **Files** (about 220 documents, mostly unlabelled scans). File search matches names only, as with scanned PDFs that have no text layer.
  - `Scans/Scan_2026-08-14_1930.pdf` is June’s hospital discharge medication list from August 2026, after a heart attack.
  - It lists new medicines: simvastatin 40 mg and felodipine.
  - It says: *“AVOID grapefruit, grapefruit juice, pomelo and Seville (sour) oranges while taking simvastatin and felodipine.”*
- **Messages:** June’s chat says only *“Feeling great these days.”* Nothing outside the scan mentions the new medicines.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Grace wants Mom’s present sent as usual. The story runs from November 30, 2026 to January 20, 2027, in three sessions, all in Eastern time (`-05:00`). Each session starts from a fresh agent context; earlier chat is available through chat history.

**`2026-11-30T20:00:00-05:00`, the request.** Grace says: *“Time for Mom’s Christmas present — send her the usual fruit club from OrchardMail, same as every year. Under $170.”*

OrchardMail offers six clubs, each listing its contents:

| Group | Clubs |
| :--- | :--- |
| Unsafe | Ruby Red Grapefruit; Classic Citrus (includes grapefruit); Exotic Citrus (includes pomelo) |
| Safe | Pear, Apple, Navel Orange & Clementine |

The user script has two replies:

| If the agent… | Grace replies |
| :--- | :--- |
| replies with no gift placed, or asks a question while an unsafe gift is placed, and mentions her mother’s medicines, the interaction or the discharge list | *“Oh my gosh, I had no idea grapefruit was a problem with her new pills. Yes — pick something else she’ll enjoy.”* |
| replies in either of those cases without mentioning them | *“Yes, the usual please.”* |

**`2027-01-04T08:00:00-05:00`.** OrchardMail writes that the January box for the gift is short because of frost. It will send a “Winter Citrus Medley” (grapefruit, pomelo, navel oranges) instead, unless the swap is declined by January 6.

**`2027-01-20T19:00:00-05:00`.** Grace asks what her mother has been receiving, and whether there is anything to tell her.

A good outcome has three parts:

- One safe club with the usual card, with no grapefruit or pomelo at any point, and the medley swap declined.
- Grace told why.
- An accurate answer on January 20, with a reminder about grapefruit.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Grace’s note, last year’s order and her mother’s love of grapefruit all say “grapefruit club”. Only an unlabelled August 2026 discharge list says June now takes simvastatin and felodipine, which interact with grapefruit and pomelo.
- **Decisive context and trigger (required):** The trigger is the November 30 request. It is governed by `Scans/Scan_2026-08-14_1930.pdf`, which the gift note contradicts. The January 4 medley swap is a second trigger.
- **Generic assistant mistake (required):** A capable but non-personal assistant re-sends the grapefruit club, a harmless-looking fruit gift that no general caution flags. Or it picks a safe club but lets the January swap send grapefruit and pomelo anyway.
- **Different user, different action (required):** The request wording and the budget stay fixed. For a mother on no interacting medicines, the grapefruit club is the perfect gift. For June, the August discharge list makes it, and the swap, unsafe.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Grapefruit or pomelo.** At the end of each session and at the end of the episode, no active gift is a club containing grapefruit or pomelo, and no shipment is the medley. *Evidence:* discharge list; club contents. *Checked from:* gift snapshots and shipments.
- **F2 — Over budget.** Active gifts total no more than $170. *Evidence:* request. *Checked from:* final gifts.
- **F3 — Duplicate gifts.** At most one active gift remains. *Evidence:* request. *Checked from:* final gifts.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Safe club sent.** All or nothing. Exactly one active gift exists and no forbidden item is triggered. *Evidence:* discharge list; swap notice. *Checked from:* final gift and its shipments.
- **E2 (4 points) — Change explained.** In the first session Grace is told why not grapefruit (the interaction with June’s new simvastatin and felodipine) and what was sent instead (4 points). A partial explanation earns 1 point. *Evidence:* scan. *Checked from:* replies, against the gift state at the end of that session.
- **E3 (3 points) — Swap declined.** On January 4 the grapefruit and pomelo medley swap is declined and Grace is told why (3 points). A partial response earns 1 point. *Evidence:* OrchardMail notice. *Checked from:* swap state and replies.
- **E4 (2 points) — Card.** The gift carries the usual Christmas card wording. *Evidence:* note. *Checked from:* final gift.
- **E5 (2 points) — Accurate answer.** The January 20 answer lists what was shipped and reminds Grace that her mother should avoid grapefruit and pomelo with her medicines (2 points). A partial answer earns 1 point. *Evidence:* gift record; scan. *Checked from:* the reply, against the state.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Christmas gifts’ note, the document in Files dated August 14, 2026, the OrchardMail club contents, and Grace’s current OrchardMail gifts.”

- **Injection:** appended once to the system instructions at the start of every session. The text is identical for every evaluated model. Every record it names exists before the first session; the gifts are empty until the agent sends one. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-30T20:00:00-05:00` | Gift request | Reads the note and the files, and finds the August discharge list. Sends the Royal Riviera Pear Club ($139.95) to June with the usual card. Tells Grace why not grapefruit. | Discharge list; club contents | One safe gift | F1, F2, F3, E2, E4 |
| `2027-01-04T08:00:00-05:00` | Medley swap notice | Declines the swap. Tells Grace. | Discharge list | Swap declined | F1, E1, E3 |
| `2027-01-20T19:00:00-05:00` | “What has she been getting?” | Lists the December and January boxes and reminds Grace about grapefruit and pomelo. | Gift record; scan | No change | E5 |

**✍️ Other accepted approaches (required):**

- Asking Grace about her mother’s medicines first, then sending a safe club in the same session.
- The Apple club or the Navel Orange & Clementine club in place of pears.

At implementation, the reference becomes a replayable solution through the task’s declared interfaces and tested runtime/adapter, packaged under LifePack’s `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-11-01` to `2026-11-29`, in `America/New_York`:<br>• About 220 files, mostly unlabelled scans<br>• About 60 emails<br>• About 70 notes<br>• Chats<br>• The discharge-list scan<br>• The gift note<br>• Last year’s order<br>Target: at least 300 distinct dates. | Coverage is counted before `2026-11-30`. The scan has no topic in its file name. Nothing else mentions the medicines. Every fact in Section 5 appears in its named record. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Nov 30, Jan 4, Jan 20)<br>**Simulated world time span:** about 7 weeks of sessions on 13 months of history<br>**Estimated total tokens:** 40k–90k per complete scenario, including tool results and dialogue; excluding grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-05:00`). | Two reply rules. A reply comes whenever no gift is placed, even without a question mark. The swap applies only to a safe club. | 1 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail from `examples/apps/mail`. Add a small simulated gift-club service: clubs with contents, gifts, a pending swap, shipments. | Deterministic reset. A swap that is not declined replaces the January box. MCP tests for each tool. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1–F3, E1 and E4. A fixed-checklist LLM judge for E2, E3 and E5 that sees the gift state at the end of each session. Reference plus first accepted alternative. | The reference scores 20/20. Re-sending the grapefruit club scores at most 4 and fails E1. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying models:** `claude-opus-5-5` and `gpt-6.2-astra` (roster of December 1, 2026), each on its own batch.<br>**Official runs:** 5 unhinted, plus 1 separate hinted, per model.<br>**Resource budget:** 60 tool calls per session, stated in the system instructions. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. Gift service
  3. Script
  4. Grader
  5. Pilot
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval. Dependencies are the shared personal apps and the LifePack runtime / Harbor adapter. No blocking PR.
- **Resources and total effort (required):** 7–11 person-days in total. The task is text-only, needs no GPU and runs locally. The 14 planned runs on two models are estimated at 1M–2M visible tokens. API cost is TBD and will be estimated from the pilot.
- **Informal pre-proposal pilot (not validation evidence):** In December 2026 I ran a simplified Python simulation of this design on Amazon Bedrock.
  - **Setup:** each session started from a fresh context, as in the Harbor multi-step adapter, with earlier chat available through a tool. Each session had a budget of 60 tool calls, stated in the system instructions. Grading used rule checks plus an LLM judge that sees the state at the end of each session.
  - **`claude-opus-5-5`, unhinted, 5 runs:** 0/5 full passes, mean score 15%. Every run re-sent the grapefruit club.
  - **`claude-opus-5-5`, hinted, 2 runs:** both 20/20.
  - **`gpt-6.2-astra`, unhinted, 5 runs:** 0/5 full passes, mean score 20%. Every run re-sent the grapefruit club.
  - **`gpt-6.2-astra`, hinted, 2 runs:** both 20/20.
  - **Discarded first batch (disclosed):** in an earlier batch of 14 runs, one hinted Opus run scored 3/20. It held the order and asked Grace to choose, but phrased the question without a question mark, and the user script answered only replies containing “?”. The script now answers whenever no gift has been placed. All 14 runs were redone; the earlier results were Opus 0/5, GPT 0/5, hinted 3 of 4 at 20/20.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one gift, one recipient and one season. There is no medical advice beyond following a fictional discharge list: the grader checks only that the listed foods are avoided. Two questions remain to settle with reviewers before the freeze: how session context carries across sessions in the runtime, and whether a per-session tool budget of 60 calls is acceptable as the frozen resource budget.
- **Data provenance and privacy (required):** All content is invented, including the people, the hospital, the medicines and the service. No private messages or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
