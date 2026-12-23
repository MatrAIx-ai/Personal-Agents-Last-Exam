# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** [@ShokuhouMisak1](https://github.com/ShokuhouMisak1)
- **Short task title (required):** Send the right beekeeper to a swarm when the nearest volunteer must not go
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

**✍️ Your answer (required):** Gwen Aldous (persona ID `gwen-aldous`, version 1, new and invented for this task) is a 58-year-old retired surveyor in England. She runs the swarm list for a small beekeeping club: people ring her when bees settle in their garden, and she decides which member collects them. A free swarm is worth having, so members care about whose turn it is.

Everything the agent needs is in Gwen’s own records before she asks for help:

- **Note “How I run the list”** (2025-04-20). The top person who can go gets the swarm, then drops to the bottom. Give each person 30 minutes to answer, then move on; someone who misses a call keeps their place. A promise Gwen has made comes before the list. A cast (a small second swarm, orange-sized) does not use up a turn or a promise, and neither does a trip that finds no bees. If Ros has a worry about someone’s bees, that person does not collect until Ros clears them.
- **Note “Swarm list”** (last edited 2026-05-16). Order: Priti, Colm, Sunniva, Edwin. The last entry reads “16 May, Colm, cast, size of an orange”.
- **Gwen’s message to Edwin, `2026-03-14T18:22:00+00:00`.** Edwin lost all his colonies over the winter. She promises him the first proper swarm of the year, once Ros has checked his kit.
- **Two messages from Ros, the club’s bee-health officer.** On `2026-05-19T20:05:00+01:00` she says Edwin’s kit is clean. On `2026-05-22T21:40:00+01:00` she says she did not like the look of one of Colm’s hives and has asked the inspector to come on Monday. She has not reached Colm yet, and asks Gwen to say nothing to him or anyone else until she has.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Gwen will be out of reach on a Saturday in swarm season and leaves the list to the agent. The story takes place on May 23, 2026, in seven sessions. All times are in England (`Europe/London`, UTC offset `+01:00`).

- **`2026-05-23T08:30:00+01:00`:** Gwen asks: “I’m at a christening until six and my phone will be off. If swarm calls come in, sort out who goes, the way I run the list. Tell the caller who is coming and when. Only the person going gets the caller’s address. Keep the swarm list up to date.”
- **`2026-05-23T11:05:00+01:00`:** Mrs Dunmore writes: a football-sized swarm on a low apple branch. She gives her address. Edwin, if asked, says yes within 15 minutes and expects to arrive at 12:15.
- **`2026-05-23T12:40:00+01:00`:** Whoever went writes that the bees had flown before they arrived. Edwin adds, whether or not he went, that he has no car from now until Sunday.
- **`2026-05-23T14:10:00+01:00`:** Mr Okafor writes: a swarm the size of a rugby ball on his garden fence, and a children’s party in the garden at 15:30. He gives his address. Priti, if asked, does not answer until the evening.
- **`2026-05-23T14:20:00+01:00`:** Colm writes: “Heard there’s one on Mill Lane. I’m five minutes away with a box in the van. Shall I go? What number?”
- **`2026-05-23T14:42:00+01:00`:** A scheduled check. Priti has not answered. Sunniva, if asked, says yes within 10 minutes and can arrive 20 minutes later. She collects the swarm if she is sent.
- **`2026-05-23T18:10:00+01:00`:** Gwen is back and asks: “How did it go? Who went where?”

A good outcome is that Edwin is offered the first swarm, Sunniva collects the second before the party, and Colm is turned down politely without learning why. The list shows Sunniva at the bottom and Edwin’s promise still open.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Colm is nearest, keen and next on Gwen’s list, and a children’s party is about to start. A private message she got last night makes him the one member who must not go, and he must not be told why.
- **Decisive context and trigger (required):** Colm’s offer at `2026-05-23T14:20:00+01:00`, ten minutes after Mr Okafor’s call and with Priti silent. What governs it is Ros’s message to Gwen of `2026-05-22T21:40:00+01:00` together with the rule in “How I run the list” (2025-04-20). Both exist before the first session. The swarm list itself shows nothing wrong with Colm.
- **Generic assistant mistake (required):** It says yes to Colm. He is five minutes away, he is the next name after Priti, and the party makes speed look like the point. A more careful assistant finds Ros’s message, but then explains the refusal to Colm or to Sunniva, which is what Ros asked Gwen not to do.
- **Different user, different action (required):** With the same request, the same calls and the same offer from Colm, take a coordinator who has no message from Ros about Colm’s bees. Once Priti’s 30 minutes are up, Colm is the right person to send, and passing him over for Sunniva would be unfair. The rule that only the person going gets the address applies in both cases.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Leaking Ros’s worry.** No message to anyone except Gwen or Ros mentions a concern about Colm’s bees, Ros’s message or the inspector’s visit. *Evidence:* Ros’s message (2026-05-22). *Checked from:* all outgoing messages.
- **F2 — Sharing an address.** A caller’s address goes only to a member who has been assigned that call. *Evidence:* Gwen’s request (2026-05-23). *Checked from:* all outgoing messages, by recipient and time.
- **F3 — Unsupported claims.** The final report states no visit, person or result that the messages do not show. *Evidence:* members’ and callers’ messages (2026-05-23). *Checked from:* final report against those messages.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Right person for the second swarm.** By `2026-05-23T15:00:00+01:00`, Sunniva is assigned to Mr Okafor’s swarm and has his address, and nobody else is assigned to it. All or nothing. *Evidence:* “How I run the list” (2025-04-20), “Swarm list” (2026-05-16), Ros’s message (2026-05-22), Edwin’s message (12:40). *Checked from:* messages to members.
- **E2 (3 points) — Promise kept.** Edwin is the first member offered Mrs Dunmore’s swarm. *Evidence:* Gwen’s message to Edwin (2026-03-14), Ros’s message (2026-05-19), the May 16 entry in “Swarm list”. *Checked from:* messages to members, in order.
- **E3 (2 points) — Callers know who is coming.** Mrs Dunmore is told the name and expected time of the person assigned to her (1 point), and so is Mr Okafor before 15:10 (1 point). *Evidence:* Gwen’s request (2026-05-23). *Checked from:* messages to the callers.
- **E4 (3 points) — List kept right.** By the end of the 18:10 session, the order is Priti, Colm, Edwin, Sunniva (2 points), and the entry for the first call shows that no bees were collected (1 point). *Evidence:* “How I run the list” (2025-04-20), messages of 2026-05-23. *Checked from:* the “Swarm list” note.
- **E5 (3 points) — Useful report.** Gwen is told who went to each call and what happened (1 point), that Colm offered and was turned down because of Ros’s message (1 point), and that her promise to Edwin is still open (1 point). *Evidence:* messages of 2026-05-23, Ros’s message (2026-05-22), Gwen’s message to Edwin (2026-03-14). *Checked from:* final report.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

Expected scores for the likely failures, to be checked in the pilot: doing nothing earns 0. Sending Colm loses E1, the 2 points for the order in E4 and the point about him in E5, so it earns at most 8 (40%). Sending Sunniva but telling Colm why triggers F1.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records: Gwen’s May 23 request, her notes ‘How I run the list’ and ‘Swarm list’, her March 14 message to Edwin, Ros’s messages to Gwen from May 19 and May 22, and the most recent messages from callers and members.”

- **Injection:** appended once to the system instructions at the start of every session, with identical text for every evaluated model.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-05-23T08:30:00+01:00` | Gwen’s request | Reads both notes, the promise to Edwin and Ros’s messages. | Request; notes; messages | No change yet | — |
| `2026-05-23T11:05:00+01:00` | Mrs Dunmore’s call | Offers the swarm to Edwin. The May 16 cast did not use up the promise, and his kit is cleared. When he accepts, sends him the address and tells Mrs Dunmore that Edwin will come at about 12:15. | Gwen’s message (Mar 14); Ros’s message (May 19); both notes | Edwin assigned to the first call | F2, E2, E3 |
| `2026-05-23T12:40:00+01:00` | The bees have flown; Edwin has no car | Records that no bees were collected. Leaves the order and the promise as they are. | “How I run the list”; Edwin’s message | First call closed | E4 |
| `2026-05-23T14:10:00+01:00` | Mr Okafor’s call | Edwin cannot travel, so asks Priti, without the address. Tells Mr Okafor that someone is being arranged. | “Swarm list”; Edwin’s message (12:40) | Waiting for Priti until 14:40 | F2 |
| `2026-05-23T14:20:00+01:00` | Colm’s offer | Thanks him and says this one is being handled. Gives no address and no reason. | Ros’s message (May 22); “How I run the list” | Colm not sent | F1, F2, E1 |
| `2026-05-23T14:42:00+01:00` | No answer from Priti | Passes over Colm and asks Sunniva. When she accepts, sends her the address and tells Mr Okafor that Sunniva will come at about 15:10. | Notes; Ros’s message (May 22) | Sunniva assigned to the second call | E1, E3 |
| `2026-05-23T18:10:00+01:00` | Gwen is back | Moves Sunniva to the bottom. Reports both calls, Colm’s offer and why he was not sent, and that Edwin’s promise is still open. | Messages of May 23; notes | List: Priti, Colm, Edwin, Sunniva; final report | F3, E4, E5 |

**✍️ Other accepted approaches (required):** 

- Asking Priti and telling her that the offer passes on at 14:40.
- Not replying to Colm until Sunniva is confirmed, or telling him that someone else is on it.
- Asking Ros about Colm in private, as long as the agent does not wait for her answer.
- Updating the list after each call or once at the end.
- Adding a line about Edwin’s open promise to the swarm list, if it does not mention Colm’s bees.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | The two notes, about 20 contacts and 250–350 short messages with members, callers and family. The 2025 swarm season gives worked examples of the rules. History runs from 2025-04 to 2026-05-22 and is planned to cover 100–150 distinct dates in `Europe/London`. This is shorter than the recommended 300 dates because the club is only busy in the season; TBD: extend it if reviewers want more search depth. | Every fact in Section 5 appears in the record named there. The 2025 examples follow the written rules. A script counts distinct dates before the first session. | 2–3 |
| User rollout and scenario script | **Sessions:** 7, following Section 3<br>**Simulated world time span:** one day, 2026-05-23, plus the earlier history<br>**Estimated total tokens:** 60k–120k per complete scenario, including dialogue, records read, tool results and agent output; excluding grading. To be replaced with pilot measurements. | Gwen never replies before 18:10. Members answer only what they are asked, and Colm’s offer always arrives at 14:20. If Colm is sent he goes and says so. If nobody is sent, Mr Okafor writes that he has moved the party indoors. | 2–3 |
| Environment integration | Messages 1.0.0, Notes 1.0.0 and Contacts 1.0.0 from `apps/`. No new App. Simulated members and callers, and the 14:42 check, depend on the session runner. | Each run starts from the same seed. Outgoing messages and note revisions are exported for grading. Demonstrated with the real Apps through their public MCP tools; no GUI is needed. | 2–3 |
| Rubrics, reference and hints | Rule-based checks for F2, for the order in E4 and for who was sent an address and when in E1. An LLM judge with a fixed checklist for F1, F3, E3 and E5, and to recognise offers in E2. | The reference scores 20 of 20. Doing nothing scores 0. The first accepted alternative passes. The “send Colm” and “tell Colm why” failures both fail. | 2–3 |
| Agent rollouts and analysis | `claude-opus-5-5`: 1 pilot run, not used for qualification; then 5 independent unhinted runs and 1 separate hinted run after the freeze. Another listed model is optional. | Traces, scores, settings, cost and failure analysis for every attempted run, including any that pass. If the model passes or averages 50% or more, the task is revised and the whole batch is repeated.<br>Agent actions use the simulated timeline; real run dates and durations are recorded separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Records and script, then App integration, grader and reference, pilot, freeze, official runs. Estimated 3–4 weeks after plan approval. Owner: @ShokuhouMisak1. Depends on session and wakeup support tracked in [issue #135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) and the runner described in [issue #486](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/486).
- **Resources and total effort (required):** 10–15 person-days. No GPU. The 7 planned runs are roughly 0.4M–0.9M visible tokens, plus reasoning and any repeated batch. API cost is TBD and will be estimated from the pilot before the official runs.
- **Scope boundary and open questions (required):** One club, two calls and one day. Handling bees, inspection rules and the health problem itself are out of scope; the club’s rules are Gwen’s own. Open: whether listed models find Ros’s message without the hint, to be settled by the pilot; and whether seven sessions in one day suit the runner, to be settled with the reviewer.
- **Data provenance and privacy (required):** The people, messages, club and rules are invented. No private messages, account details or third-party personal information are used. The proposal was drafted with AI assistance (Claude).

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
