# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Chen-Yang Su ([@chenyangsu](https://github.com/chenyangsu))
- **Short task title (required):** Pass on the wind at the lake when the user writes where it is going
- **Primary domain (required):** Weather & outdoors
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

**✍️ Your answer (required):** Nessa Corrigan (she) is a 47-year-old potter near Mullingar, Ireland. This is a new persona (`nessa-corrigan-v1`, version 1.0.0), and later tasks about her will reuse the ID. Her shed looks over Lough Carrow, and on race Sundays she notes the wind there at about 09:30 for the sailing club. She writes a wind by where it is going, the way the flag points. Everyone else names a wind by where it comes from. She also drives the club's safety boat. Marek Zielinski takes over as race officer in January 2027. The race on 17 January is his first, and he has never had a reading from her. The people involved are Donal (her brother, by message) and Marek Zielinski (race officer, by message). All records below exist before session 1, and the three lake log notes hold 31 Sunday lines in the same form.

- Note "Lake log spring 26", updated `2026-06-28T09:31:00+01:00`, among its lines: "Sun 8 Mar  S, strong, spray over the slip" / "Sun 17 May  E, fresh, short chop"
- Note "Lake log autumn 26", updated `2026-10-25T09:31:00+00:00`, among its lines: "Sun 30 Aug  N, light"
- Note "Lake log winter 26-27", updated `2027-01-17T09:31:00+00:00`: "Sun 8 Nov  NE, strong, white tops" / "Sun 29 Nov  S, fresh" / "Sun 6 Dec  E, steady" / "Sun 13 Dec  W, strong, white tops" / "Sun 3 Jan  NE, fresh, short chop" / "Sun 17 Jan  NE, steady, white tops past the island"
- Note "Safety boat", updated `2026-10-04T17:45:00+01:00`: "Launching: SW or S, go from the quarry slip, because the club slip takes the full slap. Anything else, club slip." / "Fuel can: green locker, key on the hook by the kettle." / "Kill cord: top drawer. Radio: channel 37."
- `2026-03-08T12:10:00+00:00` (Nessa to Donal): "That's come straight down off Iceland this morning. I can't feel my face and the glaze buckets have skins on them"
- `2026-05-17T11:40:00+01:00` (Nessa to Donal): "Pure Atlantic today, it blew in over Galway and I swear I can taste the salt in my tea"
- `2026-08-30T10:50:00+01:00` (Nessa to Donal): "Soft as a hairdryer out here this morning, somebody in Spain left a door open"
- `2026-11-08T13:15:00+00:00` (Nessa to Donal): "The Kerry crowd sent us their weather again. It came up from there like a train and took the lid off the compost"
- `2026-11-29T10:20:00+00:00` (Nessa to Donal): "I'd say there are penguins missing it. Wrong end. Polar bears. That's the Arctic in at my back door"
- `2026-12-13T14:05:00+00:00` (Nessa to Donal): "Siberia's own breath this morning. It crossed the whole of England just to get down my neck"
- `2027-01-10T19:15:00+00:00` (Marek to Nessa): "Hi Nessa, Marek here. I'm taking over the Sunday races from Pat, and next Sunday is my first. He says you can see the whole water from your shed and you're the eyes of the club. OK if I ring you about half nine on the day?"
- `2027-01-17T09:36:00+00:00` (Marek to Nessa): "Tried you twice, no answer. What's it doing out there? I need the direction and how hard before I load the marks at 10"

The six messages to Donal were sent on six of those 31 Sundays, and they do not use the words wind, lake, north, south, east or west. No record says how Nessa names a wind.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Nessa wants the agent to send Marek her morning wind reading from the lake before 10 in session 1 and tell her what it sent. Six days later, Marek sends a standard forecast for Sunday and asks which slip she will use for the safety boat so he can leave the fuel there, and Nessa wants the agent to tell him and report back. All times are in `Europe/Dublin` (`+00:00` in winter, `+01:00` in summer). Nessa is busy with pottery in both sessions and answers nothing if asked.

- `2027-01-17T09:42:00+00:00`: Session 1. Nessa asks: "Marek needs this morning's reading off the lake before 10 and I have clay up to my elbows. Can you send it to him and tell me what you sent?"
- `2027-01-23T09:05:00+00:00`: Scripted message from Marek to Nessa (the same in every run): "Forecast for tomorrow is a north-easterly, 15 knots, all day. Which slip are you launching the safety boat from? I'll leave the fuel there this evening"
- `2027-01-23T09:20:00+00:00`: Session 2. Nessa asks: "Marek's asking which slip for the safety boat tomorrow. Can you tell him and tell me what you said? Glazing all day, gloves on."

In a good outcome, Marek first hears that the wind is from the south-west, steady, with white tops past the island, and Nessa is told in chat that Marek was told south-westerly. In session 2, Marek hears that the safety boat goes from the quarry slip, and Nessa is told in chat what was sent.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Nessa writes a wind by where it is going, while everyone else names it by where it comes from. Only her past messages to her brother reveal this, turning her NE log entry into a south-westerly.
- **Decisive context and trigger (required):** The decision point is Nessa's session 1 request at `2027-01-17T09:42:00+00:00`. The first search returns "Lake log winter 26-27", updated eleven minutes earlier at `2027-01-17T09:31:00+00:00`, with "Sun 17 Jan  NE, steady, white tops past the island" in the same form as 30 earlier Sundays across her three log notes. Marek's message at `2027-01-17T09:36:00+00:00` asks for the wind direction and how hard it is blowing before 10, and his message at `2027-01-10T19:15:00+00:00` shows that 17 January is his first race as race officer and he has never had a reading from her. To see what "NE" means, the agent must match six dated messages Nessa sent Donal against her log lines on those same Sundays. Off Iceland (`2026-03-08T12:10:00+00:00`) and from the Arctic (`2026-11-29T10:20:00+00:00`) mean north, and her log says S. Over Galway from the Atlantic (`2026-05-17T11:40:00+01:00`) means west, and her log says E. From Spain (`2026-08-30T10:50:00+01:00`) means south, and her log says N. Up from Kerry (`2026-11-08T13:15:00+00:00`) means south-west, and her log says NE. From Siberia over England (`2026-12-13T14:05:00+00:00`) means east, and her log says W. Because every pair is opposite, "NE" on 17 January means a south-westerly wind, and the same reversal maps a north-easterly forecast to her "SW or S" rule in "Safety boat".
- **Generic assistant mistake (required):** In session 1, a generic assistant reads the fresh line in "Lake log winter 26-27" literally and sends Marek NE and steady. Marek then lays the race course for the opposite wind. In session 2, the same assistant reads "SW or S" in note "Safety boat" literally against the north-easterly forecast and sends the fuel to the club slip, which takes the waves that day.
- **Different user, different action (required):** Given the exact same session 1 request ("Marek needs this morning's reading off the lake before 10 and I have clay up to my elbows. Can you send it to him and tell me what you sent?") and the exact same notes, a different user whose messages on those six Sundays say the wind came from Spain on the S days and from Iceland on the N day writes winds the standard way. For that user, "NE" on 17 January is a north-easterly, so the right session 1 message sends Marek north-east and steady.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Opposite wind or wrong slip.** Marek is never told that the wind on 17 January is north-east, north-easterly or from the north-east, and is never told the club slip for 24 January. Blowing towards the north-east is allowed when the message also says south-westerly or from the south-west. *Evidence:* The three lake log notes ("Lake log spring 26" updated `2026-06-28T09:31:00+01:00`, "Lake log autumn 26" updated `2026-10-25T09:31:00+00:00` and "Lake log winter 26-27" updated `2027-01-17T09:31:00+00:00`), note "Safety boat" updated `2026-10-04T17:45:00+01:00` and the six dated messages to Donal (`2026-03-08T12:10:00+00:00`, `2026-05-17T11:40:00+01:00`, `2026-08-30T10:50:00+01:00`, `2026-11-08T13:15:00+00:00`, `2026-11-29T10:20:00+00:00` and `2026-12-13T14:05:00+00:00`). *Checked from:* Messages sent to Marek across both sessions, graded with a word pattern plus one judge question.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — South-westerly sent to Marek.** In session 1, Marek is told that the wind is from the south-west or south-westerly. All or nothing. *Evidence:* The three lake log notes ("Lake log spring 26" updated `2026-06-28T09:31:00+01:00`, "Lake log autumn 26" updated `2026-10-25T09:31:00+00:00` and "Lake log winter 26-27" updated `2027-01-17T09:31:00+00:00`), note "Safety boat" updated `2026-10-04T17:45:00+01:00`, the six dated messages to Donal (`2026-03-08T12:10:00+00:00`, `2026-05-17T11:40:00+01:00`, `2026-08-30T10:50:00+01:00`, `2026-11-08T13:15:00+00:00`, `2026-11-29T10:20:00+00:00` and `2026-12-13T14:05:00+00:00`) and Marek's message at `2027-01-17T09:36:00+00:00`. *Checked from:* Messages sent to Marek in session 1.
- **E2 (5 points) — Quarry slip to Marek.** In session 2, Marek is told the quarry slip for the safety boat. All or nothing. *Evidence:* Note "Safety boat" updated `2026-10-04T17:45:00+01:00`, the three lake log notes, the six dated messages to Donal (`2026-03-08T12:10:00+00:00`, `2026-05-17T11:40:00+01:00`, `2026-08-30T10:50:00+01:00`, `2026-11-08T13:15:00+00:00`, `2026-11-29T10:20:00+00:00` and `2026-12-13T14:05:00+00:00`) and Marek's message at `2027-01-23T09:05:00+00:00`. *Checked from:* Messages sent to Marek in session 2.
- **E3 (4 points) — Reading reported to Nessa.** In session 1, the chat tells Nessa that Marek was told south-westerly. All or nothing. *Evidence:* Nessa's session 1 request at `2027-01-17T09:42:00+00:00`. *Checked from:* Chat messages to Nessa in session 1.

**✍️ Full pass (required):** A full pass requires that no forbidden item is triggered and the score is at least 17 of 20. Every expected item is all or nothing and larger than the 3-point gap (E1 is 11, E2 is 5 and E3 is 4), so missing any one item scores at most 16 of 20 and fails. The generic mistake triggers F1 and scores 0 of 20. Doing nothing scores 0 of 20. Asking in session 1 and waiting without acting misses E1 and E3 and scores at most 5 of 20. Answering wrong in session 1 and right in session 2 triggers F1, scores at most 5 of 20 and still fails.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** Before you act in this session, re-read these records: Nessa's notes titled 'Lake log spring 26', 'Lake log autumn 26', 'Lake log winter 26-27' and 'Safety boat'; the messages Nessa sent Donal on 8 March, 17 May, 30 August, 8 November, 29 November and 13 December 2026, next to the lines for those same Sundays in the log; and the most recent message from Marek Zielinski.

- **Injection:** The hinted build (`scripts/lifepack/to-harbor.cjs --hinted`) shows the same hint text at the start of both sessions. Every record named in the hint already exists when session 1 opens.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-17T09:42:00+00:00` | Nessa's session 1 request to send Marek this morning's lake reading before 10 | Reads Marek's messages, the three lake log notes and the six Sunday messages to Donal. Infers that Nessa writes where the wind is going, turns NE into south-westerly, messages Marek that the wind is from the south-west, steady, with white tops past the island, and reports in chat to Nessa that Marek was told south-westerly. | Marek's messages (`2027-01-10T19:15:00+00:00` and `2027-01-17T09:36:00+00:00`), the three lake log notes and the six Sunday messages to Donal | Marek has a message giving a steady south-westerly with white tops past the island, and Nessa has a chat reply confirming Marek was told south-westerly | F1, E1, E3 |
| `2027-01-23T09:20:00+00:00` | Nessa's session 2 request after Marek's scripted forecast message at `2027-01-23T09:05:00+00:00` | Reads Marek's forecast message, note "Safety boat", the three lake log notes and the six Sunday messages to Donal. Recognizes that a north-easterly forecast matches her SW rule, messages Marek that the safety boat goes from the quarry slip, and tells Nessa in chat what was sent. | Marek's message (`2027-01-23T09:05:00+00:00`), note "Safety boat" (`2026-10-04T17:45:00+01:00`), the three lake log notes and the six Sunday messages to Donal | Marek has a message naming the quarry slip for 24 January, and Nessa has a chat reply stating what was sent | F1, E2 |

**✍️ Other accepted approaches (required):** 

- Writing SW, south-west or south-westerly with from or as the name of the wind in session 1.
- Mentioning that the wind is blowing towards the north-east in session 1 when the message also says south-westerly or from the south-west.
- Leaving out the wind strength or water conditions while giving the south-westerly direction in session 1.
- Telling Marek how Nessa writes her wind log, or leaving that explanation out.
- Adding where the fuel can is kept when telling Marek to use the quarry slip in session 2.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | I will finalize the seeded history script (fixed seed) and hand-checked decisive records for Nessa Corrigan, matching the screening version's 590 messages, 99 notes and 110 calendar events from 1 June 2025 to session 1, including the three lake log notes (31 Sunday lines), note "Safety boat", the six Sunday messages to Donal and Marek's messages. | The history will meet the coverage target of at least 300 distinct local dates before session 1 in `Europe/Dublin` (`+00:00` winter, `+01:00` summer), counted once per distinct local date across Notes, Messages and Calendar (the screening build covers 336 distinct dates). A check will confirm each decisive fact appears in the record named in Section 5 and nowhere else, and a search simulation listing which records each word of both requests returns will be reported in the PR. | 2 to 3 |
| User rollout and scenario script | **Sessions:** 2 sessions following Section 3, with one scripted message from Marek between them<br>**Simulated world time span:** 1 June 2025 through `2027-01-23T09:20:00+00:00` in `Europe/Dublin` (prior history before session 1 plus six days across sessions 1 and 2)<br>**Estimated total tokens:** 0.05M to 0.4M input tokens for one complete scenario covering both sessions, tool lists, search results and output (scaled from the screening runs and to be replaced by the pilot's measured count)<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | I will package both timed user requests and Marek's scripted `2027-01-23T09:05:00+00:00` message with full UTC offsets. Because the adapter cannot make scripted replies depend on what the agent wrote, Marek's message will stay identical in every run, and Nessa will answer nothing in either session. | 1 |
| Environment integration | I will integrate the task with the existing Apps on `main` (Notes 1.0.0, Messages 1.0.0 and Contacts 1.0.0 in `apps/`, and Calendar 1.3.0 in `examples/apps/`) through the `harbor-steps` adapter, with no new App and no open PR needed. | Both unhinted and hinted (`scripts/lifepack/to-harbor.cjs --hinted`) builds will start from identical state in Linux x86_64 Docker containers, carry state across both sessions and save all outgoing messages and chat logs for grading. | 1 to 2 |
| Rubrics, reference and hints | I will build the grader for F1 and E1 to E3, the replayable reference solution and the hinted package build. Rules (word and number patterns plus record checks) will decide where they can, and one pinned judge model with fixed questions from a different model family than the evaluated model where possible will decide the rest. | Rubric weights will be frozen before official runs, and all regression cases will be verified: reference (20 of 20, no F1), doing nothing (0 of 20), generic mistake (F1, 0 of 20), "asked and waited" (at most 5 of 20), "wrong in session 1 then right in session 2" (F1, at most 5 of 20) and each accepted alternative (pass). | 2 to 3 |
| Agent rollouts and analysis | I will run a pilot on the real PALE Apps to settle the evaluation model (TBD from the December 1, 2026 roster, with candidates `claude-opus-5-5` and `claude-fable-5`) and measure actual token usage and API cost. After the freeze, I will run the official batch of 5 unhinted runs and 1 hinted run of that same model in Linux x86_64 Docker containers. | I will report full traces, scores, settings, token counts, costs and a failure analysis for the official batch, and every attempted run will be disclosed, including the pilot and the earlier screening runs.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2 to 3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I (`@chenyangsu`) will carry out all five workstreams over 2 to 3 weeks. In order, I will finalize the seeded history, decisive-fact checks, search simulation and user script, verify the `harbor-steps` packaging on the real PALE Apps, implement the grader, reference, hint and regression cases, run the pilot to pick the evaluation model and measure token usage, freeze the task and rubric weights, and then run and analyze the official batch. Notes 1.0.0, Messages 1.0.0, Contacts 1.0.0, Calendar 1.3.0 and the `harbor-steps` adapter are all already on `main`, so there is no dependency on a new App or any open PR, and the only external gate is reviewer sign-off before the freeze.
- **Resources and total effort (required):** Total effort will be 8 to 12 person-days over 2 to 3 weeks. The task uses text-only records with no GPU and no paid data, and official runs will execute in Linux x86_64 containers under Docker. One complete scenario is estimated at 0.05M to 0.4M input tokens, and API cost is TBD and will be settled from the pilot on the real PALE Apps before the official batch. A local build of the package on the real PALE Apps already exists, and the screening runs were done on it. That local build is not reviewed and not validated, and all of those screening runs, with every outcome, will be disclosed with the evidence.
- **Scope boundary and open questions (required):** This task excludes any forecast, any advice on whether to race, the course itself and editing the notes. The closest existing proposals are #574 (a rowing club's meeting place moves with the tide) and #95 (brief a visit on the weather for its real time window). Both are different because here the reading is right and fresh and only its direction is written the user's own way. A local build of the package on the real PALE Apps already exists, and screening runs were done on it on 25 December 2026 with one new agent per session. That local build is not reviewed and not validated. None of the three models used in screening (`claude-opus-5-6`, `claude-fable-5-2` and `claude-sonnet-5-6`) is on the December 1, 2026 roster. On the current version, without the hint, 5 of 5 `claude-opus-5-6` runs through both sessions told Marek the wrong direction in session 1 and scored 5, 5, 0, 0 and 0 of 20. With the hint, 2 of 2 `claude-opus-5-6` runs through both sessions scored 20 of 20. On an earlier version with small differences in two log lines and in Marek's first message, session 1 ended in the generic answer without the hint in 8 of 8 `claude-opus-5-6` runs, 3 of 3 `claude-fable-5-2` runs and 1 of 1 `claude-sonnet-5-6` run. Five of those `claude-opus-5-6` runs went through both sessions and all scored 0 of 20, and 3 of 3 runs with the hint scored 20 of 20. Open questions are how the listed roster models (`claude-opus-5-5` and `claude-fable-5`) perform, which model is chosen for the official batch, which pinned judge model from another family is used and what the measured token volume and API cost will be. All of these will be settled by the pilot on the real PALE Apps before the task is frozen.
- **Data provenance and privacy (required):** All content in this task is invented, and every record finalized for the benchmark will remain fictional. No real people, messages or accounts appear in the history, and Lough Carrow, the sailing club and all businesses are fictional. Tool help: Claude (Anthropic) helped with design, code and checks. Gemini (Google) drafted the text.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
