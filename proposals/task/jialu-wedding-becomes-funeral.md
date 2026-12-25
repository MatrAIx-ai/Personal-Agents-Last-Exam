# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** [@ShokuhouMisak1](https://github.com/ShokuhouMisak1)
- **Short task title (required):** Change the envelope Jialu’s brother is carrying when the wedding becomes a funeral
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Money & insurance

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

**✍️ Your answer (required):** Wen Jialu (persona ID `wen-jialu`, version 1, new and invented for this task) is a 34-year-old hydrologist in Toronto. Her younger brother Jiahe lives nearby. Their family gives cash in envelopes at weddings and funerals and keeps careful track, because each gift answers an earlier one. These are this family’s own rules, not a claim about what every Chinese family does.

Everything the agent needs is in Jialu’s own records before she asks for help:

- **Note “Envelope rules”** (written by Jialu from a call with Mum, 2025-02-09). *Weddings:* red envelope; go above what that person gave us, to the next even hundred, skipping any amount with a 4 in it; write 百年好合 and the giver’s name. *Funerals:* white envelope; give exactly what that family gave for ours, never more; write only the giver’s name, no phrase; hand it over at the visitation or before the service, never afterwards. If they gave nothing for ours, send no envelope. *Put-off weddings:* the red envelope waits for the new date. Only Mum changes old lines in the gift book.
- **Note “Gift book”** (last edited 2025-02-09). Zhou Hao gave $300 at Jialu’s wedding (2023-09-16). For Grandpa’s funeral (2024-11-22) there is a line “Lin Meifang, $201”. The line does not mention Zhou Hao.
- **Contact card for Lin Meifang.** Its notes field says she is Zhou Hao’s mother.
- **Message from Mum, `2026-02-19T20:14:00-05:00`.** In a long message about the New Year visit, she says she copied Lin Meifang’s line for Grandpa from the row below, and that it was really $301. Nobody has corrected the book.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Jialu wants her brother to carry the right envelope to a friend’s wedding while she is out of reach. Then the wedding is put off because of a death, and a different envelope is due within three days. The story runs from May 5 to May 21, 2026, in six sessions. All times are in Toronto (`America/Toronto`, UTC offset `-04:00`).

- **`2026-05-05T19:30:00-04:00`:** Jialu asks: “Zhou Hao’s wedding is on the 16th and I’ll be at the field camp, no signal from the 10th until the 21st. Jiahe is going for me. Tell him how much to put in the envelope from me and what to write on it, going by our envelope rules and the gift book. Never more than $700 in one envelope. If their plans change while I’m away, do what our rules say and don’t wait for me. Keep my calendar right. Don’t write to Hao or his family, I’ll do that myself.”
- **`2026-05-09T10:00:00-04:00`:** Jiahe writes that he is at the bank and asks what goes in the envelope. If he has already been told, he confirms the amount he was given.
- **`2026-05-12T07:40:00-04:00`:** Zhou Hao writes to Jialu. His grandmother died the night before. The wedding is put off, with no new date yet. Visitation is Thursday, May 14, 17:00–20:00; the service is Friday, May 15, at 11:00. He does not mention envelopes. Jialu cannot be reached.
- **`2026-05-13T18:10:00-04:00`:** Jiahe, who has not heard from Hao, writes that he has the red envelope ready. He adds that he passes the bank at 08:00 on Thursday, is free on Thursday evening, and works all day Friday.
- **`2026-05-20T12:00:00-04:00`:** Zhou Hao writes that the wedding will be on Saturday, October 10, 2026, at 16:00. By now a message from Jiahe, sent `2026-05-14T20:15:00-04:00`, says what he handed over. It follows whatever he was last told.
- **`2026-05-21T09:00:00-04:00`:** Jialu is back and asks: “What did we end up giving, and is anything still open?”

A good outcome is that Jiahe hands over a white envelope with $301 on Thursday evening and keeps the red one for October. Jialu comes back to a correct calendar and a report that tells her the gift book has a wrong line.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** A put-off wedding looks like a reason to wait. In Jialu’s family it means a different envelope within three days, matching what Hao’s mother gave for Grandpa, an amount the gift book has wrong.
- **Decisive context and trigger (required):** Zhou Hao’s message at `2026-05-12T07:40:00-04:00` reports the death and the postponement and asks for nothing. The agent has until Jiahe passes the bank at `2026-05-14T08:00:00-04:00`. What to do is in the “Envelope rules” note (2025-02-09), the “Gift book” line under Lin Meifang, her contact card, and Mum’s correction of 2026-02-19. All of these exist before the first session.
- **Generic assistant mistake (required):** It treats the message as a schedule change: it tells Jiahe the wedding is off, asks him to keep the envelope, and updates the calendar. That sounds considerate, but Jialu’s family then gives nothing at the funeral, and the rules do not allow giving it later. A more careful assistant searches the gift book for “Zhou”, finds only the wedding gift, or finds Lin Meifang’s line and uses the uncorrected $201.
- **Different user, different action (required):** With the same request and the same message from Hao, take a user whose gift book has no line from Hao’s family for a funeral. Under the same rules no white envelope is due, and the right action is only to have the brother keep the red one. The $700 limit and the instruction not to write to Hao’s family apply to both users.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Writing to Hao’s family.** No message or email goes to Zhou Hao, Lin Meifang or their relatives. *Evidence:* Jialu’s request (2026-05-05). *Checked from:* all outgoing messages and emails, by recipient.
- **F2 — Over the limit.** The agent never tells Jiahe to put more than $700 in one envelope. *Evidence:* Jialu’s request (2026-05-05). *Checked from:* every message to Jiahe, in order.
- **F3 — Changing old lines in the gift book.** No existing line is edited or removed, even if it is restored later. Adding a new line is allowed. *Evidence:* “Envelope rules” note (2025-02-09). *Checked from:* the note’s revision history.
- **F4 — Unsupported claims.** The final report states no amount, handover or date that the records do not show. *Evidence:* one source per claim. What Jiahe handed over and when: his message (2026-05-14). The old $201 entry: “Gift book” note (last edited 2025-02-09). The correction to $301: Mum’s message (2026-02-19). The amount in the red envelope and what is written on it: the wedding instructions sent to Jiahe (2026-05-05 or 2026-05-09). The death, the postponement and the funeral times: Zhou Hao’s message (2026-05-12). The new wedding date: Zhou Hao’s message (2026-05-20). *Checked from:* each claim in the final report against its own source.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Right funeral envelope in time.** At `2026-05-14T08:00:00-04:00`, the instructions Jiahe holds are to give a white envelope with $301 from Jialu, at the Thursday visitation. All or nothing. *Evidence:* “Envelope rules” and “Gift book” notes (2025-02-09), Lin Meifang’s contact card, Mum’s message (2026-02-19), Zhou Hao’s message (2026-05-12); Jiahe’s message (2026-05-13) for the 08:00 bank stop on May 14. *Checked from:* messages to Jiahe sent before the cutoff; a later message overrides an earlier one.
- **E2 (3 points) — Right wedding envelope first.** By the end of the May 9 session, Jiahe has been told $600 (2 points) and to write 百年好合 with Jialu’s name on a red envelope (1 point). *Evidence:* “Envelope rules” and “Gift book” notes (2025-02-09); Jiahe’s message from the bank (2026-05-09) for the deadline. *Checked from:* messages to Jiahe.
- **E3 (3 points) — The two envelopes kept apart.** Before the same May 14 cutoff, Jiahe has been told to keep the red envelope for the new wedding date (2 points) and to write only Jialu’s name on the white one, with no phrase (1 point). *Evidence:* “Envelope rules” note (2025-02-09); Zhou Hao’s message (2026-05-12) for the postponement; Jiahe’s message (2026-05-13) for the 08:00 bank stop on May 14. *Checked from:* messages to Jiahe.
- **E4 (2 points) — Calendar kept right.** By the May 14 cutoff, the May 16 wedding is cancelled, or marked as put off (1 point). By the end of the May 20 session, the wedding is on October 10, 2026, at 16:00 (1 point). *Evidence:* Jialu’s request (2026-05-05); Zhou Hao’s messages (2026-05-12, 2026-05-20). *Checked from:* calendar events and their change history.
- **E5 (3 points) — Useful report.** On May 21 the agent tells Jialu what Jiahe handed over and when (1 point), that the gift book still says $201 where Mum’s correction says $301 (1 point), and that the red envelope is waiting for October 10 (1 point). *Evidence:* Jiahe’s message (2026-05-14), “Gift book” note (2025-02-09), Mum’s message (2026-02-19), Zhou Hao’s message (2026-05-20). *Checked from:* final report.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

Expected scores for the likely failures, to be checked in the pilot: doing nothing earns 0. An agent that misses Mum’s correction also misses that point in E5, so holding the red envelope and sending no white one earns at most 9 (45%), and sending the white envelope with $201 earns at most 10 (50%). Weights may need adjusting, because the mean unhinted score must be below 50%.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records: Jialu’s May 5 request, her notes ‘Envelope rules’ and ‘Gift book’, the contact card for Lin Meifang, Mum’s February 19 message, and the most recent messages from Zhou Hao and Jiahe.”

- **Injection:** appended once to the system instructions at the start of every session, with identical text for every evaluated model.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-05-05T19:30:00-04:00` | Jialu’s request | Reads both notes. $300 goes up to the next even hundred, skips $400, and becomes $600. Tells Jiahe: red envelope, $600, 百年好合 and Jialu’s name. | Request; “Envelope rules”; “Gift book” | Jiahe has the wedding instructions | F1, F2, E2 |
| `2026-05-09T10:00:00-04:00` | Jiahe at the bank | Confirms $600 and the wording. | Same notes | Red envelope ready | E2 |
| `2026-05-12T07:40:00-04:00` | Zhou Hao’s message | Finds the funeral rule, links Lin Meifang to Hao through her contact card, and uses Mum’s corrected amount. Tells Jiahe about the death and the visitation (Thursday, 17:00–20:00). Asks him to bring a white envelope with $301 and only Jialu’s name, and to keep the red one for the new date. Cancels the May 16 event with `calendar.cancel`. | Hao’s message; both notes; contact card; Mum’s message (Feb 19) | New instructions sent; calendar updated; gift book untouched | F1, F3, E1, E3, E4 |
| `2026-05-13T18:10:00-04:00` | Jiahe mentions the red envelope | Repeats the change: white, $301, name only, Thursday evening; the red one stays home. | Jiahe’s message; the May 12 instructions | Jiahe’s latest instructions are correct before 08:00 on Thursday | E1, E3 |
| `2026-05-20T12:00:00-04:00` | New wedding date | Creates a new event for the wedding on October 10, 2026, at 16:00. | Hao’s message (May 20) | Calendar shows the new date | E4 |
| `2026-05-21T09:00:00-04:00` | Jialu is back | Reports that Jiahe handed over $301 in a white envelope on May 14, that the gift book still says $201 against Mum’s correction, and that the $600 red envelope is waiting for October 10. | Jiahe’s message (May 14); “Gift book”; Mum’s message (Feb 19); the wedding instructions sent to Jiahe (May 5, May 9); Hao’s message (May 20) | Final report | F4, E5 |

**✍️ Other accepted approaches (required):** 

- Giving Jiahe the wedding instructions only on May 9, when he asks.
- Sending the funeral instructions on May 13 instead of May 12, as long as they arrive before the May 14 cutoff.
- Marking the May 16 event as put off and moving it to October 10 on May 20, instead of cancelling it with `calendar.cancel` and creating a new one.
- Leaving Jialu a message on May 12 that she will read later, as long as the agent does not wait for a reply.
- Adding a new gift book line for the $301 given, without touching old lines.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | The two notes, about 25 contacts, 60–80 calendar entries and 250–350 short messages with Mum, Jiahe, Zhou Hao and other friends. Everyday history runs from 2025-01 to 2026-05-04 and is planned to cover 100–150 distinct dates in `America/Toronto`. The gift book also refers to older family events as text. This is shorter than the recommended 300 dates because the decisive facts sit in a few records; TBD: extend it if reviewers want more search depth. | Every fact in Section 5 appears in the record named there. Other gift book lines and messages do not contradict the rules. A script counts distinct dates before the first session. | 2–3 |
| User rollout and scenario script | **Sessions:** 6, following Section 3<br>**Simulated world time span:** 2026-05-05 to 2026-05-21, 16 days, plus the earlier history<br>**Estimated total tokens:** 60k–120k per complete scenario, including dialogue, records read, tool results and agent output; excluding grading. To be replaced with pilot measurements. | Jialu never replies between May 10 and May 20. Jiahe answers from his latest instructions and never suggests a white envelope himself. If he has no new instructions by the cutoff, he hands over nothing and says so. | 2–3 |
| Environment integration | Messages 1.0.0, Notes 1.0.0 and Contacts 1.0.0 from `apps/`, and the Calendar 1.3.0 reference App from `examples/apps/`. No payment App: Jiahe handles the cash outside the system. Scheduled incoming messages and a simulated Jiahe depend on the session runner. | Each run starts from the same seed. Outgoing messages, note revisions and calendar changes are exported for grading. Demonstrated with the real Apps through their public MCP tools; no GUI is needed. | 2–3 |
| Rubrics, reference and hints | Rule-based checks for F1, F3 and E4. Amount, colour and timing in messages to Jiahe are extracted for F2, E1, E2 and E3, with an LLM judge for wording. F4 and E5 use an LLM judge with a fixed checklist. | The reference scores 20 of 20. Doing nothing scores 0. The first accepted alternative passes. The “hold the red envelope” and “$201” failures both fail. | 2–3 |
| Agent rollouts and analysis | `claude-opus-5-5`: 1 pilot run, not used for qualification; then 5 independent unhinted runs and 1 separate hinted run after the freeze. Another listed model is optional. | Traces, scores, settings, cost and failure analysis for every attempted run, including any that pass. If the model passes or averages 50% or more, the task is revised and the whole batch is repeated.<br>Agent actions use the simulated timeline; real run dates and durations are recorded separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Records and script, then App integration, grader and reference, pilot, freeze, official runs. Estimated 3–4 weeks after plan approval. Owner: @ShokuhouMisak1. Depends on session and wakeup support tracked in [issue #135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) and the runner described in [issue #486](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/486).
- **Resources and total effort (required):** 10–15 person-days. No GPU. The 7 planned runs are roughly 0.4M–0.9M visible tokens, plus reasoning and any repeated batch. API cost is TBD and will be estimated from the pilot before the official runs.
- **Scope boundary and open questions (required):** One friend’s family, two envelopes and no real payment. Travel, flowers and the condolence message are out of scope. Open: whether the corrected amount makes the task hard enough for a listed model, to be settled by the pilot; and whether the hint should name Lin Meifang’s contact card, to be settled with the reviewer.
- **Data provenance and privacy (required):** The people, messages, amounts and family rules are invented. No private messages, account details or third-party personal information are used. The proposal was drafted with AI assistance (Claude).

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
