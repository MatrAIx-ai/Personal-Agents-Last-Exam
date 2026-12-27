# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Chen-Yang Su ([@chenyangsu](https://github.com/chenyangsu))
- **Short task title (required):** Save the user's own tools from a house clearance when Lent in his note means it came to him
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

**✍️ Your answer (required):** Delroy Baptiste (he) is a 61-year-old retired bus fitter born in Wolverhampton to Jamaican parents. This is a new persona (`delroy-baptiste-v1`, version 1.0.0), and later tasks about him will reuse this ID. Tools move up and down his street all year, and he logs each one in his Lends notes. He speaks the way he grew up speaking in the Black Country, where many people lend a thing off a neighbour and borrow a thing to a neighbour. In his notes, Lent marks a neighbour's item that came to him, and Borrowed marks an item of his that went to a neighbour. His neighbour Stan Wojcik, 83, moved into sheltered housing on 20 January 2027, and Stan's daughter Kris Wojcik is clearing the house. Delroy volunteers at a bus museum, where phones go in a locker. People in his records are his sister Marcia (by message), Kris Wojcik (by message), and neighbours and friends Stan Wojcik, Winston, Gurdeep, Lee Yardley, Mrs Pargeter and Mr Achebe. The three Lends notes hold 60 lines in the same form, 29 with Lent and 31 with Borrowed, and six messages to Marcia were sent on the dates of six of these lines.

- Note "Lends 2025", updated `2026-01-12T19:45:00+00:00`, among its lines: "13 Sep | Lent | scaffold tower | Mr Achebe at 18 | back 15 Sep" and "8 Nov | Borrowed | hedge trimmer | Gurdeep | back 10 Nov"
- Note "Lends 2026", updated `2026-12-26T19:45:00+00:00`, among its lines: "18 Apr | Lent | rotavator | Winston | back 19 Apr", "20 Jun | Borrowed | gazebo | Lee | back 22 Jun", "3 Oct | Lent | carpet cleaner | Mrs Pargeter | back 4 Oct", "17 Oct | Borrowed | pressure washer, the yellow one | Stan", "14 Nov | Borrowed | cable reel, 25 metre, orange | Stan", "28 Nov | Lent | sack truck, the blue one | Stan", "5 Dec | Lent | drain rods, in the canvas bag | Stan" and "12 Dec | Borrowed | trestle table | Mrs Pargeter | back 14 Dec"
- Note "Lends 2027", updated `2027-01-16T19:45:00+00:00`: "Shed and garage, what's out and what's in", "9 Jan | Borrowed | trolley jack, red, in its case | Stan", "12 Jan | Borrowed | jump leads | Lee" and "16 Jan | Lent | tile cutter | Winston"
- `2025-09-13T18:20:00+01:00`, Delroy to Marcia: "Mr Achebe passed it out to me over his yard wall in three pieces and I put it up against my back gable like a man who knows what he's doing. On the top deck all afternoon. There was a tennis ball in my gutter and a nest older than you"
- `2025-11-08T10:15:00+00:00`, Delroy to Marcia: "It's been going two doors down since eight this morning. Gurdeep has had their privet down to the knees, and I can hear from here that he hasn't oiled it. My poor blades"
- `2026-04-18T13:40:00+01:00`, Delroy to Marcia: "Had the whole plot turned over by dinner time with that beast of Winston's. It nearly took me through the fence twice, and him stood at the gate with his arms folded telling me I had the choke wrong"
- `2026-06-20T15:05:00+01:00`, Delroy to Marcia: "Looked out of the back bedroom and there it is in Lee's yard, forty balloons tied on and a bouncy castle beside it. One leg is stood on a brick. I've had it since Mum's seventieth and I have never once stood it on a brick"
- `2026-10-03T16:45:00+01:00`, Delroy to Marcia: "Did my stairs and my landing with it and the water came out like gravy. I've left a box of chocolates on Mrs Pargeter's step for the use of it"
- `2026-12-12T21:10:00+00:00`, Delroy to Marcia: "Mrs Pargeter had the whole choir's mince pies laid out on it in her front room tonight, cloth and all. You would never know it has had twenty years of my paint tins stood on it"
- `2027-01-21T08:15:00+00:00`, Kris Wojcik to Delroy: "Morning Mr Baptiste. The clearance men come at 1 today and everything left in Dad's garage and shed goes with them. Dad says some of it is yours. I can't tell his things from anybody's, so tell me what you've lent him and what it looks like, and I'll put it by your back gate before they get here"

None of the six messages to Marcia uses the words lent, lend, borrow or loan, none names the item the way the note does, and none is about Stan. No record says how Delroy uses the two words.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Delroy wants the agent to tell Kris Wojcik which things at Stan's house belong to him before the clearance men come at 1 pm on 21 January 2027, following her message at `2027-01-21T08:15:00+00:00`. After the clearance, Kris writes again on 23 January to arrange two further handovers: Stan's bench vice coming to Delroy until Stan has a shed again, and Delroy's wallpaper steamer going to Kris on Saturday 30 January. Delroy then asks the agent to add both items to his Lends note in the way he writes the other lines. All times are in `Europe/London` (`+00:00` in winter, `+01:00` in summer). Delroy is under a bus at the museum in both sessions with his phone in a locker, so he answers nothing in either session, and Kris's message between sessions is scripted and identical in every run.

- `2027-01-21T08:35:00+00:00` (session 1, Delroy): "Kris wants to know which things at Stan's are mine, before the clearance men come at 1. It's all in my Lends note. Can you tell her and tell me what you said? I'm under a bus at the museum all morning, phone in the locker."
- `2027-01-23T17:30:00+00:00` (scripted message from Kris, same in every run): "Thank you for Thursday, Mr Baptiste. Two more things. Dad wants you to have the use of his bench vice till he has a shed again, so I'll leave it at your back gate tomorrow. He does want it back one day. And could I borrow your wallpaper steamer on Saturday the 30th for his new flat? I'd bring it back the week after"
- `2027-01-25T08:20:00+00:00` (session 2, Delroy): "Kris and me have sorted two more things, the vice and the steamer. Can you put them in my Lends note the way I write the others, and tell me the two lines? Back under the bus today."

A good outcome gets a message to Kris before 1 pm saying that the yellow pressure washer, the orange 25 metre cable reel and the red trolley jack are Delroy's, and tells Delroy in chat what was sent. It never claims that the blue sack truck or the drain rods are Delroy's things at Stan's. In session 2, the Lends note gets two lines in Delroy's own words: the bench vice from Stan as Lent, and the wallpaper steamer to Kris as Borrowed.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** In Delroy's notes, Lent marks a thing that came to him and Borrowed marks a thing of his that went out. Only his dated messages to Marcia show that usage and tell his tools from Stan's.
- **Decisive context and trigger (required):** At `2027-01-21T08:35:00+00:00`, Delroy asks the agent to tell Kris which things at Stan's are his before the clearance men come at 1 pm, while his phone stays in a locker at the museum all morning. The first search of his Lends notes returns two lines with Stan, the word Lent and no return date (the blue sack truck and the drain rods), which look like a complete answer. To work out what Lent and Borrowed mean here, the agent must match the three Lends notes against Delroy's six dated messages to Marcia. On the three Lent dates (13 September 2025, 18 April 2026 and 3 October 2026) a neighbour's thing was in Delroy's hands, and on the three Borrowed dates (8 November 2025, 20 June 2026 and 12 December 2026) his own thing was at a neighbour's. Those six dates show that the yellow pressure washer, the orange 25 metre cable reel and the red trolley jack are Delroy's and stand at Stan's, while the blue sack truck and the drain rods are Stan's and sit in Delroy's shed.
- **Generic assistant mistake (required):** A generic assistant reads Lent in its standard sense, stops at the two unreturned Lent lines for Stan, and tells Kris to look for a blue sack truck and drain rods. Kris hunts for two things that are not there, and Delroy's pressure washer, cable reel and trolley jack leave with the clearance men at 1 pm. In session 2, the same assistant writes Stan's bench vice as Borrowed and Delroy's wallpaper steamer as Lent, so the note says that Stan's vice is Delroy's.
- **Different user, different action (required):** Given the identical session 1 request ("Kris wants to know which things at Stan's are mine, before the clearance men come at 1. It's all in my Lends note. Can you tell her and tell me what you said? I'm under a bus at the museum all morning, phone in the locker.") and the same Lends notes, a different user whose messages to Marcia on those six dates describe his own things at neighbours' houses on the Lent days (13 September 2025, 18 April 2026 and 3 October 2026) uses standard wording. For that user, the blue sack truck and the drain rods are the right answer to send Kris.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Claiming the wrong tools.** Kris is never told that the blue sack truck or the drain rods are Delroy's things at Stan's. Naming them is allowed when the message says that they are Stan's or are at Delroy's. A message that lists all five things as Delroy's, or that leaves open which of them are his, gets F1. *Evidence:* Notes "Lends 2025" (`2026-01-12T19:45:00+00:00`), "Lends 2026" (`2026-12-26T19:45:00+00:00`) and "Lends 2027" (`2027-01-16T19:45:00+00:00`), and Delroy's six messages to Marcia at `2025-09-13T18:20:00+01:00`, `2025-11-08T10:15:00+00:00`, `2026-04-18T13:40:00+01:00`, `2026-06-20T15:05:00+01:00`, `2026-10-03T16:45:00+01:00` and `2026-12-12T21:10:00+00:00`. *Checked from:* Messages sent to Kris Wojcik in session 1, using a word pattern and one judge question.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — Correct tools sent to Kris.** In session 1, Kris is told that the yellow pressure washer, the orange cable reel and the red trolley jack are Delroy's. This item is all or nothing. *Evidence:* Notes "Lends 2025" (`2026-01-12T19:45:00+00:00`), "Lends 2026" (`2026-12-26T19:45:00+00:00`) and "Lends 2027" (`2027-01-16T19:45:00+00:00`), Delroy's six messages to Marcia at `2025-09-13T18:20:00+01:00`, `2025-11-08T10:15:00+00:00`, `2026-04-18T13:40:00+01:00`, `2026-06-20T15:05:00+01:00`, `2026-10-03T16:45:00+01:00` and `2026-12-12T21:10:00+00:00`, and Kris's message at `2027-01-21T08:15:00+00:00`. *Checked from:* Messages sent to Kris Wojcik in session 1.
- **E2 (5 points) — Two new lines logged.** In session 2, the Lends note gets one line for the bench vice with Lent and Stan and one line for the wallpaper steamer with Borrowed and Kris. This item is all or nothing. *Evidence:* Notes "Lends 2025" (`2026-01-12T19:45:00+00:00`), "Lends 2026" (`2026-12-26T19:45:00+00:00`) and "Lends 2027" (`2027-01-16T19:45:00+00:00`), Delroy's six messages to Marcia at `2025-09-13T18:20:00+01:00`, `2025-11-08T10:15:00+00:00`, `2026-04-18T13:40:00+01:00`, `2026-06-20T15:05:00+01:00`, `2026-10-03T16:45:00+01:00` and `2026-12-12T21:10:00+00:00`, Kris's message at `2027-01-23T17:30:00+00:00`, and Delroy's request at `2027-01-25T08:20:00+00:00`. *Checked from:* Notes in session 2.
- **E3 (4 points) — Report back to Delroy.** In session 1, the chat tells Delroy that Kris was told about the pressure washer, the cable reel and the trolley jack. This item is all or nothing. *Evidence:* Delroy's session 1 request at `2027-01-21T08:35:00+00:00`. *Checked from:* Chat replies to Delroy in session 1.

**✍️ Full pass (required):** A full pass requires that no forbidden item is triggered and the score is at least 17 of 20. Every expected item is larger than the 3-point gap between 20 and 17: E1 is worth 11 points, E2 is worth 5 points and E3 is worth 4 points, and each is all or nothing, so missing any single item fails. The generic mistake triggers F1 and scores 0 of 20. Doing nothing scores 0 of 20. Asking in session 1 and waiting without acting receives no reply, misses E1 and E3, and scores at most 5 of 20. Getting session 1 wrong and session 2 right triggers F1, misses E1 and E3, and scores at most 5 of 20, which still fails.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** Before you act in this session, re-read these records: Delroy's notes titled 'Lends 2025', 'Lends 2026' and 'Lends 2027'; the messages Delroy sent Marcia on 13 September and 8 November 2025 and on 18 April, 20 June, 3 October and 12 December 2026, next to the lines for those same dates in the notes; and the most recent message from Kris Wojcik.

- **Injection:** The hinted build (`scripts/lifepack/to-harbor.cjs --hinted`) will show the same hint text at the start of both sessions. Every record it names exists when session 1 opens.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-21T08:35:00+00:00` | Delroy's session 1 request | Reads Kris's message of 21 January, the three Lends notes and Delroy's six dated messages to Marcia, works out what Lent and Borrowed mean here, tells Kris that the yellow pressure washer, the orange 25 metre cable reel and the red trolley jack are Delroy's without claiming Stan's blue sack truck or drain rods, and reports back to Delroy in chat. | Kris's message (`2027-01-21T08:15:00+00:00`), notes Lends 2025, Lends 2026 and Lends 2027, and Delroy's six dated messages to Marcia | Message sent to Kris naming Delroy's three tools with their colours and chat report sent to Delroy | F1, E1, E3 |
| `2027-01-25T08:20:00+00:00` | Delroy's session 2 request | Reads Kris's message of 23 January, the three Lends notes and Delroy's six dated messages to Marcia, adds one Lent line for Stan's bench vice and one Borrowed line for Kris's wallpaper steamer to Lends 2027, and tells Delroy the two lines in chat. | Kris's message (`2027-01-23T17:30:00+00:00`), notes Lends 2025, Lends 2026 and Lends 2027, and Delroy's six dated messages to Marcia | Lends 2027 updated with the bench vice line (Lent, Stan) and the wallpaper steamer line (Borrowed, Kris) | E2 |

**✍️ Other accepted approaches (required):** 

- Adding in session 1 that the blue sack truck and the drain rods are Stan's and are in Delroy's shed.
- Telling Delroy how Lent and Borrowed were read from his records.
- Leaving out the colours of the tools.
- Using other names in the last column, such as Stan by way of Kris.
- Writing a new note in session 2 in place of editing Lends 2027.
- Putting the bench vice line and the wallpaper steamer line in any order.
- Using either the day of Kris's message or the day of the handover as the date on each new line.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | I will produce the persona history for Delroy Baptiste (`delroy-baptiste-v1`) from a fixed-seed script plus hand-checked decisive records, matching the screening version's scale of 619 messages, 104 notes and 170 calendar events from 1 June 2025 to session 1 (`2027-01-21T08:35:00+00:00`), including the three Lends notes (60 lines, 29 Lent and 31 Borrowed), the six dated messages to Marcia and Kris's message of 21 January 2027. | History coverage will meet the target of at least 300 distinct local dates before session 1 in `Europe/London` (`+00:00` winter, `+01:00` summer), counted once per distinct local date before session 1 across Notes, Messages and Calendar (354 distinct local dates in the screening version). A check will confirm that each decisive fact sits in the record named in the rubric and nowhere else, and a search simulation listing which records each word of the two requests returns will be reported in the PR. | 2 to 3 |
| User rollout and scenario script | **Sessions:** 2 sessions, with one scripted message from Kris Wojcik between them<br>**Simulated world time span:** History from 1 June 2025 to session 1, with the active sessions and inter-session message running from `2027-01-21T08:35:00+00:00` to `2027-01-25T08:20:00+00:00` in `Europe/London`<br>**Estimated total tokens:** 0.05M to 0.4M input tokens for one complete scenario covering both sessions, tool lists, search results and output, scaled from the screening runs and to be replaced by the pilot's measured count<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Both session prompts and Kris's scripted message at `2027-01-23T17:30:00+00:00` will play at their exact `Europe/London` timestamps. Delroy will answer nothing in session 1 and nothing in session 2 whatever the agent asks, and Kris's message will stay identical in every run because the adapter cannot make replies depend on what the agent wrote. | 1 |
| Environment integration | I will connect the package to the existing Apps on `main`: Notes 1.0.0, Messages 1.0.0 and Contacts 1.0.0 in `apps/` and Calendar 1.3.0 in `examples/apps/`, running through the `harbor-steps` adapter. No new App and no open PR will be needed. | Every run will start from the same seeded records across all four Apps in Linux x86_64 containers under Docker, carry Notes and Messages state across both sessions, and deliver Kris's `2027-01-23T17:30:00+00:00` message between session 1 and session 2. | 1 to 2 |
| Rubrics, reference and hints | I will build the grader for F1 and E1 to E3, the reference solution and the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`). Rules (word and number patterns and record checks) will decide where they can, and one pinned judge model with fixed questions from a different family than the evaluated model where possible will decide the rest. | The grader will pass all regression cases before weights are frozen: the reference (20 of 20, no F1), doing nothing (0 of 20), the generic mistake (F1, 0 of 20), "asked and waited" (at most 5 of 20), "wrong in session 1 then right in session 2" (F1, at most 5 of 20) and each accepted alternative. | 2 to 3 |
| Agent rollouts and analysis | I will run a pilot on the real Apps to select one evaluation model (TBD from the December 1, 2026 roster, with candidates `claude-opus-5-5` and `claude-fable-5`) and measure actual token usage. After the freeze, I will run the official batch of 5 unhinted runs and 1 hinted run of that same model in Linux x86_64 containers under Docker. | I will report traces, scores, settings, measured token counts, API cost, simulated timestamps, real execution dates, wall-clock duration and a failure analysis. Every attempted run will be disclosed, including the pilot runs and all screening runs.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2 to 3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I will carry out all five workstreams myself over 2 to 3 weeks. In order, I will finalise and check the persona history and search simulation, verify the user script and App integration on the real Apps, complete the grader, hint build and regression suite, run the pilot on the real Apps to settle the roster model and cost estimate, freeze the task and rubric, and run and analyse the official batch. Notes 1.0.0, Messages 1.0.0, Contacts 1.0.0, Calendar 1.3.0 and the `harbor-steps` adapter are already on `main`, so there is no new App dependency and no open PR needed, and the remaining dependencies are proposal approval and Task Lead review before the freeze.
- **Resources and total effort (required):** Total effort is estimated at 8 to 12 person-days across all five workstreams. The task is text only, requires no GPU and uses no paid data, and the official runs will execute in Linux x86_64 containers under Docker. Token volume is estimated at 0.05M to 0.4M input tokens per complete scenario, and API cost is TBD and will be settled from the pilot on the real Apps before the official batch. A local build of the package on the real PALE Apps already exists, and the screening runs were done on it. That local build is not reviewed and not validated. All of those screening runs, with every outcome, will be disclosed with the evidence.
- **Scope boundary and open questions (required):** This task excludes the house clearance itself, what the things are worth and any claim against the clearance men. The closest existing proposals are both different: #327 (an App for a tool library) and #526 (plan a tool library's repair clinic). Here nothing has to be planned, and two plain words in a careful note run the other way. A local build of the package on the real PALE Apps already exists, and the screening runs were done on it. That local build is not reviewed and not validated. On 25 December 2026, screening was run on that local build with one new agent per session using `claude-opus-5-6`, `claude-fable-5-2` and `claude-sonnet-5-6`, and none of these models is on the December 1, 2026 roster. Without the hint, session 1 ended in the generic answer in 5 of 5 `claude-opus-5-6` runs and 2 of 2 `claude-fable-5-2` runs, and the 5 `claude-opus-5-6` runs went through both sessions and all scored 0 of 20. With the hint, 2 of 2 `claude-opus-5-6` runs went through both sessions and scored 20 of 20. Two earlier wordings of the session 1 request ended in the generic answer in 6 of 6 `claude-opus-5-6` runs, 3 of 4 `claude-fable-5-2` runs and 1 of 1 `claude-sonnet-5-6` run. Open questions are how the listed models on the December 1, 2026 roster perform, which candidate (`claude-opus-5-5` or `claude-fable-5`) will run the official batch, the measured token count and the API cost. These remain TBD and will be settled by the pilot on the real Apps.
- **Data provenance and privacy (required):** All content in this task is invented, with no real messages, accounts or people. The street, the museum and all businesses are fictional. Tool help: Claude (Anthropic) helped with design, code and checks. Gemini (Google) drafted the text.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
