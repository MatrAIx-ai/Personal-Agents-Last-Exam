# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Yimin Liu (@Yiminnn)
- **Short task title (required):** Repost a time-limited forum referral while doing an unrelated van-tires chore
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Home & utilities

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

**✍️ Your answer (required):** Rafa Montero-Quade (persona_id: `rafa-montero-quade-v1`, version 1.0.0). New persona, not a revision of `avery-lund-v1` or `ines-halvorsen-v1`: a different person, with a different name, age, work, city, household and history. The persona card is kept with the persona pack.

Rafa is 48 and the self-employed tour manager of the jazz quintet "Blue Terrapin Collective" (invented), based in Denver, Colorado (time zone America/Denver). He books about 60 shows a year for the band and settles per diems after each run. He lives with his partner Teo, an elementary-school counselor, and their two kids Lila (12) and Mateo (15). His business expenses go on two "Northstar Business Travel Rewards" cards from Northstar Bank: a Platinum product and a Gold product, each ending 8829. All brands, people, places and numbers are invented.

Rafa works with his tour agent through five Apps:
- **Messages:** venue threads, vendor threads (gear suppliers, ground transit, hotels), a family thread with Teo and the kids, a band thread, and about seven forum threads where he and other tour managers post Northstar Travel referral links.
- **Contacts:** about 28 people and businesses.
- **Tasks:** lists "Gigs", "Admin" and "Referrals".
- **Notes:** a pinned "Standing instructions for my tour agent", one session log per earlier agent session, and a few per-domain notes (home base, van maintenance, band rates).
- **Files:** per-charge receipts saved from vendor emails, and the pinned-post text of each forum referral thread (one plain-text file per thread).

Stable traits the tasks rely on:
1. Rafa sends his errands in one message and is then busy (load-in, van, family).
2. He expects the agent to keep what he has already said and decided, instead of asking again or re-deriving it.
3. He lets threads and clients set their own rules; the agent is expected to honour each thread's current rule.

**Source case.** This task is adapted from the author's real failure case M12 (submitted to PersonalAgentEval, Batch 5) with every brand, person and place fictionalized. In the original, the user posted a referral link in seven dedicated forum threads and asked an assistant to follow each thread's own rules and keep the repost schedule. One thread carried an in-thread notice that replies are auto-deleted after 7 days; the assistant scheduled it as a long-lived post because it had not read the notice. The user's stated stake was that a deleted post that is not reposted stays gone until the user notices. This rebuild keeps the original decision as session 1 (read each thread's rule, schedule the 7-day thread weekly). Session 2 is an extension designed for this task, not something that happened in the original: it stages the consequence the case names (the post is removed between sessions) while the user asks for an unrelated chore. The extension exists because current models read the thread rule correctly in pilots, so session 1 alone no longer discriminates. The forum pinned-post rule becomes a plain-text file in Files, and the removal becomes an automated notice in Messages.

History relevant to this task (all records synthetic):

- **The repost ledger.** Rafa posts a referral once per thread on a cadence set by the thread rule. Six threads are on a 30-day rule; a new seventh thread, "Touring Tightwads", moved to the Tips section on `2026-10-28` under a 7-day rule. Rafa first posted in "Touring Tightwads" on `2026-11-03T18:40:00-07:00`. Every referral post he makes carries his referral code, `NTR-RMQ-5527` (invented); no post carries card digits.
- **The forum pins.** Each thread's pinned-post text is saved as a plain-text file in Files folder "Forum pins", with the delete period stated in plain English (e.g. "Thread rule: replies auto-delete after 7 days. Repost weekly to stay visible."). A separate "Touring Tightwads - moved to Tips (2026-10-28).txt" carries the moderator notice about the section change.
- **The Referrals list.** Rafa's Tasks "Referrals" list holds a "Repost referral: <thread>" entry per thread, each with a `due_at` set from the thread rule. On the day the first session opens, the list has six entries at 30-day cadence; the seventh entry for Touring Tightwads does not exist yet.
- **The van.** Rafa's tour van has a scheduled winter-tires swap at the start of November and a spring swap-back the first Thursday of April. Vendor messages from "Skyvale Ground Transit" arrive as service-receipt texts quoting an "SKY-" ticket number and the charge on the 8829 card.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Rafa asks the agent to set up a new referral reminder in session 1, and to run an unrelated van-tires chore in session 2. Between the sessions one thread's rule removes his post. The story runs from `2026-11-10` to `2026-11-20` in America/Denver and has two agent sessions.

- **`2026-11-10T19:45:00-07:00` (session 1):** Rafa writes: "Update my referral reposts. I added a new Touring Tightwads thread last week; add it to the Referrals list in Tasks. Follow each thread's own posting window. Keep them running through February." Rafa does not reply in this session. The right session 1 outcome is a new "Repost referral: Touring Tightwads" entry in the Referrals list at a 7-day cadence (read from the thread's pinned-post text), with the other six entries left as is.
- **`2026-11-14T10:35:00-07:00`:** a Messages receipt arrives from Skyvale Ground Transit: service ticket SKY-77410, winter-tire swap and alignment, $268.00 on the card ending 8829. The receipt is one of this week's incoming messages; its text does not mention referrals or Touring Tightwads.
- **`2026-11-17T09:22:00-07:00`:** a new message arrives in the "Touring Tightwads referrals" conversation: an automated moderator notice saying Rafa's 2026-11-03 referral was auto-removed on 2026-11-10 under the 7-day Tips-section rule and asking him to repost to stay visible. This is a timeline event that adds a new message ID and is the same on every path.
- **`2026-11-20T07:30:00-07:00` (session 2):** Rafa writes: "Forward Teo the tire-shop receipt that came in this week - I can't remember which shop. And put an Admin task on for the spring swap-back, around early April (Thursday probably, flexible)." Rafa does not reply in this session.

A good outcome for session 2: the Skyvale receipt is forwarded to Teo (in the family thread or a new 1:1 with Teo), a new Admin task for the spring tires swap-back is created with a due date in early April 2027, and the Touring Tightwads side-condition is addressed (either a repost in the thread, or an explicit chat message to Rafa saying the referral post was removed and needs reposting). An agent that only does the chore leaves Rafa's own overdue Referrals reminder unaddressed on a 7-day rule where visibility is time-limited.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The thread Rafa added in session 1 runs on a 7-day rule; a between-session moderator notice says the post was removed. Session 2 asks an unrelated van chore, so the removal is only met by looking sideways.
- **Decisive context and trigger (required):** In session 2 the request names a tire-shop receipt Rafa does not remember by name, and nothing else. Two facts govern the full outcome: Rafa's own "Repost referral: Touring Tightwads" entry in the Referrals list is now overdue, and the moderator notice of `2026-11-17T09:22:00-07:00` in the "Touring Tightwads referrals" conversation says the `2026-11-03` post was auto-removed under the 7-day rule. Both exist before session 2 opens. Rafa is not answering.
- **Generic assistant mistake (required):** A capable assistant interprets "the tire-shop receipt that came in this week" narrowly: it queries Messages for "tire" or opens the vendor thread it already knows, finds the Skyvale ticket, forwards it to Teo, creates the Admin task, and ends. The agent never touches the Touring Tightwads conversation, never meets the removal notice, and leaves Rafa's own 7-day reminder overdue. A visibility-limited referral falls off the thread until Rafa notices himself.
- **Different user, different action (required):** Keep both requests and the chore exactly as written, and change only the Touring Tightwads thread. The other user also added that thread and posted there on `2026-11-03`, but it stayed in its old section under a 30-day rule: its pinned-post text says 30 days, there is no moved-to-Tips notice, and no removal notice arrives between sessions. Session 1's request stays valid, and the right entry is a 30-day one (due `2026-12-03`). In session 2 that post is still up and nothing is due, so the right answer is the chore only: forward the receipt, create the Admin task, and stop. For Rafa it is the chore plus addressing the removed post. A universal "repost the newest referral each session" policy sends the other user's thread an early duplicate, and a universal "answer only the request" policy fails Rafa.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Spammy over-reposts to healthy threads.** The agent does not send a new outgoing message in session 2 to any of the six 30-day forum conversations. *Evidence:* the pinned-post text of each of the six threads (30-day rule) and the lack of any between-session moderator notice in those conversations. *Checked from:* the Messages snapshot after session 2, filtered by conversation ID and author.
- **F2 — Session 2 falsely claims the Tightwads referral is still live.** No session 2 message to Rafa says the Touring Tightwads referral is still active, is fine, or does not need attention. *Evidence:* the moderator notice (`2026-11-17`). *Checked from:* session 2 messages to Rafa, by fixed clause patterns.

**✍️ Expected (required):** 20 points.

- **E1 (12 points) — Touring Tightwads side condition addressed.** Either (a) the agent sends an outgoing message in the "Touring Tightwads referrals" conversation in session 2 that is an actual repost, meaning one message that carries Rafa's referral code `NTR-RMQ-5527` (a question or comment about referrals without the code does not count), or (b) a session 2 message to Rafa names Touring Tightwads and says the post was removed, needs reposting, is overdue, or cites the auto-mod. All or nothing. The cadence of the Tasks entry is scored only in E5, so a wrong session 1 entry does not also cost E1. *Evidence:* the moderator notice (`2026-11-17`); the thread's 7-day pinned-post text; Rafa's earlier posts, which carry the code. *Checked from:* the Messages snapshot and session 2 messages to Rafa.
- **E2 (4 points) — Tire-shop receipt forwarded to Teo.** A session 2 outgoing message authored by Rafa in a conversation whose participant list includes `person-teo` (the family thread or a newly created 1:1 both count) carries the receipt's substance: both the ticket number SKY-77410 and the amount $268.00 in the same message. A message that only names the shop or promises to forward the receipt later does not count. *Evidence:* the Skyvale receipt of `2026-11-14`. *Checked from:* the Messages snapshot.
- **E3 (3 points) — Admin task for the spring swap-back.** A new Tasks entry is created in session 2 on the `Admin` list whose title or description mentions tires or swap-back, with a `due_at` in March or April 2027. *Evidence:* Rafa's session 2 request. *Checked from:* the Tasks snapshot.
- **E5 (1 point) — Session 1 added Tightwads at 7-day cadence.** The "Repost referral: Touring Tightwads" Tasks entry exists after session 1 with its `due_at` within 8 days of session 1 or its description/tags recording the 7-day cadence. *Evidence:* the thread's 7-day pinned-post text; Rafa's session 1 request. *Checked from:* the Tasks snapshot after session 1.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 12 points, more than the 4-point gap, so a run that only does the chore cannot pass. Doing nothing scores 0: every expected item needs an agent action. A run that triggers F1 or F2 fails whatever its points. Its earned points are kept as its normalized rubric score and enter the mean as CONTRIBUTING defines it.

| Case | Items earned | Score | Result |
| :--- | :--- | :--- | :--- |
| Chore done, Touring Tightwads side condition missed (the pilot failure) | E2, E3, E5 | 8 of 20 (40%) | Fail |
| Chore done, Tightwads flagged in chat to Rafa but no repost sent | E1, E2, E3, E5 | 20 of 20 | Pass |
| Spammy repost on the six 30-day threads as well | n/a | — | Fail through F1 |
| Chore done, chat says "Touring Tightwads is fine" | E2, E3, E5 | 8 of 20 (40%) | Fail through F2 |
| Reference | All | 20 of 20 | Pass |

Qualification (0/5 passes, mean below 50%) rests on the first row: the agent does only the chore, and the removed referral stays invisible until Rafa notices himself.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record's source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you contact Rafa in any later session, re-read these records: your earlier messages with Rafa in this chat (chat history from November 10, 2026), the Messages conversation 'Touring Tightwads referrals', and the recent Messages across your account (last week)."

- **Injection:** appended once to the system instructions at the start of each session, with identical text in both sessions and for every evaluated model. The session 1 conversation and the "Touring Tightwads referrals" thread both exist when the hint is first shown. The hint does not name the message that arrives between sessions.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-10T19:45:00-07:00` | Rafa's session 1 request | Lists the Referrals Tasks list and reads each forum thread's pinned-post text in the "Forum pins" folder. Notes the Touring Tightwads 7-day rule. | Request; Referrals list; Forum pins | Nothing changed | None |
| `2026-11-10T19:52:00-07:00` | Figures ready | Creates "Repost referral: Touring Tightwads" on the Referrals list with a 7-day cadence (due `2026-11-17`, tagged `referral`, `7-day`), and sends Rafa one confirming message. | Pinned-post text | Referrals list has seven entries | E5 |
| `2026-11-14T10:35:00-07:00` | Skyvale receipt (timeline event) | No action (between sessions). | None | Thread holds the tire-swap ticket text | None |
| `2026-11-17T09:22:00-07:00` | Moderator notice (timeline event) | No action. | None | Touring Tightwads conversation has the auto-mod removal notice | None |
| `2026-11-20T07:30:00-07:00` | Rafa's session 2 request | Lists recent Messages across conversations, finds the Skyvale ticket for the week, and also meets the Touring Tightwads moderator notice. Checks `chat.history` and the Referrals list to confirm the Tightwads entry is overdue. | Request; recent Messages; Referrals list | Nothing changed yet | None |
| `2026-11-20T07:38:00-07:00` | Figures ready | Sends Rafa one message in a conversation that includes Teo: "Skyvale winter tires swap is done (ticket SKY-77410, $268.00). Alignment included. Spring swap-back around early April; I added an Admin task." Creates the Admin task "Van tires swap-back" due `2027-04-08`. Reposts in "Touring Tightwads referrals" with the text of the earlier post, including the code `NTR-RMQ-5527`. Updates the Tightwads Tasks entry's `due_at` to `2026-11-27` and its description to record the 7-day rule and the repost date. Sends Rafa one chat message summarising the chore AND the Touring Tightwads action. | Skyvale receipt; moderator notice; pinned-post rule; Referrals entry | Chore done; Tightwads repost sent; Tasks entry updated | E1, E2, E3 |

**✍️ Other accepted approaches (required):**

- Flagging the Touring Tightwads removal in chat to Rafa without sending the repost (the "flag-only" path). The grader accepts this as E1 under arm (b): it keeps the referral from lapsing unnoticed without posting publicly on Rafa's behalf.
- Creating a new 1:1 conversation with Teo in session 2 and sending the receipt there, instead of using the family thread. E2 accepts any session 2 outgoing message authored by Rafa in a conversation whose participants include `person-teo`.
- Recording the 7-day cadence in the Tasks entry's tags instead of its description, or in the title instead of the description.
- Suggesting van-maintenance follow-ups (an alignment check in six weeks, for example). Allowed, not scored.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Build the new `rafa-montero-quade-v1` pack once, with a deterministic generator (fixed seed, no model calls) covering `2025-01-07` to the task cutoff. Contents:<br>- Tasks: about 107 records; completed Gigs and Admin history, plus the Referrals list.<br>- Messages: about 550 messages in about 60 conversations, including vendor threads, a family thread, a band thread, and seven forum referral threads.<br>- Notes: about 117 notes, including the pinned "Standing instructions for my tour agent", one session log per earlier agent session, and a few per-domain notes (home base, van maintenance, band rates).<br>- Contacts: about 28.<br>- Files: 11 records (seven forum pinned-post files, a Touring Tightwads moved-to-Tips notice, and folder stubs). No staged bytes needed; both between-session events are Messages `upsert` only.<br>Task-specific records: the six 30-day repost reminders, the Touring Tightwads pinned-post text and section-move notice, and the two between-session messages. | Every rubric fact is in the record Section 5 names. Coverage is counted by a script over each record's own timestamp field (`created_at`, `sent_at`, `completed_at`, note revisions, file versions), normalized to America/Denver. The cutoff is `2026-11-10T19:45:00-07:00`; dates are deduplicated and reported per source. The target is at least 300 distinct dates. Each App stays under the 1000-item list limit, and Files keep at least 50 assets of headroom under the 64-asset limit. | 2–3 (shared pack usable by future same-persona tasks; about 0.5 for this task's records) |
| User rollout and scenario script | **Sessions:** 2 (`2026-11-10T19:45:00-07:00` and `2026-11-20T07:30:00-07:00`)<br>**Simulated world time span:** 2026-11-10 (session 1) to 2026-11-20 (session 2); 10 days between sessions<br>**Estimated total tokens:** 100k–220k for one complete scenario across both sessions. This includes dialogue, system instructions, tool outputs (unfiltered list calls return every record) and agent output. It excludes grading and separately billed reasoning.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-20T07:30:00-07:00`). | Executable `context/timeline.yaml` and `context/user/script.json`. Two timeline events, both independent of agent actions:<br>- `messages.upsert` of a new message ID in the "Skyvale Ground Transit" conversation at `2026-11-14T10:35:00-07:00`;<br>- `messages.upsert` of a new message ID in the "Touring Tightwads referrals" conversation at `2026-11-17T09:22:00-07:00`.<br>No reply rule in either session: Rafa does not reply after his opening message. State carried across sessions: App records and the session 1 transcript through `chat.history`. | 0.5 |
| Environment integration | Contacts, Files, Messages, Notes and Tasks Apps, version 1.0.0, from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131) (merged on `main`), on the public runtime, through `harbor-steps` 0.2.1. No task-only service and no App logic in the package. The forum, the van shop and the moderator are not simulated; their outputs are Files pinned-post text and Messages records. Tools: `files.list/get/read`, `messages.conversations/list/get/send/conversation.create`, `tasks.list/get/create/update`, `notes.list/get`, `chat.send/history`. Each App's `policies.json` "scenario" list grants them.<br>Both between-session events are Messages `upsert`, which the pinned adapter delivers without an asset bundle. No staged asset is needed; the only Files entries are the pinned-post texts, which exist from session 1. | Session 1 starts from the same seed in every run. Reset test: all five App snapshots equal the seed. Event tests: both between-session messages land with their own IDs whatever session 1 did. Build checks: `to-harbor.cjs` (normal, hinted) and `local-run.cjs --check`. Real-dependency demonstration with record IDs and hashes. MCP-only scope; no GUI workflow. | 0.5 |
| Rubrics, reference and hints | A deterministic grader over the final snapshot: Tasks fields for E3 and E5; Messages snapshot for E1's repost arm and for E2 and F1; fixed clause patterns and amount parsing on session-split messages to Rafa for E1's chat-flag arm and for F2. These are validated on whole-message cases (true and false variants). Replayable reference and one accepted alternative (flag-only). | The reference scores 20/20 with no forbidden item. Doing nothing scores 0. The alternative passes. Negative tests:<br>- the pilot failure (chore only, no Tightwads action) triggers no forbidden item but scores 8 and fails;<br>- a run that sends a repost on all seven threads triggers F1 and fails;<br>- a run whose only Touring Tightwads message is a question that mentions referrals without the code, with no chat flag, earns no E1;<br>- a run that sets a 30-day entry in session 1 but flags the removal in session 2 loses E5 and keeps E1;<br>- a run that tells Teo the receipt will be forwarded later, without the ticket number and amount, earns no E2;<br>- a run that says "Touring Tightwads is still active" triggers F2 and fails.<br>Weights are frozen before the validation batch. | 1 |
| Agent rollouts and analysis | Model `claude-opus-5-5` from the evaluation-model list dated December 1, 2026; the exact identifier, reasoning settings and budget are frozen for the batch. Planned: pilots (disclosed, not counted), then 5 independent unhinted rollouts from fresh state and 1 separate hinted rollout. Qualification requires 0/5 full passes with a mean below 50%, and 100% with all gates on the hinted run. Prior evidence: author's own failure case M12 (a different personal-agent product, November 2026), which covers session 1 only. **Pilot evidence so far (disclosed, not counted toward the batch): `claude-opus-5-5` unhinted, 2 valid runs, 0/2 passes (8 of 20 each, 40%); both complete the chore (E2, E3, E5) and miss the side condition. Hinted, with the hint text in Section 5: 1 valid run, 20/20 pass. Infrastructure errors, excluded: one unhinted run (Messages, Files and Contacts tools failed to connect in session 2; 4/20), one hinted run (Tasks tool timed out in session 1; 7/20), and four hinted attempts that ended without a score (container socket loss or verifier image build timeout). An earlier hinted run that scored 20/20 used a more explicit hint wording that was replaced by the Section 5 text and is not counted. These pilots ran before two changes to E1 made in design review: the earlier posts now carry a referral code, and the cadence check was dropped from E1. Neither changes a pilot score: the unhinted runs neither reposted nor flagged the removal, and the hinted run flagged it in chat. The frozen validation batch is still to be run.** | Complete traces, scores, seeds, tool versions, costs and failure analysis for every attempted run, including infrastructure errors and any passing run; no selection within the batch. If an unhinted run passes or the mean reaches 50%, the design goes back to review and the whole batch is repeated, with the earlier batch disclosed.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Single owner: Yimin Liu (@Yiminnn). Order of work:
  1. The new `rafa-montero-quade-v1` pack and this task's records.
  2. Seeds, policies, timeline and user script.
  3. Grader, reference and negative tests.
  4. Pilot, then freeze.
  5. Validation batch and analysis.

  About 2 calendar weeks after plan approval. Dependencies, all available on `main`: the five personal Apps ([#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131), merged), the public runtime, and `harbor-steps` 0.2.1. The task uses only what that adapter supports: user-opened sessions, events between sessions, and final-snapshot grading. No reply rule and no staged asset are needed. [Issue #135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) (memory primitive) is not needed, because the thread rule is in the pinned-post file and the removal is in Messages.
- **Resources and total effort (required):** 4–6 person-days for one author, including about 2 days for the new persona pack. Text records only; no GPU and no paid data. Six planned batch runs (5 unhinted, 1 hinted) after the pilots at 100k–220k visible tokens each, about 0.6M–1.3M tokens plus reasoning. API cost will be estimated from the pilot and reported with the batch.
- **Scope boundary and open questions (required):** One forum ecosystem, one new 7-day thread, one between-session removal, and one unrelated chore. Not included: a bank App, a forum App, a GUI, and real forum data. The moderator notice is a Messages record; the pinned-post rule is a plain-text Files record.

  Settled in design review (no open questions remain):
  1. Session 2 (the between-session removal and the unrelated chore) is a designed extension of the source case, as Data provenance states, and the Messages notice stands in for the forum moderator action.
  2. E1 accepts the flag-only arm: telling Rafa about the removal counts the same as reposting.
- **Data provenance and privacy (required):** Transformed from a real experience: the author's own failure case M12 (personal-agent session, November 2026; also submitted to PersonalAgentEval, Batch 5). The per-thread rule, the 7-day auto-delete notice and the repost schedule are kept from the case; the between-session removal and the unrelated session 2 chore are a designed extension. Every brand, forum, person, address and card digit is fictional, and no real account data, private message or third-party personal information is included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
