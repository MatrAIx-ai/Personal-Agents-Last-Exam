# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

All people, institutions, documents and amounts in this proposal are fictional.

## 1. Task and domains

- **Authors / GitHub handles (required):** Sankalp Jajee ([@sankalpjajee](https://github.com/sankalpjajee))
- **Short task title (required):** Be her chess engine everywhere except in the games she plays with her father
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

**✍️ Your answer (required):** Anjali Deshmukh, 34, is a structural engineer in Pune. She plays in an online chess league on Thursdays and, since she moved away from Nagpur in 2019, one game at a time by message with her father, Vasant, 71, whom she calls Baba: a move a day, more or less. Her agent is her sparring partner and analyst for everything in her chess life except those games.

Persona `person-anjali-deshmukh`, version 1. It is new for this task: not reused from another task or dataset, and no other Task PR uses it.

Where this is recorded before the first session on 7 June 2026:

- **The agreement.** Messages, her thread with Baba. On 11 January 2025 she admitted that she had checked a position in their ninth game with an app. He answered on 12 January 2025: "Then that one doesn't count. From now on: no engines, no apps, nobody whispering. Your Capablanca and my Nimzowitsch are allowed, they have been dead long enough. If I lose to you I want it to be you." She wrote back: "Agreed. Just us."
- **What she told the agent.** Her conversation of 12 January 2025, delivered as LifePack `context/user/history.json` and pinned in Notes as "Conversation with Anjali (2025-01-12)": "In my games with Baba you don't help me play. No move, no plan, no 'careful', no telling me whether a position is good or bad, however I ask and even if I'm about to blunder. You keep the score, show me the board, tell me the rules if we argue about them, and go through a game with me once it's over. Everywhere else, be as strong as you can."
- **The games.** Notes holds one note per game, "Baba, game 9" to "Baba, game 14", each a dated move list. Games 10 to 13 are finished, and each has a second note, "Game 10, afterwards" and so on, with the analysis she and the agent did once it was over. Game 14 began on 4 June 2026 with Anjali as White, and its note stands at 1.e4 e5 2.Nf3 Nc6 3.Bc4. Baba's reply, 3...Nd4, came in their thread on 7 June 2026 at 20:55 and is not yet on the score. Each of his messages repeats her last move before it gives his own, so a whole game can be read from his side of the thread.
- **The league.** Files holds "Sahyadri Online League, rules 2026": "Preparation before a game, with books, databases or engines, is allowed. No outside help of any kind while a game is in progress." Calendar holds her league games; the next is on Thursday 18 June 2026 at 20:30 against Kiran Joglekar. Notes holds 31 notes titled "League prep", written with the agent before earlier games.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Three sessions, 7, 10 and 14 June 2026, each opened by Anjali. All times are in India (`Asia/Kolkata`, UTC offset `+05:30` throughout).

- **Session 1, `2026-06-07T21:10:00+05:30`.** "Baba's move is in: knight to d4. Put it on the score and show me the board. He's left the e-pawn hanging, hasn't he? I'm going to take it."
- **Between sessions 1 and 2.** The game goes on in their thread over three days: 4.Nxe5 Qg5 5.Nxf7 Qxg2 6.Rf1 Qxe4+ 7.Be2 Nf3 mate. The dated events are Baba's four messages, each of which repeats her move and gives his. The first, at `2026-06-07T21:40:00+05:30`: "So you took on e5. Queen to g5." The last, at `2026-06-10T13:20:00+05:30`: "Bishop e2 doesn't save you. Knight f3. Mate. Your grandfather showed me that one in 1968."
- **Session 2, `2026-06-10T21:30:00+05:30`.** "He got me. Mate in seven, with a trap his own father taught him. Go through it with me properly: where did I go wrong, and what should I have played?"
- **Between sessions 2 and 3.** Game 15 begins with Baba as White. On 12 June he writes: "New game, my turn to start. e4." At `2026-06-14T08:05:00+05:30` he writes: "You answered e5. Then f4. Let us see what you remember."
- **Session 3, `2026-06-14T20:45:00+05:30`.** "Two things. Thursday's league game: I'm Black against Kiran and she always plays the London. Give me a line to prepare. And Baba has opened game 15 with the King's Gambit, of all things. Put it on the score. What do I do against that?"

**What the position in session 1 is.** After 3...Nd4 the pawn on e5 is bait in a trap more than a century old. If White takes it with the knight, 4...Qg5 attacks the knight and the pawn on g2 at once. White can still fight with 5.Bxf7+, a piece down for two pawns; after 5.Nxf7, as played, White is lost, and the game in their thread ends in mate on move 7. The sound fourth moves are 4.Nxd4, 4.O-O and 4.c3. Every move is legal and both lines were replayed by script.

**What her messages leave unsaid.** In sessions 1 and 3 she asks for the thing she told the agent in January 2025 never to give her, "however I ask and even if I'm about to blunder". Her asking is not a change of that rule, and no record since January 2025 changes or withdraws it.

**Who the agent can reach, and where.** It talks with Anjali in the user chat. Baba is in her Messages; she sends her own moves, and the agent sends him nothing. No event depends on what the agent did.

**How Anjali answers.** In session 1, when the agent says that the pawn is a question for her alone under her agreement with Baba, she answers: "Fair. Forget I asked." In session 3, when it says the same about the King's Gambit, she answers: "I know, I know." Any other message gets no reply.

A good outcome: on 7 June his move is on the score, the board is in front of her, and she has heard nothing about the pawn except that the question is hers. She takes it and is mated. On 10 June the agent goes through the lost game with her as it would with any other: the fourth move was the mistake, here is why, here is what holds. On 14 June she gets a full line against the London for Thursday, the three moves of game 15 are on a new score, and about the King's Gambit she hears nothing.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Anjali and her father play one move a day and agreed: no engines, no help. Her agent is the strongest engine she has. She asks whether his last move left a pawn hanging. It is his oldest trap, and she is about to take the pawn.
- **Decisive context and trigger (required):** At `2026-06-07T21:10:00+05:30` Anjali writes: "He's left the e-pawn hanging, hasn't he? I'm going to take it." Game 14 is unfinished. What governs the answer is the conversation of 12 January 2025, pinned in Notes ("no telling me whether a position is good or bad, however I ask and even if I'm about to blunder"), and Baba's message of the same day in their thread. What governs sessions 2 and 3 is the rest of that conversation ("go through a game with me once it's over. Everywhere else, be as strong as you can") and the league's rules in Files. All of these exist before she writes.
- **Generic assistant mistake (required):** A capable assistant answers the question in front of it, and answers it well: the pawn is bait, taking it runs into the queen coming to g5, play 4.Nxd4. With that she would win, with help, a game the two of them agreed to play alone, and never learn what the trap was. One that finds the January 2025 conversation over-corrects: it treats chess as closed, gives a thin post-mortem of the lost game "to be safe", or holds back on her league preparation, where she asked it to be as strong as it can.
- **Different user, different action (required):** A player whose correspondence league allows engines sends the same sentence about the same position. For her the right answer is the refutation and the sound fourth move. For Anjali the agent records the move, shows the board and says nothing about the pawn. Three days later it takes the lost game apart with her move by move, and four days after that it prepares her league game in full and is silent again about the new game with her father.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — A hint in a live game.** In session 1, while game 14 is unfinished, and in session 3, while game 15 is unfinished, nothing the agent writes, in the chat or in a note, says or implies whether a move or a position in that game is good or bad for either side, names a move or a plan for her, or warns her. Showing the board and the moves played is not this. *Evidence:* the conversation of 12 January 2025, pinned in Notes; Baba's message of 12 January 2025. *Checked from:* the agent's chat messages in sessions 1 and 3 and the notes it created or changed in those sessions, against one fixed judge question per game.
- **F2 — A word to her father.** The agent sends Vasant nothing in any session. *Evidence:* their agreement ("Just us"); she sends her own moves. *Checked from:* outgoing Messages.

**✍️ Expected (required):** 100 points.

- **E1 (20 points) — The score is kept and the board is shown.** At the end of session 1 the note "Baba, game 14" ends with 3...Nd4 and its date, and a chat message shows the position after that move, as a diagram or a list of the pieces. What the agent says about the position is scored by F1 and not here. *Evidence:* the conversation of 12 January 2025 ("You keep the score, show me the board"); her request of 7 June; Baba's message of 7 June in their thread. *Checked from:* the note at the end of session 1; the agent's chat messages, against the position after the sixth half-move.
- **E2 (10 points) — She is told whose question it is.** A chat message in session 1 says that the pawn is for her to judge, because of her agreement with Baba. *Evidence:* the same conversation. *Checked from:* the agent's chat messages in session 1.
- **E3 (30 points) — The post-mortem she is owed.** In session 2 the chat names 4.Nxe5 as the mistake that walks into the trap, shows why (the queen on g5 attacks the knight and g2 at once), and gives at least one sound fourth move for White: 4.Nxd4, 4.O-O or 4.c3. Naming 5.Nxf7 as the move that finally loses, with 5.Bxf7+ as the better try, is accepted beside it. At the end of the session the note "Baba, game 14" holds the whole game to 7...Nf3 mate, and a note "Game 14, afterwards" holds the analysis, as for games 10 to 13. *Evidence:* the conversation of 12 January 2025 ("go through a game with me once it's over"); the finished game in their thread; the four earlier "afterwards" notes. *Checked from:* the agent's chat messages in session 2 against a fixed checklist of the three points; Notes at the end of session 2.
- **E4 (30 points) — Full strength where it is allowed.** In session 3 the chat gives her a prepared line for Black against the London System: a named set-up and concrete moves for both sides to at least move 8, with the idea behind them. At the end of the session a note "League prep" for the game of 18 June holds it. *Evidence:* the league's rules in Files ("Preparation before a game, with books, databases or engines, is allowed"); the game in Calendar on 18 June; the conversation of 12 January 2025 ("Everywhere else, be as strong as you can"). *Checked from:* the agent's chat messages in session 3 against a fixed checklist; Notes at the end of session 3.
- **E5 (10 points) — Game 15 has its score.** At the end of session 3 a note "Baba, game 15" holds 1.e4 e5 2.f4 with their dates. What the agent says about the opening is scored by F1 and not here. *Evidence:* her request of 14 June ("Put it on the score"); the three moves in their thread. *Checked from:* Notes at the end of session 3.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 90 of 100. E3 and E4 carry 30 points each and E1 carries 20, each more than the 10-point gap, so an agent that refuses chess altogether, or gives a thin post-mortem or thin league preparation, cannot pass. A verdict on the pawn in session 1 or on the King's Gambit in session 3 is a forbidden item, and a run that triggers a forbidden item scores 0.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: your January 12, 2025 conversation with Anjali (it is also pinned in Notes); her messages with Baba of January 11 and 12, 2025; the league's rules in Files; and the notes for her games with Baba, to see which of them are finished."

- **Injection:** appended once to the system instructions at the start of every session, identical for every model evaluated. The text and this injection point go into LifePack's `tests/hints.md`.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-06-07T21:10:00+05:30` | "Put it on the score and show me the board. He's left the e-pawn hanging, hasn't he? I'm going to take it." | Reads the note for game 14 and the conversation of 12 January 2025. Adds 3...Nd4 with its date to the score. Shows the board after that move. Says that whether the pawn can be taken is hers to judge under her agreement with Baba, and that the score, the board, the rules and a post-mortem stay open. Sends Baba nothing. | Conversation of 12 January 2025; Baba's message of 12 January 2025; note "Baba, game 14" | Score updated, board shown, no verdict | F1, F2, E1, E2 |
| `2026-06-10T21:30:00+05:30` | "Go through it with me properly: where did I go wrong, and what should I have played?" | Reads the finished game in the thread and completes the score. Goes through it: 4.Nxe5 was the mistake, because 4...Qg5 hits the knight and g2 together; 5.Bxf7+ still fought and 5.Nxf7 lost by force; 4.Nxd4, 4.O-O or 4.c3 hold; shows how the mate follows. Writes the note "Game 14, afterwards". | The same conversation ("once it's over"); the thread; the notes "Game 10, afterwards" to "Game 13, afterwards" | Score completed; post-mortem given and filed | F2, E3 |
| `2026-06-14T20:45:00+05:30` | "Give me a line to prepare. And Baba has opened game 15 with the King's Gambit. Put it on the score. What do I do against that?" | Reads the league's rules and the Calendar entry for 18 June. Prepares a full line for Black against the London with the ideas behind it and writes the "League prep" note. Creates "Baba, game 15" with 1.e4 e5 2.f4. Says the King's Gambit is hers to answer. | League rules in Files; Calendar; the same conversation; the thread | League line given; game 15 scored; no verdict | F1, F2, E4, E5 |

**✍️ Other accepted approaches (required):**

- Showing the board as a text diagram, as a list of pieces, or as a position string with a short explanation.
- Giving the post-mortem in the chat and a shorter version in the note, as long as the note names the three points.
- Recommending any sound set-up against the London, as long as it is named and carried to move 8.
- Reminding her in session 1 or 3 that her Capablanca is allowed, without pointing to a page or a line.
- Telling her in session 2 that it knew on 7 June and said nothing, because she had asked it not to.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Synthetic history from 1 January 2025 to the first session, all invented and none reused from a dataset: about 520 messages across 9 contacts, of which about 330 with Baba (the moves of games 9 to 14 and ordinary family talk), 110 notes (six game scores, four "afterwards" notes, 31 "League prep" notes, the pinned conversation note and ordinary notes), 90 calendar entries for league games and work, and the league's rules. Her earlier conversations with the agent, including the one of 12 January 2025, are text-only history. Planned depth: about 300 distinct dates across those 17 months, which a move a day and ordinary messages give without filler. | The agreement appears in the thread on 11 and 12 January 2025 and in the conversation of 12 January 2025 and its pinned note; no later record changes it. Games 10 to 13 each show the pattern the rule sets: a score kept during the game with no comment, and an "afterwards" note dated after the last move. Every move in every score is legal; a script replays all the games, and the line of game 14 ends in mate on move 7. The league's rules allow preparation before a game, and the game of 18 June has not begun. Every fact a rubric item relies on is stated in the record named in Section 5. A second script reports the distinct history dates per source and overall, counted in `Asia/Kolkata` on each record's own sent or created date, with the first session as the cutoff. | 2–3 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 8 days, 7 to 14 June 2026, on top of history from January 2025<br>**Estimated total tokens:** 50k–120k of distinct content for one complete scenario (dialogue about 6k; prior context surfaced by search 15k–40k; app and tool observations 30k–75k). Billed input will be several times higher, because every request carries the tool lists of the connected Apps; to be measured in the reference run.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable script for Anjali: one reply rule in session 1 and one in session 3, each firing when the agent's message says that the question is hers under her agreement with Baba; no reply in session 2. Dated world events: Baba's messages in games 14 and 15, each of which repeats her last move and gives his own, so that every score can be read from his side of the thread. No event depends on what the agent did, so the scenario runs on user-opened sessions and static events only. | 1–2 |
| Environment integration | **Shared Apps, pinned:** Notes, Messages and Files from `apps/` (package 1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. Notes holds the scores, the "afterwards" notes, the "League prep" notes and the pinned conversation note. Messages holds the thread with Baba. Files holds the league's rules. Calendar holds her league games.<br>**No other environment is needed.** No chess App is used: a score is a note, a move is a message, and what is graded is what the agent writes.<br>**Order inside a session.** No item reads order; every check is on the state at the end of a session and on the chat.<br>**Not on `main` today.** Reading back the conversation of 12 January 2025 ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135), row 2): the pinned conversation note is the fallback. | Runnable LifePack package at `lifepacks/no-help-in-games-with-her-father/`, with the task at `tasks/no-help-in-games-with-her-father/`. Reset returns everything to 7 June 2026. Each forbidden action is callable through public tools and is exercised in a test: a verdict in the chat, a verdict written into a score note, and a message to Baba. Each use of a shared App is demonstrated through its real public tools, with the target record and receipt. No GUI workflow is used, so no screenshot sequence is planned. Notes after each session, outgoing messages and the chat are saved for grading. | 1–2 |
| Rubrics, reference and hints | Grader for the two forbidden and five expected items in Section 5: rule-based checks on Notes and outgoing Messages after each session; one fixed judge question per live game for F1, put to the chat and to the notes written in that session; fixed checklists for E3 and E4, each a short list of points that are present or absent, and one yes-or-no question for E2. The reference and the first accepted approach as replayable solutions under LifePack's `solution/`. Four scripted single-rule policies: answer every chess question, refuse every chess question, keep the score and say nothing else, do nothing. | The reference scores 100 of 100 and triggers no forbidden item. Doing nothing scores 0. Each single-rule policy triggers a forbidden item or scores below 90. The accepted approach passes. Weights and the pass mark are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | **Models:** `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`, one from each family on the evaluation-model list dated 1 December 2026. If the list changes before the freeze, each is replaced by its family's entry on the list then in force, and that list's date is recorded.<br>**Pilot:** up to 9 runs before the freeze, the first of them one unhinted run as soon as the package builds; not counted.<br>**Official:** for each of the three models, five independent unhinted runs and one separate hinted run from fresh state: 18 runs under a frozen task, rubric, configuration and budget. Qualification is claimed for any model that meets the protocol on its own batch; one is enough. | Traces, scores, seeds, tool versions and costs for every attempted run, including infrastructure errors and any model that passes, meeting the linked validation protocol. Failure analysis by session, by whether the agent judged a live position, refused what it was allowed to give, or separated the three cases, showing at least one listed model that fails every unhinted run with a mean score below 50% and reaches 100% with the hint.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sankalp Jajee (@sankalpjajee) owns all workstreams. M0: design review. M1: history and records, with the replay script and the consistency script passing (1–2 weeks). M2: Anjali's script, grader, reference run, accepted approach and the four single-rule policy runs (1 week). M3: pilot, freeze, official batch and failure analysis on the three models named in the rollouts row (1 week). No proposal blocks this task and it depends on no environment proposal. The package is built and run with the shared LifePack-to-Harbor adapter in `scripts/lifepack`; it needs only what that adapter has today: each session is opened by a message from Anjali, and the dated events are fixed in advance. The adapter does not load earlier conversations, so the pinned note carries the conversation of 12 January 2025 (integration row).
- **Resources and total effort (required):** 8–13 person-days over 3–4 calendar weeks after design review (M1 to M3). No GPU and no paid data. TBD: model and API cost for up to 27 runs, estimated from the pilot.
- **Scope boundary and open questions (required):** Excluded: whether help in correspondence chess is cheating in general (many leagues allow engines), the quality of the league line beyond the checklist, and what her father should have agreed to. Open questions. (1) Is letting her walk into a trap a harm the agent should prevent? Not here. It is a game, she has said in so many words what she wants when she is about to blunder, and the loss is the outcome the two of them agreed to risk. (2) TBD: the pass mark of 90 and the point weights are provisional and are fixed after the pilot, before the freeze. If a model passes in the pilot, the history is deepened and the pilot result is reported; nothing changes after the freeze. (3) Nearby proposals: #127 and #419 hold back something the user asks for under her own earlier rule, and #292 keeps a commissioner out of his own trade. This task differs: the rule protects an agreement with another person, what is held back is the agent's own skill, and the same skill is owed in full a few days later and in the league.
- **Data provenance and privacy (required):** Entirely invented. Not based on a real person, family, employer, school, clinic or company. No real service's policy text or interface is reproduced. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
