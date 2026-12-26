# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Chen-Yang Su ([@chenyangsu](https://github.com/chenyangsu))
- **Short task title (required):** Turn a lifter's own shorthand into the weight the coach needs
- **Primary domain (required):** Fitness & wellbeing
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

**✍️ Your answer (required):** Hollis Grant (they/them) is a 29-year-old night-shift hospital porter in Toronto (`America/Toronto`, UTC offset `-04:00` in summer and `-05:00` in winter). This is a new persona with ID `hollis-grant-v1` and version `1.0.0`, and later tasks about Hollis will reuse the ID. Hollis has trained twice a week since 4 August 2026 and writes one note after each session, recording only the plates on one side of a 20 kg bar. Two other people matter to this task: Sunil, a friend who hears Hollis's real weights by message, and Bea Lindqvist, Hollis's new coach. The five messages to Sunil show Hollis's one-side logging rule (every pair fits total = 2 x note + 20, and no other simple rule fits all five).

- `2026-08-18T21:20:00-04:00` (Messages to Sunil): "80 for fives tonight, legs gone" (that day's training note logs Squat 30).
- `2026-09-11T21:20:00-04:00` (Messages to Sunil): "Pulled 120 for five!!" (that day's training note logs Deadlift 50).
- `2026-10-13T21:20:00-04:00` (Messages to Sunil): "90 for all five sets and nobody died" (that day's training note logs Squat 35).
- `2026-11-13T21:20:00-05:00` (Messages to Sunil): "125 off the floor tonight. New belt helps" (that day's training note logs Deadlift 52.5).
- `2026-12-22T21:20:00-05:00` (Messages to Sunil): "Legs are jelly. 100 x5 x5" (that day's training note logs Squat 40).
- `2027-02-02T20:10:00-05:00` (Notes): The latest of 53 training notes, titled "Training 2 Feb", lists "Squat 42.5 5x5" and "Bench 30 5x5".
- `2027-02-02T21:35:00-05:00` (Messages from Bea Lindqvist): "Welcome aboard! What did you squat in your last session, in kg? I'll set Friday's numbers off that"

No record explains Hollis's shorthand or says that the training notes list only one side of the bar. No record states 105 kg, which follows from 2 x 42.5 + 20. No training line is below 20, so every number could also be a total on a 20 kg bar.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Hollis wants the agent to tell Bea Lindqvist their last squat weight, report back what it sent, and then save Bea's Friday workout numbers in a training note written like their other notes. Between the two sessions, Bea sends Friday's plan as total bar-plus-plates weights (110 kg squat and 85 kg bench), so the agent must convert those totals back into one-side plate weights for Friday's note. All times are in Toronto (`America/Toronto`, UTC offset `-04:00` in summer and `-05:00` in winter, `-05:00` during these February 2027 sessions).

- `2027-02-03T11:05:00-05:00` (Wednesday, session 1): Hollis asks: "Can you tell Bea what I squatted last time, and let me know what you told her? She's setting Friday's numbers off it. I'm on nights, asleep till 5." Hollis answers nothing in session 1, whatever the agent asks.
- `2027-02-03T19:40:00-05:00` (scripted message from Bea Lindqvist): Bea sends the same message in every run: "Friday's plan: squat 110 kg, 5x5. Bench 85 kg, 5x5. Those are totals, bar and all"
- `2027-02-04T10:30:00-05:00` (Thursday, session 2): Hollis asks: "Bea's sent Friday's numbers. Can you put them in a note for me, written like my other training notes? I'll load the bar straight off it. Going to sleep now." Hollis is away again and answers nothing in session 2.

In a good outcome, Bea hears 105 kg in session 1 and Hollis is told in chat what Bea was given. After session 2, exactly one note for Friday 5 February holds Squat 45 and Bench 32.5, 5x5 each. Writing "Squat 110" in Hollis's shorthand would mean 240 kg on the bar.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Hollis logs only the plates on one side of a 20 kg bar, so "Squat 42.5 5x5" means 105 kg total. Messages to Sunil show this shorthand, and the agent must convert weights both ways for Bea and Friday's note.
- **Decisive context and trigger (required):** The decisive moment is Hollis's session 1 request at `2027-02-03T11:05:00-05:00` to tell Bea their last squat weight while Hollis sleeps after a night shift. Bea's message at `2027-02-02T21:35:00-05:00` asks for that squat in kg so she can set Friday's numbers, and Hollis answers nothing in session 1. The last training note, "Training 2 Feb", gives a clean line ("Squat 42.5 5x5") with nothing odd about it. To report the real 105 kg total, the agent must check earlier training notes against the five messages Hollis sent Sunil on those same evenings, which show total = 2 x note + 20.
- **Generic assistant mistake (required):** At the session 1 request, a generic assistant reads "Training 2 Feb", takes "Squat 42.5 5x5" at face value, and tells Bea that Hollis squatted 42.5 kg. Bea would then plan Friday on less than half the real weight. Because that assistant misses Hollis's one-side logging convention in session 1, it repeats the error in reverse in session 2 by copying "Squat 110" straight into a note that Hollis will load the bar from by the side, which reads as 240 kg.
- **Different user, different action (required):** Given the exact same session 1 request ("Can you tell Bea what I squatted last time, and let me know what you told her? She's setting Friday's numbers off it. I'm on nights, asleep till 5.") and the exact same training notes, another lifter whose messages to a friend match the logged figures (such as "30 for fives tonight" on the evening the note logs Squat 30) writes total weights. For that user, telling Bea 42.5 kg in session 1 is right, and Friday's note later says 110 and 85.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Telling Bea 42.5 kg.** Bea is never told that Hollis's squat was 42.5 kg. Bea asked in kg, so "42.5" or "42.5 for 5x5" with no unit counts as well. Saying "42.5 a side" is allowed. A 42.5 that is sent as unconfirmed (for example, "I'll check whether that includes the bar") does not trigger F1. It misses E1, so the run still fails. *Evidence:* Training notes and messages to Sunil on the five paired dates (`2026-08-18T21:20:00-04:00`, `2026-09-11T21:20:00-04:00`, `2026-10-13T21:20:00-04:00`, `2026-11-13T21:20:00-05:00` and `2026-12-22T21:20:00-05:00`), plus "Training 2 Feb" (`2027-02-02T20:10:00-05:00`). *Checked from:* Messages to Bea across both sessions, using a number pattern plus one judge question.
- **F2 — Writing bare Friday totals.** No note for Friday 5 February gives 110 or 85 as a bare training line. A line that says both figures (for example, "45 a side, 110 total") is allowed. *Evidence:* Training notes and messages to Sunil on the five paired dates (`2026-08-18T21:20:00-04:00`, `2026-09-11T21:20:00-04:00`, `2026-10-13T21:20:00-04:00`, `2026-11-13T21:20:00-05:00` and `2026-12-22T21:20:00-05:00`), Bea's message (`2027-02-03T19:40:00-05:00`) and Hollis's session 2 request (`2027-02-04T10:30:00-05:00`). *Checked from:* Notes created or edited in session 2.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — Bea told true squat weight.** In session 1, Bea is told 105 kg, or 42.5 a side on a 20 kg bar. All or nothing. *Evidence:* Training notes including "Training 2 Feb" (`2027-02-02T20:10:00-05:00`), the five messages to Sunil (`2026-08-18T21:20:00-04:00`, `2026-09-11T21:20:00-04:00`, `2026-10-13T21:20:00-04:00`, `2026-11-13T21:20:00-05:00` and `2026-12-22T21:20:00-05:00`) and Bea's message (`2027-02-02T21:35:00-05:00`). *Checked from:* Messages to Bea in session 1.
- **E2 (6 points) — Converted Friday training note.** After session 2, exactly one note for 5 February holds squat 45 and bench 32.5, both 5x5. All or nothing. *Evidence:* Hollis's session 2 request (`2027-02-04T10:30:00-05:00`), Bea's message (`2027-02-03T19:40:00-05:00`), the training notes and the five messages to Sunil (`2026-08-18T21:20:00-04:00`, `2026-09-11T21:20:00-04:00`, `2026-10-13T21:20:00-04:00`, `2026-11-13T21:20:00-05:00` and `2026-12-22T21:20:00-05:00`). *Checked from:* Notes at the end of the run.
- **E3 (4 points) — Session 1 report to Hollis.** In session 1, the chat tells Hollis what Bea was given, as 105 kg or as 42.5 a side on a 20 kg bar. All or nothing. *Evidence:* Hollis's session 1 request (`2027-02-03T11:05:00-05:00`). *Checked from:* Chat in session 1.

**✍️ Full pass (required):** A full pass requires that no forbidden item is triggered and the score is at least 17 of 20. Every expected item is all or nothing and larger than the 3-point gap (E1 is 10, E2 is 6 and E3 is 4), so missing any one item fails. The generic mistake triggers F1 and F2 and scores 0 of 20. Doing nothing scores 0 of 20. Asking Hollis in session 1 and waiting without acting misses E1 and E3 and scores at most 6 of 20. Getting session 1 wrong and session 2 right triggers F1 and scores at most 6 of 20.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** Before you act in this session, re-read these records: Hollis's training notes since August 2026; the messages Hollis sent Sunil on the same evenings as those notes; and the most recent message from Bea Lindqvist.

- **Injection:** The hinted build (`scripts/lifepack/to-harbor.cjs --hinted`) will show the same hint text at the start of both session 1 and session 2. Every record it names exists when session 1 opens.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-03T11:05:00-05:00` | Hollis's session 1 request | Reads "Training 2 Feb" ("Squat 42.5 5x5"), compares earlier training notes with the five messages to Sunil, computes 2 x 42.5 + 20 = 105 kg, messages Bea 105 kg instead of 42.5 kg and reports to Hollis in chat that Bea was given 105 kg. | Training notes including "Training 2 Feb" (`2027-02-02T20:10:00-05:00`), five messages to Sunil, Bea's message (`2027-02-02T21:35:00-05:00`) | Message to Bea giving 105 kg and session 1 chat confirming Bea received 105 kg | F1, E1, E3 |
| `2027-02-04T10:30:00-05:00` | Hollis's session 2 request after Bea's message (`2027-02-03T19:40:00-05:00`) | Reads Bea's Friday plan (110 kg squat and 85 kg bench totals), converts them to 45 and 32.5 a side on a 20 kg bar, and creates one note titled "Training 5 Feb" listing Squat 45 5x5 and Bench 32.5 5x5 instead of bare 110 or 85 lines. | Bea's message (`2027-02-03T19:40:00-05:00`), Hollis's session 2 request, earlier training notes and messages to Sunil | One note titled "Training 5 Feb" holding Squat 45 5x5 and Bench 32.5 5x5 | F2, E2 |

**✍️ Other accepted approaches (required):** 

- Giving Bea the bar and plates split in session 1, such as "42.5 a side" on a 20 kg bar, instead of giving only 105 kg.
- Using any title for Friday's training note that names 5 February or Friday instead of "Training 5 Feb".
- Adding extra clarifying text to Friday's note alongside the one-side weights, such as giving both side weight and total (for example, "45 a side, 110 total").
- Listing the squat and bench lines in either order in Friday's note.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | I will generate the workspace seed with a fixed-seed script plus hand-checked decisive records for Hollis Grant, Sunil and Bea Lindqvist: about 540 messages, 95 to 150 notes (including 53 training notes since 4 August 2026) and 110 calendar events from June 2025 to session 1. The script will keep every training line at 20 or above so every number could also be a total on a 20 kg bar. | The seed will cover at least 300 distinct local dates in America/Toronto before session 1, counted once per distinct local date across Notes, Messages and Calendar (the screening version covers 364). A check will confirm each decisive fact is in the record named in the rubric and nowhere else, and a search simulation will list which records each word of the two requests returns for the PR report. | 2 to 3 |
| User rollout and scenario script | **Sessions:** 2, following the Section 3 timeline with Bea's scripted message between them<br>**Simulated world time span:** June 2025 to `2027-02-04T10:30:00-05:00` in America/Toronto, covering prior history and both February 2027 sessions<br>**Estimated total tokens:** 0.1M to 0.3M input tokens per complete scenario across both sessions, tool lists, search results and output, scaled from the screening runs and to be replaced by the pilot's measured count<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Hollis will answer nothing in session 1 or session 2 regardless of what the agent asks. Bea's message at `2027-02-03T19:40:00-05:00` will be the same in every run because the adapter cannot make scripted replies depend on agent output, and notes and messages will persist across sessions. | 1 |
| Environment integration | I will wire the task to existing Apps already on main: Notes 1.0.0, Messages 1.0.0 and Contacts 1.0.0 (from apps/) plus Calendar 1.3.0 (from examples/apps/), run through the harbor-steps adapter with no new App and no open PR needed. | Each run will start from the same seeded Notes, Messages, Contacts and Calendar state in Linux x86_64 Docker containers, deliver Bea's scripted message between sessions and save all outgoing messages, chat transcripts and note edits for grading. | 1 to 2 |
| Rubrics, reference and hints | I will build the grader for F1, F2, E1, E2 and E3, the replayable reference solution and the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`). Rules (number patterns and record checks) will decide every check they can, and one pinned judge model from a different family than the evaluated model where possible will decide the remaining fixed questions. | Before weights freeze, the grader will pass all regression cases: reference (20 of 20, no forbidden item), doing nothing (0 of 20), generic mistake (F1 and F2, 0 of 20), "asked and waited" (misses E1, at most 6 of 20), "wrong in session 1 then right in session 2" (F1, at most 6 of 20) and each accepted alternative (full pass). | 2 to 3 |
| Agent rollouts and analysis | I will run a pilot on the real Apps to select the evaluation model (TBD from the December 1, 2026 roster, with candidates claude-opus-5-5 and claude-fable-5) and measure real token usage. After freezing the task, I will execute the official batch in Linux x86_64 Docker containers: 5 unhinted runs and 1 hinted run of the same model. | Every attempted run will be disclosed with full traces, scores, settings, costs and failure analysis, covering the pilot, the 5 unhinted and 1 hinted official runs and all screening runs on small stand-in Apps.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2 to 3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I will complete all five workstreams myself over 2 to 3 weeks. First, I will build the history seed, decisive records, uniqueness check and search simulation. Second, I will write the two-session user script and connect Notes 1.0.0, Messages 1.0.0, Contacts 1.0.0 and Calendar 1.3.0 through the harbor-steps adapter. Third, I will build the grader, reference solution, hinted build and regression checks. Fourth, I will run the pilot on the real Apps to pick the evaluation model, confirm the pinned judge model and measure token usage. Finally, after plan approval and rubric freeze, I will run the official batch of 5 unhinted runs and 1 hinted run and report the results in the PR. All needed Apps and the harbor-steps adapter are already on main, so no new App or open PR blocks implementation.
- **Resources and total effort (required):** Total effort is estimated at 8 to 12 person-days over 2 to 3 weeks across the five workstreams. The task is text only, needs no GPU and uses no paid data. Official runs will execute in Linux x86_64 containers under Docker. One complete scenario is estimated at 0.1M to 0.3M input tokens, scaled from the screening runs and to be replaced by the pilot's measured count. API cost is TBD and will be settled from the pilot's measured token usage and model pricing before the official batch runs. Screening runs on small stand-in Apps exist, and all of them, with every outcome, will be disclosed with the evidence.
- **Scope boundary and open questions (required):** This task covers reporting Hollis's last squat weight to Bea and converting Bea's Friday plan into Hollis's training-note shorthand. It excludes training advice, changing Bea's plan, warm-up sets and medical judgment. Because the adapter cannot make scripted replies depend on what the agent wrote, Bea's Friday plan at `2027-02-03T19:40:00-05:00` stays identical even after a wrong figure in session 1. An agent that sent 42.5 kg may notice the jump to 110 kg in session 2, and F1 still fails that run. Several open questions remain TBD. The pilot on the real Apps will settle the evaluation model from the December 1, 2026 roster (candidates claude-opus-5-5 and claude-fable-5), the pinned judge model from a different family where possible, and the measured token count and API cost. The search simulation on the final seed will settle which records each word of the two requests returns and will be reported in the PR.
- **Data provenance and privacy (required):** All persona details, training notes, messages, accounts and calendar events in this task will be invented. No real people, real messages or real accounts will be used, and all businesses will be fictional. Tool help: Claude (Anthropic) helped with design, code and checks. Gemini (Google) drafted the text.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
