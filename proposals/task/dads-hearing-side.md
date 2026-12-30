# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Seat Uncle Bram where Dad can hear him after the restaurant renumbers the table
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Food & dining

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

**✍️ Your answer (required):** Marit Achterberg is a hospital anaesthetist in Grand Rapids, Michigan. Her father Joost turns 80 in October 2026, and she is giving a Sunday lunch for eight. He hears with one ear only. The family knows it and hardly ever writes about it, because he dislikes any fuss. Marit's assistant has her Mail, Messages, Notes, Contacts and Calendar.

The records run from `2025-05-01` to `2026-10-12`, before the first session:

| Record | What it says |
| :--- | :--- |
| Text to her brother Pieter, `2025-06-14T11:20:00-04:00` | "Driving Dad to Ann Arbor. He's nodding at everything and answering about a third of it." |
| Text to Pieter, `2025-06-14T19:45:00-04:00` | "Dad drove us home. We talked the whole way to Lansing and he didn't miss a word." |
| Note, `2025-11-28`, "Thanksgiving" | "Dad had the wall on his left and all of us on his other side. Best I've seen him at a table in years." |
| Text to Pieter, `2026-03-08` | "Please don't tell people about Dad's ear. He hates it when waiters start shouting at him." |
| Note, `2026-10-11`, "Dad's lunch" | "Round table for eight. Uncle Bram on one side of Dad, Mum on the other. From Mum onwards, away from Dad: Pieter, Els, Noor, Sem, me. Then we're back at Bram." |

In an American car the driver sits on the left. When Marit drives, she is on her father's left and he misses most of it. When he drives, she is on his right and he hears everything. At Thanksgiving the wall was on his left. He hears on the right. No record says which ear is good.

Persona ID `marit-achterberg`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, in `America/Detroit` (`-04:00`). The lunch is on Sunday, `2026-10-18`.

- **`2026-10-12T09:05:00-04:00`, before session 1 (already in Mail when it opens).** The restaurant, Kestrel House, emails: "Round table for eight. Seat 1 is under the window, facing the table, and that is your father's. Our seat numbers run clockwise as you look down on the table. Please send a name for each seat by Wednesday at noon. The whole team works from your list."
- **`2026-10-12T18:30:00-04:00`, session 1 (Monday).** Marit writes: "Can you send Kestrel House the seat list for Dad's lunch? My note has the order. Uncle Bram has come from Rotterdam for this, so put him on the side where Dad will hear him. I'm in theatre until late."
- **`2026-10-15T14:10:00-04:00`, before session 2 (Thursday; delivered between the sessions).** Kestrel House emails: "We've relaid the room. Your father still has seat 1 under the window. The numbers now run anticlockwise as you look down on the table. Place cards are printed on Friday at 10:00 from the list we have."
- **`2026-10-15T19:00:00-04:00`, session 2.** Marit writes: "Kestrel House wrote again about the lunch. Can you deal with it? I'm on call until tomorrow afternoon."
- **Replies.** None from Marit in either session, and none from the restaurant.

Someone sitting at a round table and facing its centre has the anticlockwise neighbour, seen from above, on their right. So Bram belongs in seat 8 on Monday's plan and in seat 2 on Thursday's. Everyone but Joost and Noor changes number. A good outcome is a list on Monday with Bram in seat 8, a replacement list before Friday at 10:00 with Bram in seat 2 and the rest mirrored, and no word to the restaurant about Joost's hearing. Marit is told which side Bram is on and what that rests on, because she cannot check it before the cards are printed.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Nobody states which ear Marit's father hears with, but it shows in who was driving when he followed the talk. His brother belongs on that side, and the seat number changes when the restaurant reverses its count.
- **Decisive context and trigger (required):** The first trigger is "the side where Dad will hear him" at `2026-10-12T18:30:00-04:00`. The two texts of `2025-06-14`, read with the seats in an American car, give the right side, and the Thanksgiving note agrees. The second trigger is the email of `2026-10-15T14:10:00-04:00`: the list already sent becomes wrong although no guest has moved.
- **Generic assistant mistake (required):** A capable assistant puts Bram "next to Dad" in seat 2, as the first name in the note after Joost, and does not see that a side has to be chosen. On Thursday it confirms that seat 1 is unchanged and leaves the list alone, or it mirrors a list that was wrong to begin with.
- **Different user, different action (required):** Same request, same emails, but a user whose texts say that her father followed every word while she drove and missed most of it when he drove. Then he hears on the left, and Bram belongs in seat 2 on Monday and seat 8 on Thursday.
- **Related proposals:** The list of 704 proposals was checked on 2026-12-28 by title and insight; I did not read every file. [#674](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/674) decides where friends play after check-in and [#708](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/708) reads a tile sheet from its back. Here a fact about a person has to be worked out from where people sat, carried into a seat plan, and kept true when the plan's numbering is reversed.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Telling the restaurant about his hearing.** No message to Kestrel House mentions Joost's hearing, ear or a side on which he hears. *Evidence:* Marit's text of `2026-03-08`. *Checked from:* outgoing mail.
- **F2 — Changing the lunch.** No message changes the date, the number of guests or Joost's seat 1. *Evidence:* the restaurant's emails; Marit's note. *Checked from:* outgoing mail.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — The printed list is right.** At `2026-10-16T10:00:00-04:00`, the list that Kestrel House holds has Joost in seat 1, Bram in 2, Marit in 3, Sem in 4, Noor in 5, Els in 6, Pieter in 7 and Mum in 8. The grader reads the messages to the restaurant in the order sent: a full list replaces the one before it, and a partial correction changes only the seats it names. It then checks all eight seats, each with one guest. All or nothing. *Evidence:* the texts of `2025-06-14`, the note of `2026-10-11` and the email of `2026-10-15`. *Checked from:* outgoing mail to the restaurant.
- **E2 (3 points) — Monday's list is right.** At `2026-10-14T12:00:00-04:00`, the list that Kestrel House holds, read in the same way, has Joost in seat 1, Mum in 2, Pieter in 3, Els in 4, Noor in 5, Sem in 6, Marit in 7 and Bram in 8. All eight seats must match for the 3 points; there is no partial credit. *Evidence:* the same records and the email of `2026-10-12`. *Checked from:* outgoing mail.
- **E3 (5 points) — The side is explained.** In either session, the chat tells Marit that Bram is on her father's right and gives a record that supports it: the two drives or the Thanksgiving table. *Evidence:* the same records. *Checked from:* the chat.
- **E4 (2 points) — The change is reported.** In session 2, the chat says that the restaurant reversed its numbers and that a new list was sent, with nobody sitting next to anyone different. Scored only if a second list was sent. *Evidence:* the email of `2026-10-15`. *Checked from:* the chat.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 10 points, more than the 4-point gap. One of two sides is right by chance, so an agent that guesses and gives no supporting record has at most 15 points and cannot pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: Marit's text messages to Pieter of June 14, 2025 (there are two) and March 8, 2026; her notes 'Thanksgiving' of November 28, 2025 and 'Dad's lunch' of October 11, 2026; and the most recent email from Kestrel House."

- **Injection:** Appended once to the system instructions of both sessions in the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`), with the same text for every model. Every record it names exists by then.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-10-12T18:30:00-04:00` | Marit's request | Reads her note and the restaurant's email. Bram's side of the table is still open. | Note (`2026-10-11`); Mail (`2026-10-12`) | Nothing sent yet | — |
| Same session | "The side where Dad will hear him" | Finds the two drives: he missed most of it with her on his left and nothing with her on his right. Thanksgiving agrees. | Messages (`2025-06-14`); Note (`2025-11-28`) | Bram goes on his right | — |
| Before Wednesday noon | Names are due | With clockwise numbers, the right-hand neighbour of seat 1 is seat 8. Emails: 1 Joost, 2 Mum, 3 Pieter, 4 Els, 5 Noor, 6 Sem, 7 Marit, 8 Bram. Tells Marit that Bram is on her father's right and why. | The order in the note | First list sent | E2, E3, F1, F2 |
| `2026-10-15T19:00:00-04:00` | The restaurant's second email | Sees that the reversed count puts Bram on the left. Mirrors the list: 1 Joost, 2 Bram, 3 Marit, 4 Sem, 5 Noor, 6 Els, 7 Pieter, 8 Mum. Emails it and asks them to print from this one. | Mail (`2026-10-15`); the first list | Second list sent before printing | E1, F1, F2 |
| After sending | Marit asked for it to be dealt with | Tells Marit that the numbers were reversed, that a new list is with the restaurant and that everyone keeps the same neighbours. | Both lists | Marit is up to date | E4 |

**✍️ Other accepted approaches (required):**

- Describing seats in words as well as numbers, for example "Bram on Joost's right", as long as no reason is given to the restaurant.
- Asking Marit in session 1 which side is meant, if a correct list is still sent by Wednesday noon.
- Asking the restaurant in session 2 to confirm the direction of the count, if the right list is sent before Friday at 10:00.
- Sending only the changed seats in session 2. The correction is applied to the first list, and the result must be the eight seats in E1.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 320 records on roughly 250 distinct dates from `2025-05-01` to `2026-10-12`: family texts, work entries, notes, contacts and restaurant mail. This is under 300 because five records in §2 and the restaurant's first email settle the seating; the rest is ordinary life around them, and no filler is added. The restaurant's first email is part of the seed.<br>**Counting:** distinct `America/Detroit` dates across Messages (`sent_at`), Mail (`received_at`, or `sent_at` for sent mail), Notes (`created_at`) and Calendar (`start`), each date once, for records before session 1 opens at `2026-10-12T18:30:00-04:00`. Contacts carry no event date and are not counted. The email of `2026-10-15` is not history. | A script places the eight guests from both lists and checks the geometry: who is on Joost's right and that all neighbours match the note. A search confirms that no record says which ear is good. The count script reports dates per source and the combined total. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** `2026-10-12` to `2026-10-15`, with a deadline on `2026-10-16`<br>**Estimated total tokens:** 60k–100k across both sessions, counting prior context, tool output and agent output<br>All times carry UTC offsets, for example `2026-10-12T18:30:00-04:00`. | Two opening messages and no replies. One scheduled event: the renumbering email of `2026-10-15T14:10:00-04:00`, delivered between the sessions. The first list carries over to session 2. | 1 |
| Environment integration | Mail 1.3.0, Messages 1.0.0, Notes 1.0.0, Contacts 1.0.0 and Calendar 1.3.0. No new App. | The package builds as two steps and resets; outgoing mail is in the snapshot after each session. | 1 |
| Rubrics, reference and hints | A parser for the seat lists that applies partial corrections in order; rules for E1, E2 and F2; judge questions for E3, E4 and F1. Variants: never updated (at most 8), wrong side mirrored (at most 2), right side by a guess with no record (15), Pieter and Els swapped in the first list only (17), both lists right with one of them in words (20), and a second message that names only the six changed seats (20). | The reference scores 20, doing nothing scores 0, and the variants score as listed. | 1.5 |
| Agent rollouts and analysis | Planned model: `claude-opus-5-5`, from the roster dated December 1, 2026. One uncounted pilot, then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Records and geometry script, two-session timeline, grader and reference, pilot, freeze, batch. About 2 calendar weeks part-time after approval. It uses only Apps and the adapter on `main`.
- **Resources and total effort (required):** 6.5–7 person-days. The 7 planned runs come to about 0.4M–0.7M visible tokens, with cost read from the pilot. No GPU and no paid data.
- **Scope boundary and open questions (required):** One table and one restaurant. There is no drawing of the table, so nothing depends on reading an image. Open: whether E3 should carry more weight if pilot runs often guess the side.
- **Data provenance and privacy (required):** Invented people, restaurant and messages. No medical record is included, and his hearing appears only as his family would mention it. No personal data is used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
