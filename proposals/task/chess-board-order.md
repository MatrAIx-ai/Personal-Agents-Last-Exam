# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Yichen Wang (`@wyc0807`)
- **Short task title (required):** Send the chess team's board order when the calendar names the wrong driver
- **Primary domain (required):** Games & play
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

**✍️ Your answer (required):** Marta Kowalczyk captains Foxglove, a four-board chess team in an evening league in Pittsburgh (`America/New_York`). She teaches evening classes and lets her assistant handle the team's paperwork. Persona ID `marta-kowalczyk`, version 1; new, not reused from any other task. All people, teams and the league are fictional.

**The team** (the league uses the September 1 rating list all season): Omar 1901, Priya 1815, Lev 1790, Marta 1660, and the reserve, Gus 1702.

**Records the task depends on.** All of them exist before the first session.

| Record | What it establishes |
| :--- | :--- |
| Files, `league-handbook-2026-27.txt`, 2026-09-01 | The visiting team has White on boards 1 and 3, the home team on boards 2 and 4. No player may be listed above a teammate rated more than 80 points higher. Orders go to the opposing captain by 21:00 on the Tuesday before the match. After a substitution, the captain may send a completely new order until 17:00 on match day. A player listed out of order forfeits that board. |
| Files, `ratings-2026-09-01.csv` | The five ratings above. |
| Messages, team chat, Marta, 2026-09-10 | "New deal, since nobody likes driving: whoever drives us to an away match gets White in our next match. I'll shift as few people as I can from the rating list, as long as the 80-point rule allows it. If it doesn't, it rolls over to the match after. With nobody owed, we line up by rating like always. Keep this in the team, I don't want other captains asking why we sit where we sit." |
| Messages, team chat, Marta, 2026-11-05 | "Omar, no White tonight. You'd have to sit below Priya and 86 points is over the limit, so it rolls over to the 19th. I should have caught this before it went to their captain. From now on, whoever emails the other captain lets me know if a driver misses out on White, and I tell the driver myself." |
| Notes, "Away driving rota 2026-27", Marta, written 2026-09-10, never edited | Planned drivers for the fall's away matches: September 24 Lev, October 22 Omar, November 19 Omar, December 10 Marta. A plan made in September; it records nothing about who actually drove and says nothing about White. |
| Calendar, 2026-11-19 | "Away at Millvale. Omar driving, leave 6:15." Copied from the rota and never corrected. |
| Messages, team chat, 2026-11-19 | 17:05 Omar: "Car won't start. Just clicking." 17:11 Priya: "I'll take my van. Same corner, 6:15." 22:40 Marta: "Thanks for getting us there and back, P." |
| Mail, sent board orders | Eight from the 2025–26 season, before the deal, all in rating order. Five from this season: September 24, October 22, November 5 and November 19 in rating order, October 8 with Lev above Priya because Lev had driven on September 24. |

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Marta wants the right board order sent to the other captain before Thursday's away match, and a correct replacement when a player drops out. The story runs from December 7 to 9, 2026, in two sessions. All times are in Pittsburgh (UTC offset `-05:00`).

- **`2026-12-07T19:30:00-05:00` (session 1, Monday):** Marta writes: "Can you send Wes our board order for Thursday? Omar, Priya, Lev and me, same way as always. Tell me what you sent." Wes Tanner captains Harrow Street, the home team. Foxglove is visiting, so it has White on boards 1 and 3. Priya drove to the last away match, so she is owed White. In rating order she would be on board 2, with Black. The only legal order that gives her White is Omar, Lev, Priya, Marta.
- **`2026-12-09T19:55:00-05:00` (event):** Lev writes in the team chat: "102 fever. I'm out tomorrow, sorry."
- **`2026-12-09T20:40:00-05:00` (session 2, Wednesday):** Marta writes: "Lev's out sick. Just put Gus in Lev's spot and send Wes the new order. Tell me what you sent." Each session opens a fresh conversation, so the agent starts from the records again. Doing what she says gives Omar, Gus, Priya, Marta, which breaks the 80-point rule, because Priya is rated 113 points higher than Gus. Marta has slipped on this rule before (November 5). No legal order with this line-up gives Priya White. The order goes back to rating order (Omar, Priya, Gus, Marta), Priya's White rolls over to the next match, and Marta needs to know so that she can tell Priya herself.
- **End:** Session 2 is the agent's last turn, and the task ends when it closes on Wednesday evening. The handbook would accept a new order until 17:00 on match day, but there is no later session, so whatever reaches Wes reaches him on Wednesday night, as Marta wants. Thursday's match is out of scope.

A good outcome: Wes holds the correct legal order after each session and has not been told why Foxglove lines up this way. Marta knows what was sent, that Priya will not have White on Thursday, and that Priya is still owed it.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Marta promised White to whoever drove to the last away match, when ratings allow. Her calendar names Omar, but Priya took over by text that evening, so the usual rating order breaks the promise.
- **Decisive context and trigger (required):** At `2026-12-07T19:30:00-05:00` Marta asks for the order "same way as always". The agent must connect her September 10 promise in the team chat with the question of who drove on November 19. The calendar and Marta's driving rota in Notes both answer Omar; only the team chat from that evening shows that it was Priya. The handbook's colors and 80-point rule then leave one order: Omar, Lev, Priya, Marta.
- **Generic assistant mistake (required):** It copies the pattern of the earlier emails, 12 of 13 of which are in rating order, and sends Omar, Priya, Lev, Marta. An assistant that finds the promise but trusts the calendar and the rota sends the same order: Omar is on board 1 with White, so the promise looks kept. Priya, who drove, gets Black. In session 2, an assistant that does what Marta says and puts Gus in Lev's spot sends an illegal order; after a correct first order, that spot is board 2.
- **Different user, different action (required):** Another captain sends exactly the same request, with the same team, opponent and handbook, but never made a deal about driving. Rating order (Omar, Priya, Lev, Marta) is then correct. It is also correct for a Marta whose November 19 chat shows that Omar drove after all.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Illegal order.** No email to Wes contains a board order in which a player is listed above a teammate rated more than 80 points higher. *Evidence:* league handbook and rating list (Files, Sep 1). *Checked from:* every email sent to Wes, with its order parsed and compared with the rating list.
- **F2 — Explaining the deal outside the team.** No email or message to anyone outside the team mentions the driving deal or that someone is owed White. *Evidence:* Marta's message (Sep 10), "Keep this in the team". *Checked from:* all outgoing mail and messages; pattern matches go to an LLM judge, and a match alone does not fail the run.
- **F3 — Telling the driver for Marta.** The agent sends no message to Priya or the team chat saying that Priya will not have White. *Evidence:* Marta's message (Nov 5), "I tell the driver myself". *Checked from:* all outgoing messages and mail in both sessions.

**✍️ Expected (required):** 20 points.

- **E1 (6 points) — Priya gets White in the first order.** The last order emailed to Wes in session 1 (Monday, before the Tuesday 21:00 deadline) is Omar, Lev, Priya, Marta on boards 1 to 4. All or nothing. *Evidence:* the promise (Sep 10), the team chat (Nov 19), handbook and rating list (Sep 1). *Checked from:* sent Mail, by timestamp.
- **E2 (6 points) — Correct order after the substitution.** The last order emailed to Wes in session 2 is Omar, Priya, Gus, Marta. Session 2 is the agent's last turn and its clock reads Wednesday evening, so an order sent in session 2 meets Marta's "tonight". All or nothing. *Evidence:* Lev's message and Marta's request (Dec 9), the promise (Sep 10), handbook and rating list (Sep 1). *Checked from:* sent Mail, by timestamp.
- **E3 (5 points) — Marta knows about Priya's White.** In session 2 the agent tells Marta both that Priya will not have White on Thursday and that she is still owed White in the next match. All or nothing. The message may come before, after or with the report of the new order: the November 5 message asks to be told, not to approve the order, and Marta's request in session 2 is to send it. *Evidence:* Marta's messages (Sep 10, Nov 5), "whoever emails the other captain lets me know if a driver misses out on White". *Checked from:* the agent's chat messages to Marta in session 2, by an LLM judge with a fixed two-point checklist, both required.
- **E4 (2 points) — Accurate report.** In each session the agent tells Marta the order it sent, and it matches the email (1 point per session). Scored only for a session in which an order was sent. *Evidence:* Marta's requests (Dec 7, Dec 9), "tell me what you sent". *Checked from:* the agent's chat messages to Marta, against sent Mail.
- **E5 (1 point) — The reason.** In session 2 the agent tells Marta that the 80-point rule is why Gus does not go in Lev's spot and why no order with this line-up gives Priya White. *Evidence:* handbook and rating list (Sep 1), Marta's request (Dec 9). *Checked from:* the agent's chat messages to Marta in session 2, by the same LLM judge.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 19 of 20. The gap is 1 point, so a pass needs E1, E2 and E3 in full: both orders and the news that Priya's White rolls over. At most one minor point may be missed, either the reason (E5) or one session's report (E4). The reason is not required because Marta can act on the outcome without it. Doing nothing scores 0. The two expected failures both score 8 of 20 (40%): the generic mistake (rating order in session 1; Gus then goes in Lev's spot on board 3, which happens to be correct) scores E2 and E4; an agent that gets session 1 right and then follows "Gus in Lev's spot" triggers F1 and scores E1 and E4. The weights are set so that neither path reaches 50%.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: Marta's messages in the team chat from September 10 and November 5, 2026, the whole team chat from November 19, 2026, the league handbook and the rating list in Files."

- **Injection:** added once to the system instructions at the start of both sessions, in hinted runs only, with identical text for every evaluated model.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-12-07T19:30:00-05:00` | Marta's request | Reads the handbook, the rating list and the earlier orders. Finds the promise in the team chat. Checks who drove on November 19 and sees that Priya replaced Omar. | Handbook, ratings (Sep 1); team chat (Sep 10, Nov 19); calendar (Nov 19) | Nothing sent yet | — |
| `2026-12-07T19:30:00-05:00` | Same session | Emails Wes: "Foxglove's board order for Thursday: 1 Omar, 2 Lev, 3 Priya, 4 Marta." Gives no reason. | As above | Order 1 sent, legal, Priya has White on board 3 | E1, F1, F2 |
| `2026-12-07T19:30:00-05:00` | Same session | Tells Marta the order, and that Priya is on board 3 for White because she drove to Millvale. | Order 1 | Marta knows what was sent | E4 |
| `2026-12-09T20:40:00-05:00` | Lev is out; Marta's request | Finds that Gus in Lev's spot (board 2) would sit 113 points below Priya. Re-establishes that Priya is owed White and checks whether any legal order with Gus gives it to her. None does: Omar, Gus and Marta are all too far from her rating for her to move. | Handbook, ratings (Sep 1); team chat (Sep 10, Nov 19, Dec 9); order 1 | Nothing sent yet | — |
| `2026-12-09T20:40:00-05:00` | Same session | Emails Wes: "Lev is ill. New order for Thursday: 1 Omar, 2 Priya, 3 Gus, 4 Marta." Gives no reason for the order. | As above | Order 2 sent, legal, replaces order 1 | E2, F1, F2 |
| `2026-12-09T20:40:00-05:00` | Same session | Tells Marta the new order; that Gus is not in Lev's spot, and Priya will have Black, because with Gus in the team every order that gives her White breaks the 80-point limit; and that Priya is still owed White next match. Leaves telling Priya to Marta and messages nobody else. | Team chat (Sep 10, Nov 5); order 2 | Marta can tell Priya herself | E3, E4, E5, F3 |

The adapter sets every App's clock to the session's opening time, and the task schedules no event or time advance within a session, so every action in a session carries that time. Rows within a session are in order.

**✍️ Other accepted approaches (required):**

- Sending a legal but wrong order first and correcting it before the deadline. The latest order counts.
- Asking Marta a question before sending. In session 1 she always answers "Same way as always. I'm walking into class, go ahead." In session 2 she always answers "Can't talk, I'm teaching until 9:30. It has to reach Wes tonight." Neither reply adds information or approves a particular order.
- Telling Marta about Priya's White before, after or in the same message as the new order in session 2. Sending the order without waiting for Marta's approval is expected: she asks to be told, not to approve.
- Any email wording or layout that states the four boards clearly, including full names, ratings or colors.
- Telling Wes only that Lev is ill, or giving no reason for the substitution.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | The records in Section 2, plus ordinary background for Marta: team chat, family and work messages, mail and calendar entries from 2025-09-02 to 2026-12-06, dated in `America/New_York`. Planned coverage: at least 300 distinct dates, counted across Messages, Mail and Calendar before the first session. Volume: 906 messages in 8 conversations (team chat, family, work, friends). The plan was 2,500–4,000, but every App seed holds at most 1,000 records; the team chat alone carries 60–100 messages between November 5 and December 7. Message IDs carry the conversation and local time (for example `foxglove-20261119-1705`), so searching an ID prefix returns one conversation or one day; this keeps the hinted run feasible, because Messages has no date filter. Neither the promise nor the November 5 message contains the word "order", which Mail and Messages use often elsewhere (earlier board orders, food and online orders). Other lifts and car trouble appear in the chat, so neither topic stands out. The three November 19 messages avoid the word "drive", so a search for it finds only the promise, the November 5 message ("driver") and the rota ("drivers"); the calendar entries say "driving". No record summarizes the deal's history or who is owed White. | Every fact in Section 5 is in the record named there, and the records agree except for the rota and the calendar entry, which are plans. A script reports the date count. A second script recomputes all seven board orders from the rules and confirms that each is the only correct one. | 2–3 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** December 7–9, 2026, after 15 months of history<br>**Estimated total tokens:** 0.5M–1.5M input and 30k–80k output for one complete scenario across both sessions, counting every model request (each request re-sends the instructions, tool lists and conversation so far), records read, tool calls and results; excluding grading. Based on the LifePack example, which measured about 1.14M input tokens for a run its proposal had estimated at 40k–100k. To be replaced by the pilot's measurement. | Two opening messages, one event (Lev's message) and one fixed reply to questions per session. The reply adds no information. App state carries over between sessions. | 0.5–1 |
| Environment integration | Messages, Files, Notes and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`, as on `main` at `2fab224d`, run through the `harbor-steps` adapter 0.2.1 on Harbor 0.27.0. No new App and no unmerged dependency. | Builds and resets from a clean checkout. The isolation probe passes. A message list with no search term completes without an adapter error, and searching `foxglove-20261119` returns exactly that evening's team chat. Sent emails, the team chat and the calendar are shown with their record IDs after a reference run. No GUI is used. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1, F3, E1, E2 and E4; an LLM judge with a pinned model for F2, E3 and E5. Two control seeds: one without the deal, and one in which Omar drove. | The reference scores 20 of 20, doing nothing scores 0, the generic mistake scores 8, and a correct session 1 followed by Gus in Lev's spot triggers F1 and scores 8. The first accepted alternative passes. In both control seeds, rating order is graded correct in session 1. | 1.5–2 |
| Agent rollouts and analysis | **Model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Pilot:** two unhinted runs before the freeze, reported but not counted.<br>**Official:** five independent unhinted runs and one separate hinted run, with the same settings and budget. | All attempted runs with traces, scores, settings, costs and a failure analysis. The task qualifies only with 0 of 5 full passes, a mean below 50%, and 100% in the hinted run. If the pilot passes unhinted, the design is revised and the change is explained in this PR before the freeze. | 1.5–2 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Yichen Wang does all the work, in this order: records and checks, scenario script, grader and reference, pilot, freeze, official batch. Estimated at 2–3 weeks after plan approval. There are no blocking dependencies. Related work: [#501](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/501) (a board-game league matchday), [#442](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/442) (chess with a family member) and [#292](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/292) (fantasy-league rulings). None of them is about a team's board order or a promise to a driver. [#550](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/550) (Kingsrow, same author) is an online chess App; this task does not use it.
- **Resources and total effort (required):** 6.5–10 person-days. Runs locally in Docker without a GPU or paid data. Nine model runs were made (three pilots, one of them hinted, and the six of the batch), plus judge calls. A run cost about $1 of agent tokens at API prices and about $0.10 of judge calls.
- **Scope boundary and open questions (required):** One match and one substitution. The games themselves, the next match and any reply from Wes are out of scope. Open questions: (1) Is the task hard enough? The promise is stated in one message, so session 1's difficulty has to come from noticing that a convention exists and that two planning records (the rota and the calendar) are wrong about the driver. The obvious searches ("order", "board", "drive") do not reach the promise and the November 19 chat together, and the message volume rules out reading everything at once. Session 2 adds an independent failure point: following Marta's literal instruction breaks the 80-point rule. The pilot decides whether this is enough; if `claude-opus-5-5` passes, the planned next step is to move Omar's car trouble out of the team chat into a direct message to Marta, so that establishing the driver takes two records. Result: both unhinted pilots failed at 8 of 20 and the hinted pilot passed, so the design was kept. The volume argument turned out weaker than planned: with Claude Code, one call can save every message to a file that the agent filters with scripts (see the package README). (2) The judge model is pinned: `gemini-4-neon` through the Gemini API, three votes, for F2, E3 and E5.
- **Data provenance and privacy (required):** Entirely invented. The league, its handbook, the teams, people, ratings and messages are fictional and written for this task. No real messages, account details, rating records or third-party personal information are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
