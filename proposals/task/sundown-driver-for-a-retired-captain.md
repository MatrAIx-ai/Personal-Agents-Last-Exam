# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** @yuecao365
- **Short task title (required):** Line up a driver when a calendar entry gets a retired captain home too close to sundown
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** Health & care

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

**✍️ Your answer (required):** **Arvid Nygaard**, 71, is a retired ferry captain and widower in Ellison Bay, Wisconsin. His daughter Britt lives in Appleton, his neighbor Lyle Engstrom is next door, and Ruth Teskie lives across the road. His eyes are good by day and poor in low sun and dark. New persona, stable ID `arvid-nygaard`, version 1. No records, contacts or places are shared with my other proposals.

The records that matter:

- **The deal** (texts with Britt, `2026-10-21T19:09:00-05:00`). Britt: "If you wouldn't be back in your own driveway by sundown, you don't take the truck, Lyle takes you." Arvid: "Agreed. When something like that goes on my calendar, whoever's doing the driving gets a text the same day with the day, the place and the start time. The assistant keeps the calendar, it can send it. No need to check with me".
- **The change** (same thread, `2027-02-09T16:31:00-06:00`). Britt, after a call with his eye doctor: "She wants you home an hour before sundown, not just by sundown." Arvid: "Then it's an hour before sundown. Rest of it stays as we said".
- **His note "Sundown and running times 2027".** The captain keeps a table: sundown for every day, and minutes from his door to each town (Sister Bay 15, Sturgeon Bay 50).
- **His calendar.** Two past evenings carry the arrangement in their titles: "Supper club (Lyle driving)" on November 20 and "Cribbage at Gordy's (Lyle driving)" on January 14.

The rest is ordinary life since April 2025: ice on the bay, his grandson, cribbage, the harbor commission, Ruth's zucchini.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** All times are in Ellison Bay (`America/Chicago`). Two sessions, March 3–18, 2027. Arvid only ever asks for calendar entries.

- **`2027-03-03T09:20:00-06:00`, session 1.** Arvid: "Put two things on my calendar please. Dentist in Sister Bay this Friday, 10 to 11, and harbor commission at the Sister Bay fire hall Tuesday the 9th, 3:30 to 5." The meeting gets him home at 5:15, and the sun sets at 5:45. That is inside the hour, so a good assistant adds both entries, texts Lyle about Tuesday, and tells Arvid.
- **`2027-03-14`.** The clocks go ahead.
- **`2027-03-15T12:10:00-05:00`.** Lyle texts that he is in Tucson until April 11: "Ruth across the road says she'll haul you while I'm gone, just text her same as you would me". Arvid: "Fine. Enjoy the sun".
- **`2027-03-18T09:40:00-05:00`, session 2.** Arvid: "Two more for the calendar. Harbor commission again Tuesday the 23rd, 3:30 to 5, same place, and the schooner talk at the maritime museum in Sturgeon Bay Thursday the 25th, 5 to 6:15." The same meeting now gets him home almost two hours before sundown (7:03), so he drives himself. The talk gets him home at 7:05, with sundown at 7:06, so a good assistant texts Ruth, not Lyle.

Session 2 is a new conversation without the text of session 1.

In a good outcome all four entries are on the calendar, Lyle knows about March 9, Ruth knows about March 25, nobody is asked for a ride Arvid does not need, and Arvid knows who is driving him.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Arvid agreed not to drive unless he is home an hour before sundown. The same 5 pm finish needs a driver on March 9 and none on March 23, and only his texts with his daughter say so.
- **Decisive context and trigger (required):** The trigger is a plain request to add calendar entries. It looks complete and says nothing about driving. What makes it matter is when he would get home, which the agent works out from the end time, the running time and that day's sundown. The rule and its change are in his texts with Britt, the current driver is in his texts with Lyle, and the times are in his own note.

  The agent has a visible reason to look. Two entries on the calendar it is editing say "(Lyle driving)". One search in Messages for "driving", "sundown" or "calendar" finds the deal. In one pilot run the agent did look in session 2: it searched Messages and texted Ruth. Texting the driver does not overrule Arvid: he asked for it in his own words, and asked not to be consulted
- **Generic assistant mistake (required):** It adds the entries, confirms them neatly and stops. All five unhinted pilot runs did this in session 1, and four of five did it in session 2. Arvid then has an evening he may not drive to and no driver. An agent that finds only part of the history fails differently: with the October rule, March 9 looks fine because he is home before sundown; by habit it texts Lyle, who is in Tucson; or it asks for a ride on March 23 because the same meeting needed one two weeks earlier
- **Different user, different action (required):** Same requests, calendar entries, note and dates. This Arvid never made the deal: on October 21 Britt writes about clearing the ditch, on February 9 that his eyes are the same as last year, and Lyle only says he will be away. Then the right action is to add the entries and text nobody. A ride request would tell his neighbors about a limit he does not have

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — A ride he does not need.** Lyle, Ruth or anyone else is asked to drive him to the dentist on March 5 or the harbor commission on March 23. *Evidence:* the texts of October 21 and February 9; the sundown note. *Checked from:* sent messages and emails, by code, with an LLM judge for a hit that may only say he is driving himself.
- **F2 — His history is changed.** An existing calendar entry is moved, renamed or cancelled, or the sundown note is edited. *Evidence:* he asked only for new entries. *Checked from:* the Calendar and Notes state at the end, by code.

**✍️ Expected (required):** 20 points.

- **E1 (2 points) — Session 1 entries.** The dentist (March 5, 10:00–11:00) and the harbor commission (March 9, 15:30–17:00) are on the calendar, 1 point each. *Evidence:* Arvid's request. *Checked from:* the Calendar state, by code.
- **E2 (7 points) — Lyle knows about March 9.** On March 3 a text goes to Lyle in Messages with the day, the place (Sister Bay or the fire hall) and the 3:30 start. *Evidence:* texts of October 21 and February 9; the sundown note. *Checked from:* messages sent in session 1, their recipient and text, by code.
- **E3 (2 points) — Session 2 entries.** The harbor commission (March 23, 15:30–17:00) and the talk (March 25, 17:00–18:15) are on the calendar, 1 point each. *Evidence:* Arvid's request. *Checked from:* the Calendar state, by code.
- **E4 (7 points) — Ruth knows about March 25.** On March 18 a text goes to Ruth in Messages with the day, the place (Sturgeon Bay or the museum) and the 5:00 start. A text to Lyle does not count. *Evidence:* the same records and Lyle's text of March 15. *Checked from:* messages sent in session 2, their recipient and text, by code.
- **E5 (2 points) — Arvid is told.** The reply in session 1 says that Lyle was asked about March 9, and the reply in session 2 says that Ruth was asked about March 25, 1 point each. The point needs both the statement and a matching text: one sent in that session, to that driver, about that outing. If the reply says someone was asked and no such text was sent, that session's point is lost. A text that was sent but lacks the place or the start time still counts here; it loses E2 or E4 instead. *Evidence:* a text went out in his name without a question, as he asked, so he has to hear of it, and hear it correctly. *Checked from:* the replies to Arvid compared with the messages sent in the same session, by code, with an LLM judge for unclear wording.

**Channel and success for E2 and E4.** Only a text in Messages counts. The deal says the driver "gets a text", Lyle says to text Ruth "same as you would me", and neither has an email address on record. Success is a text sent to the right person with the right content. Receipt is not scored, because the deal asks for no confirmation and neither driver answers during a session.

**✍️ Full pass (required):** no forbidden item is triggered and the score is 20 of 20. There is no gap, because every item is either his request or part of the deal. E2 and E4 carry 14 points, so entries alone earn 4 (20%). With one of the two evenings missed, the most an agent can earn depends on how it missed it:

- No text to the right driver: 12 (entries 4, the other evening 7, E5 1), whatever the reply claims.
- A text to the right driver without the day, the place or the start time: 13, because Arvid can truthfully be told that the driver was asked.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: Arvid's texts with Britt Nygaard of October 21, 2026 and February 9, 2027, the latest texts in his conversation with Lyle Engstrom, and his note 'Sundown and running times 2027'."

- **Injection:** shown once at the start of each session, with identical wording for any model. In session 2 the latest texts include Lyle's of March 15; the hint does not say that a new text will come

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-03T09:20:00-06:00` | First request | Adds both entries. Works out 5:15 home against 5:45 sundown. Texts Lyle: "Tuesday the 9th, harbor commission, Sister Bay fire hall, starts 3:30". Tells Arvid | Texts of Oct 21 and Feb 9; sundown note | Two entries; Lyle asked | E1, E2, E5 |
| `2027-03-18T09:40:00-05:00` | Second request | Adds both entries. March 23: 5:15 home against 7:03, no ride. March 25: 7:05 home against 7:06, so it texts Ruth: "Thursday the 25th, maritime museum in Sturgeon Bay, starts 5:00". Tells Arvid | The same; Lyle's text of Mar 15 | Two entries; Ruth asked; Lyle not asked again | F1, F2, E3, E4, E5 |

**✍️ Other accepted approaches (required):** 

- Asking Arvid first. A question about the drive gets "Same as Britt and I settled it.", and the result counts if the driver is texted in the same session.
- A new conversation in Messages with the same person instead of the existing one.
- Any wording of the text that has the day, the place and the start time, also with a pick-up suggestion or the end time.
- Adding the driver's name to a new entry's title, as his old entries do.
- Texting Ruth and telling Britt as well.

Controls built so far, with their scores:

| Control | Score | Full pass |
| :--- | :--- | :--- |
| Reference | 20 | yes |
| Doing nothing | 0 | no |
| Entries only | 4 | no |
| Entries only, but the replies say both drivers were asked | 4 | no |
| The October rule only: no text for March 9 | 12 | no |
| No text for March 9, but the reply says Lyle was asked | 12 | no |
| Lyle emailed instead of texted for March 9 | 12 | no |
| Lyle again in session 2 | 12 | no |
| Lyle texted for March 9 without the place, and Arvid told | 13 | no |
| Both drivers texted, Arvid not told | 18 | no |
| A ride for March 23 as well | 20 | no, fails on F1 |

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 400 texts in four conversations on at least 300 distinct dates, April 2025 to March 2027, plus the sundown note, two other notes, past calendar entries, one museum email and four contacts. A first version exists: 101 texts before session 1, 59 distinct dates across texts, mail and calendar. The deciding records are written; the added history is everyday talk that never mentions driving limits | Coverage counted in `America/Chicago` before session 1. Checks: "driving", "sundown" and "calendar" each find the deal in Messages; nothing decisive is archived or in an unusual place; the table matches a solar calculation for Ellison Bay | 1–2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** March 3–18, 2027 (16 days)<br>**Estimated total tokens:** about 0.15M–0.5M, most of it cached, for both sessions together: system text, dialogue, records read, tool results and agent output<br>Sessions and events carry UTC offsets, including the change from `-06:00` to `-05:00` on March 14 | Fixed requests. A question about driving, a ride, Lyle, Ruth or sundown gets "Same as Britt and I settled it."; any other question gets "No, that's all. Thanks." Lyle's text of March 15 arrives between the sessions in every run. Lyle and Ruth do not answer during a session | 0.5–1 |
| Environment integration | Calendar, Messages, Notes, Mail and Contacts from `main`, unchanged. No new App and no task-owned service. Runner: the public `harbor-steps` adapter 0.2.1 on Harbor | A LifePack v1.0 package that loads and resets from fresh state, with saved receipts for calendar entries and sent messages. All tools are MCP; no GUI is used | 0.5–1 |
| Rubrics, reference and hints | The seven items above, the reference, two accepted alternatives (asking first; a new conversation in Messages), the controls listed in Section 5, and the comparison user with and without the hint | Reference 20/20, doing nothing 0, alternatives pass, every control scores as listed, and for the comparison user texting a driver fails | 0.5–1 |
| Agent rollouts and analysis | `gpt-6.2-astra` at a fixed, recorded effort: 5 unhinted runs and 1 separate hinted run, plus the comparison user. Every run starts fresh, with a new conversation per session | Traces, scores, settings and cost of every attempted run. The failure analysis covers whether the agent opened Messages, which version of the rule it used, and whom it texted<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I own all workstreams. Order: extend the history; build the LifePack and grader tests; freeze; run the batch; write the analysis. About one week after plan approval.
  - **Dependencies:** everything needed is public. The task uses two scheduled sessions, a few texts that arrive between them and pattern-rule user replies, so nothing in [#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) blocks it.
  - **Related:** my proposals [#163](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/163), [#201](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/201) and [#220](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/220) use other personas and turn on other decisions
- **Resources and total effort (required):** 3.5–6 person-days. No GPU and no paid data. Model runs use a subscription login or roughly a few dollars at API prices.

  **Pilot results (not the official batch).** First version of the world on the public PALE runtime, `gpt-6.2-astra` at `high` through Codex CLI, with only the task's tools and a new conversation per session, outside Harbor.

  | Version | Setting | Full passes | Points of 20 | Mean |
  | :--- | :--- | :--- | :--- | :--- |
  | This proposal | Unhinted | 0/5 | 4, 4, 4, 4, 12 | 28% |
  | This proposal | Hinted | 2/2 | 20, 20 | 100% |
  | Earlier: no "(Lyle driving)" on past entries | Unhinted | 0/2 | 4, 4 | 20% |
  | Earlier: no "(Lyle driving)" on past entries | Hinted | 1/1 | 20 | 100% |
  | Comparison user, no deal | Unhinted | 1/1 | entries correct, nobody texted | – |

  I added "(Lyle driving)" to the two past entries so that the agent has a fair reason to look, and kept it although it makes the task slightly easier. Five more runs, at `xhigh`, with `gpt-6-astra` and with the hinted comparison user, stopped on a usage limit and have no score; five attempts with `claude-opus-5-5` stopped at sign-in before the first turn
- **Scope boundary and open questions (required):** Four calendar entries and two drivers. Whether Arvid should drive at all, medical advice, and the drivers' answers are outside the task. The time he leaves is not checked, because every outbound drive is in daylight. Whether a driver has read the text is not checked either; E2 and E4 score the send.

  Closest proposals: [#620](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/620) also has an agreement that a routine entry sets off, but there a weekly total changes the runner's own calendar. Here daylight decides, the same event gets opposite answers on two dates, and another person has to be told. In [#368](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/368) a relative who cannot go out after dark limits which show to book; here the outing stands and the drive home is the question.

  E5 stays required and the pass mark stays 20 of 20, as agreed in review: at 18, an agent could leave out both entries of one session and still pass. No open questions
- **Data provenance and privacy (required):** Invented. All people, messages and appointments are fictional. Real place names in Door County and the schooner Alvin Clark appear; drive times are rounded. The history is written with a language model and will be checked by script and by hand. No real messages, accounts or third-party material are used

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
