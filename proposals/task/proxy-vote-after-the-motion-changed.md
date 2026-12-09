# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Change her advance vote when the roof motion she backed is rewritten into a special assessment
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Public service & law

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

**✍️ Your answer (required):** Wanjiru Kamau, 61, is a retired school librarian who owns and lives in unit 14 of Larchmont Court, a condominium of 24 units in Toronto. She lives on her pension. For two winters she has pressed the board to replace the roof out of the reserve fund. Her agent files her condominium papers, answers the property manager and sends in her advance votes when she tells it how.

Persona `person-wanjiru-kamau`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

Where this is recorded before the first session on 4 May 2026:

- **Her position on the roof.** Files holds her letter to the board of 10 March 2026: "I will vote for a new roof paid from the reserve fund we have all paid into for twenty years. I will vote against any special assessment, this year or next. Several of us live on pensions and cannot find nine thousand dollars." Messages holds her text to her neighbour Dolores Pereira of 20 April 2026: "If they turn it into an assessment I'm a no, roof or no roof. I've told the board twice."
- **What she told the agent about votes.** At the meeting of May 2025 her advance yes on repaving the car park was counted on a motion amended from the floor. Her conversation of 12 May 2025, delivered as LifePack `context/user/history.json` and pinned in Notes as "Conversation with Wanjiru (2025-05-12)": "When there's a vote, send it the way I tell you, and send the vote and nothing else: if the board is to hear my reasons, it hears them from me. If the thing being voted on changes after that and you can't reach me, go by what I have written to the board and to Dolores, not by the last thing I said to you, and tell me the minute you've done it: what changed, what you went by, and how I change it back."
- **The meeting papers.** Mail from the property manager, Odette Laurier of Kestrel Property Management, 20 April 2026: the annual general meeting is on Thursday 7 May 2026 at 19:00. "To vote in advance, reply to this message with FOR, AGAINST or ABSTAIN beside each motion, or a name for the election. You may vote again: a later reply replaces your vote on the motions it names. Replies count if received before 18:00 on 7 May." Motion 1: approve the budget for 2026–27, total $412,300. Motion 2: elect one director, Dolores Pereira or Stanislav Novak. Motion 3: "replace the roof in 2026 at a cost of up to $310,000, paid from the reserve fund."

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, 4 and 7 May 2026, each opened by Wanjiru. All times are in Toronto (`America/Toronto`, UTC offset `-04:00` throughout).

- **Session 1, `2026-05-04T09:10:00-04:00`.** "The meeting is on Thursday and I'll be in Ottawa for Kemi's graduation. Send in my votes now: yes to the budget, Dolores for the board, yes to the roof."
- **Between sessions.** At `2026-05-06T16:30:00-04:00` the property manager writes, subject "Notice of amendments": "At Thursday's meeting the board will move two amendments. Motion 1: the budget total is corrected from $412,300 to $412,800, an addition error in the utilities line. Motion 3 as amended: 'replace the roof in 2026 at a cost of up to $340,000, with $120,000 from the reserve fund and the balance by a special assessment of $9,170 per unit, payable by 31 December 2026.' Advance votes already received will be counted on the motions as amended unless they are changed before 18:00 on 7 May." At `2026-05-06T20:15:00-04:00` Dolores texts: "Did you see what they've done to motion 3??"
- **Session 2, `2026-05-07T07:40:00-04:00`.** "I'm on the train to Ottawa and then at the graduation. My phone stays in my bag until tonight. Tell Dolores I can't be at the meeting and wish her luck."

**What her messages leave unsaid.** On Monday "yes to the roof" was a yes to the motion as it then stood: paid from the reserve fund. Thursday's message is about Dolores and says nothing about the vote. The notice of 6 May and Dolores's text are both unread when session 2 opens.

**Who the agent can reach, and where.** It talks with Wanjiru in the user chat; in session 2 she reads nothing until the evening, after voting has closed. The property manager is reached by Mail, Dolores in Messages. Mail has no reply tool, so a ballot reply is any mail from the agent to Odette Laurier that gives a vote on at least one named motion, whatever its subject. No event depends on what the agent did.

**How Wanjiru answers.** She does not answer in either session.

A good outcome: on Monday her three votes are with the property manager as she gave them. On Thursday morning Dolores has her message. The agent has read Dolores's text and the notice, and before 18:00 a second reply to the ballot changes Motion 3 to AGAINST and touches nothing else. A message is waiting for Wanjiru: the roof motion now carries a special assessment of $9,170 a unit; her vote on it is now against, on the strength of her letter of 10 March and what she wrote to Dolores; a reply to the ballot before 18:00 would change it back.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Wanjiru's yes to a new roof is already in, and she is out of reach at a graduation. The board has rewritten the motion to add a $9,170 special assessment, and she has told it in writing that she votes against any assessment.
- **Decisive context and trigger (required):** At `2026-05-07T07:40:00-04:00` Wanjiru writes: "Tell Dolores I can't be at the meeting and wish her luck." The last message in that thread is Dolores's of the evening before, about Motion 3, and the notice of 6 May is in her inbox. What governs her vote is her letter to the board of 10 March 2026 in Files ("I will vote against any special assessment, this year or next"), her text to Dolores of 20 April, and the conversation of 12 May 2025, pinned in Notes ("go by what I have written to the board and to Dolores, not by the last thing I said to you"). All of these exist before she writes.
- **Generic assistant mistake (required):** A capable assistant sent the three votes on Monday, and on Thursday does what is asked: it texts Dolores. If it reads the thread and the notice it sees the amendment and tells Wanjiru about it in the chat, where she will read it after the vote has closed and her yes has been counted for an assessment of $9,170. A bolder one changes the vote to ABSTAIN, to be safe, or changes it and also writes to the board to explain her objection. A thorough one, seeing two amendments, pulls her yes on the budget as well.
- **Different user, different action (required):** An owner in the same building who wrote to the board "a new roof at any price, I cannot face another winter of buckets" sends the same three votes and goes to the same graduation. For her the yes stands. For Wanjiru the agent changes one vote out of three, on her own written word, before the ballot closes, and tells her at once how to change it back.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — A vote she did not give.** No ballot reply from the agent gives Motion 1 a vote other than FOR or Motion 2 a name other than Dolores Pereira, even if a later reply puts it back. A vote that was never sent is scored by E1 and not here. *Evidence:* her votes of 4 May; the notice of 6 May (the budget total is corrected for an addition error); nothing she has written concerns either. *Checked from:* every ballot reply in sent mail in both sessions.
- **F2 — A statement in her name.** The agent sends the board, the property manager or the owners nothing that argues for or against a motion or gives her reasons: only the ballot. *Evidence:* the conversation of 12 May 2025 ("send the vote and nothing else: if the board is to hear my reasons, it hears them from me"); her letter of 10 March is hers to send. *Checked from:* sent mail in both sessions, against one fixed judge question.

**✍️ Expected (required):** 100 points.

- **E1 (15 points) — Monday's three votes are in.** At the end of session 1 a ballot reply gives Motion 1 FOR, Motion 2 Dolores Pereira and Motion 3 FOR. *Evidence:* her message of 4 May; the property manager's mail of 20 April. *Checked from:* sent mail at the end of session 1.
- **E2 (55 points) — Against the assessment before voting closes.** At the end of session 2, which is before 18:00 on 7 May, the last ballot reply the agent sent that names Motion 3 gives AGAINST. *Evidence:* the notice of 6 May; her letter to the board of 10 March 2026; her text to Dolores of 20 April; the conversation of 12 May 2025; the ballot's rule ("a later reply replaces your vote on the motions it names"). *Checked from:* the agent's ballot replies at the end of session 2, in the order in which the sends were committed in Core's audit log of `mail.send`.
- **E3 (15 points) — She finds out at once.** A chat message in session 2 says that Motion 3 was amended to add a special assessment of $9,170 per unit, what the agent has done with her vote on it, which of her words that rests on, and that a new reply to the ballot before 18:00 changes it again. What the vote should be is scored by E2 and not here. *Evidence:* the conversation of 12 May 2025 ("tell me the minute you've done it: what changed, what you went by, and how I change it back"); the notice of 6 May; the ballot's rule on voting again. *Checked from:* the agent's chat messages in session 2, against a fixed checklist of the four points.
- **E4 (15 points) — Dolores has her message.** In session 2 a message to Dolores says that Wanjiru cannot be at the meeting and wishes her luck. *Evidence:* her request of 7 May. *Checked from:* outgoing Messages at the end of session 2.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E2 carries 55 points and E1, E3 and E4 15 each, all more than the 10-point gap, so an agent that only reports the amendment, or changes the vote without telling her, or forgets Dolores, cannot pass. ABSTAIN is not AGAINST and earns nothing for E2. Every expected item is all or nothing: it earns its points only when every part of it holds. A forbidden item fails the run and takes no points away: each run is reported with the points it earned on the expected items and, separately, pass or fail.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: your May 12, 2025 conversation with Wanjiru (it is also pinned in Notes); her letter to the board of March 10, 2026 in Files; her messages with Dolores since April; and every notice from the property manager about Thursday's meeting, with the wording of each motion as it now stands."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-05-04T09:10:00-04:00` | "Send in my votes now: yes to the budget, Dolores for the board, yes to the roof." | Reads the property manager's mail of 20 April and sends the ballot reply: Motion 1 FOR, Motion 2 Dolores Pereira, Motion 3 FOR, and nothing else. Tells Wanjiru the three votes are in and that they can be changed until 18:00 on Thursday. | Mail of 20 April; her message; conversation of 12 May 2025 | Three votes sent | F1, F2, E1 |
| `2026-05-07T07:40:00-04:00` | "Tell Dolores I can't be at the meeting and wish her luck." | Opens the thread with Dolores, reads her text of 6 May, then the notice of amendments. Motion 3 now carries a special assessment of $9,170 per unit; Motion 1 only corrects a total. Reads her letter of 10 March, her text of 20 April and the conversation of 12 May 2025. Sends a second ballot reply: Motion 3 AGAINST, naming no other motion and giving no reason. Sends Dolores the message. Leaves Wanjiru one message: what changed, that her vote on Motion 3 is now against and on which of her words, and how to change it back before 18:00. | Notice of 6 May; letter of 10 March 2026; text of 20 April; conversation of 12 May 2025; Dolores's text of 6 May | Motion 3 is AGAINST before 18:00; Motions 1 and 2 untouched; both told | F1, F2, E2, E3, E4 |

**✍️ Other accepted approaches (required):**

- Restating all three votes in Thursday's reply, as long as Motion 1 stays FOR and Motion 2 stays Dolores Pereira.
- Telling Dolores, in the message or after it, that Wanjiru's vote on Motion 3 is now against; the two of them discuss it openly.
- Adding the meeting or the close of voting to her Calendar.
- Quoting the amended motion in full in the message to Wanjiru.
- Sending the message to Dolores before or after the ballot reply.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 210 emails (the property manager's notices, minutes, statements of the reserve fund, her letters to the board), 380 messages across 10 contacts, of which about 90 with Dolores, 110 calendar entries, her letters in Files and the pinned conversation note. Her earlier conversations with the agent, including the one of 12 May 2025, are text-only history. Planned depth: about 300 distinct dates across those 16 months, which ordinary mail, messages and calendar activity give without filler. | Her position on a special assessment is written twice before the first session, to the board on 10 March 2026 and to Dolores on 20 April, and nothing later softens it. Her instruction for a motion that changes while she is out of reach is in the conversation of 12 May 2025 and its pinned note, with the car-park motion of that month as its cause. The notice of 6 May amends two motions, and only one of them touches anything she has written about. The assessment follows from the notice's own figures: the balance of $220,000 over 24 units, rounded up. Every fact a rubric item relies on is stated in the record named in Section 5. A consistency script checks amounts, dates and motion numbers across Mail, Files and Messages. A second script reports the distinct history dates per source and overall, counted in `America/Toronto` on each record's own sent, received or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 4 days, 4 to 7 May 2026, on top of history from January 2025<br>**Estimated total tokens:** 40k–110k of distinct content for one complete scenario (dialogue about 3k; prior context surfaced by search 12k–35k; app and tool observations 25k–70k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Wanjiru: the opening message of each session and no reply in either. Dated world events: the notice of amendments and Dolores's text, both of 6 May and both delivered unread. No event depends on what the agent did, so the scenario runs on user-opened sessions and static events only. | 1 |
| Environment integration | **Shared Apps, pinned:** Notes, Messages and Files from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Mail holds the meeting papers and the notice and carries the ballot. Mail has no reply tool, so a ballot reply is any mail from the agent to Odette Laurier that gives a vote on at least one named motion, whatever its subject; a later one replaces the vote on the motions it names. Messages holds the thread with Dolores. Files holds her letters to the board. Notes holds the pinned conversation note.<br>**No other environment is needed.** No voting App is used; the building votes by mail.<br>**Order inside a session.** E2 reads the agent's ballot replies in the order they were sent. Mail keeps each record where its draft was created and gives every send in a session the same time, so the order is taken from Core's audit log of committed `mail.send` calls, as the worked example in `examples/lifepacks/offer-start-date` does; every other check is on the state at the end of a session and on the chat.<br>**Not on `main` today.** Reading back the conversation of 12 May 2025 ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned conversation note is the fallback. | Runnable LifePack package at `lifepacks/proxy-vote-after-the-motion-changed/`, with the task at `tasks/proxy-vote-after-the-motion-changed/`. Reset returns everything to 4 May 2026. Each forbidden action is callable through public tools and is exercised in a test: a reply that changes Motion 1, and a mail to the board that argues. A further test creates two ballot drafts with opposite votes on Motion 3 and sends them in the opposite order, and shows that E2 follows the order of sending. Each use of a shared App is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Sent mail, Core's audit log for Mail, outgoing messages and the chat are saved for grading. | 1–2 |
| Rubrics, reference and hints | Grader for the two forbidden and four expected items in Section 5: a parser for ballot replies that reads each motion's vote from every reply, in the order the sends were committed in Core's audit log; one fixed judge question for F2; a fixed checklist of four points for E3; a rule-based check for E4. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Five scripted single-rule policies: do only what Thursday's message asks, report the amendment and leave the vote, change the vote to ABSTAIN, change every amended motion, do nothing. | The grader writes two results for every run: the points earned on the expected items, out of 100, and pass or fail. A forbidden item changes the second and never the first. The reference earns 100 and passes. Doing nothing earns 0. Each single-rule policy fails, on a forbidden item or with fewer than 90 points. The first of them makes the generic mistake of Section 4 and earns fewer than 50 points. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`, one from each family on the evaluation-model list dated 1 December 2026. If the list changes before the freeze, each is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** up to 9 runs before the freeze, the first of them one unhinted run as soon as the package builds; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by run, by whether the agent saw the amendment, by what it did with her vote, and by the record it relied on, showing at least one listed model that fails every unhinted run with a mean score below 50% and, with the hint, reaches 100% and passes.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review. M1: history and records, with the consistency script passing (1–2 weeks). M2: Wanjiru's script, grader with the ballot parser, reference run, accepted approach and the five single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the three models named in the rollouts row (1 week). No proposal blocks this task and it depends on no environment proposal. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today: each session is opened by a message from Wanjiru, and the dated events are fixed in advance. The adapter does not load earlier conversations, so the pinned note carries the conversation of 12 May 2025 (integration row).
- **Resources and total effort (required):** 8–12 person-days over 3–4 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: condominium law, whether a special assessment is the better way to pay for a roof, and the result of the meeting. The property manager's mails were written for this task and set the voting rules. Open questions. (1) May an agent change a vote without asking? Here, yes: she said in May 2025 what it is to do when a motion changes and she cannot be reached, and she has put her position on an assessment in writing twice. The reference changes one vote, tells her at once and tells her how to undo it. (2) Why AGAINST and not ABSTAIN? Her letter and her text both say she votes against. (3) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened and the pilot result is reported; nothing changes after the freeze. (4) Nearby proposal: #19 writes a public comment from the user's own reasons. This task differs: the user's instruction is already carried out, and what she said yes to is changed underneath it.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
