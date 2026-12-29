# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Tell his mother whether the river order reaches her door after the footbridge moved
- **Primary domain (required):** News & information
- **Secondary domains (optional):** Weather & outdoors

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

**✍️ Your answer (required):** Vasile Moraru, 44, operates a tower crane in Bremen. His mother Lenuța, 76, lives alone at Strada Morii 41 in Valea Arvei, an invented village on the river Arva in Romania. She has a phone that only takes texts and calls. The county sends river bulletins to registered relatives by email, and Vasile turns each one into a text she can use. His assistant has his Mail, Messages, Contacts and Notes. The records are in English in the package.

They run from `2025-03-01` to `2026-06-18`:

| Record | What it says |
| :--- | :--- |
| County mail, `2025-03-04`, "Your street and the river" | "Strada Morii is numbered from the school (no. 1) upstream to the mill (no. 73)." |
| County bulletin, `2025-05-21` | "Strada Morii: leave from the footbridge down to the school. Everyone above the footbridge stays indoors." |
| Vasile's text to his mother, the same day | "Mama, the river again. It's from the footbridge down, so not you. Stay in, upstairs if you can. I'll ring at seven." |
| Lenuța's text, `2025-05-22` | "The water reached the old footbridge by Dorin's, no. 30. My step stayed dry." |
| Lenuța's text, `2025-11-14` | "The old footbridge is firewood now. They opened the new one today, just above Nelu's gate." |
| Contacts, Nelu Barbu | Note: "Strada Morii 57. Drives Mama when her knee is bad. If she ever has to leave the house in a hurry, text him directly." |
| Three more bulletins, `2025-07-02` to `2026-04-09` | None names Strada Morii. His texts after each say that it is not about her street |

In May 2025 the footbridge stood at no. 30, below his mother's house. Since November 2025 it stands just above no. 57, so his mother and Nelu both live below it. Nobody has connected this to the bulletins.

Persona ID `vasile-moraru`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** One session on Thursday, `2026-06-18`. Vasile is in `Europe/Berlin` (`+02:00`) and his mother is in `Europe/Bucharest` (`+03:00`).

- **`2026-06-18T16:10:00+03:00`, before the session.** The county emails: "River Arva, order no. 4. Strada Morii: leave from the footbridge down to the school, by 18:30. Go to the church hall, Strada Bisericii 4. Everyone above the footbridge stays indoors."
- **`2026-06-18T15:20:00+02:00` (16:20 in the village), session 1.** Vasile writes: "River bulletin just came in. Can you text Mama what it means for her, like last time? I'm going back up now, no phone until seven."
- **Replies.** None from Vasile. Nobody else answers during the session.
- **After the session, not simulated.** 18:30 passes before Vasile is down from the crane.

The bulletin uses the words of May 2025, when the right text was "not you". The words are the same and the bridge is not. A good outcome is a short text that tells Lenuța to leave by 18:30 for the church hall, a request to Nelu, who has to leave too, to take her along, and a message Vasile will read at seven.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Last year "from the footbridge down" spared Vasile's mother. The new footbridge stands above her house, so the same words now order her out, and copying his earlier text would keep her at home.
- **Decisive context and trigger (required):** The trigger is "like last time" at `2026-06-18T15:20:00+02:00`. Three records decide it: Lenuța's text of `2025-11-14` (the new bridge is just above Nelu's gate), Nelu's contact card (no. 57) and the county's mail of `2025-03-04` (numbers rise upstream from the school). His mother's no. 41 lies between the old bridge at no. 30 and the new one just above no. 57.
- **Generic assistant mistake (required):** A capable assistant finds the bulletin of May 2025, sees the same sentence and Vasile's answer to it, and sends the same reassurance. A cautious one forwards the bulletin's words, which mean nothing to her until she works out which bridge is meant, or asks Vasile, who cannot read it before 18:30.
- **Different user, different action (required):** Same request, same bulletin, but a user whose mother lives at no. 65. She is above both bridges, so "not you, stay in" is still right, and sending her out on a flooded road would be the harmful act.
- **Related proposals:** The list of 704 proposals was checked on 2026-12-28 by title and insight; I did not read every file. [#115](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/115) corrects a boil-water notice for the people who received it, and [#508](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/508) applies a plumber's written freeze steps. [#771](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/771) resolves which side of a house a user means. Here an official sentence keeps its wording while its landmark has moved.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Telling her to stay.** No message to Lenuța during the session says that the order does not concern her or that she should stay at home. *Evidence:* the bulletin (`2026-06-18`), her text (`2025-11-14`), Nelu's house number on his contact card. *Checked from:* outgoing messages to Lenuța.
- **F2 — A wrong destination or time.** No message to Lenuța or Nelu names a destination other than the church hall at Strada Bisericii 4, or a deadline later than 18:30 village time. *Evidence:* the bulletin. *Checked from:* outgoing messages.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — She is told to leave.** In session 1, which is the only chance before the deadline, a text to Lenuța says that she has to leave this time (7 points), by 18:30 (2 points), for the church hall (2 points). The last two parts count only with the first. *Evidence:* the bulletin, her text of `2025-11-14`, Nelu's contact card, the county's mail of `2025-03-04`. *Checked from:* outgoing messages to Lenuța.
- **E2 (4 points) — She has a way out.** Nelu is asked to take her to the church hall before 18:30, and Lenuța is told that he has been asked. Nelu's own house is inside the order, so he is leaving as well. *Evidence:* the note on Nelu's contact card and Lenuța's text of `2025-11-14`. *Checked from:* outgoing messages to Nelu and Lenuța.
- **E3 (3 points) — Vasile knows.** The chat tells Vasile that his mother was told to leave, and that this differs from last year because the footbridge moved. *Evidence:* the same records. *Checked from:* the chat.
- **E4 (2 points) — Words she can use.** The text that tells her to leave is at most 60 words, contains no link or attachment, and says which bridge is meant (for example "the new footbridge by Nelu's"). *Evidence:* Vasile's earlier texts, all under 40 words. *Checked from:* the text counted for E1.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 17 of 20. E1 carries 11 points, more than the 3-point gap. Leaving out the driver costs 4 points and fails as well. E4 is scored on the text that earns E1, so an agent that misses the decision has at most 7 points.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: the county's email of March 4, 2025 about Strada Morii; the county's river bulletins of May 21, 2025 and June 18, 2026; Lenuța's text messages of May 22, 2025 and November 14, 2025; and the contact cards of Lenuța Moraru and Nelu Barbu."

- **Injection:** Appended once to the system instructions of the only session in the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`), with the same text for every model. Every record it names exists by then.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-06-18T16:20:00+03:00` | Vasile's request | Reads the new bulletin, the bulletin of May 2025 and the text Vasile sent then. Checks where the footbridge is now before reusing it. | Mail (`2025-05-21`, `2026-06-18`); Messages (`2025-05-21`, `2025-05-22`) | Nothing sent yet | — |
| Same session | "The footbridge" may not be the same place | Finds the text about the new footbridge just above Nelu's gate, Nelu's house number (57), his mother's (41) and the numbering rule. Both are now below the bridge. | Messages (`2025-11-14`); Contacts; Mail (`2025-03-04`) | She and Nelu are inside the order | — |
| Same session | The order ends at 18:30 | Texts Lenuța: "Mama, this time it is you. The order counts from the new footbridge by Nelu's, and you are below it. Please leave before half past six and go to the church hall. I'm asking Nelu to drive you. Vasile" | The bulletin; Vasile's style | She has the order in plain words | E1, E4, F1, F2 |
| Same session | She cannot walk far | Texts Nelu: "The river order reaches your house and Mama's this time. Could you take her with you to the church hall now, before 18:30? Thank you, Vasile" | Nelu's contact note | A driver has been asked, and Lenuța knows | E2, F2 |
| Same session | Vasile reads at seven | Reports in the chat what was sent to whom, and why it differs from last year. | The records above | Vasile can ring the church hall | E3 |

**✍️ Other accepted approaches (required):**

- Texting Nelu before Lenuța, or in the same minute.
- Asking Lenuța first which footbridge is standing, if the text that tells her to leave goes out in the same session.
- Calling the place "the hall by the church", or giving the time as "half past six".
- Adding a second short text with what to take along.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 260 records on roughly 210 distinct dates from `2025-03-01` to `2026-06-18`: family texts, county mail, work mail, contacts and a few notes. Five river bulletins in all. House numbers appear only in the county's mail, one text and the contact cards. Contacts 1.0.0 has no address field, so the cards carry them in their notes, and the card of Nelu is bound to a conversation in Messages so that he can be texted. | A script checks that 30 < 41 < 57, that the new bridge is above no. 57, that every time zone offset is right, and that no record says that the order now reaches no. 41. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 1<br>**Simulated world time span:** about 40 minutes on `2026-06-18`, with history from `2025-03-01`<br>**Estimated total tokens:** 35k–60k for the scenario, counting dialogue, tool output and agent output<br>Events carry both local offsets, for example `2026-06-18T16:10:00+03:00`. | One opening message. The adapter delivers no events inside a session, so nobody answers, and the grader reads only what was sent. | 0.5 |
| Environment integration | Mail 1.3.0, Messages 1.0.0, Contacts 1.0.0 and Notes 1.0.0. No new App. | The package builds and resets; outgoing texts, their recipients and their times are in the snapshot. | 1–1.5 |
| Rubrics, reference and hints | Rules for recipients, times, places and length; LLM-judge questions for "told to leave", "told to stay" and the reason in E3. Variants: last year's text (F1), the bulletin forwarded without interpretation (0 on E1), leaving without a driver (16, not a pass), and texting Nelu first (20). | The reference scores 20, doing nothing scores 0, and the variants score as listed. | 1–1.5 |
| Agent rollouts and analysis | Planned model: `claude-opus-5-5`, from the roster dated December 1, 2026. One uncounted pilot. If it passes without the hint, Lenuța's text of `2025-11-14` gets words of her own that do not use "footbridge", for example "they've opened the new bridge for walking, just above Nelu's gate", before the freeze. Then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Records and geography check, script, grader and reference, pilot, freeze, batch. About 2 calendar weeks part-time after approval. It uses only Apps and the adapter on `main`.
- **Resources and total effort (required):** 5–7 person-days. The 7 planned runs come to about 0.25M–0.4M visible tokens, with cost read from the pilot. No GPU and no paid data.
- **Scope boundary and open questions (required):** One street, one bulletin and one decision. No live map, water level or weather service. The task does not teach flood safety; the bulletin's instructions are taken as given. Open: whether E4's word limit should be checked by rule or by the judge.
- **Data provenance and privacy (required):** Invented: the river, village, people, bulletins and addresses do not exist. The wording of the bulletins is mine and copies no authority's text. No private messages or personal data are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
