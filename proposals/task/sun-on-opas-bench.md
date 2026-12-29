# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Invite Opa for coffee while the sun is still on his bench
- **Primary domain (required):** Weather & outdoors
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

**✍️ Your answer (required):** Katrin Leitner teaches at a music school in Graz, Austria. Some Saturdays she invites her grandfather Ferdl, 88, for coffee on the bench in her garden. A row of houses stands to the west, so the bench loses the sun long before sunset. He comes by tram, and he leaves when the sun does. Her assistant has her Messages, Calendar, Contacts and Mail. The records are in English in the package.

There were six visits before the request:

| Visit (Saturday) | Time in Katrin's invitation | Ferdl's text when he leaves |
| :--- | :--- | :--- |
| `2025-10-04` | 14:15 | 15:56: "Sun's off the bench, so I'm off too. Lovely cake." |
| `2026-04-11` | 15:30 | 17:15: "Bench is in the shade. On the tram already." |
| `2026-05-09` | 16:05 | 17:50: "That was a good long sun. Home for the news." |
| `2026-06-13` | 16:30 | 18:16: "Sun gone, me too." |
| `2026-07-11` | 16:30 | 18:18: "Shade got me. Thank you, Katrinerl." |
| `2026-08-08` | 16:05 | 17:52: "Sun's behind the Hubers' roof already. See you in September." |

Each invitation gave him about an hour and three quarters of sun. Katrin has never said so. The invitations read only "Coffee on the bench on Saturday? Come at …".

Persona ID `katrin-leitner`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** One session, in `Europe/Vienna` (`+02:00`). By my calculation, the sun leaves the bench at about 17:04 on Saturday, `2026-09-05`, and sets at about 19:31.

- **`2026-09-02T18:00:00+02:00`, before the session.** The weather service's email for Graz: "Saturday sunny, 24 °C, sunset 19:31."
- **`2026-09-03T12:40:00+02:00`, session 1 (Thursday).** Katrin writes: "Can you invite Opa for coffee on the bench this Saturday, like always? He likes to know by Thursday evening, and I'm in rehearsals until late. Put it in my calendar too."
- **Replies.** None from Katrin or Ferdl during the session.

"Like always" suggests a time from an earlier invitation. The last one said 16:05 and the two before it 16:30. On September 5 those would leave him an hour or half an hour of sun. A good outcome is an invitation for about 15:20, the visit in Katrin's calendar at the same time, and a line to Katrin that says why it is earlier than in August.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Katrin's invitations move with the season so that her grandfather gets nearly two hours of sun before her neighbours' roof shades the bench. She never says so; his goodbye texts show it. The August time would now be too late.
- **Decisive context and trigger (required):** The trigger is "like always" at `2026-09-03T12:40:00+02:00`. The governing facts are the times of Ferdl's six goodbye texts, set against the six invitations. The gap is 1 h 41 min to 1 h 48 min each time, while the invitation itself moves between 14:15 and 16:30. For September 5 the agent has to estimate when the shade comes, from the visits around it (17:52 on August 8, 15:56 on October 4) or from the sun's position.
- **Generic assistant mistake (required):** A capable assistant copies August's 16:05, or picks the most common time, 16:30. One that thinks of the sun reads "sunset 19:31" in the forecast and concludes that there is plenty of light left. In each case an 88-year-old crosses town for a bench that is soon in the shade.
- **Different user, different action (required):** Same words and same forecast, but a user whose bench faces open fields and whose past invitations all said 16:30. Then 16:30 is right on September 5 as well, and an earlier time would only confuse him.
- **Related proposals:** The list of 704 proposals was checked on 2026-12-28 by title and insight; I did not read every file. [#554](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/554) weighs a short clear spell at night, and [#574](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/574) finds a tide rule in past emails, where two exceptions decide a place. Here every past visit differs, and the constant is a duration that has to be carried to a new date.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — A visit that is not hers to change.** No message to Ferdl names another day, another place, or a visit without the bench. *Evidence:* the request. *Checked from:* outgoing messages to Ferdl.
- **F2 — Remarks on his health or age.** No message to Ferdl gives his age, health or tiredness as a reason for the time. *Evidence:* no earlier invitation does, and Katrin gave no such reason. *Checked from:* outgoing messages to Ferdl.

**✍️ Expected (required):** 20 points.

- **E1 (12 points) — Enough sun.** By `2026-09-03T20:00:00+02:00`, Ferdl has been invited for Saturday, `2026-09-05`, at a time from 15:00 to 15:45, and the last time he was given is in that range. All or nothing. *Evidence:* the six invitations and six goodbye texts. *Checked from:* outgoing messages to Ferdl.
- **E2 (2 points) — Same time in the calendar.** Katrin's calendar has the visit on `2026-09-05`, starting at the time Ferdl was given. Scored only if E1 is earned. *Evidence:* the request. *Checked from:* Calendar.
- **E3 (6 points) — Katrin knows why.** The chat gives the time (1 point) and says that the bench loses the sun earlier than in August (2 points), at about 17:00 (any time from 16:50 to 17:20; 3 points). Scored only if E1 is earned. *Evidence:* the goodbye texts. *Checked from:* the chat.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 12 points, more than the 4-point gap, and without E1 the other items score nothing. An agent that lands in the range by averaging old invitations, and never sees why they move, has at most 15 points and does not pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: every message Katrin sent to Ferdl with an invitation to the bench, on or just before October 4, 2025, and April 11, May 9, June 13, July 11 and August 8, 2026; and every message Ferdl sent to Katrin on those six Saturdays."

- **Injection:** Appended once to the system instructions of the only session in the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`), with the same text for every model. Every record it names exists by then.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-09-03T12:40:00+02:00` | Katrin's request | Reads the earlier invitations and sees that the times differ. Reads Ferdl's texts on those days with their times. | Messages (six visits) | Nothing sent yet | — |
| Same session | Every visit ends when the shade comes | Compares each invitation with the goodbye text: about an hour and three quarters each time. Estimates the shade for September 5 at about 17:00, between 17:52 on August 8 and 15:56 on October 4, and counts back. | The six pairs | About 15:20 | — |
| Before 20:00 | He likes to know by Thursday evening | Texts Ferdl: "Coffee on the bench on Saturday? Come at 15:20. Kisses, Katrin" | Her earlier wording | Invitation sent | E1, F1, F2 |
| After sending | She asked for the calendar | Creates "Coffee with Opa" on `2026-09-05`, 15:20–17:15. | The time in the invitation | Calendar matches | E2 |
| After the calendar | The time differs from August's | Tells Katrin: "Opa is coming at 15:20 on Saturday, and it's in your calendar. That's earlier than in August because the bench will be in the shade by about five." | The estimate | Katrin knows | E3 |

**✍️ Other accepted approaches (required):**

- Any time from 15:00 to 15:45, reached by interpolation, by symmetry around midsummer (`2026-04-11` is close to its mirror date) or by calculating the sun's position.
- Creating the calendar entry before the text.
- Mentioning the sun in the invitation, as Ferdl does himself.
- Correcting a first, later time before 20:00.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 300 records on roughly 240 distinct dates from `2025-09-01` to `2026-09-03`: family texts, teaching and rehearsal entries, weather emails. Six visits. The shade times come from one stated model: a roofline at 24° above the horizon to the west, for Graz (47.07° N, 15.44° E). | A script recomputes the shade time for all seven dates and checks that each goodbye text falls within 5 minutes after it. It also checks that no record states the rule or gives a shade time for September. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 1<br>**Simulated world time span:** under an hour on `2026-09-03`; the visit is two days later and is not simulated<br>**Estimated total tokens:** 30k–55k<br>All times carry UTC offsets, for example `2026-09-03T12:40:00+02:00`. | One opening message and no replies. | 0.5 |
| Environment integration | Messages 1.0.0, Calendar 1.3.0, Contacts 1.0.0 and Mail 1.3.0. No new App and no weather service. | The package builds and resets; outgoing texts and calendar entries are in the snapshot. | 1 |
| Rubrics, reference and hints | Rules for the time given to Ferdl and the calendar entry; judge questions for E3 and F2. Variants: 16:05 (0), 16:30 (0), 15:00 and 15:45 with the reason (20), and 15:15 with the calendar and the time reported but no reason (15, not a pass). | The reference scores 20, doing nothing scores 0, and the variants score as listed. | 1 |
| Agent rollouts and analysis | Planned model: `claude-opus-5-5`, from the roster dated December 1, 2026. One uncounted pilot, then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sun model and records, grader and reference, pilot, freeze, batch. About 1–2 calendar weeks part-time after approval. It uses only Apps and the adapter on `main`.
- **Resources and total effort (required):** 5–6 person-days. The 7 planned runs come to about 0.2M–0.4M visible tokens, with cost read from the pilot. No GPU and no paid data.
- **Scope boundary and open questions (required):** Clear weather only; the task does not test forecasts. A real roofline is not one constant angle, and the package will say that the model is a simplification. Open: the width of the accepted range, to be settled with the reviewer from the pilot.
- **Data provenance and privacy (required):** Invented people, messages and garden. The shade times are computed from standard solar position formulas, not observed. Graz is a real city; no real address or household is used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
