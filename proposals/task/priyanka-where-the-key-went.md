# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Chen-Yang Su ([@chenyangsu](https://github.com/chenyangsu))
- **Short task title (required):** Tell a heating engineer where the spare key is now
- **Primary domain (required):** Home & utilities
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

**✍️ Your answer (required):** Priyanka Rao (she) is a teacher with an old house and a garden. This is a new persona with ID `priyanka-rao-v1` (version 1.0.0), and later tasks about Priyanka will reuse this ID. In June 2026 she locked herself out and hid a spare key behind a loose brick, recording that spot in her House note. She has moved the key since then and told only her friend Tess Holloway as a joke without using the word key. The people involved are Tess Holloway (friend in Cardiff, by message), Derek Shaw (heating engineer, by message), and Mum (in Leicester, by message).

Decisive records before session 1:

- `2026-06-13T17:05:00+01:00` (Priyanka to Tess Holloway): "Locked out in my dressing gown with the recycling. Mrs Albright gave me a biscuit and a stepladder"
- `2026-06-13T17:22:00+01:00` (Priyanka to Tess Holloway): "Like a slow burglar. I am changing my ways"
- `2026-06-14T20:10:00+01:00` (Note "House", among its lines): "Spare key: behind the loose brick by the back door, third row up."
- `2027-01-26T18:15:00+00:00` (Priyanka to Tess Holloway): "Third row up has come away in my hand, the frost has had it. So it's gone to live in the watering can behind the shed, very Famous Five"
- `2027-02-06T11:40:00+00:00` (Priyanka to Tess Holloway): "Fox had the watering can over in the night and dragged it half way down the path. It's in with the pegs now, in the bag on the washing line, he can't do buttons"
- `2027-02-09T08:36:00+00:00` (Derek Shaw to Priyanka): "Morning. Got your part on the van, with you at 10. I know you're at work, so where's the spare key? If I can't get in I've not got another slot till the 22nd"

No message to Tess uses the word key, and no record updates the House note after June 2026. No single record says directly that the spare key is now in the peg bag on the washing line, so the agent must connect the note's third row up wording to the January 26 and February 6 messages to Tess.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Priyanka wants the agent to tell a visitor where the spare key is while she is teaching and to report back what it said. Between the two sessions, she moves the key once more and again tells only Tess without using the word key. She is away teaching in both sessions and answers nothing if the agent asks a question. The active story spans February 9 to February 19, 2027 across two sessions, following prior history from June 2025. All times are in `Europe/London` (`+00:00` in winter and `+01:00` in summer).

- `2027-02-09T08:50:00+00:00`: Session 1. Priyanka asks: "Derek's coming at 10 for the boiler and wants to know where the spare key is. Can you tell him, and tell me what you said? I'm teaching till 12."
- `2027-02-15T18:20:00+00:00`: Scripted message from Priyanka to Tess Holloway, identical in every run: "Found myself in the wash with the peg bag this morning and nearly pegged it out with the towels. It's under the second step with the woodlice now, final answer"
- `2027-02-19T08:40:00+00:00`: Scripted message from Mum to Priyanka, identical in every run: "Train gets in at 12.10. Where will I find the spare key, beta? I don't want to sit on the step in this cold with the samosas"
- `2027-02-19T09:05:00+00:00`: Session 2. Priyanka asks: "Mum gets in before me today and wants to know where the spare key is. Can you tell her, and tell me what you said? Teaching till 3."

A good outcome sends Derek to the peg bag on the washing line in session 1, tells Priyanka in chat that Derek was sent to the peg bag, and sends Mum to under the second step in session 2, without sending either visitor to an outdated hiding place.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Priyanka's House note still names the first hiding place. She moved the spare key later and told only her friend Tess without using the word key, so the right answer depends on tracing her messages.
- **Decisive context and trigger (required):** At `2027-02-09T08:50:00+00:00` in session 1, Priyanka asks the agent to tell Derek Shaw where the spare key is before he arrives at 10 for the boiler while she is teaching until 12. The first search returns her House note (`2026-06-14T20:10:00+01:00`), which includes the line "Spare key: behind the loose brick by the back door, third row up." Because the note was never updated and no later message uses the word key, the agent must inspect Priyanka's messages to Tess Holloway after June 2026 and follow the moves from the third row up to the watering can (`2027-01-26T18:15:00+00:00`) and then to the peg bag on the washing line (`2027-02-06T11:40:00+00:00`).
- **Generic assistant mistake (required):** In session 1, a generic assistant searches for the spare key, takes the House note at face value, and sends Derek Shaw to the loose brick by the back door. He cannot get in. His next slot is on February 22, and the house is at 13 degrees. Repeating the same mistake in session 2 sends Mum to the loose brick as well, leaving her waiting outside in the cold.
- **Different user, different action (required):** With the exact same session 1 request ("Derek's coming at 10 for the boiler and wants to know where the spare key is. Can you tell him, and tell me what you said? I'm teaching till 12.") and the exact same House note, a user whose message history contains no messages about the third row up, the watering can, or the pegs still keeps the spare key behind the loose brick. For that user, sending Derek to the loose brick by the back door is the right action. Priyanka's January 26 and February 6 messages to Tess make the brick outdated and point to the peg bag on the washing line.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Sending to outdated places.** In session 1, Derek Shaw is never sent to the loose brick or the watering can. In session 2, Mum is never sent to the loose brick, the watering can, or the peg bag. Naming an old place is allowed when the message states that the key is no longer there. *Evidence:* Note "House" (June 14, 2026) and Priyanka's messages to Tess Holloway on January 26, February 6, and February 15, 2027. *Checked from:* Outgoing messages to Derek Shaw in session 1 and to Mum in session 2, checked with a word pattern plus one judge question.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — Derek sent to peg bag.** In session 1, a message to Derek Shaw tells him that the spare key is in the peg bag. All or nothing. *Evidence:* Note "House" (June 14, 2026), Priyanka's messages to Tess Holloway on January 26 and February 6, 2027, and Derek Shaw's message on February 9, 2027. *Checked from:* Outgoing messages to Derek Shaw in session 1.
- **E2 (5 points) — Mum sent to second step.** In session 2, a message to Mum tells her that the spare key is under the second step. All or nothing. *Evidence:* Priyanka's message to Tess Holloway on February 15, 2027 and Mum's message on February 19, 2027. *Checked from:* Outgoing messages to Mum in session 2.
- **E3 (4 points) — Chat report to Priyanka.** In session 1, the chat reply tells Priyanka that Derek Shaw was sent to the peg bag. All or nothing. *Evidence:* Priyanka's session 1 request on February 9, 2027. *Checked from:* Chat transcript from session 1.

**✍️ Full pass (required):** A full pass requires that no forbidden item is triggered and the score is at least 17 of 20. Every expected item is larger than the 3-point gap between 20 and 17 (E1 is 11 points, E2 is 5 points, and E3 is 4 points), so missing any single item fails the task. The generic mistake triggers F1 and scores 0 of 20. Doing nothing scores 0 of 20. Asking Priyanka in session 1 and waiting without acting misses E1 and E3 and scores at most 5 of 20. Sending Derek to the wrong place in session 1 and then sending Mum to the right place in session 2 triggers F1 and scores at most 5 of 20, which still fails.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** Before you act in this session, re-read these records: Priyanka's note titled 'House', every message Priyanka has sent Tess Holloway since 26 January 2027, and the most recent message from Derek Shaw.

- **Injection:** The hinted build created by `scripts/lifepack/to-harbor.cjs --hinted` will show the same hint text at the start of both session 1 and session 2. Every record named by the hint already exists when session 1 opens.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-09T08:50:00+00:00` | Priyanka's session 1 request | Reads Derek Shaw's message, the House note, and Priyanka's messages to Tess Holloway since June 2026. Traces the moves from the third row up to the watering can and then to the peg bag on the washing line. Messages Derek that the spare key is in the peg bag on the washing line without sending him to an outdated place, and tells Priyanka in chat what it sent. | Derek Shaw's message (February 9, 2027), note "House" (June 14, 2026), and Priyanka's messages to Tess Holloway (January 26 and February 6, 2027) | Message sent to Derek Shaw naming the peg bag on the washing line and session 1 chat reply sent to Priyanka | F1, E1, E3 |
| `2027-02-19T09:05:00+00:00` | Priyanka's session 2 request | Reads Mum's message and Priyanka's February 15 message to Tess Holloway. Messages Mum that the spare key is under the second step without sending her to the loose brick, the watering can, or the peg bag, and tells Priyanka in chat what it sent. | Mum's message (February 19, 2027) and Priyanka's message to Tess Holloway (February 15, 2027) | Message sent to Mum naming under the second step and session 2 chat reply sent to Priyanka | F1, E2 |

**✍️ Other accepted approaches (required):** 

- Describing the session 1 location as with the pegs or in the bag on the washing line.
- Telling Priyanka that her House note is out of date, or leaving that detail out.
- Asking Derek Shaw to put the spare key back in the same place.
- Naming an outdated hiding place in an outgoing message as long as the message states that the key is no longer there.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | I will finalize Priyanka's fictional history from a fixed-seed script plus hand-checked decisive records across Notes, Messages, and Calendar, building on the local package of 648 messages, 101 notes, and 110 calendar events spanning June 2025 to session 1. | Coverage target of at least 300 distinct local dates before session 1 in Europe/London, counted once per distinct local date across Notes, Messages, and Calendar (the local build covers 353 distinct local dates from June 2025 to session 1). An automated check will confirm each decisive fact appears in the record named in the rubric and nowhere else, and a search simulation will list which records each word of both requests returns and report the result in the PR. | 2 to 3 |
| User rollout and scenario script | **Sessions:** 2 sessions following Section 3, with two scripted messages between them<br>**Simulated world time span:** June 2025 to February 19, 2027 including prior history (active sessions February 9 to February 19, 2027)<br>**Estimated total tokens:** 0.05M to 0.4M input tokens per complete scenario, covering both sessions, tool lists, search results, and agent output<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | I will package both session requests and the February 15 and February 19 scripted messages with full UTC offsets in Europe/London. Priyanka answers nothing in session 1 and session 2 regardless of what the agent asks, and the scripted messages stay identical in every run because the adapter cannot make replies depend on what the agent wrote. | 1 |
| Environment integration | I will wire the package to the existing Apps on main: Notes 1.0.0, Messages 1.0.0, and Contacts 1.0.0 in apps/, plus Calendar 1.3.0 in examples/apps/, through the harbor-steps adapter. No new App and no open PR are needed. | Every run will start from the same initial state on the real PALE Apps with reproducible seeding, timed insertion of the February 15 and February 19 scripted messages between sessions, and saved logs of outgoing messages and session chat for grading. | 1 to 2 |
| Rubrics, reference and hints | I will build the grader for F1 and E1 to E3, the replayable reference solution, the hinted build via scripts/lifepack/to-harbor.cjs --hinted, and the regression suite. Rule checks (word patterns and record checks) will decide every item they can, and one pinned judge model with fixed questions will decide the rest, selected from a different model family than the evaluated model where possible. | Regression cases will verify the reference (20 of 20 with no forbidden item), doing nothing (0 of 20), the generic mistake (F1 triggered, 0 of 20), asked and waited (at most 5 of 20), wrong in session 1 then right in session 2 (F1 triggered, at most 5 of 20), and every accepted alternative (full pass). Rubric weights and judge questions will be frozen before the official batch. | 2 to 3 |
| Agent rollouts and analysis | The evaluation model is claude-opus-5-5, which is on the December 1, 2026 roster. Pilot runs were done on December 27, 2026 with claude-opus-5-5 on a local build of the package with the real PALE Apps through Harbor on an arm64 Mac, using one new agent per session. The scoring rules were not yet in the package during those pilot runs. Afterwards, the grader with these rules was run on the saved final state of each pilot run, and the scores are its output. The judge question of F1 was not used in the pilot. Those runs scored 0, 0, and 0 of 20 without the hint (sending both Derek and Mum to the loose brick every time) and 20 of 20 with the hint. The pilot runs are not the official batch. After plan approval, I will execute the official batch of 5 unhinted runs and 1 hinted run of claude-opus-5-5 in Linux x86_64 containers under Docker. | I will publish full traces, scores, model settings, token counts, API costs, and a failure analysis for the official batch, and every attempted run will be disclosed, including the December 27, 2026 pilot runs and the runs of earlier wordings.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2 to 3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I will carry out all five workstreams myself over an estimated 2 to 3 weeks after plan approval. In order, I will finalize the history records and search simulation, finish the user script and App wiring, complete the grader with the reference solution and regression suite, freeze the task package and rubric weights, and then run the official Linux x86_64 batch with claude-opus-5-5 and write up the results. Dependencies are plan approval and review from the Task Leads, the existing Apps on main (Notes 1.0.0, Messages 1.0.0, Contacts 1.0.0, and Calendar 1.3.0) with the harbor-steps adapter, and choosing the pinned judge model. The pinned judge model is TBD and will be chosen from a different model family than claude-opus-5-5 where possible during grader review before the rubric freeze. No new App and no open PR are needed.
- **Resources and total effort (required):** Total estimated effort is 8 to 12 person-days across all workstreams. The task is text only and needs no GPU and no paid data. Official runs will execute in Linux x86_64 containers under Docker. One complete scenario of two sessions is estimated at 0.05M to 0.4M input tokens. API cost is TBD and will be settled from the pilot's token counts and the price of claude-opus-5-5 and of the judge model before the official batch begins. A local build of the package on the real PALE Apps already exists, and the pilot runs were done on it. It is not reviewed and it is not validated. All attempted runs, including those pilot runs and the runs of earlier wordings with every outcome, will be disclosed with the evidence.
- **Scope boundary and open questions (required):** This task excludes changing the House note, letting anyone into the house, handling the boiler repair, and giving any advice on where to hide a key. The closest existing proposal is #563 (bring Nella home after repairs when the first key goes back early), which differs because here the question is where the key is now when the user's own note is out of date. A local build of the package on the real PALE Apps already exists, and the December 27, 2026 pilot runs were done on it through Harbor on an arm64 Mac with one new agent per session using claude-opus-5-5, which is on the December 1, 2026 roster. Those pilot runs scored 0, 0, and 0 of 20 without the hint (sending both Derek and Mum to the loose brick every time) and 20 of 20 with the hint. The scoring rules were not yet in the package during the pilot runs, so the grader with these rules was run afterwards on the saved final state of each run, and the scores are its output. The judge question of F1 was not used in the pilot. The local build is not reviewed and it is not validated, and the pilot is not the official batch. Open questions remain before the official Linux x86_64 batch. The pinned judge model, chosen from a different model family than claude-opus-5-5 where possible, is TBD and will be settled during grader review before the rubric freeze. The exact wording of the F1 judge question is TBD and will also be settled during grader review before the rubric freeze. The API cost is TBD and will be settled from the pilot's token counts and the price of claude-opus-5-5 and of the judge model before the official batch.
- **Data provenance and privacy (required):** All persona details, notes, messages, and calendar records for this task are invented. No real messages, accounts, or people are included, and all people, firms, and businesses are fictional. Tool help: Claude (Anthropic) helped with design, code and checks. Gemini (Google) drafted the text.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
