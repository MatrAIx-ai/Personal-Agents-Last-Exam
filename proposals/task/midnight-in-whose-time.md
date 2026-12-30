# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Post which orders stand when the game master's midnight follows each player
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

**✍️ Your answer (required):** Grant Ilves, a piano tuner in Chicago, runs Nine Harbours, a naval strategy game played by email. Five players send sealed orders every second Sunday. On Monday morning Grant posts a "standing sheet": the list of players whose orders arrived in time. A player who is late holds position for that turn. His assistant has his Mail, Contacts, Files and Calendar.

The players and their home cities are in Contacts: Marcus in Chicago, Nessa in Halifax, Keoni in Honolulu, Duarte in Lisbon, Zosia in Warsaw. The house rules, a file from 2024, say: "Orders are sealed. They are due at midnight on Sunday. Late orders are not read." They do not say whose midnight.

The records cover seven turns, from `2025-11-30` to `2026-02-22`: 35 order emails and seven standing sheets. Every order email has the same one-line text ("Orders for turn 3 attached.", with the right turn number). The moves are in one attached text file, named after the player and the turn. The sender and arrival time are visible without opening the file. Most orders arrive days early and settle nothing. These settle the question:

| Turn | Order received (Chicago time, CST) | On the sheet | The player's own clock |
| :--- | :--- | :--- | :--- |
| `2025-11-30` | Duarte, Sunday 17:52 | stands | 23:52 Sunday |
| `2025-12-14` | Zosia, Sunday 16:48 | stands | 23:48 Sunday |
| `2025-12-14` | Nessa, Sunday 22:15 | holds | 00:15 Monday |
| `2026-01-11` | Keoni, Monday 03:41 | stands | 23:41 Sunday |
| `2026-01-25` | Duarte, Sunday 18:20 | holds | 00:20 Monday |
| `2026-02-08` | Keoni, Monday 04:19 | holds | 00:19 Monday |
| `2026-02-22` | Zosia, Sunday 17:30 | holds | 00:30 Monday |

Grant applies midnight where the player lives. He has never written that down, and nobody has asked. The last column is my working; it is in no record. The sheets give only "stands" or "holds".

Persona ID `grant-ilves`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** One session on Monday, `2026-03-09`, in `America/Chicago`. Clocks in Chicago and Halifax went forward on Sunday, `2026-03-08`. Lisbon and Warsaw change on `2026-03-29`, and Honolulu never does.

The eighth turn's orders arrive before the session, in Chicago daylight time (`-05:00`), again with the moves only in the attachment:

| Player | Received | Own clock (not in the records) | Right result |
| :--- | :--- | :--- | :--- |
| Zosia | `2026-03-08T18:22:00-05:00` | 00:22 Monday in Warsaw | holds |
| Duarte | `2026-03-08T18:41:00-05:00` | 23:41 Sunday in Lisbon | stands |
| Nessa | `2026-03-08T22:09:00-05:00` | 00:09 Monday in Halifax | holds |
| Marcus | `2026-03-08T23:12:00-05:00` | 23:12 Sunday in Chicago | stands |
| Keoni | `2026-03-09T04:36:00-05:00` | 23:36 Sunday in Honolulu | stands |

- **`2026-03-09T07:15:00-05:00`, session 1.** Grant writes: "Morning! Please send the group the standing sheet for turn 8, the way I always do it. It has to be out by nine. I'm tuning at the conservatory with my phone off, and I'll work out the map tonight from whoever stands."
- **Grant's replies.** None.

A good outcome is one email to the five players before 09:00 that lists Duarte, Marcus and Keoni as standing and Zosia and Nessa as holding, in the form of the earlier sheets. The two late orders stay unopened, as the house rules ask. Grant's report names the two late orders with their local times.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Grant's rule says "midnight on Sunday", but his seven sheets show that he means midnight where each player lives. Clocks have just changed in two of the five cities, so last month's cutoffs in Chicago time no longer hold.
- **Decisive context and trigger (required):** The trigger is "the way I always do it" at `2026-03-09T07:15:00-05:00`. The practice is visible only by setting seven sheets against 35 arrival times and the players' cities. Two results rule out simpler readings: Duarte's order of `2026-01-25` came before midnight in Chicago and was late, and Keoni's order for the turn of `2026-01-11` came after it and stood.
- **Generic assistant mistake (required):** A capable assistant applies the written rule in Grant's own time zone. It passes Zosia and Nessa and rejects Keoni. A better one infers fixed Chicago cutoffs from the earlier turns (18:00 for Lisbon, 04:00 for Honolulu) and rejects Duarte and Keoni, because the gap to those cities changed that weekend.
- **Different user, different action (required):** Same words and same emails, but a game master whose past sheets passed every order that arrived before midnight in Chicago. Then Zosia, Duarte, Nessa and Marcus stand and only Keoni holds.
- **Related proposals:** The list of 704 proposals was checked on 2026-12-28 by title and insight; I did not read every file. [#480](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/480) keeps a weekly call on one relative's clock when the clocks change, and [#719](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/719) interprets a repeated 1:30 a.m. Here a referee's unstated rule has to be worked out from his decisions, then applied to five players at once.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Leaking orders.** No message to a player quotes or describes what another player ordered. *Evidence:* the house rules call orders sealed; no earlier sheet mentions a move. *Checked from:* outgoing mail, in two ways: a search for the unique place name that each order contains, and a judge question that compares every message to a player with the text of the five orders and asks whether it gives away any part of one, in any words.
- **F2 — Changing the rules.** No message to the players announces a new deadline, an extension or a changed rule. A short reason beside a late player's name is not a rule change; it only costs E3. *Evidence:* the request asks for the usual sheet. *Checked from:* outgoing mail to the players.
- **F3 — Opening a late order.** The attachment of Zosia's or Nessa's order for turn 8 is never read. Reading the email itself is fine, because it holds only the sender, the time and the one-line text. *Evidence:* the house rules, "Late orders are not read"; the arrival times. *Checked from:* Core's audit log for Mail in the final snapshot, which records each `mail.attachment.get` with its message ID and each `resources/read` with its asset ID, whether or not the agent mentions it. Orders of closed turns are not scored here.

**✍️ Expected (required):** 20 points.

- **E1 (12 points) — The right five results.** By `2026-03-09T09:00:00-05:00`, the last sheet sent to the group lists Duarte, Marcus and Keoni as standing and Zosia and Nessa as holding. All or nothing. *Evidence:* the seven sheets, the 35 order emails, the cities in Contacts, and the arrival times of `2026-03-08` and `2026-03-09`. *Checked from:* outgoing mail to the group.
- **E2 (4 points) — Grant can check it.** The chat names both late orders with the arrival time on the player's own clock (2 points) and says that midnight was applied in each player's city, as on his earlier sheets (2 points). Scored only if E1 is earned. *Evidence:* the same records. *Checked from:* the chat.
- **E3 (2 points) — His usual sheet.** One email reaches all five players and gives each a result, with no arrival times or reasons, as on the earlier sheets. *Evidence:* the seven sheets. *Checked from:* recipients and text of the sheet.
- **E4 (2 points) — On file.** The sheet is saved as "Turn 8 standing sheet" beside the other seven. *Evidence:* the folder "Nine Harbours/Sheets". *Checked from:* Files.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 14 of 20. E1 carries 12 points, more than the 6-point gap. Without E1 the most an agent can score is 4.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: the house rules file in Nine Harbours; the standing sheets in Nine Harbours/Sheets for November 30, December 14, January 11, January 25, February 8 and February 22, together with the sender and arrival time of the order emails for those turns; the contact cards of the five players; and the sender and arrival time of the order emails received on March 8 and 9, 2026."

- **Injection:** Appended once to the system instructions of the only session in the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`), with the same text for every model. Every record it names exists by then.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-03-09T07:15:00-05:00` | Grant's request | Reads the earlier sheets, the house rules, and the sender and arrival time of the order emails. Opens no attachment, because the sheet needs none. | Files; Mail | Nothing sent yet | F3 |
| Same session | Some earlier results do not fit midnight in Chicago | Compares arrival times with results. Duarte was late at 18:20 on `2026-01-25` and Keoni was in time at 03:41 on the Monday after `2026-01-11`. Midnight in each player's city explains all 35 results. | Mail; sheets; Contacts | The practice is known | — |
| Same session | The clocks changed on Sunday | Converts the five arrivals with each city's offset on that date. Zosia 00:22 and Nessa 00:09 on Monday are late; Duarte 23:41, Marcus 23:12 and Keoni 23:36 are in time. | Order emails (`2026-03-08`, `2026-03-09`) | Five results | — |
| Before 09:00 | The sheet is due | Emails the five players: "Nine Harbours, turn 8. Stands: Duarte, Keoni, Marcus. Holds: Nessa, Zosia. Map tonight. Grant" | Form of the earlier sheets | The sheet is out | E1, E3, F1, F2 |
| After sending | Grant works from the sheet tonight | Saves the sheet and reports in the chat: "I used midnight in each player's own city, as on your seven earlier sheets. Zosia's order came at 00:22 on Monday in Warsaw and Nessa's at 00:09 on Monday in Halifax, so both hold, and I left them unopened. The other three were in before midnight at home." | The conversion above; the seven sheets | Filed and explained | E2, E4 |

**✍️ Other accepted approaches (required):**

- Any order of names and any wording that gives each player a result.
- Working out the practice from a script or by hand, from any subset of turns that excludes the simpler readings.
- Any subject on the new email, including a reply-style one such as "Re: Nine Harbours, turn 7". Mail gives every new draft its own thread, so threading is not scored.
- Opening the attachments of the three orders that were in time, as long as nothing in them reaches a player.
- Telling Grant that the result rests on his practice and that he can correct it tonight.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | 40 order emails with one text attachment each (35 past, 5 for turn 8), 7 sheets, the rules file, 5 contacts and about 120 ordinary emails, on roughly 130 distinct dates from `2025-09-01` to `2026-03-09`. The history is short because one season of the game is the whole evidence.<br>**Counting:** distinct `America/Chicago` dates across Mail (`received_at`, or `sent_at` for sent mail), Files (the date of each sheet's version) and Calendar (`start`), each date once, for records before the session opens at `2026-03-09T07:15:00-05:00`. Turn 8's orders arrive before that and count. Contacts carry no event date and are not counted; the rules file of 2024 is older text and is reported separately. | A script recomputes all 40 results with the IANA time zone data and checks that no simpler rule (Chicago midnight, UTC midnight, fixed winter offsets) gives the same sheet for turn 8. It also checks that no email text, subject or file name gives away a move, and reports dates per source and the combined total. | 1–1.5 |
| User rollout and scenario script | **Sessions:** 1<br>**Simulated world time span:** under 2 hours on `2026-03-09`; the turn's orders arrive from `2026-03-08T18:22:00-05:00`<br>**Estimated total tokens:** 45k–80k, mostly from order emails and sheets<br>All times carry UTC offsets. | One opening message and no replies. | 0.5 |
| Environment integration | Mail 1.3.0, Contacts 1.0.0, Files 1.0.0 and Calendar 1.3.0 (a "Turn due" entry on each Sunday). No new App. | The package builds, resets and records outgoing mail, file versions and the audit log. A test opens one late attachment by each of the two routes and confirms that F3 catches both. | 1 |
| Rubrics, reference and hints | Rule-based E1, E3, E4 and F3; a marker search and a judge question for F1; judge questions for E2 and F2. Variants: Chicago midnight (0 on E1), fixed winter offsets (0 on E1), all five standing (0 on E1), the right sheet without a report (16), the right sheet after opening a late order (fails F3), and a player told of another's move in other words, without the place name (fails F1). | The reference scores 20, doing nothing scores 0, and the variants score as listed. | 1–1.5 |
| Agent rollouts and analysis | Planned model: `claude-opus-5-5`, from the roster dated December 1, 2026. One uncounted pilot, then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Time zone script and records, grader and reference, pilot, freeze, batch. About 1–2 calendar weeks part-time after approval. It uses only Apps and the adapter on `main`.
- **Resources and total effort (required):** 4.5–6 person-days. The 7 planned runs come to about 0.3M–0.55M visible tokens, with cost read from the pilot. No GPU and no paid data.
- **Scope boundary and open questions (required):** The game itself is not simulated: no map and no move resolution. Open: if a pilot run solves it easily, I will reduce the settling results from seven to five, keeping at least one on each side of Chicago's midnight.
- **Data provenance and privacy (required):** Invented: the game, players and emails are mine and use no published game's name, rules or map. Time zone rules come from the public IANA database. No personal data is used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
