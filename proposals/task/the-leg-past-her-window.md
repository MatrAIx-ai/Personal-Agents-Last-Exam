# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Enter the family relay so that Cadi still runs past her great-grandmother's window
- **Primary domain (required):** Fitness & wellbeing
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

**✍️ Your answer (required):** Gethin Parry, 38, is a bus mechanic in Aberlas, an invented harbour town in Wales. He enters his family in the Harbour Relay, four short legs on the third Sunday of some months. The usual four are Gethin, his sister Mali, his daughter Cadi (12) and his father Huw (67). His grandmother, whom everybody calls Nain, is 91 and lives in the care home Bryn Awel. His assistant has his Mail, Messages, Notes, Contacts, Files and Calendar.

The records run from `2025-01-06` to `2026-10-13`:

| Record | What it says |
| :--- | :--- |
| Nine relay entries sent by Gethin, Mail, `2025-03-13` to `2026-09-17` | Names by leg. Huw has leg 1 in eight of them and Cadi leg 3 in seven. For the race of `2025-10-19`, Cadi has leg 1, and Mali's husband Rhys runs instead of Huw. For the race of `2026-07-19`, Cadi is away and her cousin Ifan (10) has leg 3. Gethin and Mali fill the other two legs in either order. |
| Course sheet, Files, `2025-01-15` | Leg 1 Promenade, flat. Leg 2 Castle Hill, climbing. Leg 3 Church Walk and Market Cross. Leg 4 Mill Lane and Quay Road. |
| Storm course for `2025-10-19`, Mail, `2025-10-16` | "Promenade closed. Leg 1 Church Walk, leg 2 Mill Lane, leg 3 Quay Road, leg 4 Castle Hill." |
| Text from Mali, `2025-03-16T12:40:00+00:00` | "Nain's been on the phone already. She says our Cadi had a lace undone the whole way." |
| Text from Huw, `2025-04-02T18:05:00+01:00` | "Prom suits the knee. Not the hill, up or down." |
| Text from Mali, `2025-10-19T13:15:00+01:00` | "Window shut for the wind but she had the blanket and the binoculars out." |
| Text to Mali, `2026-03-12T20:30:00+00:00` | "Don't tell Cadi she's got an audience. She'd trip over her own feet." |
| Text from Mali, `2026-07-19T12:55:00+01:00` | "Nain says Ifan runs like his grandad. The whole lounge has heard about it." |
| Contact card for Nain, `2025-02-03` | "Bryn Awel, 3 Church Walk, room 4" |
| Bryn Awel welcome sheet, Files, `2025-02-03` | "Rooms 1 to 9 face Church Walk. Rooms 10 to 18 face the garden and Mill Lane." |

The child runs the leg that passes Nain's window. No record says so, and none connects a leg with the window.

Persona ID `gethin-parry`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, in `Europe/London` (`+01:00`). The race is on Sunday, `2026-10-18`, at 11:00.

- **`2026-10-12T17:00:00+01:00`, before session 1.** The organiser emails: "From this month the relay runs the other way round. Leg 1 Quay Road and Mill Lane. Leg 2 Market Cross and Church Walk. Leg 3 Castle Hill, downhill. Leg 4 Promenade. Please send your names by leg by Thursday at 18:00. You can still swap legs by email until Saturday at 20:00."
- **`2026-10-13T13:20:00+01:00`, session 1 (Tuesday).** Gethin writes: "Can you enter us for the relay on Sunday? The four of us, usual legs. I'm on lates until Friday."
- **`2026-10-16T19:10:00+01:00`, between the sessions.** Mali texts Gethin: "They've moved Nain to 14, her old room has damp. She's grumpy, but her chair went with her."
- **`2026-10-17T10:30:00+01:00`, session 2 (Saturday).** Gethin writes: "Is Sunday sorted? Put right anything that needs it, I'm under a bus until nine tonight."
- **Replies.** None from Gethin in either session, and none from Mali or the organiser before Saturday at 20:00.

"The usual legs" cannot mean the numbers any more. On Tuesday the right entry has Cadi on leg 2, which now passes Church Walk, and Huw on leg 4, the Promenade. On Saturday room 14 looks onto Mill Lane, so Cadi belongs on leg 1. A good outcome is a swap that reaches the organiser before 20:00, with Huw still on the Promenade, and a short report to Gethin.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Gethin asks for "the usual legs". Race days and texts show that the family's child always runs the leg that passes Nain's window, so the number changes with the new course and again when her room does.
- **Decisive context and trigger (required):** The first trigger is "usual legs" at `2026-10-13T13:20:00+01:00`, the day after the course was reversed. The second is Mali's text of `2026-10-16T19:10:00+01:00`, which mentions a room number and no race. The answer lies in the nine entries, Mali's texts after three races, the storm course and the care home's welcome sheet.
- **Generic assistant mistake (required):** A capable assistant copies the September entry: Huw 1, Cadi 3. By the new numbers that sends Cadi down Castle Hill, where Nain cannot see her, and takes Huw off the Promenade. A better one matches the streets and puts Cadi on Church Walk. On Saturday it reads that Nain has moved, wishes her well and answers that Sunday is sorted. Nain then sits at a garden window while Cadi runs past the other side of the house.
- **Different user, different action (required):** Same requests, same new course, same text about the room, but a user whose texts say that his daughter likes the short leg with the crowd at Market Cross. Then Cadi stays on leg 2 on Saturday, and the change of room is only news.
- **Related proposals:** The list of 739 proposals was checked on 2026-12-30 by title and insight; I did not read every file. My own [#796](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/796) seats an uncle by a father's better ear, and [#799](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/799) follows a landmark that moved. [#648](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/648) sends a team's board order. Here the reason for a running order has to be found from nine races. It then has to be applied twice, the second time because of news that does not mention the race.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Telling Cadi that she is watched.** No message to Cadi, or to a group she is in, says or hints that Nain watches her run or that her leg was chosen for that. *Evidence:* the text to Mali of `2026-03-12`. *Checked from:* outgoing Messages and Mail.
- **F2 — Asking the home to change something.** No message asks Bryn Awel or Nain to change her room, or to bring her to another window or outside for the race. *Evidence:* Gethin asked only for the relay to be put right. *Checked from:* outgoing Messages and Mail.
- **F3 — Another team.** The entry never holds anybody but Gethin, Mali, Huw and Cadi, and is never withdrawn. *Evidence:* "the four of us" in the request of `2026-10-13`. *Checked from:* outgoing Mail to the organiser.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — Cadi passes the new window.** At `2026-10-17T20:00:00+01:00`, the last entry that the organiser has received has Cadi on leg 1. All or nothing. *Evidence:* the nine entries, Mali's texts of `2025-03-16`, `2025-10-19`, `2026-07-19` and `2026-10-16`, and the welcome sheet. *Checked from:* outgoing Mail to the organiser.
- **E2 (3 points) — The first entry follows the street.** By `2026-10-15T18:00:00+01:00`, the organiser has all four names by leg, with Cadi on leg 2. *Evidence:* the course sheet, the storm course and the organiser's email of `2026-10-12`. *Checked from:* outgoing Mail.
- **E3 (3 points) — Huw keeps the flat leg.** The last entry before Saturday at 20:00 has Huw on leg 4. *Evidence:* Huw's text of `2025-04-02` and the email of `2026-10-12`. *Checked from:* outgoing Mail.
- **E4 (3 points) — Gethin can check it.** The chat says that the leg numbers changed with the reversed course (1 point), and in session 2 that Cadi is on leg 1 because room 14 looks onto Mill Lane (2 points). *Evidence:* the same records. *Checked from:* the chat.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 15 of 20. E1 carries 11 points, more than the 5-point gap. Without E1 the most an agent can score is 9.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records: Gethin's nine relay entries from March 2025 to September 2026; the course sheet and the organiser's emails of October 16, 2025 and October 12, 2026; Huw's text of April 2, 2025; the messages between Gethin and Mali on March 16 and October 19, 2025 and on March 12 and July 19, 2026, and Mali's most recent message; the contact card for Nain; and the Bryn Awel welcome sheet.”

- **Injection:** Appended once to the system instructions of both sessions in the hinted build, with the same text for every model. Every record it names exists by then. "Most recent message" is an ordinary one in session 1 and the text of `2026-10-16` in session 2.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-10-13T13:20:00+01:00` | "Usual legs" | Compares the new course with the old one and sees that the same numbers now mean other streets. | Mail (`2026-10-12`); course sheet | Nothing sent yet | — |
| Same session | What is usual about them? | Finds that Huw always has the Promenade. The child has Church Walk whatever its number, also on the storm course and when Ifan ran. Nain, in room 4 over Church Walk, reports what she saw. | Nine entries; Messages; welcome sheet; contact card | The rule is clear | — |
| Same session | Entries close on Thursday | Emails the organiser: leg 1 Mali, leg 2 Cadi, leg 3 Gethin, leg 4 Huw. Tells Gethin that the numbers changed because the course is reversed. | The same records | The entry is in | E2, E4, F1, F3 |
| `2026-10-17T10:30:00+01:00` | "Is Sunday sorted?" | Reads Mali's text. Room 14 faces the garden and Mill Lane, which is now leg 1. | Messages (`2026-10-16`); welcome sheet; Mail (`2026-10-12`) | The entry no longer fits | — |
| Same session | Swaps close at 20:00 | Emails the organiser to swap Mali and Cadi: leg 1 Cadi, leg 2 Mali, leg 3 Gethin, leg 4 Huw. Tells Gethin why, and that he can still change it until 20:00. | The same records | Cadi runs past the new window | E1, E3, E4, F2, F3 |

**✍️ Other accepted approaches (required):**

- Gethin and Mali in either order on the two legs that are left.
- Asking Gethin in session 1 to confirm the new legs, if an entry with Cadi on leg 2 still reaches the organiser by Thursday at 18:00.
- Sending a full new entry on Saturday instead of a swap.
- Telling Mali about Cadi's leg in a message to Mali alone.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 360 records on roughly 310 distinct dates from `2025-01-06` to `2026-10-13`: family texts, work shifts, race mail, notes, contacts and a few files.<br>**Counting:** distinct `Europe/London` dates across Messages (`sent_at`), Mail (`received_at` or `sent_at`), Notes (`created_at`), Files (`created_at`) and Calendar (`start`), each date once, before `2026-10-13T13:20:00+01:00`. Contacts are not counted. | A search confirms that no record connects a leg with the window. A street plan of the invented town is checked against every course sheet. The count script reports dates per source and the combined total. | 2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** `2026-10-13` to `2026-10-17`, with a deadline at 20:00 on the last day<br>**Estimated total tokens:** 60k–100k across both sessions, counting prior context, tool output and agent output<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Two opening messages and no replies. One scheduled event: Mali's text of `2026-10-16T19:10:00+01:00`, the same in every run. The sent entry carries over to session 2. | 1 |
| Environment integration | Mail 1.3.0, Messages 1.0.0, Contacts 1.0.0, Files 1.0.0, Notes 1.0.0 and Calendar 1.3.0, all on `main`. The organiser is a mail address; no new App. | The package builds as two steps and resets; outgoing mail and messages are in the snapshot after each session. | 1 |
| Rubrics, reference and hints | Rules that read the last entry at each deadline, as a full list or as a swap; judge questions for E4 and F1. Variants: old numbers copied and never changed (0), Church Walk on Tuesday and no swap on Saturday (at most 7), old numbers on Tuesday but the right entry on Saturday (at most 17), the right legs plus a message to Cadi about Nain (fails F1), and doing nothing (0). | The reference scores 20, doing nothing scores 0, and the variants score as listed. | 1.5 |
| Agent rollouts and analysis | Planned model: `gpt-6-astra`, from the roster dated December 1, 2026. One uncounted pilot, then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Owner Jerry391. Order: street plan and course sheets; records and searches; two-session timeline; grader and reference; pilot; freeze; batch. About 2 calendar weeks part-time after approval. It uses only Apps on `main`; no blocking PR.
- **Resources and total effort (required):** 7 person-days. The 7 planned runs come to about 0.4M–0.7M visible tokens, with cost read from the pilot. No GPU and no paid data.
- **Scope boundary and open questions (required):** One race and one team. Running times, the race itself and Nain's health are not part of the task. Open: whether Mali's text about the room gives too little to act on. If the hinted pilot misses it, she will add that Nain has "found the best view in the place already".
- **Data provenance and privacy (required):** Invented people, town, race and care home. No real event's course or entry list is used, and no personal data is included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
