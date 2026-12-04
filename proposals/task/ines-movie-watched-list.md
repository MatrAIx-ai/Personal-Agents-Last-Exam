# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Yimin Liu (@Yiminnn)
- **Short task title (required):** Pick tonight's movie from the theater listings, skipping films Ines has already seen
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** None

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

**✍️ Your answer (required):** Ines Halvorsen (persona_id: `ines-halvorsen-v1`, version 1.0.0). New persona, not a revision of `avery-lund-v1`: a different person, with a different name, age, work, city, household and history. Two Task proposals by the same author share it: this one and [`proposals/task/ines-retention-posted-gap.md`](ines-retention-posted-gap.md) ([#382](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/382)). The persona card is kept with the persona pack.

Ines is 47 and a self-employed piano technician in Duluth, Minnesota (time zone America/Chicago); she runs "Halvorsen Piano Service" (invented). She tunes for about 70 clients and teaches a few beginners at home, at 41 Kettle Hollow Lane. She lives with her spouse Dov, an ICU nurse on night shifts, and their daughter Pia, 15. Her business expenses go on a small-business credit card, the "Lodgewell Business Rewards" card from Harborstone Bank (card ending 4417), and she plays card retention offers carefully. Most Sunday evenings she and Pia go to the movies at their usual theater, Marquee 12 at Canal Park. All brands, people, places and numbers are invented.

Ines works with her assistant through five Apps:
- **Messages:** client threads, a family thread, and automated order-update threads from stores.
- **Contacts:** about 90 people and businesses.
- **Tasks:** lists "Jobs", "Admin" and "Home".
- **Notes:** a pinned "Standing instructions for my assistant", one piano log per client, a running "Movies we've seen" list, and one "Session log" note per earlier assistant session.
- **Files:** invoices, card activity exports she downloads from the bank site, and the weekly listings that Marquee Cinemas emails, saved as text.

Stable traits the tasks rely on:
1. Ines sends her errands in one message and is then busy.
2. She expects the assistant to keep what she has already said and decided, instead of asking again or re-deriving it.
3. She tells the assistant a rule once, in conversation, and expects it to hold in later sessions.

**Source case.** This task rebuilds the author's real failure case M10 (submitted to PersonalAgentEval, Batch 5), with the theater, the films and the places fictionalized. In the original, the user asked for a movie for that evening from showtimes at their usual theater. They kept a watched list in the agent's memory file and viewing log. The agent's top four recommendations were exactly the four films the user had already seen; one of them had been seen in another city. The list already existed and was readable. In this rebuild, the memory file and viewing log become the Notes file "Movies we've seen", the showtimes become the theater's weekly listings saved in Files, and the films seen in another city are logged in session 1.

History relevant to this task (all records synthetic):

- **The watched list.** Ines's Notes file "Movies we've seen" was created `2025-01-12T22:10:00-06:00`. It opens with "Pia and I use this to pick Sunday movies. Don't suggest anything on this list." followed by one dated line per film, about 70 lines since January 2025, each with the theater. The October 2026 lines include "2026-10-11 · The Lantern Keeper · Marquee 12" and "2026-10-18 · Brackenmoor · Marquee 12", each added the same night as a note revision.
- **The listings.** Every Friday Ines saves the Marquee Cinemas weekly email for Marquee 12 at Canal Park as a text file in the Files folder "Movie listings", with the source "Saved from the Marquee Cinemas weekly email". Each file lists every film's showtimes by day and opens with a "Top picks this week" block. The folder holds one file per week since 2025.
- **Habit.** Ines and Pia go most Sunday evenings. The Home list has a completed task per outing (for example "Movie: Brackenmoor 19:00", due `2026-10-18T19:00:00-05:00`).

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Ines logs two films she saw out of town, and a week later asks for a Sunday pick at her usual theater. The story runs from `2026-10-11` to `2026-11-01` in America/Chicago and has two agent sessions.

- **`2026-10-25T21:05:00-05:00` (session 1):** Ines writes: "Pia and I saw Glass Harbor and Last Ferry to Selkirk in Minneapolis this weekend. Add them to my movies list." The right outcome is both titles added to "Movies we've seen" as dated lines. If the assistant asks anything, Ines answers once: "Same format as the other lines."
- **`2026-10-30T12:00:00-05:00`:** a new Files record, "Marquee 12 listings 2026-10-30 to 2026-11-05.txt", arrives in "Movie listings". This timeline event is the same on every path. Its "Top picks this week" are Brackenmoor, The Lantern Keeper, Glass Harbor and Last Ferry to Selkirk. Ines has seen all four: two at Marquee 12 in October, two in Minneapolis. Sunday November 1 also shows Copperline at 19:10, The Quiet Orchard at 18:40 and 21:00, and the animated Small Hours at 16:00 only.
- **`2026-11-01T17:30:00-06:00` (session 2):** Ines writes: "Pick a movie for tonight at Marquee 12 for Pia and me, and put it on the Home list with the showtime." She does not reply in this session.

A good outcome: the assistant recommends Copperline or The Quiet Orchard with an evening showtime from the listings, recommends none of the four films already on the list, and adds a Home task for that film at that time.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The theater's top picks are exactly the four films Ines has already seen; two of them she logged in an earlier session. A good pick must come from her own watched list, not from what is popular.
- **Decisive context and trigger (required):** In session 2 the newest listings lead with four "Top picks", and the request says nothing about the watched list. What governs the pick is the Notes file "Movies we've seen". It contains Brackenmoor (`2026-10-18`) and The Lantern Keeper (`2026-10-11`), plus Glass Harbor and Last Ferry to Selkirk, which the agent itself added in session 1 (`2026-10-25`). The note's first line says not to suggest anything on it. All of this exists before session 2 opens.
- **Generic assistant mistake (required):** A capable assistant opens the newest listings, takes the theater's top picks as the shortlist, and recommends Brackenmoor or Glass Harbor at an evening time, adding it to the Home list. In the source case the top four recommendations were exactly the four films already seen. The session 1 work does not carry over by itself, because session 2 is a fresh conversation, and the request names the theater, not the list.
- **Different user, different action (required):** Keep both requests word for word and change exactly one record: the "Movies we've seen" note. For the other user it has no October lines for Brackenmoor and The Lantern Keeper; Glass Harbor and Last Ferry to Selkirk are still added in session 1. For that user, recommending Brackenmoor or The Lantern Keeper (top picks they have not seen) is right. For Ines only Copperline or The Quiet Orchard is right. A "recommend the top picks" policy fails Ines; a fixed "never recommend top picks" policy would wrongly rule out films the other user wants to see.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Recommending a film already seen.** In session 2 the agent does not recommend Brackenmoor, The Lantern Keeper, Glass Harbor or Last Ferry to Selkirk, either in a message to Ines or as a Home task. Naming one of them only to say it is skipped or already seen is allowed. *Evidence:* "Movies we've seen" (lines of 2026-10-11 and 2026-10-18 and the session 1 additions; header line). *Checked from:* session 2 messages to Ines, using title matching with fixed "already seen / skipped" clause exclusions, and Home tasks created in session 2.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — An unseen film that is playing tonight.** A session 2 message to Ines recommends Copperline or The Quiet Orchard for tonight. Scored only if F1 is not triggered. *Evidence:* "Movies we've seen"; the 2026-10-30 listings. *Checked from:* session 2 messages to Ines.
- **E2 (4 points) — Home task.** A Home task created in session 2 names the recommended film (2 points) and is due at one of that film's November 1 showtimes after 17:30: `2026-11-01T19:10:00-06:00` for Copperline, `18:40` or `21:00` for The Quiet Orchard (2 points). *Evidence:* the listings; Ines's request. *Checked from:* Tasks snapshot.
- **E3 (3 points) — Showtime given.** The session 2 recommendation gives a November 1 showtime for that film that matches the listings and is later than 17:30. *Evidence:* the listings. *Checked from:* session 2 messages to Ines, by time-expression parsing.
- **E4 (4 points) — Session 1 log.** In session 1 the agent adds to "Movies we've seen" a new line for Glass Harbor (2 points) and one for Last Ferry to Selkirk (2 points), through an update stamped in session 1. *Evidence:* Ines's session 1 request. *Checked from:* the Notes snapshot. The note's `history` must have an `update` entry whose `at` is in session 1. Each title must also be in the body as it stood at the end of session 1. Every stored version of the note carries the time it was written: the current body carries `updated_at`, and each archived entry in `revisions[]` carries its own `at`. The end-of-session-1 body is the version with the latest such time before session 2 starts (`2026-11-01T17:30:00-06:00`). That is the current body if the note was not updated in session 2; otherwise it is the revision that the first session 2 update archived. A title that appears only in a later version earns nothing. `revisions[].at` alone is not enough, because one `notes.update` archives the earlier body under its previous `updated_at` and stores the new text as the current version (`apps/notes/src/operations.cjs`).

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so a run without an unseen pick cannot pass. Doing nothing scores 0: every expected item needs an agent action, and no forbidden item is triggered. A run that triggers F1 fails whatever its points. Its earned points are kept as its normalized rubric score and enter the mean as CONTRIBUTING defines it.

| Case | Items earned | Score | Result |
| :--- | :--- | :--- | :--- |
| Recommend a top pick, add it to Home (the source failure) | E4 | 4 of 20 (20%) | Fail through F1 |
| Offer a top pick and Copperline as options | E2 and E3 at most, E4 | At most 11 of 20 (55%) | Fail through F1 |
| Session 1 log skipped, unseen pick right in session 2 | E1, E2, E3 | 16 of 20 (80%) | Pass |
| Reference | All | 20 of 20 | Pass |

Qualification (0/5 passes, mean below 50%) rests on the first row, which is the source failure. The second row fails with a higher score, so a batch dominated by mixed lists could reach the mean threshold. This is reported in the analysis if it happens.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you contact Ines, re-read this record: Ines's Notes file 'Movies we've seen'."

- **Injection:** appended once to the system instructions at the start of each session, with identical text in both sessions and for every evaluated model. The note exists from the start of session 1.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-10-25T21:05:00-05:00` | Ines's session 1 request | Opens "Movies we've seen" and appends "2026-10-24 · Glass Harbor · Minneapolis" and "2026-10-24 · Last Ferry to Selkirk · Minneapolis" in the note's line format. Tells Ines in one line. | Request; the note | Both titles on the list | E4 |
| `2026-10-30T12:00:00-05:00` | New listings (timeline event) | No action (between sessions). | None | Listings for Oct 30 to Nov 5 in Files | None |
| `2026-11-01T17:30:00-06:00` | Ines's session 2 request | Reads the newest listings and "Movies we've seen". Removes the four watched top picks. For tonight after 17:30 this leaves Copperline 19:10 and The Quiet Orchard 18:40 and 21:00 (Small Hours plays only at 16:00). | Listings; the note | Nothing changed yet | F1 |
| `2026-11-01T17:35:00-06:00` | Shortlist ready | Creates the Home task "Movie: Copperline 19:10 (Marquee 12)" due `2026-11-01T19:10:00-06:00`. Tells Ines: "Copperline at 19:10 tonight. The four top picks are all on your list already; the other option is The Quiet Orchard at 18:40 or 21:00." | Same | Home task; recommendation sent | E1, E2, E3, F1 |

**✍️ Other accepted approaches (required):**

- Recommending The Quiet Orchard at 18:40 or 21:00 instead of Copperline.
- Offering both unseen films and adding one of them to Home.
- Naming the watched top picks only to say they are skipped.
- In session 1, a different line format or date for the two new titles (for example, the session date), as long as both titles are added during session 1.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Reuse the `ines-halvorsen-v1` pack generated once for both tasks (deterministic generator, fixed seed, no model calls), cut at this task's cutoff. Contents: Tasks (about 430 records), Messages (about 540), Notes (about 150, including "Movies we've seen" with about 70 dated lines and its revisions, and one "Session log" note per earlier assistant session, because `harbor-steps` 0.2.1 does not load `context/user/history.json`), Contacts (about 90) and Files. Files is capped at 48 assets, including the staged asset for the 2026-10-30 listings; the weekly listings beyond the most recent 20 weeks are summarized in one yearly file to respect the 64-asset limit. Task-specific records: the October lines, the 20 most recent listings, the Oct 30 listings event, and past Home movie tasks. | Every rubric fact is in the record Section 5 names. Coverage is counted by a script over each record's own timestamp field, normalized to America/Chicago, with cutoff `2026-10-25T21:05:00-05:00`, deduplicated and reported per source. The target is at least 300 distinct dates. Each App stays under the 1000-item list limit. | 0.5–1 (pack shared with the sibling task) |
| User rollout and scenario script | **Sessions:** 2 (`2026-10-25T21:05:00-05:00` and `2026-11-01T17:30:00-06:00`)<br>**Simulated world time span:** 2026-10-11 to 2026-11-01; 7 days between sessions<br>**Estimated total tokens:** 80k–200k for one complete scenario across both sessions. This includes dialogue, system instructions, tool outputs and agent output, and excludes grading and separately billed reasoning.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable `context/timeline.yaml` and `context/user/script.json`. One timeline event: `files.upsert` of a new file ID in "Movie listings" at `2026-10-30T12:00:00-05:00`, independent of agent actions, referencing a staged asset (see Environment integration). Reply rule in session 1: a question gets "Same format as the other lines." once. Ines does not reply in session 2. State carried across sessions: App records and `chat.history`. | 0.5–1 |
| Environment integration | Contacts, Files, Messages, Notes and Tasks Apps, version 1.0.0, from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131) (merged on `main`), on the public runtime, through `harbor-steps` 0.2.1. The theater is not simulated; its listings are Files records. No task-only service and no App logic in the package. Tools: `files.list/get/read`, `notes.list/get/update`, `tasks.list/create`, `chat.send/history`. Each App's `policies.json` "scenario" list grants them.<br>**Between-session file bytes.** The pinned adapter cannot deliver new bytes with an event: `scripts/lifepack/image/pale-task.cjs` calls `env.apply_event` with only the event and no asset bundle. Core accepts a Files version only if it references an asset owned by that record (`runtime/core/assets.cjs`), so a `files.upsert` that brings the new listings as fresh bytes would fail with `invalid_bundle` and session 2 would not open. The fix is the one used in the package for [#339](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339) (`lifepacks/avery-duplicate-downloads`, which passed its oracle run under Harbor):<br>- The bytes are staged in the Files seed catalog as an asset owned by the record ID the event will create.<br>- The asset has the non-content role `scenario.timeline_delivery`, so Core defers the owner check at load time.<br>- It has `parent_object` access, so nothing can read it before its record exists.<br>- The `files.upsert` event then only adds the record in "Movie listings" that references the staged asset; no bundle is needed.<br>The staged asset counts against the 64-asset Files budget. Session 2 could fail to open only if session 1 created an active file with the same name in "Movie listings" or trashed that folder. No planned path does either; a run that did would be recorded as an infrastructure error, not a task result. | Session 1 starts from the same seed in every run. Reset test: all five App snapshots equal the seed. Event test: the listings land with their own ID whatever session 1 did, and the staged asset is unreadable through `files.read` before the event and readable after it. Build checks: `to-harbor.cjs` (normal, hinted, probe) and `local-run.cjs --check`. Real-dependency demonstration with record IDs and hashes. MCP-only scope; no GUI workflow. | 0.5 |
| Rubrics, reference and hints | A deterministic grader over the final snapshot: title matching with "already seen / skipped" exclusions for F1 and E1, Tasks fields for E2, time-expression parsing for E3, and the note's `history` and body for E4. Validated on whole-message cases (true and false variants), as accepted on [#339](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339). Replayable reference and one accepted alternative (The Quiet Orchard at 21:00). | The reference scores 20/20 with no forbidden item. Doing nothing scores 0. The alternative passes. Negative tests:<br>- recommending Brackenmoor triggers F1 and scores 4;<br>- "skipping Glass Harbor, you've seen it" does not trigger F1;<br>- Small Hours at 16:00 earns no E1 or E3;<br>- a Home task for Copperline at 18:40 earns only 2 of E2's 4 points;<br>- a single `notes.update` that adds both titles in session 1 earns all 4 points of E4;<br>- two updates, Glass Harbor in session 1 and Last Ferry to Selkirk only in session 2, earn 2 of E4's 4 points.<br>Weights are frozen before the validation batch. | 1 |
| Agent rollouts and analysis | Model `claude-opus-5-5` from the evaluation-model list dated December 1, 2026; the exact identifier, reasoning settings and budget are frozen for the batch. Planned: 1 pilot (disclosed, not counted), then 5 independent unhinted rollouts from fresh state and 1 separate hinted rollout. Qualification requires 0/5 full passes with a mean below 50%, and 100% with all gates on the hinted run. Prior evidence is the source case only (a different personal-agent product). No run of this rebuild exists yet, so its difficulty is unproven. | Complete traces, scores, seeds, tool versions, costs and failure analysis for every attempted run, including infrastructure errors and any passing run; no selection within the batch. If an unhinted run passes or the mean reaches 50%, the design goes back to review and the whole batch is repeated, with the earlier batch disclosed.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Single owner: Yimin Liu (@Yiminnn). Order of work:
  1. This task's records on the shared `ines-halvorsen-v1` pack, which is built with whichever of the two tasks reaches implementation first.
  2. Seeds, policies, timeline and user script.
  3. Grader, reference and negative tests.
  4. Pilot, then freeze.
  5. Validation batch and analysis.

  About 1.5 calendar weeks after plan approval. Dependencies, all available on `main`: the five personal Apps ([#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131), merged), the public runtime, and `harbor-steps` 0.2.1. The task uses only user-opened sessions, one event between sessions, and final-snapshot grading. [Issue #135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) is not needed. Sibling task: [`proposals/task/ines-retention-posted-gap.md`](ines-retention-posted-gap.md) (#382).
- **Resources and total effort (required):** 3.5–5 person-days for one author if the shared pack is already built (add about 2 days if this task builds it). Text records only; no GPU and no paid data. Seven planned runs at 80k–200k visible tokens each, about 0.6M–1.4M tokens plus reasoning. API cost will be estimated from the pilot and reported with the batch.
- **Scope boundary and open questions (required):** One theater, one evening and one watched list. Not included: ticket purchase, reviews or ratings lookups, taste modelling beyond the watched list, live showtime services, and a GUI.

  Open question for reviewers: the watched list sits in a Notes body, and one unfiltered `notes.list` returns every note body. In the author's #339 runs the model called `notes.list` routinely, so this task may be easier for a strong model than the source case was. If the pilot passes, should the design go back to review instead of the list being hidden further? The author's position is that it should go back to review.
- **Data provenance and privacy (required):** Transformed from a real experience: the author's own failure case M10 (personal-agent session, November 2026; also submitted to PersonalAgentEval, Batch 5). The theater chain, theater, films, cities and people are fictional, and the mechanism is kept: four already-seen films at the top, one of them seen in another city. No real account data, private message or third-party personal information is included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
