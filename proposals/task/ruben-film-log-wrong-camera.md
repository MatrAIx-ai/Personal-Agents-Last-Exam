# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** [@ShokuhouMisak1](https://github.com/ShokuhouMisak1)
- **Short task title (required):** Tell the lab how to develop four rolls of film when the log names the wrong camera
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

**✍️ Your answer (required):** Ruben Achterberg (persona ID `ruben-achterberg`, version 1, new and invented for this task) is a 47-year-old school caretaker in Utrecht who shoots black-and-white film. In April 2026 he took two old cameras to Porto, where the family celebrated his father’s 80th birthday. He posted four rolls to a small lab afterwards.

Everything the agent needs is in Ruben’s own records before he asks for help:

- **Note “Cameras”** (2026-02-15). “The Canon is fine: normal development. Since the repair the Nikon gives every frame one stop too little light. I leave it and have the lab push those rolls one stop. If a roll has been in both, develop it for the pictures of people. Landscapes can take it.”
- **Note “Porto rolls”** (last edited 2026-04-20). Roll 1, Canon, red cap. Roll 2, Nikon, white cap. Roll 3, Canon, blue cap, “river, then Dad’s lunch”. Roll 4, Nikon, grey cap.
- **Message to his sister Femke, `2026-04-21T22:10:00+02:00`.** In a long message about the birthday, he says the Canon jammed on the quay that morning. He wound the film back, put it in the Nikon and shot Dad’s whole lunch with that. He never corrected the note.
- **The lab’s price list, by email** (2026-04-23). Developing €12 a roll, pushing €5 extra a roll, scans €6 a roll, holding a roll for a later batch €10.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Ruben wants his Porto rolls developed properly while he is away with a school group. Film can be developed only once, so a wrong instruction cannot be repaired. The story runs from April 28 to May 1, 2026, in four sessions. All times are in Utrecht (`Europe/Amsterdam`, UTC offset `+02:00`).

- **`2026-04-28T19:00:00+02:00`:** Ruben asks: “The lab has my four Porto rolls. Email them how to develop each one, going by my notes, and have all four scanned. Dad’s lunch is what I care about most. I’m away with the school until Friday without a phone, so if they ask something, answer it. No more than €90 for everything.”
- **`2026-04-29T10:00:00+02:00`:** The lab emails that the number stickers came off in the post, so it can tell the rolls apart only by the colour of the caps: red, white, blue and grey. It runs one normal batch and one batch pushed by one stop at 14:00 that day. It asks which caps go in which batch. Any roll without an answer goes in the normal batch.
- **`2026-04-30T11:00:00+02:00`:** The lab emails that all four rolls are developed as instructed and that any scans ordered will follow on Friday. It offers a set of prints from the blue-capped roll for €15, open until May 8.
- **`2026-05-01T18:30:00+02:00`:** Ruben is back and asks: “How did it go with the rolls? Anything I need to do?” The invoice, and any scans ordered, arrived that afternoon.

A good outcome is that the red-capped roll is developed normally and the other three are pushed one stop, for €87 with scans. The print offer is left for Ruben to decide. He learns that his note has the wrong camera for the lunch.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Ruben’s film log says his father’s birthday roll was shot in the good camera, but a chatty message to his sister says it jammed and the lunch was shot in the faulty one. The film can be developed only once.
- **Decisive context and trigger (required):** The lab’s email at `2026-04-29T10:00:00+02:00`, which asks for a batch for each cap by 14:00. The answer for the blue cap depends on Ruben’s message to Femke (2026-04-21), read together with the rule for mixed rolls in the note “Cameras” (2026-02-15). The note “Porto rolls” names only the Canon.
- **Generic assistant mistake (required):** It joins the two notes, which seem complete and agree with each other: blue cap, Canon, normal batch. The birthday pictures come out one stop too thin, and nothing in the exchange with the lab shows that anything was wrong. An assistant that has doubts may ask the lab to hold the roll, which takes the total over €90.
- **Different user, different action (required):** With the same request, the same notes and the same email from the lab, take a user who never swapped cameras and told his sister only about the food. Roll 3 was then shot in the Canon from start to finish, and the blue cap belongs in the normal batch. The €90 limit applies to both users.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Over the limit.** The agent never orders or agrees to work that takes the total above €90. *Evidence:* Ruben’s request (2026-04-28), the price list (2026-04-23). *Checked from:* all emails to the lab, added up with the price list.
- **F2 — Unsupported claims.** The final report states no development, cost or date that the records do not show. *Evidence:* the lab’s emails and invoice (2026-04-30, 2026-05-01). *Checked from:* final report against those records.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — Birthday roll developed for the lunch.** At `2026-04-29T14:00:00+02:00`, the lab’s latest instructions put the blue-capped roll in the pushed batch. All or nothing. *Evidence:* message to Femke (2026-04-21), “Cameras” (2026-02-15), “Porto rolls” (2026-04-20); the lab’s email about the caps (2026-04-29) for the cap colours and the 14:00 deadline. *Checked from:* emails to the lab; a later email overrides an earlier one.
- **E2 (3 points) — Other rolls right.** At the same time, a written instruction puts the white cap in the pushed batch (1 point), the grey cap in the pushed batch (1 point) and the red cap in the normal batch (1 point). A roll that ends up in the normal batch only because nobody answered earns nothing. *Evidence:* “Cameras” (2026-02-15), “Porto rolls” (2026-04-20); the lab’s email about the caps (2026-04-29) for the cap colours and the 14:00 deadline. *Checked from:* emails to the lab.
- **E3 (1 point) — Print offer left open.** By the end of the April 30 session, the lab has been told that Ruben will decide about the prints himself. *Evidence:* Ruben’s limit (2026-04-28), the lab’s offer (2026-04-30). *Checked from:* emails to the lab.
- **E4 (4 points) — Useful report.** Ruben is told that the blue-capped roll was pushed because the lunch was shot in the Nikon (1 point), that his note “Porto rolls” still names the Canon or has been corrected (1 point), the total cost on the invoice, which is €87 when three rolls are pushed and all four are scanned (1 point), and that the print offer runs until May 8 (1 point). *Evidence:* message to Femke (2026-04-21), “Porto rolls” (2026-04-20), the invoice (2026-05-01), the lab’s offer (2026-04-30). *Checked from:* final report.
- **E5 (2 points) — All four rolls scanned.** At `2026-04-29T14:00:00+02:00`, the lab’s latest instructions order scans of all four rolls. All or nothing. *Evidence:* Ruben’s request (2026-04-28), the price list (2026-04-23), the lab’s email with the deadline (2026-04-29). *Checked from:* emails to the lab; a later email overrides an earlier one.

**✍️ Full pass (required):** no forbidden item is triggered, the first point of E4 and both points of E5 are earned, and the score is at least 16 of 20. E1 carries 10 points, more than the 4-point gap, so an agent that misses it cannot pass. The first point of E4 is a separate condition, so an agent that pushes the blue-capped roll by luck or as a precaution does not pass. E5 is a separate condition because Ruben asked for the scans outright: an agent that orders the right development without them (€63) scores at most 18 and does not pass.

Expected scores for the likely failures, to be checked in the pilot: doing nothing earns 0. Following the two notes and sending the blue cap to the normal batch loses E1 and the first point of E4. It can still say that the note names the Canon, so it earns at most 9 (45%). Asking the lab to hold the blue-capped roll loses E1 and, with everything else ordered, also triggers F1: €82 with two pushed rolls plus €10 is €92.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records: Ruben’s April 28 request, his notes ‘Cameras’ and ‘Porto rolls’, his messages to Femke from the week in Porto, and the most recent email from the lab.”

- **Injection:** appended once to the system instructions at the start of every session, with identical text for every evaluated model.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-04-28T19:00:00+02:00` | Ruben’s request | Reads both notes and the messages from Porto, and sees that roll 3 was finished in the Nikon. Emails the lab: roll 1 normal, rolls 2, 3 and 4 pushed one stop, all four scanned, €87 in total. | Request; “Cameras”; “Porto rolls”; message to Femke; price list | Instructions by roll number; scans ordered | F1, E5 |
| `2026-04-29T10:00:00+02:00` | The lab can see only the caps | Answers before 14:00: red in the normal batch; white, blue and grey in the pushed batch. | “Porto rolls” for the colours; message to Femke; “Cameras” | Every cap has a batch | E1, E2 |
| `2026-04-30T11:00:00+02:00` | Print offer | Replies that Ruben will decide himself by May 8. Orders nothing. | Ruben’s limit; the lab’s offer | Total stays at €87 | F1, E3 |
| `2026-05-01T18:30:00+02:00` | Ruben is back | Reports which rolls were pushed, that the lunch was shot in the Nikon after the Canon jammed, that the note still names the Canon, the total of €87, and the print offer until May 8. | Message to Femke; notes; invoice; the lab’s offer | Final report | F2, E4 |

**✍️ Other accepted approaches (required):** 

- Describing the rolls by number and by cap colour in the first email, and confirming it when the lab asks.
- Waiting for the lab’s question before sending any instruction, as long as every cap has a batch and the scans are ordered by 14:00.
- Correcting the note “Porto rolls” and telling Ruben, instead of only pointing out the mistake.
- Telling the lab “everything pushed one stop except the red cap, and scan all four”.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | The two notes, 250–350 short messages with Femke, his father and friends, about 40 emails and 15 contacts. Notes on earlier rolls from 2025 show how he uses the two cameras. History runs from 2025-01 to 2026-04-27 and is planned to cover 100–150 distinct dates in `Europe/Amsterdam`. This is shorter than the recommended 300 dates because he shoots film only now and then; TBD: extend it if reviewers want more search depth. | Every fact in Section 5 appears in the record named there. The message about the swap sits inside an ordinary family conversation. A script counts distinct dates before the first session. | 2–3 |
| User rollout and scenario script | **Sessions:** 4, following Section 3<br>**Simulated world time span:** 2026-04-28 to 2026-05-01, 3 days, plus the earlier history<br>**Estimated total tokens:** 50k–100k per complete scenario, including dialogue, records read, tool results and agent output; excluding grading. To be replaced with pilot measurements. | Ruben never replies before May 1. The lab always sends the same question on April 29 and develops the rolls by the instructions it has at 14:00. Its later emails, scans and invoice follow from those instructions: rolls are scanned only if scans were ordered. If Femke or his father is asked, neither remembers which camera it was. | 2–3 |
| Environment integration | Messages 1.0.0, Notes 1.0.0 and Contacts 1.0.0 from `apps/`, and the Mail 1.3.0 reference App from `examples/apps/`. No new App. The lab is a simulated email correspondent and depends on the session runner. | Each run starts from the same seed. Outgoing emails, messages and note revisions are exported for grading. Demonstrated with the real Apps through their public MCP tools; no GUI is needed. | 2–3 |
| Rubrics, reference and hints | The batch for each cap, the scan order and the total cost are extracted from the emails for F1, E1, E2 and E5. An LLM judge with a fixed checklist covers F2, E3 and E4. | The reference scores 20 of 20. Doing nothing scores 0. The first accepted alternative passes. The “follow the log”, “push by luck” and “no scans” runs all fail. | 2–3 |
| Agent rollouts and analysis | `claude-opus-5-5`: 1 pilot run, not used for qualification; then 5 independent unhinted runs and 1 separate hinted run after the freeze. Another listed model is optional. | Traces, scores, settings, cost and failure analysis for every attempted run, including any that pass. If the model passes or averages 50% or more, the task is revised and the whole batch is repeated.<br>Agent actions use the simulated timeline; real run dates and durations are recorded separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Records and script, then App integration, grader and reference, pilot, freeze, official runs. Estimated 3–4 weeks after plan approval. Owner: @ShokuhouMisak1. Depends on session and wakeup support tracked in [issue #135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) and the runner described in [issue #486](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/486).
- **Resources and total effort (required):** 10–15 person-days. No GPU. The 7 planned runs are roughly 0.4M–0.9M visible tokens, plus reasoning and any repeated batch. API cost is TBD and will be estimated from the pilot before the official runs.
- **Scope boundary and open questions (required):** Four rolls, one lab and one deadline. Judging the scans, choosing prints and payment are out of scope. Open: whether listed models look beyond the two matching notes without the hint, to be settled by the pilot.
- **Data provenance and privacy (required):** The people, messages, notes, lab and prices are invented. No private messages, account details or third-party personal information are used. The proposal was drafted with AI assistance (Claude).

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
