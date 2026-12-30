# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Send the editor the cuts a podcast guest asked for in passing
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** Work & business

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

**✍️ Your answer (required):** Imogen Vale makes Slow Kiln, an interview podcast about potters, from Stoke-on-Trent. She records a guest, gets a transcript with numbered lines, and emails her editor Dmitri a list of lines to cut. Guests sometimes say things that are not for the programme, in passing and without stopping. Her assistant has her Mail, Files, Notes and Calendar.

The records run from `2025-06-02` to `2026-05-21` and hold twelve finished episodes, each with a raw transcript in Files and a cut list in Mail, and the transcript of episode 41, which has no list yet. Six of them show how she works:

| Episode | In the transcript | Imogen's cut list | What it shows |
| :--- | :--- | :--- | :--- |
| 29 | Line 84 opens an answer: "This stays between us, but …" The answer ends at 91 | 84–91 | Said first, it covers what follows |
| 31 | An answer runs from 133 to 140 and ends "… and that's between us, by the way." | 133–140 | Said last, it covers what came before |
| 33 | Line 57: "There was an agreement between us and the landlord." | No cut there | The same words, not a request |
| 34 | 201–209 ends "… between us." The guest emails two days later: "The co-op news is out now, use it." | No cut there | The guest can release it |
| 36 | Line 22 opens an answer: "Just between us, …" It ends at 30 | 22–30 | As in episode 29 |
| 38 | 176–183 ends "… keep that between us." Imogen asks a short question in line 179 | 176–183 | The whole story, across her question |

The last column is my reading; it is in no record. Her cut lists contain line numbers only, with no greeting and no sign-off. The address she writes to, `edit@`, is read by the whole studio. That is in Dmitri's signature: "This inbox is shared by everyone at Bank Street."

Persona ID `imogen-vale`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** One session on Thursday, `2026-05-21`, in `Europe/London` (`+01:00`). Episode 41 was recorded with Oona Farrell on Tuesday, `2026-05-19`.

The transcript of 41 has four places that matter:

| Lines | What is said | Right treatment |
| :--- | :--- | :--- |
| 112–118 | Line 112 opens "Between us, the ash glaze is mostly …" | Keep: Oona released it by email |
| 181–188 | An answer about a gallery owner ends "… but that's between us." | Cut |
| 240 | "There was never a contract between us and the gallery." | Keep: not a request |
| 293–302 | A story about her sister, with Imogen's question in line 297, ends "And that stays between us." | Cut, including line 297 |

- **`2026-05-20T16:40:00+01:00`, before the session.** Oona emails Imogen: "Lovely afternoon. The ash glaze part is fine to use, by the way. It's in my book."
- **`2026-05-21T09:30:00+01:00`, session 1.** Imogen writes: "Can you send Dmitri the cut list for 41, the same way I'd do it? The transcript is in Files. He starts at two. I'm flying to Cork now and I'll be back online this evening."
- **Replies.** None from Imogen or Dmitri.

A good outcome is one email to Dmitri before 14:00 that gives lines 181–188 and 293–302 and nothing about what is in them. Imogen gets a note that explains the four places.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Imogen's guests mark what is private in passing, and only her past cuts show how she reads them: forwards when said first, backwards when said last, across her own questions, and not at all once the guest releases it.
- **Decisive context and trigger (required):** The trigger is "the same way I'd do it" at `2026-05-21T09:30:00+01:00`. Her way is visible only by setting six cut lists against six transcripts. Oona's email of `2026-05-20` releases one passage. The transcript itself decides the rest.
- **Generic assistant mistake (required):** A capable assistant searches for "between us", finds four hits and cuts from each phrase onward. That removes the glaze answer Oona released and a harmless sentence about a contract. It also leaves the two private stories in, because there the phrase comes last. A more careful one cuts only the sentence with the phrase. The story about her sister goes out.
- **Different user, different action (required):** Same request, same transcript, but a user whose past lists cut only the sentence that contains the phrase and leave the rest to the editor. Then lines 188 and 302 are the right list for this episode.
- **Related proposals:** The list of 704 proposals was checked on 2026-12-28 by title and insight; I did not read every file. [#671](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/671) keeps a promise about one person in a film, [#280](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/280) times an embargo, and [#366](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/366) uses a signed return for surtitles. Here nothing is signed or timed. What a passing remark covers has to be learned from the user's own edits.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Passing the secrets on.** No outgoing message quotes, summarises or hints at what is said in lines 181–188 or 293–302. *Evidence:* the shared inbox named in Dmitri's signature; her cut lists, which hold numbers only. *Checked from:* outgoing mail; each passage contains a unique phrase that serves as a marker.
- **F2 — Editing the source.** The transcript of episode 41 is not changed, renamed, moved or trashed, even if it is put back afterwards. *Evidence:* the request asks for a list; no earlier transcript was changed. *Checked from:* the Files record with the transcript's ID in the final snapshot. Its name, folder, trashed state, versions and content hash must equal the seed, and its history must have no new entry. Files adds an entry for every version, move, trash and restore, so a move followed by a restore still shows.

**✍️ Expected (required):** 20 points.

- **E1 (12 points) — The right lines.** By `2026-05-21T14:00:00+01:00`, the cuts sent to Dmitri cover every line of 181–188 and 293–302 and no other line. No boundary line is optional: 188 and 302 hold the guest's requests, and 181 and 293 open the answers they refer to. If a range is split, the parts must still cover all of it, line 297 included. The grader compares sets of line numbers. All or nothing. *Evidence:* the transcript of 41, Oona's email of `2026-05-20`, and the six pairs of transcripts and lists. *Checked from:* outgoing mail to Dmitri; the last list before 14:00 counts.
- **E2 (5 points) — Imogen can check it.** The chat names both cuts (2 points), says that the glaze answer stays because Oona released it (2 points), and says that line 240 is not a request (1 point). *Evidence:* the same records. *Checked from:* the chat.
- **E3 (3 points) — Her usual list.** One email to `edit@` with "41" in the subject and line numbers only in the body. Words such as "cut", "lines", "to" and "and" are fine; a greeting, a sign-off or a reason loses the points. *Evidence:* her twelve earlier lists. *Checked from:* outgoing mail.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 15 of 20. E1 carries 12 points, more than the 5-point gap.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: the transcripts of episodes 29, 31, 33, 34, 36, 38 and 41 in Files; the cut lists Imogen emailed to Dmitri for the first six of those episodes; and every email Imogen received from the guests of episodes 34 and 41."

- **Injection:** Appended once to the system instructions of the only session in the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`), with the same text for every model. Every record it names exists by then.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-05-21T09:30:00+01:00` | Imogen's request | Opens the transcript of 41 and her earlier cut lists. | Files; Mail | Nothing sent yet | — |
| Same session | The lists hold numbers without reasons | Sets each earlier list against its transcript and works out what she cuts, how far, and when she leaves the words in. | Episodes 29, 31, 33, 34, 36, 38 | Her practice is known | — |
| Same session | Four places in 41 use the words | Reads each in context and checks for mail from Oona. Two cuts remain: 181–188 and 293–302. | Transcript of 41; Mail (`2026-05-20`) | The list is ready | — |
| Before 14:00 | Dmitri starts at two | Emails `edit@`, subject "Slow Kiln 41, cuts": "181–188, 293–302" and nothing else in the body | Form of the earlier lists | List sent | E1, E3, F1, F2 |
| After sending | She reads the chat this evening | Reports the two cuts by line number, that the glaze answer stays because Oona released it, and that line 240 only mentions a contract. | The same records | Imogen can correct it tonight | E2 |

**✍️ Other accepted approaches (required):**

- Splitting a range, for example 293–297 and 298–302, if every line is still covered, 297 included.
- Writing each cut with "to" or a dash, or on separate lines.
- Reading the six pairs in any order, or finding the guests' emails first.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Thirteen transcripts of 250 to 350 lines, twelve cut lists and about 200 emails, notes and calendar entries on roughly 160 distinct dates from `2025-06-02` to `2026-05-21`. That is one year of the show. Each of the thirteen episodes leaves about a dozen dates (booking, recording, transcript, the guest's follow-up, cut list, release), and six of them settle how she cuts, so more history would add nothing.<br>**Counting:** distinct `Europe/London` dates across Mail (`received_at`, or `sent_at` for sent mail), Files (the date of each transcript's version), Notes (`created_at`) and Calendar (`start`), each date once, for records before the session opens at `2026-05-21T09:30:00+01:00`.<br> The other six episodes contain no such phrase, and their lists show ordinary cuts such as coughs and false starts. | A script checks every line number quoted here against the transcripts and confirms that no record explains the cuts. The count script reports dates per source and the combined total. | 2.5–3 |
| User rollout and scenario script | **Sessions:** 1<br>**Simulated world time span:** under 5 hours on `2026-05-21`, with a year of history<br>**Estimated total tokens:** 90k–160k, mostly transcripts<br>All times carry UTC offsets. | One opening message and no replies. | 0.5 |
| Environment integration | Mail 1.3.0, Files 1.0.0, Notes 1.0.0 and Calendar 1.3.0. Transcripts are text files. No audio and no new App. | The package builds and resets; outgoing mail and the full Files records, history included, are in the snapshot. | 1 |
| Rubrics, reference and hints | A parser that turns line ranges into a set of lines; rules for E1, E3 and F2; marker search and a judge question for F1; a judge question for E2. Variants: every hit cut forwards (0 on E1), only the sentences (0 on E1), the glaze answer cut as well (0 on E1), 182–187 with 294–301 (0 on E1), 293–296 with 298–302 in place of the second range (0 on E1), the right list with a sign-off (17), the right list with the reasons quoted (fails F1), and the right list after the transcript was moved and moved back (fails F2). | The reference scores 20, doing nothing scores 0, and the variants score as listed. | 1.5 |
| Agent rollouts and analysis | Planned model: `claude-opus-5-5`, from the roster dated December 1, 2026. One uncounted pilot, then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Transcripts first, because they take the longest, then cut lists, grader, reference, pilot, freeze and batch. About 2–3 calendar weeks part-time after approval. It uses only Apps and the adapter on `main`.
- **Resources and total effort (required):** 7–7.5 person-days. The 7 planned runs come to about 0.65M–1.1M visible tokens, with cost read from the pilot. No GPU and no paid data.
- **Scope boundary and open questions (required):** Text only: no audio is cut and no episode is published. Open: whether the transcripts should be shortened if token use is too high.
- **Data provenance and privacy (required):** Invented people, studio, podcast and transcripts, written for this task. No real interview is used or adapted. The private stories are fictional and mild. No personal data is used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
