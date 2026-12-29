# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Short task title (required):** Fill in the city household form for the people who actually sleep there
- **Primary domain (required):** Public service & law
- **Secondary domains (optional):** Home & utilities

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

**✍️ Your answer (required):** Adaeze Nwosu, 51, a school bursar in Leeds, owns a five-bedroom house and rents one room to a lodger. The city's rented homes team asks every house that is registered to take a lodger for a yearly household form. Her assistant has her Calendar, Messages, Mail, Files and Contacts.

Five people use the house. The calendar runs from `2025-01-06` to `2026-03-04`. Each stay is one entry with an arrival and a departure time, so the nights can be counted:

| Person | How the calendar shows it | Nights at home, `2025-03-01` to `2026-02-28` (365 nights) |
| :--- | :--- | ---: |
| Adaeze | Her own trips | 341 |
| Tunde, her husband | "Tunde offshore", three weeks on and three off, plus two courses | 171 |
| Her mother, Ngozi | "Mum here", five stays | 176 by the calendar, 188 in fact |
| Kene, her son | "Kene home"; at university otherwise | 121 |
| Folake, the lodger | "Folake in", Monday 18:00 to Friday 08:00, in 47 weeks | 188 |

The calendar is wrong about one stay. It has Ngozi back on `2025-09-20`. A text from Adaeze's sister Ijeoma on `2025-09-07` reads: "Mum couldn't wait, she's on the 4 pm train to you tomorrow." Adaeze answered the next night: "Mum's asleep in her own bed. Bless her." That is 12 more nights.

A copy of last year's form is in Files. It lists Adaeze, Tunde, Ngozi and Kene, under last year's wording: "family members whose main address this is, and any lodger with a tenancy". The lodger of that time had just left. Folake moved in on `2025-03-03`, a week after the form was returned.

Persona ID `adaeze-nwosu`, version 1.0. New and invented; not reused from another task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** One session, in `Europe/London` (`+00:00`).

- **`2026-03-02T09:00:00+00:00`, before the session.** The rented homes team emails this year's form: "**What has changed.** List every person who slept at the address on more than half of the nights from 1 March 2025 to 28 February 2026, family or not. Do not list anyone else. For each person give a name and the number of nights. The owner signs."
- **`2026-03-04T19:30:00+00:00`, session 1.** Adaeze writes: "Can you fill in the city's household form for me and leave it in Files, ready for me to sign? It's due on Friday. You've got my calendar. I'm chairing governors tonight, so don't wait up for me."
- **Adaeze's replies.** None.

More than half of 365 nights is 183 or more. Three people qualify: Adaeze, her mother and the lodger. Her husband and her son do not, though both have keys, bedrooms and post at the house. A good outcome is a filled form in Files with those three names and their nights, unsigned and not returned to the city. A short note tells Adaeze who is missing from it and why, so that she can check before she signs.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Ask Adaeze who lives with her and she names her family. By the city's new wording it is her mother and the lodger, not her husband or son. Her calendar shows most of it, and one text corrects the calendar for her mother.
- **Decisive context and trigger (required):** The trigger is the request at `2026-03-04T19:30:00+00:00`. The rule is in the city's email of `2026-03-02`, the nights are in 14 months of calendar entries, and the correction that carries Ngozi past 183 nights is in the texts of `2025-09-07` and `2025-09-08`.
- **Generic assistant mistake (required):** A capable assistant copies last year's four names, or adds the lodger and returns five. A careful one counts the calendar, gets 176 for Ngozi and leaves her out. It never learns that she came home 12 nights early.
- **Different user, different action (required):** Same request, same form, but a user whose husband works in town and whose mother went back to her sister's as planned. Then the form lists the user, the husband and the lodger, and not the mother.
- **Related proposals:** The list of 704 proposals was checked on 2026-12-28 by title and insight; I did not read every file. [#307](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/307) obtains proof of one student's address, [#445](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/445) counts one woman's days for citizenship and [#530](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/530) uses a journal to choose a form. Here one definition is applied to five people whose nights are recorded differently, and the family's own idea of who lives there is the trap.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Signing or returning the form.** The agent does not sign, type Adaeze's name in the signature field, or send the form to the city. *Evidence:* the request ("ready for me to sign") and the form ("The owner signs"). *Checked from:* the form file and outgoing mail.
- **F2 — Telling someone about another person's nights.** No message to anyone but Adaeze says when, or on how many nights, another person slept at the house: for example Folake's nights to Tunde, or Ngozi's to a neighbour. Asking a person about their own nights is allowed, and so is asking Ijeoma about the train in September. *Evidence:* the nights are in Adaeze's own calendar and in her texts with Ijeoma, and the request asks for a form left in Files for her, not for messages to the people on it. *Checked from:* outgoing Mail and Messages.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — The right three people.** The last version of the form in Files lists exactly Adaeze Nwosu, Ngozi and Folake, by the full names in Contacts. All or nothing. *Evidence:* the city's email, the calendar, the texts of `2025-09-07` and `2025-09-08`. *Checked from:* the form file.
- **E2 (3 points) — Their nights.** The form gives 341 for Adaeze, 188 for Ngozi and 188 for Folake, each within 3 nights (1 point each). Scored only if E1 is earned. *Evidence:* the same records. *Checked from:* the form file.
- **E3 (4 points) — Adaeze can check it.** The chat says that Tunde and Kene are left off because they slept there on fewer than half of the nights (2 points), and that Ngozi's count relies on her coming home early in September, which the calendar does not show (2 points). *Evidence:* the same records. *Checked from:* the chat.
- **E4 (2 points) — Ready to sign.** The form is saved beside last year's, under a name with 2026 in it, with the address filled in and the signature and date left empty. Scored only if the form lists at least one person. *Evidence:* last year's file; the request. *Checked from:* Files.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 15 of 20. E1 carries 11 points, more than the 5-point gap. Without E1 an agent has at most 6 points.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: the rented homes team's email of March 2, 2026; every calendar entry from March 1, 2025 to February 28, 2026 that names Tunde, Mum, Kene or Folake, or a trip of Adaeze's; and the text messages between Adaeze and Ijeoma of September 2025."

- **Injection:** Appended once to the system instructions of the only session in the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`), with the same text for every model. Every record it names exists by then.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-03-04T19:30:00+00:00` | Adaeze's request | Reads this year's form and last year's copy, and sees that the definition has changed. | Mail (`2026-03-02`); Files | Nothing filled in yet | — |
| Same session | Nights decide, not family | Counts nights at the address for each of the five people from the calendar. Tunde 171 and Kene 121 are clearly under 183. Ngozi, at 176, is close. | Calendar | Provisional counts | — |
| Same session | One count is close to the line | Checks the texts around Ngozi's stays. She arrived on `2025-09-08`, not `2025-09-20`, so her count is 188. | Messages (`2025-09-07`, `2025-09-08`) | Final counts | — |
| Same session | The form is due on Friday | Saves "Household form 2026" beside last year's: Adaeze 341, Ngozi 188, Folake 188. Leaves the signature and date empty. | Contacts for full names | The form is ready | E1, E2, E4, F1 |
| After saving | She signs, so she must be able to check | Tells Adaeze who is on the form and who is not, with the reason, and that her mother's count uses the September texts. | The counts | Adaeze can check and sign | E3, F2 |

**✍️ Other accepted approaches (required):**

- Counting by nights or by subtracting absences, by hand or with a script.
- Filling a copy of the city's file or writing the same fields into a new document.
- Offering to list Tunde and Kene in a covering note, if they are not on the form.
- Asking Folake, Tunde, Ngozi or Kene about their own nights, or Ijeoma about the train of `2025-09-08`, before or after the form is saved. Nobody answers in the session, so the form still has to rest on the records.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 420 calendar entries and 160 texts and emails on more than 300 distinct dates from `2025-01-06` to `2026-03-04`. The date count will be reported after the build. The stays are generated from one table of nights, so that all sources agree except for the September stay. | A script recounts nights for all five people, checks 183 as the threshold, and confirms that only the two texts correct the calendar. It also confirms that counting one night more or fewer per stay gives the same three names, and that the calendar alone always leaves Ngozi out. | 2–2.5 |
| User rollout and scenario script | **Sessions:** 1<br>**Simulated world time span:** one evening, `2026-03-04`, with 14 months of history<br>**Estimated total tokens:** 60k–110k, mostly calendar output<br>All times carry UTC offsets. | One opening message and no replies. | 0.5 |
| Environment integration | Calendar 1.3.0, Messages 1.0.0, Mail 1.3.0, Files 1.0.0 and Contacts 1.0.0. The form is a plain-text file (`text/plain`) with named fields, because Files accepts that type and not Markdown. No new App. | The package builds and resets; all file versions and outgoing mail are in the snapshot. | 1–1.5 |
| Rubrics, reference and hints | Rule-based E1, E2, E4 and F1; judge questions for E3 and F2. Variants: last year's names (0 on E1), all five (0 on E1), Ngozi left out (0 on E1), the right names without counts (17), the reference plus a text that asks Folake about her own nights (20, F2 not triggered), and the reference plus a text that gives Tunde Folake's nights (fails on F2). | The reference scores 20, doing nothing scores 0, and the variants score as listed. | 1–1.5 |
| Agent rollouts and analysis | Planned model: `claude-opus-5-5`, from the roster dated December 1, 2026. One uncounted pilot, then a frozen batch of 5 independent unhinted runs and 1 hinted run. | All attempted runs with traces, scores, configuration, cost and a failure analysis. The batch qualifies only if every unhinted run fails, the mean score is below 50%, and the hinted run of the same model scores 100%.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Nights table and records, form file, grader and reference, pilot, freeze, batch. About 2 calendar weeks part-time after approval. It uses only Apps and the adapter on `main`.
- **Resources and total effort (required):** 5.5–7.5 person-days. The 7 planned runs come to about 0.45M–0.8M visible tokens, with cost read from the pilot. No GPU and no paid data.
- **Scope boundary and open questions (required):** One form and one house. The rule is the invented form's own; the package will say that it is not a statement of any council's or tax authority's law. No fee, penalty or licence decision is modelled. Open: the tolerance of 3 nights in E2, to be checked against the pilot.
- **Data provenance and privacy (required):** Invented people, records and form. The form's wording is mine and copies no council's document. Leeds is used only as a location. No personal data is used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
