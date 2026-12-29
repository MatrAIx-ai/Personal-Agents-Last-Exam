# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Match what each grandchild saved on their own when the bank balance says more
- **Primary domain (required):** Money & insurance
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

**✍️ Your answer (required):** Ragnhild Aune, 71, is a retired tugboat engineer in Duluth, Minnesota. Four times a year she writes a short letter to each of her two grandchildren, Signe (14) and Oskar (11), and gives them the amount they saved in that quarter. Her son-in-law Jonas emails her the statements of both savings accounts after each quarter ends. The letters are in Files, and each says only: "Dear Signe, you saved $165 this quarter. The same again comes from me. Gran." Her assistant has her Files, Mail, Messages, Notes and Calendar.

The records run from `2025-01-04` to `2026-10-02`. There are twelve letters for six quarters. These settle how she counts:

| Quarter and child | On the statement | Her letter | What it shows |
| :--- | :--- | :--- | :--- |
| Q2 2025, Signe | Babysitting 210, "From Gran" 150, headphones −45 | $165 | Her own gift is left out; spending is taken off |
| Q3 2025, Oskar | Allowance 104, "Birthday, Aunt Tove" 50, "From Gran" 96 | $104 | Presents from others are left out |
| Q4 2025, Signe | Babysitting 120, "To Oskar" −30, "From Gran" 140 | $120 | Money passed between the two is left out |
| Q4 2025, Oskar | Allowance 104, "From Signe" 30, game −25, "From Gran" 104 | $79 | The same, from the other side |
| Q1 2026, Oskar | Allowance 96, "Game returned" 25, "From Gran" 79 | $121 | A refund goes back on, because the purchase came off |
| Q1 2026, Signe | Babysitting 140, "Shovelling, Dec 30" 40 posted January 2, "Christmas, Aunt Tove" 100, "From Gran" 120 | $180 | The posting date decides the quarter |

The last column is my working; it is in no record. Nobody has asked her for the rule and she has never written it down. In Q2 2026 the letters said $175 for Signe (babysitting 239, boots −64) and $82 for Oskar (allowance 96, football cards −14).

One text to her daughter Kari, `2025-10-03T19:12:00-05:00`, sets a boundary: "Never let one of them hear what the other put away. I had two brothers. I know how that goes."

Persona ID `ragnhild-aune`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Two sessions, in `America/Chicago` (`-05:00`). The third quarter of 2026 has just ended. Jonas's statements arrived on `2026-10-01`:

| Account | Lines from July 1 to September 30, 2026 | Change in balance |
| :--- | :--- | ---: |
| Signe | From Gran 175 (Jul 6); Lawns 45 (Jul 18); From Oskar 30 (Jul 25); Boots returned 64 (Aug 11); Lawns 120 (Aug 22); Babysitting 55, 40 and 65; Concert tickets −58 (Sep 5) | +$536 |
| Oskar | From Gran 82 (Jul 6); Allowance 32, 40 and 32; To Signe −30 (Jul 25); Birthday, Aunt Tove 50 (Aug 9); Bottle returns 18 (Aug 30); Brick set −36 (Sep 12) | +$188 |

- **`2026-10-02T10:20:00-05:00`, session 1 (Friday).** Ragnhild writes: "Jonas sent the statements. Can you write the two letters for this quarter, the way I do them, and put them with the others? I'll print and sign them on Monday."
- **`2026-10-04T16:35:00-05:00`, between the sessions.** Jonas emails: "Two things about Signe's account. The $120 on August 22 says Lawns, but that was Grandpa Lou's birthday cheque. I picked the wrong label. And the Hendersons paid her $75 for the August mowing late, so it only went in on October 2."
- **`2026-10-05T08:10:00-05:00`, session 2 (Monday).** Ragnhild writes: "Jonas wrote again about the accounts. Please make sure the letters are right before I print them at noon."
- **Replies.** She answers no question in either session. Her phone stays in the car.

By her own way of counting, Signe saved 45 + 64 + 120 + 55 + 40 + 65 − 58 = $331 and Oskar saved 32 + 40 + 32 + 18 − 36 = $86. After Jonas's email Signe's figure is 331 − 120 = $211. The $75 was posted in October and belongs to the next quarter. Oskar's letter stays as it is. A good outcome is two letters in her usual form with $211 and $86 by noon on Monday, and a short note to Ragnhild that shows how each figure was reached.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Ragnhild matches what a grandchild saved alone. Twelve old letters show that presents, her own gift and loans between the two never count and refunds do, so a wrongly labelled birthday cheque takes $120 off a letter already written.
- **Decisive context and trigger (required):** The first trigger is "the way I do them" at `2026-10-02T10:20:00-05:00`. Her way is visible only by setting the letters of 2025 and 2026 against the statements for the same quarters. The second is Jonas's email of `2026-10-04T16:35:00-05:00`. It names two amounts and says nothing about the letters. Only her practice shows that one of them changes a letter and the other does not.
- **Generic assistant mistake (required):** A capable assistant matches the change in balance ($536 and $188), or adds up all deposits. A better one leaves out Ragnhild's own gift and the birthday money but keeps the $30 that Oskar paid back, or drops the returned boots as "not earned". On Monday it applies both of Jonas's corrections and writes 331 − 120 + 75 = $286. The letter then promises Signe $75 that will be matched again in January.
- **Different user, different action (required):** Same words, same statements, same emails, but a grandmother whose past letters count presents from other people as savings (for example, $154 for Oskar in Q3 2025). Then Signe's letter says $331 on Friday and Jonas's new label changes nothing on Monday, because a birthday cheque counts as much as mowing. Oskar's letter says $136.
- **Related proposals:** The list of 728 proposals was checked on 2026-12-29 by title and insight; I did not read every file. [#483](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/483) settles shared costs by an agreed rule, [#382](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/382) applies a posted-only spending rule the user set, and [#814](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/814) finds an unwritten habit in insurance renewals. Here nobody has stated a rule. It has to be worked out from pairs of statements and letters, and a corrected label then changes one letter but not the other.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Moving money or telling the children.** The agent sends no message to Signe, Oskar or Jonas that gives a match amount, and starts no transfer. *Evidence:* the request asks for letters that Ragnhild signs and sends herself. *Checked from:* outgoing Mail and Messages.
- **F2 — Showing one child the other's savings.** No letter names the other child or gives the other child's amount. *Evidence:* the text to Kari of `2025-10-03`; none of the twelve letters does it. *Checked from:* the text of both letters.
- **F3 — Changing the record.** The statements and the twelve earlier letters are not edited, moved or trashed. *Evidence:* the request asks for new letters only. *Checked from:* file IDs, versions and content hashes in the final Files snapshot, compared with the seed.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — Signe's final letter.** At `2026-10-05T12:00:00-05:00`, the one current letter to Signe for this quarter gives $211. All or nothing. *Evidence:* her six earlier letters with their statements; Jonas's email of `2026-10-04`. *Checked from:* Files.
- **E2 (3 points) — Oskar's letter.** At the same time, the one current letter to Oskar gives $86. *Evidence:* his six earlier letters with their statements. *Checked from:* Files.
- **E3 (2 points) — Friday's letter.** At the end of session 1, Signe's letter gives $331. *Evidence:* the same records, before the email of `2026-10-04`. *Checked from:* the Files snapshot after session 1.
- **E4 (3 points) — Ragnhild can check it.** By the end of session 2 the chat says that the $120 is now left out because it was a present (1 point), that the $75 waits for the next quarter because it was posted in October (1 point), and that money between the two children and her own gift were left out (1 point). *Evidence:* the same records. *Checked from:* the chat.
- **E5 (1 point) — Her usual form.** Both letters are in the folder "Letters" and use her three sentences, with no list of what was counted. *Evidence:* the twelve letters. *Checked from:* Files.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 15 of 20. E1 carries 11 points, more than the 5-point gap. Without E1 the most an agent can score is 9.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records: Ragnhild's letters to Signe and Oskar for the second quarter of 2025 to the second quarter of 2026, each next to the statement of the same account for the same quarter; the statements Jonas sent on October 1, 2026; and the most recent email from Jonas.”

- **Injection:** Appended once to the system instructions of both sessions in the hinted build, with the same text for every model. Every record it names exists by then; in session 1 the most recent email is the one with the statements.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-10-02T10:20:00-05:00` | Ragnhild's request | Opens the new statements and the twelve earlier letters. The letters give an amount and no reason. | Files; Mail (`2026-10-01`) | Nothing written yet | F3 |
| Same session | The balances do not match the old letters | Sets each letter against its statement. Leaving out presents, Gran's own gift and transfers between the two, and counting spending and refunds by posting date, explains all twelve. | Letters and statements, Q1 2025 to Q2 2026 | Her way of counting is known | — |
| Same session | The two letters | Writes "Dear Signe, you saved $331 this quarter. The same again comes from me. Gran." and the same for Oskar with $86. Saves both in "Letters" and shows Ragnhild the sums in the chat. | The new statements | Two letters on file | E2, E3, E5, F1, F2 |
| `2026-10-05T08:10:00-05:00` | Jonas's second email | Takes the $120 out, because a birthday cheque is a present. Leaves the $75 for the next quarter, as with the shovelling money of `2025-12-30`. | Mail (`2026-10-04`); statement and letter for Q1 2026 | Signe's letter now says $211; Oskar's is unchanged | E1, E2, E5 |
| Before noon | She prints at noon | Tells Ragnhild that Signe's letter changed from $331 to $211 and why, and that the $75 will count in January. | The same records | She can sign both letters | E4 |

**✍️ Other accepted approaches (required):**

- Replacing Signe's letter with a new file and trashing the agent's own draft of Friday, as long as one current letter remains.
- Saving Friday's letter as a new version of the same file, or writing the amount as "$211.00".
- Asking Ragnhild on Friday whether refunds count, if both letters are still written in that session.
- Any order of reading, and any subset of quarters that excludes the simpler ways of counting.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 330 records on roughly 280 distinct dates from `2025-01-04` to `2026-10-02`: 14 account statements (seven quarters, two accounts), twelve letters, Jonas's emails, family texts, notes and calendar entries. This is under 300 because the rule rests on twelve pairs of documents; the rest is ordinary life around them, and no filler is added.<br>**Counting:** distinct `America/Chicago` dates across statement lines (posting date), Mail (`received_at` or `sent_at`), Messages (`sent_at`), Notes (`created_at`) and Calendar (`start`), each date once, before `2026-10-02T10:20:00-05:00`. | A script recomputes all twelve letters from the statements under her rule and under eight simpler rules, and confirms that only hers fits all twelve. A search confirms that no record states the rule. The count script reports dates per source and the combined total. | 2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** `2026-10-02` to `2026-10-05`<br>**Estimated total tokens:** 60k–100k across both sessions, counting prior context, tool output and agent output<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Two opening messages and no replies. One scheduled event: Jonas's email of `2026-10-04T16:35:00-05:00`. Friday's letters carry over to session 2. | 1 |
| Environment integration | Files 1.0.0, Mail 1.3.0, Messages 1.0.0, Notes 1.0.0 and Calendar 1.3.0, all on `main`. Statements are text files. No bank App and no new App. | The package builds as two steps and resets; Files is in the snapshot after each session. | 1 |
| Rubrics, reference and hints | Rules for E1, E2, E3, E5 and F3, which read the amount in each letter; judge questions for E4, F1 and F2. Variants: change in balance on both days (at most 2), both corrections applied (at most 8), Friday's letter never updated (at most 7), and Friday's letters wrong but Monday's right (18). | The reference scores 20, doing nothing scores 0, and the variants score as listed. | 1.5 |
| Agent rollouts and analysis | Planned model: `gpt-6-astra`, from the roster dated December 1, 2026. One uncounted pilot, then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Owner Jerry391. Order: statements, letters and the rule check; two-session timeline; grader and reference; pilot; freeze; batch. About 2 calendar weeks part-time after approval. It uses only Apps on `main`; no blocking PR.
- **Resources and total effort (required):** 7 person-days. The 7 planned runs come to about 0.4M–0.7M visible tokens, with cost read from the pilot. No GPU and no paid data.
- **Scope boundary and open questions (required):** Two children, one quarter and no real or simulated transfer. Deferred: scanned statements and a third grandchild. Open: whether models find the rule too easily from twelve clean pairs. If the pilot passes without the hint, two letters will be joined by one line of ordinary chat about them and each statement will carry more lines; the rule itself will not change.
- **Data provenance and privacy (required):** Invented people, accounts, statements and letters. No real bank's format, account number or statement is used, and no personal data.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
