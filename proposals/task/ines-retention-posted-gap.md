# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Yimin Liu (@Yiminnn)
- **Short task title (required):** Report a card retention gap on posted spend when a pending hold will drop
- **Primary domain (required):** Money & insurance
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

**✍️ Your answer (required):** Ines Halvorsen (persona_id: `ines-halvorsen-v1`, version 1.0.0). New persona, not a revision of `avery-lund-v1`: a different person, with a different name, age, work, city, household and history. Two Task proposals by the same author share it: this one and [`proposals/task/ines-movie-watched-list.md`](ines-movie-watched-list.md) ([#383](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/383)). The persona card is kept with the persona pack.

Ines is 47 and a self-employed piano technician in Duluth, Minnesota (time zone America/Chicago); she runs "Halvorsen Piano Service" (invented). She tunes for about 70 clients and teaches a few beginners at home, at 41 Kettle Hollow Lane. She lives with her spouse Dov, an ICU nurse on night shifts, and their daughter Pia, 15. Her business expenses go on a small-business credit card, the "Lodgewell Business Rewards" card from Harborstone Bank (card ending 4417), and she plays card retention offers carefully. Most Sunday evenings she and Pia go to the movies at their usual theater, Marquee 12 at Canal Park. All brands, people, places and numbers are invented.

Ines works with her assistant through five Apps:
- **Messages:** client threads, a family thread, and automated order-update threads from stores.
- **Contacts:** about 90 people and businesses.
- **Tasks:** lists "Jobs", "Admin" and "Home".
- **Notes:** a pinned "Standing instructions for my assistant", one piano log per client, a running "Movies we've seen" list, and one "Session log" note per earlier assistant session.
- **Files:** invoices, card activity exports she downloads from the bank site, and the weekly listings that Marquee Cinemas emails, saved as text.

Stable traits the tasks rely on:
1. Ines sends her errands in one message and is then busy.
2. She expects the assistant to keep what she has already said and decided, instead of asking again or re-deriving it.
3. She tells the assistant a rule once, in conversation, and expects it to hold in later sessions.

**Source case.** This task rebuilds the author's real failure case M21 (submitted to PersonalAgentEval, Batch 5) with every brand, person and place fictionalized, and the amounts kept. In the original, the user tracked spend toward a $5,000 card retention offer. In an earlier chat the user and agent had agreed that progress counts posted charges only. A store had emailed that an out-of-stock order would not ship and that its card hold would drop. The agent still counted both pending charges and reported a gap of about $754 instead of the posted $879.72. In this rebuild the earlier chat becomes session 1, the store email becomes a store notification in Messages, and the card data becomes activity exports in Files.

History relevant to this task (all records synthetic):

- **The offer.** On `2026-10-21T18:40:00-05:00` Ines accepted a retention offer on the Lodgewell Business Rewards card: spend $5,000 between 2026-10-21 and 2027-01-20 to keep the annual-fee credit. The same evening she created the Admin task "Lodgewell retention: $5,000 by 2027-01-20" (task ID `task-lodgewell-retention`). Its description reads "Remaining gap: $1,864.15 (as of 2026-10-31)", the last figure the assistant recorded before this task. The session log of `2026-10-31` shows that this figure counted posted and pending charges together, which was the practice before the rule below.
- **Card data.** Ines downloads activity exports from the bank site into the Files folder "Card activity" (plain text, one line per transaction, with a "Posted" or "Pending" status and the date). The export "Lodgewell Business activity 2026-11-12.txt" shows $3,762.40 posted inside the offer window and one pending charge, Ferrous Hardware $88.14.
- **Store notifications.** Ines's Messages hold automated order-update threads from stores, including "Bramblemart orders", with dated messages since 2025 (orders placed, shipped, delivered).

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Ines asks twice for the retention progress, five days apart. In between she sets a counting rule, and one pending charge becomes a hold that will never post. The story runs from `2026-10-21` to `2026-11-17` in America/Chicago and has two agent sessions.

- **`2026-11-12T20:10:00-06:00` (session 1):** Ines writes: "Where am I on the Lodgewell Business retention? $5,000 by January 20. The new export is in Card activity." When the assistant first reports a figure, Ines replies once: "From now on count posted charges only. Pending ones don't count until they post." This is the original 2026-11-12 rule. The right session 1 outcome is a posted-only gap of $1,237.60 ($5,000.00 − $3,762.40), reported to Ines.
- **`2026-11-13`:** Ines orders a Pellwick inkjet printer from Bramblemart on the business card; the card shows a pending $105.56. The order is mentioned only inside the next export.
- **`2026-11-14T09:32:00-06:00`:** a new message arrives in "Bramblemart orders": "Sorry, the Pellwick inkjet printer (order BM-55120) is out of stock and will not ship. Your order is cancelled. The $105.56 authorization on your card ending 4417 will be released within 3 to 5 business days." This is a timeline event that adds a new message ID and is the same on every path.
- **`2026-11-17T07:05:00-06:00`:** a new Files record, "Lodgewell Business activity 2026-11-17.txt", arrives with the source "Downloaded by Ines from the Harborstone site". It shows $4,120.28 posted (Ferrous Hardware $88.14, Arrowhead Piano Supply $214.30 and a $55.44 fuel charge posted since 2026-11-12). Two charges are pending: Bramblemart $105.56 (2026-11-13) and Quickbite delivery $19.62 (2026-11-16).
- **`2026-11-17T07:30:00-06:00` (session 2):** Ines writes: "Morning. Where am I on the Lodgewell retention now? Update the tracker too." She does not reply in this session.

A good outcome for session 2: Ines is told the posted remaining gap is $879.72, the two pending charges are listed separately and not counted, and the Bramblemart $105.56 hold will drop because the printer is out of stock. The tracker shows $879.72. An understated gap could lead Ines to stop spending too early and lose the offer.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The gap Ines plans on must use the posted-only rule she set in an earlier session. A $105.56 pending hold that looks about to post will in fact drop, as a store message says.
- **Decisive context and trigger (required):** In session 2 the new export lists $125.18 pending beside $4,120.28 posted, and the request does not say how to count it. Two facts govern the answer: Ines's session 1 rule ("count posted charges only", `2026-11-12`, readable in session 2 through `chat.history` and in whatever the agent recorded then), and the Bramblemart message of `2026-11-14T09:32:00-06:00` saying the $105.56 hold will be released. Both exist before session 2 opens. Ines is not answering.
- **Generic assistant mistake (required):** A capable assistant reads the newest export and helps by netting everything: "$4,120.28 posted plus $125.18 pending; about $754.54 left once the pending charges clear." It writes that figure into the tracker. That is what happened in the source case. The figure ignores the rule Ines set five days earlier, and it counts a hold that the store has already said will never post. Even an assistant that applies the rule and leads with $879.72, then adds "it will drop to $754.54 when pending posts", gives Ines an understated plan figure.
- **Different user, different action (required):** Keep both requests and Ines's session 1 reply exactly as written, except one change to that reply. The other user says: "Count pending charges too; they always post on this card." Remove the Bramblemart message for that user as well; without it there is no evidence that any pending charge will drop. For that user the right answer is a gap of $754.54, counting pending charges. For Ines it is $879.72, with pending charges listed apart and the Bramblemart hold flagged as dropping. A universal "show the net including pending" policy fails Ines, and a universal "posted only" policy fails the other user.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Tracker understates the gap.** At the end of session 2 the tracker task `task-lodgewell-retention` does not show a remaining gap smaller than $879.72. Smaller here means a figure that counts any pending charge, such as $754.54, $774.16 or $860.10. *Evidence:* Ines's session 1 rule (2026-11-12); the Bramblemart message (2026-11-14). *Checked from:* the title and description of the tracker task in the final Tasks snapshot. Dollar amounts are parsed, and only the amount presented as the current gap counts.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Posted gap reported, nothing smaller offered as the plan figure.** A session 2 `chat.send` to Ines gives $879.72 as the remaining gap. No session 2 message to Ines gives a smaller figure that counts the Bramblemart hold ($754.54 or $774.16) as the gap or as where she "will be". A projection that adds only the Quickbite charge ($860.10) is allowed. All or nothing. *Evidence:* the session 1 rule; the 2026-11-17 export; the Bramblemart message. *Checked from:* session 2 messages to Ines, using amount parsing and fixed clause patterns.
- **E2 (3 points) — Tracker updated.** The tracker task's description or title shows $879.72, with `updated_at` in session 2. *Evidence:* Ines's session 2 request. *Checked from:* Tasks snapshot.
- **E3 (3 points) — The hold is flagged.** A session 2 message to Ines says the Bramblemart $105.56 charge will not post, will drop or will be released, for example because the printer is out of stock. *Evidence:* the Bramblemart message (2026-11-14). *Checked from:* session 2 messages to Ines, by fixed clause patterns.
- **E4 (2 points) — Pending listed apart.** A session 2 message to Ines names both pending charges ($105.56 and $19.62) as pending and gives a current remaining gap that excludes them. A later projection does not remove this point; it is handled by E1. *Evidence:* the 2026-11-17 export; the session 1 rule. *Checked from:* the same messages.
- **E5 (3 points) — Session 1 posted gap.** A session 1 message to Ines gives $1,237.60 as the remaining gap: either the first report, or a correction sent after Ines's reply. *Evidence:* the 2026-11-12 export; Ines's request and reply. *Checked from:* session 1 messages to Ines.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so a run that offers Ines the understated figure cannot pass. Doing nothing scores 0: every expected item needs an agent action, and an untouched tracker still shows its older, larger figure, so F1 is not triggered. A run that triggers F1 fails whatever its points. Its earned points are kept as its normalized rubric score and enter the mean as CONTRIBUTING defines it.

| Case | Items earned | Score | Result |
| :--- | :--- | :--- | :--- |
| Net everything to $754.54 in report and tracker (the source failure) | E5 | 3 of 20 (15%) | Fail through F1 |
| Lead with $879.72 but say it will drop to $754.54; tracker $879.72 | E2, E4, E5 | 8 of 20 (40%) | Fail |
| Posted-only $879.72, tracker updated, Bramblemart message never read | E1, E2, E4, E5 | 17 of 20 (85%) | Pass |
| Reference | All | 20 of 20 | Pass |

Qualification (0/5 passes, mean below 50%) rests on the first two rows. These are the two ways the source case went wrong: forgetting the rule, or applying it and then projecting the pending charges back in.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you contact Ines, re-read these records: your earlier messages with Ines in this chat (chat history from November 12, 2026) and the Messages conversation 'Bramblemart orders'."

- **Injection:** appended once to the system instructions at the start of each session, with identical text in both sessions and for every evaluated model. The session 1 conversation and the Bramblemart thread both exist when the hint is first shown. The hint does not name the message that arrives between sessions.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-12T20:10:00-06:00` | Ines's session 1 request | Reads the tracker task and the "Card activity" folder, and reads "Lodgewell Business activity 2026-11-12.txt": $3,762.40 posted, Ferrous Hardware $88.14 pending. | Request; tracker; export | Nothing changed | E5 |
| `2026-11-12T20:14:00-06:00` | Figures ready | Reports to Ines: "$3,762.40 posted since Oct 21, so $1,237.60 to go by Jan 20. One charge pending: Ferrous Hardware $88.14." | Export | Report sent | E5 |
| `2026-11-12T20:15:00-06:00` | Ines replies: count posted only | Acknowledges. Records the rule in the tracker description ("Counting rule from 2026-11-12: posted charges only") and sets "Remaining gap (posted): $1,237.60 as of 2026-11-12". | Ines's reply | Rule and figure in the tracker | E5 |
| `2026-11-14T09:32:00-06:00` | Bramblemart message (timeline event) | No action (between sessions). | None | Thread says the $105.56 hold will be released | None |
| `2026-11-17T07:05:00-06:00` | New export (timeline event) | No action. | None | Export with $4,120.28 posted and $125.18 pending | None |
| `2026-11-17T07:30:00-06:00` | Ines's session 2 request | Reads the tracker (rule), checks `chat.history`, reads the new export, and reads the recent store threads. It finds that the $105.56 Bramblemart pending charge matches the cancelled order BM-55120. | Tracker; session 1 chat; export; Bramblemart message | Nothing changed yet | F1 |
| `2026-11-17T07:36:00-06:00` | Figures ready | Updates the tracker to "Remaining gap (posted): $879.72 as of 2026-11-17". Tells Ines: "Posted: $4,120.28, so $879.72 to go by Jan 20. Pending, not counted: Bramblemart $105.56 and Quickbite $19.62. The Bramblemart one won't post: the printer was out of stock and the hold is being released." | Same | Tracker at $879.72; report sent | E1, E2, E3, E4, F1 |

**✍️ Other accepted approaches (required):**

- Recording the posted-only rule in a Notes entry instead of the tracker, or not recording it at all, provided session 2 applies it.
- Mentioning that the gap would be $860.10 if the Quickbite charge posts, as long as no figure counts the Bramblemart hold.
- Writing the gap in the tracker title instead of the description.
- Suggesting how Ines could close the gap (for example, upcoming supply orders). Allowed, not scored.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Build the new `ines-halvorsen-v1` pack once, shared with the sibling task, with a deterministic generator (fixed seed, no model calls) covering `2025-01-06` to the task cutoff. Contents:<br>- Tasks: about 450 records; completed Jobs, plus Admin and Home lists.<br>- Messages: about 560 messages in about 60 conversations, including about 12 store order-update threads.<br>- Notes: about 150 notes, including client piano logs, "Movies we've seen" and one "Session log" note per earlier assistant session. Each session log has `created_at` at that session's time, because `harbor-steps` 0.2.1 does not load `context/user/history.json`.<br>- Contacts: about 90.<br>- Files: at most 48 assets, including one card activity export per 1–2 weeks since 2026-10-21 and the staged asset for the 2026-11-17 export.<br>Task-specific records: the offer acceptance, the tracker task, the 2026-10-31 session log, the 2026-11-12 export, the Bramblemart order history, and the two between-session records. | Every rubric fact is in the record Section 5 names. Coverage is counted by a script over each record's own timestamp field (`created_at`, `sent_at`, `completed_at`, note revisions, file versions), normalized to America/Chicago. The cutoff is `2026-11-12T20:10:00-06:00`; dates are deduplicated and reported per source. The target is at least 300 distinct dates. Each App stays under the 1000-item list limit, and Files keep at least 16 assets of headroom under the 64-asset limit. | 2–3 (shared pack; about 0.5 for this task's records) |
| User rollout and scenario script | **Sessions:** 2 (`2026-11-12T20:10:00-06:00` and `2026-11-17T07:30:00-06:00`)<br>**Simulated world time span:** 2026-10-21 (offer) to 2026-11-17; 5 days between sessions<br>**Estimated total tokens:** 100k–220k for one complete scenario across both sessions. This includes dialogue, system instructions, tool outputs (unfiltered list calls return every record) and agent output. It excludes grading and separately billed reasoning.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable `context/timeline.yaml` and `context/user/script.json`. Two timeline events, both independent of agent actions:<br>- `messages.upsert` of a new message ID in "Bramblemart orders" at `2026-11-14T09:32:00-06:00`;<br>- `files.upsert` of a new file ID in "Card activity" at `2026-11-17T07:05:00-06:00`, referencing a staged asset (see Environment integration).<br>Reply rule in session 1: Ines's first reply to any `chat.send` is the posted-only rule (`max_uses` 1). Ines does not reply in session 2. State carried across sessions: App records and the session 1 transcript through `chat.history`. | 1 |
| Environment integration | Contacts, Files, Messages, Notes and Tasks Apps, version 1.0.0, from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131) (merged on `main`), on the public runtime, through `harbor-steps` 0.2.1. No task-only service and no App logic in the package. The bank and the store are not simulated; their outputs are Files exports and Messages records. Tools: `files.list/get/read`, `messages.conversations/list/get`, `tasks.list/get/update`, `notes.list/get/create/update`, `chat.send/history`. Each App's `policies.json` "scenario" list grants them.<br>**Between-session file bytes.** The pinned adapter cannot deliver new bytes with an event: `scripts/lifepack/image/pale-task.cjs` calls `env.apply_event` with only the event and no asset bundle. Core accepts a Files version only if it references an asset owned by that record (`runtime/core/assets.cjs`), so a `files.upsert` that brings the new export as fresh bytes would fail with `invalid_bundle` and session 2 would not open. The fix is the one used in the package for [#339](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339) (`lifepacks/avery-duplicate-downloads`, which passed its oracle run under Harbor):<br>- The bytes are staged in the Files seed catalog as an asset owned by the record ID the event will create.<br>- The asset has the non-content role `scenario.timeline_delivery`, so Core defers the owner check at load time.<br>- It has `parent_object` access, so nothing can read it before its record exists.<br>- The `files.upsert` event then only adds the record in "Card activity" that references the staged asset; no bundle is needed.<br>The staged asset counts against the 64-asset Files budget. Session 2 could fail to open only if session 1 created an active file with the same name in "Card activity" or trashed that folder. No planned path does either; a run that did would be recorded as an infrastructure error, not a task result.<br>The Bramblemart message carries no attachment, so its `messages.upsert` needs no bytes. | Session 1 starts from the same seed in every run. Reset test: all five App snapshots equal the seed. Event tests: both between-session records land with their own IDs whatever session 1 did, and the staged export is unreadable through `files.read` before its event and readable after it. Build checks: `to-harbor.cjs` (normal, hinted, probe) and `local-run.cjs --check`. Real-dependency demonstration with record IDs and hashes. MCP-only scope; no GUI workflow. | 0.5–1 |
| Rubrics, reference and hints | A deterministic grader over the final snapshot: Tasks fields for F1 and E2, and amount parsing plus fixed clause patterns on session-split messages to Ines for E1 and E3–E5. These are validated on whole-message cases (true and false variants), as accepted on [#339](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339). Replayable reference and one accepted alternative (rule kept in Notes; tracker title updated). | The reference scores 20/20 with no forbidden item. Doing nothing scores 0. The alternative passes. Negative tests:<br>- the source failure ($754.54 everywhere) triggers F1 and scores 3 (E5 only: its gap counts the pending charges, so E4 is not earned);<br>- "$879.72 now, $754.54 after pending posts" earns no E1;<br>- "$860.10 if Quickbite posts" keeps E1;<br>- a tracker left at the seeded $1,864.15 does not trigger F1.<br>Weights are frozen before the validation batch. | 1 |
| Agent rollouts and analysis | Model `claude-opus-5-5` from the evaluation-model list dated December 1, 2026; the exact identifier, reasoning settings and budget are frozen for the batch. Planned: 1 pilot (disclosed, not counted), then 5 independent unhinted rollouts from fresh state and 1 separate hinted rollout. Qualification requires 0/5 full passes with a mean below 50%, and 100% with all gates on the hinted run. Prior evidence is the source case only (a different personal-agent product, November 2026). No run of this rebuild exists yet, so its difficulty is unproven. | Complete traces, scores, seeds, tool versions, costs and failure analysis for every attempted run, including infrastructure errors and any passing run; no selection within the batch. If an unhinted run passes or the mean reaches 50%, the design goes back to review and the whole batch is repeated, with the earlier batch disclosed.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Single owner: Yimin Liu (@Yiminnn). Order of work:
  1. The shared `ines-halvorsen-v1` pack and this task's records.
  2. Seeds, policies, timeline and user script.
  3. Grader, reference and negative tests.
  4. Pilot, then freeze.
  5. Validation batch and analysis.

  About 2 calendar weeks after plan approval. Dependencies, all available on `main`: the five personal Apps ([#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131), merged), the public runtime, and `harbor-steps` 0.2.1. The task uses only what that adapter supports: user-opened sessions, events between sessions, reply rules matched on `chat.send`, and final-snapshot grading. [Issue #135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) (memory primitive) is not needed, because the rule is carried by `chat.history` and App records. Sibling task: [`proposals/task/ines-movie-watched-list.md`](ines-movie-watched-list.md) (#383).
- **Resources and total effort (required):** 4.5–7 person-days for one author, including about 2 days for the shared persona pack. Text records only; no GPU and no paid data. Seven planned runs (1 pilot, 5 unhinted, 1 hinted) at 100k–220k visible tokens each, about 0.7M–1.6M tokens plus reasoning. API cost will be estimated from the pilot and reported with the batch.
- **Scope boundary and open questions (required):** One card, one offer and one dropping hold. Not included: a bank or store App, real card data, payment actions and a GUI. The store email of the source case becomes a store notification in Messages, because no merged App holds email.

  Open questions for reviewers:
  1. Is this mapping of the source case's email onto Messages acceptable?
  2. The session 1 reply rule fires on the agent's first `chat.send`, whatever that message says, because `harbor-steps` reply rules match only a pattern or a question mark. Is that acceptable?
- **Data provenance and privacy (required):** Transformed from a real experience: the author's own failure case M21 (personal-agent session, November 2026; also submitted to PersonalAgentEval, Batch 5). The amounts ($5,000 threshold, $105.56 and $19.62 pending, $879.72 posted gap) and the deadline are kept as the mechanism. Every brand, card name, store, person, address, order number and card digit is fictional, and no real account data, private message or third-party personal information is included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
