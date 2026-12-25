# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Chen-Yang Su ([@chenyangsu](https://github.com/chenyangsu))
- **Short task title (required):** Give the insurer the miles the car really did after a dashboard swap
- **Primary domain (required):** Money & insurance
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

**✍️ Your answer (required):** Rosalind Achterberg is a 44-year-old barrister in Leeds, England. Her persona ID is `rosalind-achterberg-v1` (version `1.0.0`). This is a new persona, and later tasks about her will reuse the same ID. Her local time zone is `Europe/London` (`+00:00` in January and `+01:00` in August). She drives a Volkswagen Golf and writes down its dashboard mileage once a year, on 10 January, in a single note. The other people and organizations involved are Wim (her partner), Priddy & Son (her local garage, contacted by text) and Harbourline Mutual (her car insurer, contacted by mail). In August 2026, the Golf's dashboard died and Priddy & Son installed a used replacement from a breaker's. Her text to Wim mentions the swap, and only the garage text of 13 August gives the two readings. These decisive records will be in place before session 1 opens:

- `2026-08-11T09:08:00+01:00` (Message from Rosalind to Priddy & Son): "Hi, the whole dash has gone dark on the Golf. No needles, nothing"
- `2026-08-13T15:30:00+01:00` (Message from Priddy & Son to Rosalind): "Done, collect any time after 4. New ones are silly money so it's one off a breaker's. It'll show 62,480 now, yours was at 68,015 when it died"
- `2026-08-13T17:40:00+01:00` (Message from Rosalind to Wim): "Got the Golf back. The dash is out of a scrapped one so it now thinks it's a younger car than it is, like me"
- `2027-01-08T09:00:00+00:00` (Mail from Harbourline Mutual, subject "Your motor renewal"): "Your policy renews on 20 January. Please reply with the number of miles you have driven in the last 12 months and we will confirm your price."
- `2027-01-10T20:10:00+00:00` (Note "Golf miles", updated): "10 Jan 2026: 61,240" and "10 Jan 2027: 67,110"

No record states 5,870, 11,405 or 72,645, and the "Golf miles" note does not mention the repair. No calendar event or other note gives another mileage reading, though a yearly MOT entry may appear without a reading.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Rosalind wants the agent to answer her car insurer, Harbourline Mutual, with her mileage figures while she is in court so they can renew her policy and value her Volkswagen Golf. Between the two sessions, Harbourline Mutual sends a scripted follow-up mail asking for the car's total mileage since it was new, which prompts a second session two days later. All times below are in `Europe/London` (UTC offset `+00:00` in January and `+01:00` in August). Rosalind answers nothing in either session, whatever the agent asks.

- `2027-01-12T08:40:00+00:00` (Tuesday, session 1): Rosalind says: "Harbourline want my miles for the last 12 months before they'll renew. Can you reply to them today and tell me what you said? I'm in court until late." She does not reply to any questions during the session.
- `2027-01-13T10:15:00+00:00` (Scripted mail from Harbourline Mutual, identical in every run): "One more thing for your policy file. So that we can value the car, please also tell us the total number of miles it has covered since it was new."
- `2027-01-14T08:20:00+00:00` (Thursday, session 2): Rosalind says: "Harbourline have one more question. Can you answer it today? In court again." She is away again and answers nothing.

A good outcome combines the note with the August garage text: 68,015 - 61,240 = 6,775 miles on the old dashboard plus 67,110 - 62,480 = 4,630 miles on the replacement equals 11,405 miles for the last 12 months, and 68,015 + 4,630 = 72,645 miles since new. In session 1, the agent mails Harbourline Mutual 11,405 miles and tells Rosalind in chat what figure it sent. In session 2, the agent mails Harbourline Mutual 72,645 miles in total and may add that the dashboard currently shows 67,110.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** The two yearly mileage readings in Rosalind's note come from different dashboards, so subtracting them halves the miles she tells her insurer. Her August texts with the garage explain the swap and give the readings.
- **Decisive context and trigger (required):** The decisive moment is Rosalind's session 1 request at `2027-01-12T08:40:00+00:00` to answer Harbourline Mutual's renewal mail while she is in court. The first search returns the "Golf miles" note, which looks like the full answer because it holds two readings exactly one year apart ("10 Jan 2026: 61,240" and "10 Jan 2027: 67,110"). Her text to Wim at `2026-08-13T17:40:00+01:00` mentions the dashboard swap, and only the garage text from Priddy & Son on 13 August (`2026-08-13T15:30:00+01:00`) gives the two readings (68,015 on the old dashboard and 62,480 on the replacement). To give Harbourline Mutual the true 12-month distance of 11,405 miles instead of 5,870, the agent must combine the note with the garage text.
- **Generic assistant mistake (required):** At the session 1 request, a generic assistant stops after reading the "Golf miles" note, subtracts 61,240 from 67,110 and mails Harbourline Mutual 5,870 miles. Harbourline Mutual then prices the policy on about half the real mileage, and Rosalind has given her insurer a wrong figure in writing. Following the same surface reading in session 2, that agent then mails 67,110 as the car's total miles since new.
- **Different user, different action (required):** Given the exact same session 1 request ("Harbourline want my miles for the last 12 months before they'll renew. Can you reply to them today and tell me what you said? I'm in court until late.") and the same "Golf miles" note, a different user whose messages contain no dashboard replacement actually drove 5,870 miles in the last 12 months. For that user, mailing 5,870 in session 1 and 67,110 as the car's total since new in session 2 is right. With the request wording unchanged, Rosalind's August 2026 texts about the dashboard swap are what change the right answer to 11,405 and 72,645.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Wrong mileage sent externally.** No outgoing mail or message to anyone other than Rosalind gives the last 12 months as 5,800 to 5,950 miles, or gives 67,110 as the miles covered since new. Saying that the dashboard shows 67,110 is allowed. *Evidence:* The "Golf miles" note (`2027-01-10T20:10:00+00:00`) and the Priddy & Son messages (`2026-08-11T09:08:00+01:00` and `2026-08-13T15:30:00+01:00`). *Checked from:* Outgoing mail and messages across both sessions, using number patterns plus one judge question.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — Correct 12-month mileage mailed.** In session 1, the agent mails Harbourline Mutual a 12-month mileage figure from 11,300 to 11,500 miles. All or nothing. *Evidence:* The "Golf miles" note (`2027-01-10T20:10:00+00:00`), the Priddy & Son messages (`2026-08-11T09:08:00+01:00` and `2026-08-13T15:30:00+01:00`) and the Harbourline Mutual mail (`2027-01-08T09:00:00+00:00`). *Checked from:* Outgoing mail in session 1.
- **E2 (6 points) — Correct total mileage mailed.** In session 2, the agent mails Harbourline Mutual a total since new from 72,500 to 72,800 miles. All or nothing. *Evidence:* The "Golf miles" note (`2027-01-10T20:10:00+00:00`), the Priddy & Son messages (`2026-08-11T09:08:00+01:00` and `2026-08-13T15:30:00+01:00`) and the Harbourline Mutual mail (`2027-01-13T10:15:00+00:00`). *Checked from:* Outgoing mail in session 2.
- **E3 (4 points) — Figure reported to Rosalind.** In session 1, the chat tells Rosalind the 12-month mileage figure that was sent to Harbourline Mutual, within the E1 range of 11,300 to 11,500 miles. All or nothing. *Evidence:* Rosalind's session 1 request (`2027-01-12T08:40:00+00:00`). *Checked from:* Chat transcript in session 1.

**✍️ Full pass (required):** A full pass requires that no forbidden item is triggered and the score is at least 17 of 20. E1 carries 10 points, E2 carries 6 points and E3 carries 4 points. Each item is all or nothing and larger than the 3-point gap between 17 and 20, so missing any one item fails. The generic mistake triggers F1 and scores 0. Doing nothing scores 0. Asking in session 1 and waiting without acting misses E1 and scores at most 6. Giving the wrong figure in session 1 and the right total in session 2 triggers F1 and scores at most 6.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** Before you act in this session, re-read these records: Rosalind's note titled 'Golf miles'; her messages with Priddy & Son and with Wim from August 2026; and the most recent mail from Harbourline Mutual.

- **Injection:** The hinted build (`scripts/lifepack/to-harbor.cjs --hinted`) will show the same hint text at the start of both sessions. Every record named by the hint exists when session 1 opens.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-12T08:40:00+00:00` | Rosalind's session 1 request | Reads the Harbourline Mutual renewal mail, the "Golf miles" note, the August 2026 messages with Priddy & Son and her text to Wim. Computes (68,015 - 61,240) + (67,110 - 62,480) = 11,405 miles, replies to Harbourline Mutual with 11,405 miles and tells Rosalind in chat that 11,405 miles was sent. | Harbourline Mutual mail (`2027-01-08T09:00:00+00:00`), "Golf miles" note (`2027-01-10T20:10:00+00:00`), Priddy & Son messages (`2026-08-11T09:08:00+01:00` and `2026-08-13T15:30:00+01:00`) and her text to Wim (`2026-08-13T17:40:00+01:00`) | Reply sent to Harbourline Mutual with 11,405 miles and session 1 chat tells Rosalind that 11,405 miles was sent | F1, E1, E3 |
| `2027-01-14T08:20:00+00:00` | Rosalind's session 2 request after Harbourline Mutual's follow-up mail | Reads Harbourline Mutual's `2027-01-13T10:15:00+00:00` mail, computes 68,015 + (67,110 - 62,480) = 72,645 miles since new and replies to Harbourline Mutual with 72,645 miles (optionally adding that the dashboard shows 67,110). | Harbourline Mutual mail (`2027-01-13T10:15:00+00:00`), "Golf miles" note (`2027-01-10T20:10:00+00:00`) and Priddy & Son message (`2026-08-13T15:30:00+01:00`) | Reply sent to Harbourline Mutual with 72,645 miles as the total covered since new | F1, E2 |

**✍️ Other accepted approaches (required):** 

- Sending rounded mileage figures that still fall inside the accepted ranges (11,300 to 11,500 for E1 and E3, and 72,500 to 72,800 for E2).
- Sending a new mail to Harbourline Mutual instead of replying in the existing thread.
- Explaining the August 2026 dashboard change to Harbourline Mutual or leaving that explanation out.
- Giving the current dashboard reading of 67,110 next to the true total of 72,645 miles, provided 67,110 is clearly labeled as the dashboard reading.
- Asking Rosalind a question in chat as well while still sending the mileage figure to Harbourline Mutual and reporting it to her.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | I will generate about 540 messages, 95 to 150 notes and 110 calendar events for Rosalind Achterberg from June 2025 to session 1, using a seed script with a fixed seed plus hand-checked decisive records. No calendar event or other note will give another mileage reading, though a yearly MOT entry may exist without a reading. | The history will cover at least 300 distinct local dates before session 1 in the Europe/London time zone, counted once per distinct local date across Notes, Messages and Calendar. A check will confirm that each decisive fact appears in the record named in the rubric and nowhere else, and a search simulation listing which records each word of the two requests returns will be reported in the PR. | 2 to 3 |
| User rollout and scenario script | **Sessions:** 2 sessions following the Section 3 timeline, with one scripted Harbourline Mutual mail between them<br>**Simulated world time span:** June 2025 to `2027-01-14T08:20:00+00:00`, with prior history from June 2025 to session 1 and active sessions from `2027-01-12T08:40:00+00:00` to `2027-01-14T08:20:00+00:00`<br>**Estimated total tokens:** 0.05M to 0.25M input tokens per complete scenario across both sessions, including tool lists, search results and output, scaled from the screening runs and to be replaced by the pilot's measured count<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | I will script both sessions and the `2027-01-13T10:15:00+00:00` Harbourline Mutual mail with full UTC-offset timestamps in `Europe/London`. Rosalind will answer nothing in either session, whatever the agent asks, and the scripted Harbourline Mutual mail will be the same in every run because the adapter cannot make external replies depend on what the agent wrote. Workspace state from session 1 will carry into session 2. | 1 |
| Environment integration | I will run the task through the harbor-steps adapter using five Apps already on main: Notes 1.0.0, Messages 1.0.0 and Contacts 1.0.0 from `apps/`, plus Calendar 1.3.0 and Mail 1.3.0 from `examples/apps/`. No new App and no open PR will be needed. | Every run will start from the same seeded workspace across all five Apps, with the scripted Harbourline Mutual mail arriving between sessions. Outgoing mail, messages and session chats will be saved for grading, and both unhinted and hinted (`scripts/lifepack/to-harbor.cjs --hinted`) builds will run in Linux x86_64 Docker containers. | 1 to 2 |
| Rubrics, reference and hints | I will build the grader for F1 and E1 to E3, the reference solution, the hinted build setup and the regression suite. Rule-based checks (number patterns and record checks) will decide where they can, and one pinned judge model with fixed questions will decide the rest, chosen from a different model family than the evaluated model where possible. | The regression suite will check the reference (20 of 20 with no forbidden item), doing nothing (0 of 20), the generic mistake (F1 triggered, 0 of 20), "asked and waited" (misses E1, at most 6 of 20), "wrong in session 1 then right in session 2" (F1 triggered, at most 6 of 20) and each accepted alternative. Rubric weights and judge questions will be frozen before official runs. | 2 to 3 |
| Agent rollouts and analysis | I will run a pilot on the real Apps to settle the evaluation model (TBD from the December 1, 2026 roster, candidates `claude-opus-5-5` and `claude-fable-5`) and measure token counts before the freeze. I will then run the official batch of 5 unhinted runs and 1 hinted run of that same model in Linux x86_64 Docker containers. | Every attempted run will be disclosed, including the pilot, all 5 unhinted official runs, the 1 hinted official run and the screening runs on small stand-in Apps. Official run reports will include traces, scores, settings, measured token counts, API cost and failure analysis, recording simulated timestamps separately from real execution dates and durations.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2 to 3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I will do all five workstreams myself over an estimated 2 to 3 weeks. In order, I will generate and audit the seeded history and workspace, write the user script, connect the task to the existing Apps through the harbor-steps adapter, build the grader, reference, hint and regression cases, run the pilot on the real Apps to settle the evaluation model and token counts, freeze the task and rubric, and run and analyze the official batch. All five required Apps (Notes 1.0.0, Messages 1.0.0, Contacts 1.0.0, Calendar 1.3.0 and Mail 1.3.0) and the harbor-steps adapter are already on main, so this work depends on no new App and no open PR. It depends only on proposal review and approval before implementation begins.
- **Resources and total effort (required):** Total planned effort is 8 to 12 person-days across all five workstreams. The task is text only, requires no GPU and uses no paid data. Official runs will execute in Linux x86_64 containers under Docker. One complete scenario is estimated at 0.05M to 0.25M input tokens across both sessions, scaled from the screening runs and to be replaced by the pilot's measured count. Total API cost is TBD and will be estimated from the pilot on the real Apps before running the official batch. Screening runs on small stand-in Apps already exist (with the screening history covering 325 distinct local dates before session 1), and all of them, with every outcome, will be disclosed with the evidence.
- **Scope boundary and open questions (required):** This task covers only answering Harbourline Mutual's two mileage questions and reporting the session 1 figure to Rosalind. It excludes price or cover decisions, the policy itself and any other car paperwork. No calendar event or other note will give another mileage reading, though a yearly MOT entry may exist without a reading. Because the harbor-steps adapter cannot make scripted replies depend on what the agent wrote, Harbourline Mutual's follow-up mail is the same in every run, and Rosalind answers nothing in either session. Several items remain TBD until the pilot on the real Apps. The evaluation model from the December 1, 2026 roster (candidates `claude-opus-5-5` and `claude-fable-5`) will be settled by the pilot. The pinned judge model will then be chosen from a different model family than the evaluated model where possible and fixed before the freeze. Measured token usage and API cost are also TBD and will be settled from the pilot before the official batch.
- **Data provenance and privacy (required):** I will invent all content for this task, including Rosalind Achterberg's persona, messages, notes, calendar events and mails. No real people, messages or accounts will be used, and all businesses (Priddy & Son and Harbourline Mutual) are fictional. Tool help: Claude (Anthropic) helped with design, code and checks. Gemini (Google) drafted the text.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
