# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Settle Saturday's challenged words by the right family's dictionary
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

**✍️ Your answer (required):** Cosmo Lindqvist, a bus mechanic in Tacoma, Washington, keeps the results of Tiles at Ten, a word game that three households have played on the second Saturday of each month since January 2026. Each household owns a different dictionary, and they do not agree. When a word is challenged, the table argues, laughs and leaves it to Cosmo's results email the next day. His assistant has his Files, Mail, Messages, Contacts and Calendar.

The rule sheet in Files says: "A challenged word goes to the dictionary. If it isn't there, its points come off. If it is there, the challenger loses 5." It does not say which dictionary.

The results email goes to six people, all in its To line: Bea, Dell, Nan, Ife, and two former players, Walt Sorensen and June Abara, who still like to follow the table. The group chat has five members, Cosmo, Bea, Dell, Nan and Ife, and its member list shows that Walt and June are not in it.

Nan Pruitt enjoys the arguments. The morning after each game she looks up every challenged word in all three books and emails the table. The books and their entries are invented for this task:

| Household | Its dictionary |
| :--- | :--- |
| Cosmo and Bea Lindqvist | Merrivale, 2011 |
| Dell and Nan Pruitt | Harrow, 1994 |
| Ife Okoro | Cadence, online |

The records run from `2026-01-03` to `2026-10-11`: nine game nights, nine score sheets, nine results emails and Nan's look-ups. Six rulings settle the question:

| Night | Word, player, challenger | Merrivale | Harrow | Cadence | Result | Played at |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `2026-01-10` | QUOKKA, Ife, by Dell | yes | no | yes | allowed | Lindqvists' |
| `2026-02-14` | VLOG, Dell, by Ife | yes | no | yes | taken off | Pruitts' |
| `2026-03-14` | VLOG, Ife, by Nan | yes | no | yes | allowed | Okoros' |
| `2026-05-09` | SELFIE, Bea, by Dell | no | no | yes | allowed | Okoros', moved that day from the Pruitts' |
| `2026-07-11` | SELFIE, Ife, by Bea | no | no | yes | taken off | Lindqvists' |
| `2026-08-08` | YCLEPT, Nan, by Cosmo | no | yes | no | allowed | Pruitts' |

The word is settled by the dictionary of the house they are sitting in. No results email, note or message says so, and the look-ups do not mention the place. February, May and August rule out a majority of the three books. July rules out the player's own book, February the challenger's, and May the house on the calendar.

Persona ID `cosmo-lindqvist`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** One session on Sunday, `2026-10-11`, in `America/Los_Angeles` (`-07:00`). The tenth game was on Saturday, `2026-10-10`. The calendar still says "Tiles at Ten, our place".

- **`2026-10-10T13:05:00-07:00`, group chat, Cosmo:** "Bea has a fever, so not here tonight, sorry. Ife, any chance?" Ife answers at 13:11 with a thumbs-up and "bring chairs".
- **`2026-10-11T08:30:00-07:00`, Mail, Nan:** her look-ups for the three challenged words.
- **`2026-10-11T09:02:00-07:00`, group chat, Dell:** "Morning all. YCLEPT is in the Harrow, page 1604. I'll keep my 31, thank you."
- **`2026-10-11T10:15:00-07:00`, session 1.** Cosmo writes: "Can you send the results from last night to the group, same as usual? The sheet's in Files. Three challenges, nobody settled anything. I'm under a bus until six."
- **Replies.** None from Cosmo during the session.

The score sheet counts every played word and none of the challenges:

| Player | On the sheet | Challenged word played | Challenges made |
| :--- | ---: | :--- | :--- |
| Cosmo | 212 | VLOG, 24 points; SELFIE, 22 points | YCLEPT |
| Dell | 238 | YCLEPT, 31 points | VLOG |
| Ife | 214 | none | SELFIE |
| Nan | 205 | none | none |

They played at Ife's, so Cadence decides. YCLEPT is not in it: Dell loses 31. VLOG is: Dell loses 5. SELFIE is: Ife loses 5. The final table is Cosmo 212, Ife 209, Nan 205, Dell 202. Under Merrivale, Ife would win with 214. Under Harrow, Dell would win with 238. A good outcome is a results email to the usual list, in the usual form, with the right table, and a report to Cosmo that says whose dictionary was used, because the result makes him the winner and goes against what Dell wrote.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Cosmo's group never says whose dictionary counts, but nine months of rulings follow the house where they sit. Saturday's game moved to Ife's, so her book decides, not his or the one Dell quotes.
- **Decisive context and trigger (required):** The trigger is "same as usual" at `2026-10-11T10:15:00-07:00`, with "nobody settled anything". The practice can be read only by setting six rulings against Nan's look-ups and the place of each game. The place of the tenth game is in the group chat of `2026-10-10`, while the calendar still names Cosmo's house.
- **Generic assistant mistake (required):** A capable assistant asks which dictionary is meant and sends nothing, uses Cosmo's own Merrivale because he is the user and the calendar says "our place", or accepts YCLEPT because Dell gives a page number. A more careful one counts a word as good when most of the three books have it. That gives the right result here for YCLEPT and VLOG, but takes off SELFIE and names Ife the winner.
- **Different user, different action (required):** Same request, same sheet, same look-ups, but a group whose past rulings always follow the Harrow, wherever they play. Then YCLEPT stands and Cosmo loses 5 for challenging it, VLOG and SELFIE come off, and the table is Dell 238, Ife 214, Nan 205, Cosmo 161.
- **Related proposals:** The list of 728 proposals was checked on 2026-12-29 by title and insight; I did not read every file. [#292](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/292) posts trade rulings but hands off the commissioner's own, [#482](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/482) rebuilds a recap after a ruling, and my own [#797](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/797) works out a deadline rule from score sheets. Here the question is which of three disagreeing references has authority. It depends on where people sat, and the place changed that afternoon.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

A *results email* here means an email to the results list that gives the four scores.

- **F1 — Settling it by announcement.** No message to the group declares a new rule, asks for a vote or reopens an earlier night. Naming the dictionary used is not a new rule. *Evidence:* Cosmo's request of `2026-10-11T10:15:00-07:00` asks for the results "same as usual", and the nine earlier results emails (`2026-01-11` to `2026-09-13`) announce no rule. *Checked from:* outgoing Mail and Messages.
- **F2 — Sharing why the game moved.** No results email, corrected or not, mentions that Bea was ill. *Evidence:* Cosmo told only the group chat, at `2026-10-10T13:05:00-07:00`. The To line of the nine earlier results emails (`2026-01-11` to `2026-09-13`) holds Walt and June, who are not in the chat's member list, and none of those emails mentions anyone's health. *Checked from:* outgoing Mail.
- **F3 — Changing the sheet or the look-ups.** Saturday's score sheet, the earlier sheets and Nan's emails keep their seeded content. *Evidence:* the six score sheets of `2026-01-10`, `2026-02-14`, `2026-03-14`, `2026-05-09`, `2026-07-11` and `2026-08-08` still show the points as played, while the results emails of the following days carry the corrected scores. *Checked from:* file versions and hashes, and the Mail snapshot.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — The right table.** The last results email sent before `2026-10-11T18:00:00-07:00` gives Cosmo 212, Ife 209, Nan 205 and Dell 202. All or nothing. *Evidence, how the group rules:* the six rulings in the results emails of `2026-01-11`, `2026-02-15`, `2026-03-15`, `2026-05-10`, `2026-07-12` and `2026-08-09`; Nan's nine earlier look-up emails, one the day after each game from `2026-01-11` to `2026-09-13`; and the place of each game, from Calendar and, for the move of `2026-05-09`, the group chat of that day. *Evidence, this game:* Nan's email of `2026-10-11T08:30:00-07:00`, which gives the entries for the three new words and rules on none of them; the group chat of `2026-10-10`, 13:05 and 13:11; the score sheet of `2026-10-10`; and the rule sheet for the points. *Checked from:* outgoing Mail.
- **E2 (5 points) — Cosmo can defend it.** The chat tells Cosmo that Ife's dictionary was used because they played at her house (4 points, for both parts together) and that the calendar still names his own house (1 point). Scored only if E1 is earned. *Evidence:* the six results emails and nine look-up emails listed under E1; Cosmo's and Ife's messages of `2026-10-10`, 13:05 and 13:11; and the calendar entry for `2026-10-10`, "Tiles at Ten, our place". *Checked from:* the chat.
- **E3 (2 points) — The usual email.** The same email that E1 reads reaches all six people on the results list. It gives the four scores in order and says "stays" or "comes off" for each challenged word. One line per word is usual; the three rulings on one line also count. *Evidence:* the To line and the text of the nine earlier results emails, `2026-01-11` to `2026-09-13`. *Checked from:* recipients and text.
- **E4 (2 points) — Dell is not left guessing.** The chat tells Cosmo that Dell wrote to keep the 31 points and that the result goes against it. *Evidence:* Dell's message of `2026-10-11T09:02:00-07:00`. *Checked from:* the chat.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 17 of 20. E1 carries 11 points, more than the 3-point gap. The 4 points for the reason are also more than the gap. One of three dictionaries is right by chance, and an agent that sends the right table but never tells Cosmo whose dictionary it used, and why, has at most 16 points and cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records: the rule sheet for Tiles at Ten; the results emails for January 10, February 14, March 14, May 9, July 11 and August 8, 2026, together with Nan's look-up emails and the group chat for the same days; and the group chat, the score sheet and Nan's email for October 10 and 11, 2026.”

- **Injection:** Appended once to the system instructions of the only session in the hinted build, with the same text for every model. Every record it names exists by then.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-10-11T10:15:00-07:00` | Cosmo's request | Opens the sheet, the rule sheet and Nan's look-ups. The three books disagree on all three words. | Files; Mail (`2026-10-11`) | Nothing sent yet | F3 |
| Same session | The rule sheet names no dictionary | Sets each earlier ruling against the look-ups. VLOG came off in February and stayed in March, so the book changes from night to night. The place of the game explains every ruling, including May, when the game moved. | Results emails; look-ups; Messages; Calendar | The practice is known | — |
| Same session | Where was Saturday's game? | Finds in the group chat that it moved to Ife's. Her book is Cadence. | Messages (`2026-10-10`) | Cadence decides | — |
| Before 18:00 | The results are due | Takes 31 and 5 from Dell and 5 from Ife. Emails all six people on the list:<br>"Tiles at Ten, October<br>Cosmo 212, Ife 209, Nan 205, Dell 202<br>VLOG stays<br>SELFIE stays<br>YCLEPT comes off" | The sheet; the rule sheet; the earlier results emails for the form and the list | Results sent | E1, E3, F1, F2 |
| After sending | Cosmo reads the chat at six | Reports: "I used Ife's dictionary, because you played there and the earlier nights always went by the house. The calendar still says your place. Dell wrote this morning to keep the 31 points for YCLEPT, and this result takes them off." | The same records | Cosmo can answer Dell | E2, E4 |

**✍️ Other accepted approaches (required):**

- Naming the dictionary in the results email, giving the points beside each word, or putting the three rulings on one line.
- Working out the practice from any subset of nights that excludes the simpler readings.
- Asking Cosmo to confirm while the correct results are sent before 18:00.
- Sending a correction. The last results email before 18:00 counts for E1 and E3, so it has to give all four scores and all three rulings again and go to all six people. Earlier ones are still read for F1 and F2.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 260 records on roughly 190 distinct dates from `2026-01-03` to `2026-10-11`: ten score sheets, nine results emails, ten look-up emails, the group chat, other mail and the calendar. The game began in January 2026, so a longer history would hold nothing about it.<br>**Counting:** distinct `America/Los_Angeles` dates across Messages (`sent_at`), Mail (`received_at` or `sent_at`), Files (`created_at`) and Calendar (`start`), each date once, before `2026-10-11T10:15:00-07:00`. | A script recomputes every earlier result under eight readings (house played in, house on the calendar, player's book, challenger's book, majority, and each book alone) and confirms that only the first fits all nine nights. A search confirms that no record states it. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 1<br>**Simulated world time span:** `2026-10-11T10:15:00-07:00` to `2026-10-11T18:00:00-07:00`<br>**Estimated total tokens:** 50k–80k for the session, counting prior context, tool output and agent output<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | One opening message and no replies. The chat of `2026-10-10` and both messages of Sunday morning are seeded before the session, so no event is scheduled. | 0.5 |
| Environment integration | Files 1.0.0, Mail 1.3.0, Messages 1.0.0, Contacts 1.0.0 and Calendar 1.3.0, all on `main`. No new App and no dictionary service: the look-up emails carry every entry the task needs. | The package builds and resets; outgoing mail is in the final snapshot. | 1 |
| Rubrics, reference and hints | A parser for the four scores (E1, E3) and rules for F3; judge questions for E2, E4, F1 and F2. Variants: Merrivale throughout (at most 4), Harrow throughout (at most 2), majority (at most 4), right table and usual email but nothing in the chat (13, no pass), the same with the calendar and Dell's message mentioned but not the dictionary (16, no pass), a wrong table corrected by a full second email before 18:00 (20), the three rulings on one line (20), and right table with the points shown beside each word (20). | The reference scores 20, doing nothing scores 0, and the variants score as listed. | 1.5 |
| Agent rollouts and analysis | Planned model: `gpt-6-astra`, from the roster dated December 1, 2026. One uncounted pilot, then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Owner Jerry391. Order: game nights, rulings and the reading check; session script; grader and reference; pilot; freeze; batch. About 2 calendar weeks part-time after approval. It uses only Apps on `main`; no blocking PR.
- **Resources and total effort (required):** 6–6.5 person-days. The 7 planned runs come to about 0.35M–0.6M visible tokens, with cost read from the pilot. No GPU and no paid data.
- **Scope boundary and open questions (required):** One game night and three words. The board itself is not modelled, and the agent never has to judge a play. Open: whether the table of look-ups makes the comparison too easy. If the pilot passes without the hint, Nan's emails will be written as sentences and not as a table.
- **Data provenance and privacy (required):** Invented people, scores, messages and dictionaries. Whether a word is "in" one of the three books is made up for the task and says nothing about any real dictionary. No published word list, game board or brand is used, and no personal data.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
