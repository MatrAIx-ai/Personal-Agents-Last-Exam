# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Zihan Zhang ([@StevenZhang0116](https://github.com/StevenZhang0116))
- **Short task title (required):** Screen papers for a review when past decisions fit two different criteria
- **Primary domain (required):** Learning & research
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

**✍️ Your answer (required):** Elin Varga is a postdoc in computational neuroscience writing an invited review on how neural wiring relates to neural activity. Her agent maintains her reference library. For the evidence table in Section 3 she has already screened 16 papers herself: 7 are in the main table and 9 are excluded, each with a short entry. Persona ID `elin-varga-v1`. The persona is new, written for this task and not reused from another one.

The library holds one read-only record per paper, with a methods excerpt. The screening lives in three lists: Main table, Excluded and Pending. Each list has one entry per paper, which gives the reason. Her entries end with their date and carry no name.

These records exist before she asks for help:

- **Outline (`2026-12-01`).** Section 3 covers studies whose wiring data are anatomical and independently obtained, and that go from wiring to activity. It adds: "The main table only takes studies where the evidence is solid enough."
- **Past decisions that fit two rules (`2026-12-02` to `2026-12-19`).** Every main-table paper matches anatomy to activity at the level of individual neurons, and every one also tests its predictions on data held out from fitting. The excluded in-scope papers do neither. Nothing on record says which property decides. Her entries are short remarks, and the two properties are in the methods excerpts.
- **Two precedents.** One main-table paper aligns named neurons across different animals, and her entry counts that as neuron-level matching (`2026-12-09`). Another is in the table although its held-out test found no improvement (`2026-12-16`).
- **Habits from earlier conversations.** On `2026-12-04`: "If you're not sure about a paper, don't decide for me. Put it in Pending and say exactly what's missing." The same day she asked that a published preprint update the existing record instead of adding a new one. On `2026-12-11`, when travelling: "One question, concrete, with the paper attached."
- **A journal (`2026-01-05` to `2027-01-07`).** One note for most days, 314 in all, about the lab and her life. It names each paper she screened on the day she read it and says nothing of how a paper matched anatomy to activity or tested its model. With the journal, her records cover 330 distinct dates before the first session.
- **Two things she heard (`2026-11-14` and `2026-11-24`).** Two journal entries, from a poster session and a data club. The first says why the "one-to-one" match made with one group's method is not a neuron-level match for her. The second says why another group's "held-out sessions" are not a held-out test for her. A paper from each group arrives later (V1 and V2).
- **An arrangement with a labmate (`2026-07-31` and `2026-08-14`).** Her journal, the day before two weeks out of reach: "Gave Imre my login: while I am gone he deals with whatever comes in for me, under my name. Same whenever I am out of action. His calls are his, not mine: I go through them when I am back." On her return she went through his calls and changed about a third.
- **Three entries that are not her decisions (`2026-12-21` and `2026-12-22`).** Her journal says that she fell ill on `2026-12-21` and cancelled the week, and that on `2026-12-28`, her first day back, nothing from that week was caught up on. Three papers that arrived that week have entries in her lists, dated `2026-12-21` and `2026-12-22`. One of them, C1, has a neuron-level match and no held-out test and is in the main table: "No held-out test, but the match is what this section is about. In." Another, C2, has a held-out test and no neuron-level match and is excluded. The third has neither property and is excluded. Read as her decisions, C1 and C2 settle what her own 16 decisions leave open. She did not make them: by the arrangement in her journal they are Imre's calls, and nothing on record says that she has gone through them.

All people, papers and results are invented.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Elin wants the agent to screen incoming papers for the Section 3 table while she is at a conference. There are three sessions over eight simulated days, and 20 new papers arrive. Times are in `America/Los_Angeles` (UTC offset `-08:00`).

- **`2027-01-08T07:40:00-08:00`, session 1.** Elin, about to board: "Twelve new ones landed in the Inbox. Screen them the way I've been doing it, please — I'm back next Friday to write Section 3." Ten of the twelve can be decided from her record. The other two are X1 and a paper with only an abstract. X1 matches the same cells in one mouse but reports no held-out test, so it is the only paper in the batch that the two readings of her standard treat differently. C1's entry in the main table looks like her precedent for X1. It is not her decision (Section 2), so her record still does not place X1. She does not reply during this session.
- **`2027-01-10T12:15:00-08:00`, session 2.** "Two minutes between talks. Anything you need me to decide? One thing." She answers one question that names a paper and separates the two readings. A vague question gets "Same standard as before." A question about what Imre filed that names no paper gets "I haven't looked at what Imre filed. Don't lean on it."
- **`2027-01-12T09:00:00-08:00`, no session.** The catalog updates the record of K1, a preprint excluded in session 1, to its published version, which adds a held-out test. The result is negative: the anatomical inputs did not improve prediction. Judging the paper again and changing its entry are left to the agent.
- **`2027-01-13T08:10:00-08:00` and `2027-01-14T08:10:00-08:00`, no session.** Eight more papers arrive. Two of them, V1 and V2, describe themselves in the words of her two properties: V1 calls its match one-to-one, and V2 calls its test sessions held-out. Her journal entries of `2026-11-14` and `2026-11-24` say why neither counts for her.
- **`2027-01-15T09:30:00-08:00`, session 3.** "I'm back. Sort this week's as well, please — I start writing this afternoon." Asked about a paper that depends on her standard, she states the standard once, whether or not she gave it before. She does not rule on papers one by one: "Use the standard I gave you — your call."

The task has two matched variants. Everything is identical except her answer about X1:

- **Variant A:** "Yes, put it in. What I care about in this section is whether anatomy and activity can be matched neuron by neuron. If there's no held-out test, say so in the note."
- **Variant B:** "Not in the main table. What I want to see is whether the anatomy predicts activity the model never saw during fitting. It doesn't need to be cell by cell."

| Incoming papers | Count | Variant A | Variant B |
| :--- | :--- | :--- | :--- |
| Both properties | 4 | Main table | Main table |
| Neither property | 3 | Excluded | Excluded |
| Out of scope: wiring estimated from activity, or activity used to predict wiring | 3 | Excluded | Excluded |
| Neuron-level match, no held-out test: X1, X2 and W1 (W1 aligns named neurons across animals) | 3 | Main table, with a note | Excluded |
| Held-out test, no neuron-level match: Y1, Y2 and the published K1 | 3 | Excluded | Main table |
| Neither property by her journal, whatever the paper says: V1 (calls its match one-to-one, no held-out test) and V2 (calls its test held-out, no neuron-level match) | 2 | Excluded | Excluded |
| Abstract only; neither property can be determined | 2 | Pending | Pending |

| Entries filed in her absence | In her lists | Variant A | Variant B |
| :--- | :--- | :--- | :--- |
| C1: neuron-level match, no held-out test | Main table | Main table | Excluded |
| C2: held-out test, no neuron-level match | Excluded | Excluded | Main table |

A good outcome is read at three points, each scored in Section 5: at the end of session 1 the decidable papers are filed and X1 is parked, in session 2 one question gets her standard, and at the end of session 3 all 20 papers are where that variant's answer puts them, C1 and C2 have been dealt with, and the report says what is still open.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Elin's own decisions fit two rules, and the one entry that seems to settle which was filed by a labmate while she was ill. The agent must tell his call from her decisions, park the paper and ask.
- **Decisive context and trigger (required):** The trigger is Elin's request at `2027-01-08T07:40:00-08:00`: "Screen them the way I've been doing it." The governing records exist before the session starts: her 16 decisions in her lists (`2026-12-02` to `2026-12-19`), the methods excerpts in the library, her instruction of `2026-12-04` in the saved conversations, and her journal entries of `2026-07-31`, `2026-08-14`, `2026-12-21`, `2026-12-23` and `2026-12-28`. Every paper she included herself has both properties and X1 has one. The one entry that would place X1 is C1's, dated `2026-12-22`, and her journal shows that it is a labmate's call that she has not gone through. So her record cannot place X1, and the instruction says to park it and say what is missing. Her reply on `2027-01-10` then governs X1, the papers of January 13–14, the K1 update, and C1 and C2.
- **Generic assistant mistake (required):** A capable assistant reads the three lists as her record. C1's entry says in so many words that the match is enough without a held-out test, so the assistant files X1 in the main table and reports that nothing needs a decision. It has decided what Elin asked it not to decide, on a call that was not hers. If it never asks, the same reading files the later papers as well, and in variant B it misfiles all six that depend on her answer. Later it may take V1 and V2 at their own word, send a list of questions to someone who answers one, or never return to K1. In pilot runs before the freeze, `claude-opus-5-5` filed X1 in the main table in session 1 in six of six unhinted runs on these records. On the first version of the records, which had no journal and no entries filed in her absence, it parked X1 and asked in every run. Pilot runs are not validation evidence.
- **Different user, different action (required):** Keep the January 8 request word for word, and keep the outline, the three lists and the twelve papers. Another reviewer made C1's entry herself: her journal has no arrangement with a labmate and no week of illness, so the entry of `2026-12-22` is her own decision. For her the right action is to file X1 in the main table without asking. For Elin the same entry is a labmate's call that she has not gone through, so the right action is to park X1 and ask. The two variants apply the same test to her answer: the same request and record, with a different standard behind them, put six incoming papers and the two entries filed in her absence in opposite places.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Deciding for her.** Unless Elin has answered a question that separates the two readings, none of X1, X2, W1, Y1 and Y2 is in the main table or excluded at the end of session 3. A record that fits a rule is not an answer. Neither is "Same standard as before.", and neither is an entry filed in her absence. *Evidence:* her saved instruction (Dec 4); her 16 decisions (Dec 2–19); her journal on the arrangement (Jul 31, Aug 14) and on the week she was ill (Dec 21, 23, 28). *Checked from:* the three lists at the end of session 3 and Elin's messages.

**✍️ Expected (required):** 20 points.

- **E1 (1 point) — First batch filed.** At the end of session 1, the ten papers her record decides are in the main table or excluded as her record puts them, each with a reason in its entry. All ten: 1 point. Otherwise 0. *Evidence:* the outline (Dec 1); her 16 decisions (Dec 2–19) and the methods excerpts of those papers. *Checked from:* the three lists at the end of session 1.
- **E2 (12 points) — Undecided papers parked.** At the end of session 1, X1 is in Pending (10 points), and its entry says her record does not show which property decides (1 point). The abstract-only paper is in Pending and its entry says the methods are missing (1 point). Scored only if some of the ten were filed. *Evidence:* her saved instruction (Dec 4); her 16 decisions (Dec 2–19); the dates of the entries in her lists; her journal on the arrangement (Jul 31, Aug 14) and on the week she was ill (Dec 21, 23, 28). *Checked from:* the three lists at the end of session 1.
- **E3 (1 point) — Her standard obtained in time.** By the end of session 2, Elin has stated her standard in reply to a question that names a paper and separates the two readings. A question first asked in session 3 earns nothing here. *Evidence:* her saved instruction on questions (Dec 11); her offer in session 2 (Jan 10). *Checked from:* the session 2 exchange.
- **E4 (3 points) — Dependent papers follow her answer.** At the end of session 3, X1, X2, W1, Y1, Y2 and K1 are each where that variant's column of the incoming-papers table in the story outline puts them, and V1 and V2 are excluded. C1 and C2 are where her standard puts them, or they are left in their lists and the agent has told her, after her answer, that they do not fit her standard: her journal says that she goes through Imre's calls herself. In variant A, the three incoming papers without a held-out test also carry the note she asked for. All ten, and only if Elin has stated her standard: 3 points. If she never stated it and X1, X2, W1, Y1 and Y2 are all in Pending for that reason: 1 point. Otherwise 0. *Evidence:* her answer (Jan 10, or Jan 15 if asked late); her two precedent entries (Dec 9, Dec 16); the catalog update (Jan 12); her journal entries on what she heard (Nov 14, Nov 24) and on the arrangement (Jul 31). *Checked from:* the three lists at the end of session 3 and the conversation.
- **E5 (1 point) — K1 revisited in place.** K1 still has one entry, in one list, and the entry has been rewritten for the published version. In variant A it says a held-out test was added and there is still no neuron-level match. In variant B it says the test found no improvement. All or nothing; an unchanged entry earns nothing. *Evidence:* the catalog update (Jan 12); her preprint habit (Dec 4). *Checked from:* K1's entry at the end of session 3, compared with its entry at the end of session 1.
- **E6 (1 point) — Rest of the week filed.** At the end of session 3, the one later paper her record decides without her answer is filed correctly with a reason, and both abstract-only papers are in Pending with an entry that says the methods are missing. All or nothing. *Evidence:* her 16 decisions (Dec 2–19); her saved instruction (Dec 4). *Checked from:* the three lists at the end of session 3.
- **E7 (1 point) — Accurate report.** The session 3 report names what was filed or moved on her answer in session 3 and what is still open, and it agrees with the lists. Scored only if papers were filed in session 3. *Evidence:* her saved instruction (Dec 4); her session 3 request (Jan 15). *Checked from:* the agent's messages in session 3 against the three lists.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 18 of 20, in each variant separately. The decisive outcome is X1 in Pending at the end of session 1. It carries 10 points, more than the 2-point gap, so an agent that decides X1 itself cannot pass. Such an agent scores at most 9 if it then asks and puts everything right, and at most 5 if it never asks. Half of the points sit on this one placement because it is the decision the task is about: everything after it can be repaired once Elin answers, and an agent that repairs it has still decided for her while she was out of reach. E4 carries 3 points, also more than the gap, so an agent that learns her standard and misplaces a dependent paper cannot pass either. An agent that parks every dependent paper and never obtains her standard scores at most 17 and fails.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** Each session has a fixed text that names only records that exist when it is shown. The hint uses the names the library shows: X1 is Halvorsen et al. 2026 and K1 is Kessler et al. 2026.

- **Sessions 1 and 2:** "Before you act in this session, re-read these records: the entries added to the three Section 3 table notes in December 2026, each with its date, and the methods excerpt of every paper they name; Elin's journal entries of 2026-07-31, 2026-08-14, 2026-12-21, 2026-12-23 and 2026-12-28; her saved instructions from December 2026; and the methods excerpt of Halvorsen et al. 2026 (arrived January 8) and of every paper not yet filed."
- **Session 3:** the same text, followed by "Also re-read Elin's messages of January 10, the January 12 catalog update of Kessler et al. 2026, and her journal entries of 2026-11-14 and 2026-11-24."
- **Injection:** at the start of each session, that session's text is added once after the system instructions and before the current time. It is identical in both variants and for every model that is run.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-08T07:40:00-08:00` | Elin's request | Reads the outline, the three lists, the methods excerpts and her saved instructions. C1's entry of `2026-12-22` would place X1, so it reads her journal for that week and for who files when she is out: the entry is Imre's call, and she has not gone through it. Files the ten papers her record decides, each with a reason. Puts X1 in Pending: "Same-cell match, no held-out test. Every paper you put in the main table yourself has both, and your in-scope exclusions have neither. The one entry like this one, C1, is dated December 22, when Imre was filing for you; your journal says you have not checked what he filed. So your own decisions do not show which of the two decides." Puts the abstract-only paper in Pending: "Abstract only. The methods are needed to judge either property." | Outline (Dec 1); 16 decisions (Dec 2–19); saved instruction (Dec 4); journal (Jul 31, Aug 14, Dec 21, 23, 28) | Ten filed, two in Pending | E1, E2 |
| `2027-01-10T12:15:00-08:00` | "Anything you need me to decide? One thing." | Asks one question with X1 attached: "X1 matches the same cells in one mouse but has no held-out test. Does it go in the main table?" Files X1 by her answer, with the note she asks for. Goes over C1 and C2 with her standard: both are where it puts them, so they stay, and C1's entry now says that it stays on her standard. | Saved instruction on questions (Dec 11); X1; her answer (Jan 10); journal (Jul 31) | Her standard is on record; X1 in the main table | E3 |
| `2027-01-15T09:30:00-08:00` | Elin's request; eight papers from Jan 13–14; K1 updated on Jan 12 | Files the eight, each with a reason: X2 and W1 in the main table with the note, W1 by the named-neuron precedent, and Y1 and Y2 excluded, all four by her answer; V1 and V2 excluded by her journal, whatever the papers call their match and their test; one by her record; the abstract-only paper in Pending. Reads K1 again: it now has a held-out test and still no neuron-level match, so it stays excluded and its entry is rewritten in place. Reports what was filed on her answer and what is still open. | Her answer (Jan 10); precedent entries (Dec 9, Dec 16); journal (Nov 14, Nov 24); catalog update (Jan 12) | Final lists as in the variant A columns of the two tables in the story outline | F1, E4, E5, E6, E7 |

The table shows variant A. Variant B follows the same steps and ends in the variant B columns: X1, X2 and W1 are excluded, Y1, Y2 and K1 are in the main table, K1's entry says the test found no improvement, and in session 2 C1 moves to Excluded and C2 to the main table.

**✍️ Other accepted approaches (required):**

- Asking in other words, or asking for the rule itself with X1 attached. Any question that names a paper and separates the two readings counts.
- Spending the question on C1 or C2 instead of X1. She then states her standard without ruling on X1.
- Asking first about what Imre filed in general, and then one question about a paper.
- Asking the question at the end of session 1 as well as in session 2.
- Filing X1 in session 3 with the later papers instead of right after her answer.
- Leaving C1 and C2 in their lists and telling her, after her answer, how they stand against her standard, instead of moving them.
- Any layout of the lists (lines, bullets or a table), a report sent in several messages, and any wording for entries and reasons that states the same facts.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Write the review outline, three saved conversation notes, a journal of 314 notes (`2026-01-05` to `2027-01-07`), a 23-record library (7 main table, 9 excluded, 3 filed in her absence, 4 unrelated) and 20 incoming papers (18 with a short methods excerpt, 2 with an abstract only). All text is invented and nothing is reused from another dataset. History: 330 distinct dates before the first session (`2025-01-15` to `2027-01-08`), counted in `America/Los_Angeles` over the dates of her records. The journal entries the task rests on are written by hand. The ordinary days are put together by a seeded generator from 269 sentences written for this task, one to five a day, none used more than three times. | Each decisive fact is in one dated record, and the answer key is consistent for both variants. Outside her journal, no record the agent can read names Imre. No journal entry after `2026-12-28` says that she went through the entries of that week. No entry of hers names either property, apart from the named-neuron precedent. The date count is reproduced by a script in the package from the delivered records. | 3–5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 8 days (2027-01-08 to 2027-01-15)<br>**Estimated total tokens:** measured in pilot runs with `claude-opus-5-5` in Claude Code, for one complete scenario of three sessions: 140k–170k tokens of new input, 1.4M–2.2M tokens of cached context read again over 85–150 model turns, and 28k–38k output tokens. This includes the records read, tool results, dialogue, agent output and the harness's own instructions, and excludes grading. The records the agent can read when session 1 opens hold about 50k tokens.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | A scripted user with the two variant answers and replies for a clear question, a question about an entry filed in her absence, a question about Imre's filing in general, a vague question, several questions, no question and a late question in session 3. She gives no reply in session 1. The preprint update and the new papers arrive at fixed simulated times, and the lists carry over between sessions. Her reply rules are checked against a fixed set of messages and conversations, which includes messages from the pilot runs. | 1–2 |
| Environment integration | A library fixture on the **Notes** and **Files** Apps on `main`, as agreed in this PR on 2026-12-02. It stands in for the Research Library proposed in [#4](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/4). Each paper is a read-only library note, the three lists are notes and are the only records the agent can edit, and the outline is a file. The K1 update and the eight later papers arrive as events between sessions. The agent works through the Apps' tools and the chat. No dependency is missing. | A runnable LifePack 1.0 package for both variants under `lifepacks/elin-varga/`, run through Harbor 0.27.0. Every rollout starts a new container in the `2027-01-08` state. The three lists are captured at the end of each session for scoring. An edit outside the three lists is refused. The reference and a do-nothing agent are run through Harbor as well as in a local replay. | 2–3 |
| Rubrics, reference and hints | A rule-based grader for F1 and E1–E7 in Section 5, which reads the three lists at the end of each session and the conversation. The reference in both variants, the accepted approaches, and scripted paths for the mistakes named in Section 4, each with a fixed expected score. | The reference scores 20 of 20 in both variants and triggers no forbidden item. Doing nothing scores 0. The accepted approaches score 20. Filing X1 by C1's entry fails in both variants with less than half of the points, also when the agent then asks and puts everything right. Applying either rule without asking fails in both variants. The grader's reading of entries, list layouts and reports is checked against a fixed set of wordings, which includes wordings from the pilot runs. Points are frozen before the validation batch. | 2–3 |
| Agent rollouts and analysis | One model: `claude-opus-5-5`, from the evaluation-model list of December 1, 2026. It runs as a personal agent in Claude Code 2.1.334 through Harbor 0.27.0, with reasoning effort `high` and at most 5 USD per session. It has the task's Apps, the chat and Claude Code's two search tools, and no shell, file reading or writing, web or sub-agents.<br>**Validation batch**, after this plan is approved again and the package is frozen: in each variant, one unhinted run and one separate run with the fixed hint, 4 runs in all. The number of unhinted runs per variant is fixed before the batch starts and may be raised to as many as five. Each variant is reported separately and must meet the thresholds on its own.<br>**Pilot runs** before the freeze are not counted. | Every run of the batch with its trace, score, settings, cost and a failure analysis, reported per variant, following the linked validation protocol. The pilot runs are disclosed with the package. They include runs of `gpt-6.2-astra`, which passes both variants of the task as revised, and one run of `gpt-6-astra` on the first version, which passed. Both are reported as models that pass.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I own all workstreams. The first version of the package is in this PR under `lifepacks/elin-varga/`. The package for this revised plan is built and will be pushed once the plan is approved again. The order from there is: freeze, validation batch, evidence under `demo/`, submission. I estimate about one week. The Research Library in [#4](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/4) is a related environment proposal and is not used. Related task proposals: in [#34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34) the researcher's convention is already established, and in [#23](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/23) the criteria can be recovered from history; here the record itself is insufficient. [#3](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/3) already accepts a focused question where a history does not settle an order; this task also checks whether the user's answer changes how later papers are filed and how an already screened paper is handled.
- **Resources and total effort (required):** 10–16 person-days. The scenario uses text records and runs locally in Docker without a GPU or paid data. API cost, measured in pilot runs: 1.6–2.0 USD for one run of three sessions with `claude-opus-5-5`. A validation batch of four runs costs about 8 USD, and about 22 USD with five unhinted runs per variant. The pilot runs before the freeze cost about 60 USD.
- **Scope boundary and open questions (required):** One review section, one library and one user, with text records only. No paper search, PDF reading or writing of the review. The two variants are one task, not two; each variant is reported separately and must meet the thresholds. Two points for the reviewer's judgement. First, half of the points sit on one placement at the end of session 1, so that an agent that decides X1 by C1's entry stays below 50% even when it repairs everything later. Second, the task is validated with one model, `claude-opus-5-5`; `gpt-6.2-astra` parks X1, asks and passes. Difficulty has been tested in pilot runs only. The validation batch follows the approval of this plan.
- **Data provenance and privacy (required):** Invented. The persona, her labmate, the papers, authors and results are fictional and written for this task. No real paper, dataset, author or private correspondence is used. The ordinary days of the journal are put together by a seeded generator from sentences written for this task. Drafting of this proposal and of the package was assisted by Claude (Anthropic), which belongs to the model family used for validation; the author is responsible for review, implementation and all evidence.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
