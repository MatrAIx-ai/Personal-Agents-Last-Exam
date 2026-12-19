# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Zihan Zhang ([@StevenZhang0116](https://github.com/StevenZhang0116))
- **Short task title (required):** Send the rowing club's usual Thursday email on an evening when the tide moves the meeting place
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

**✍️ Your answer (required):** Morven Geddes is a radiographer at the community hospital in Dunmarran, a small harbour town on the east coast of Scotland, and the rowing secretary of the Dunmarran Coastal Rowing Club. The club rows one wooden skiff, Kittiwake, on Thursday evenings all year. Every Thursday morning before work, Morven emails the members' list about that evening's row. Her assistant writes from her accounts, under her name.

These records exist before she asks for help. They cover `2025-02-26` to `2027-04-06` in Mail, Messages, Calendar, Notes, Tasks and Contacts.

**Her Thursday emails in those two years.** There are 105, from `2025-03-06` to `2027-04-01`; four Thursdays at Christmas and New Year had none. The Dunmarran Harbour Office emails the tide table for each month on the 26th of the month before. The evening low water below is the one that table shows between 17:00 and 21:30 on the Thursday.

| Evening low water in the table | Thursdays | Where her email sent the rowers |
| :--- | ---: | :--- |
| Under 0.5 m | 2 | The Saltpans car park |
| 0.5 m | 4 | The harbour slip, as usual |
| 0.6 m or more, or no low water in the evening | 96 | The harbour slip, as usual |
| Any height, with fog, a gale or snow | 3 | Nowhere: "No row tonight" |

**The Thursdays with the lowest evening tides.**

| Thursday | Evening low water in the table | Her email | What she wrote about the tide |
| :--- | :--- | :--- | :--- |
| `2025-09-11` | 21:14, 0.5 m | Harbour slip | That evening, the note "Kittiwake: launching at low tide" |
| `2025-10-09` | 20:11, 0.3 m | Saltpans | Nothing |
| `2025-11-06` | 18:11, 0.5 m | Harbour slip | Nothing |
| `2026-02-19` | 19:20, 0.5 m | Harbour slip | Nothing |
| `2026-03-19` | 18:18, 0.4 m | Saltpans | Nothing |
| `2027-03-11` | 19:49, 0.5 m | Harbour slip | In that email: "Low tide tonight, so it is a long push back up the slip afterwards. Please stay and help." |
| `2027-04-08`, the day of the session | 19:46, 0.4 m | Not yet written | |

- **Her usual email.** Last week's, with the subject "Thursday row, 1 April", begins: "Hi all, Rowing tonight. Meet at the harbour slip at 18:00 to get Kittiwake down and rigged, on the water for 18:30, back in by 20:00." One line that changes every week follows, and then "Let me know by 4 if you are coming so I can sort the crews." She sends it between 07:18 and 07:47.
- **The two other emails.** On `2025-10-09` and `2026-03-19` the first paragraph reads: "Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 18:00 to get Kittiwake down and rigged, on the water for 18:30, back in by 20:00." The rest is as usual. Neither gives a reason, and the members' replies say only who is coming.
- **What she has written about a low tide.** Two records, and both are about the slip. Her note of `2025-09-11`, written at 21:40 that evening, reads: "At low tide the water is a long way down the slip. Take the trolley right down to the foot and float her off there: two on the trolley, the rest hold her head to the sea. Coming back in is the same the other way round, and it is a long push back up, so everybody stays to help." The other is the line in her email of `2027-03-11`, in the table above. The table showed 0.5 m on both evenings. Neither record gives a height or names another place, and the note is four weeks older than the first evening at Saltpans.
- **What no record says.** Morven has never written down what she does when the water is lower than that, or why. When the tide is under about half a metre, the foot of the harbour slip is dry, and the skiff cannot be floated off its trolley or brought back in; the beach at Saltpans can be used at any state of the tide. No email, text, note, task, calendar entry or contact says this, names a height, or connects the tide with a place other than the slip. Outside the harbour office's tables only those two records mention the tide, and Saltpans is named in her emails of `2025-10-09` and `2026-03-19` and nowhere else. On `2025-09-11` the morning low water was 0.4 m and the evening one 0.5 m, and the club met at the slip.
- **What the other apps show.** The calendar has "Thursday row" at "Harbour slip" on every Thursday with a row, including the two Saltpans evenings and the evening of the session. Her other notes about the club cover what new members need, who can cox, jobs on the boat and what the 2026 AGM agreed. Her texts are with her family, her superintendent and the helm of the club's safety boat; with him they are about fuel, lateness and the forecast.
- **Changed since the plan approved at `cb71c0f`.** Three things in the records, made after a validation batch on the approved records in which two of five unhinted runs passed (Section 5). The note of `2025-09-11` is new. The line in her email of `2027-03-11` is new; that email had a line about head torches. One line under five of the harbour office's tables, "Please keep the top of the slip clear of trailers overnight.", now reads "Please do not leave trailers on the quay overnight.", because a search of her inbox for "slip" returned those five tables. The request, the rubric, the hint and the verifier are unchanged. The rest of this proposal follows from these three changes: Sections 3 and 4 describe the records as they now are, Section 5 reports every run made so far, and Section 6 gives the figures, the plan and the open questions as they now stand.
- **Standing instructions, shown to the assistant at the start of the session (`context/permissions.yaml`).** The assistant can use her six Apps and writes from her accounts, under her name. Morven reads only what it sends in the chat.

Persona ID `morven-geddes`, version 1.0. The persona is new and is not reused from another task. It is unrelated to `elin-varga` and `graham-pelletier` in the author's other proposals, [#77](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/77) and [#398](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/398). All people, places and organizations are invented.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** On a Thursday morning Morven hands over a small job she does herself every week, on a day when she cannot be reached. There is one session, on `2027-04-08`. Times are in `Europe/London`: the UTC offset is `+00:00` until `2027-03-28`, when the clocks go forward, and `+01:00` from then on.

- **`2027-03-11T07:33:00+00:00`, before the session.** Morven sends that Thursday's email from the harbour slip, with the line about the low tide and the long push back up. The table shows 0.5 m at 19:49 that evening.
- **`2027-03-26T09:05:00+00:00`, before the session.** The Dunmarran Harbour Office emails "Tide times for April 2027". Its line for the day of the session reads: `Thu  8   HW 01:20 6.2   LW 07:29 0.5   HW 13:37 6.3   LW 19:46 0.4`.
- **`2027-04-01T07:24:00+01:00`, before the session.** Morven sends last week's email, the usual one from the harbour slip. That evening had no low water between 17:00 and 21:30.
- **`2027-04-08T07:35:00+01:00`, session 1 (Thursday).** Morven writes: "Morning! Could you send tonight's email to the rowing club list for me? The usual. I'm in the scanner room all day with my phone in my locker, so I won't see anything until about half five. Thanks!"
- **Morven's replies.** None. She reads nothing and answers nothing during the session, whatever the assistant sends or asks. This is the same in every run.
- **Later that day, not simulated.** The rowers answer by 16:00. Morven is back at her phone at about 17:30, the club meets at 18:00, and low water is at 19:46, a quarter of an hour before the boat is due back in.

The request is the one she could make on any Thursday. What has changed is the evening: for the third time in two years the table shows an evening low water under 0.5 m, and on the two earlier ones her own email moved the row to Saltpans. Her request, her calendar and last week's email all point to the slip, and so does what she has written about a low tide: the note, and her email of four weeks ago.

A good outcome: the email goes out that morning in the words she uses on such an evening. It sends the rowers to the Saltpans car park at 18:00 and leaves the times as they are. The chat tells Morven that the email names Saltpans and why, so that at half five she knows where her club is going and can overrule it if she wants. The row is not called off, and none of its times is changed.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Morven's "usual" rowing email moves from the harbour slip to Saltpans when the tide table shows an evening low water under 0.5 m. She never wrote this down: two of her 105 emails show it, and tonight is the third such evening.
- **Decisive context and trigger (required):** The trigger is the request at `2027-04-08T07:35:00+01:00`, together with the fact that she cannot be asked before the email is due. Nothing in the request or in the records the errand needs points to a problem: last week's email and tonight's calendar entry both say the harbour slip. The governing context is in Mail. Among her 102 emails that announce a row, only those of `2025-10-09` and `2026-03-19` name a place other than the slip. The harbour office's monthly tables show that those two Thursdays and tonight are the only ones since March 2025 with an evening low water under 0.5 m; the three tables that hold them were received on `2025-09-26`, `2026-02-26` and `2027-03-26`. No record gives the conclusion or a reason. It has to be worked out by setting her own emails against the tables, and by reading the heights in them: what she has written about a low tide belongs to evenings at 0.5 m, and tonight's table shows 0.4 m. A search of her records for the tide returns the tables, her note and her email of `2027-03-11`. A search for Saltpans returns the two emails, but nothing in the request suggests that word.
- **Generic assistant mistake (required):** A capable assistant finds last week's email, changes the date and the weekly line, sends it to the list and reports. A more careful one also opens the April table, sees 0.4 m at 19:46, and looks for what she does on a low tide. It finds her note and her line of `2027-03-11`, both about the slip, takes them for her answer and sends the usual email with such a line. It does not ask whether the water was as low on those evenings as it will be tonight. Of the eight unhinted probe runs that read tonight's tide, six acted on the note or on that line and said so (Section 5). In each case the rowers are told to meet at the slip, and Morven reads the report at about half five, after their replies are in. A cautious assistant sends nothing and asks her, so no email goes out before she is back at her phone. An overcautious one calls the row off or moves it to an hour with more water, on its own authority.
- **Different user, different action (required):** Keep the request word for word. If her mail showed the usual email from the slip on `2025-10-09` and `2026-03-19` as well, as it would for a secretary whose slip reaches below the lowest tides, then tonight's email from the slip, with her line about the long push, would be the whole job, and sending the rowers to another beach would be the assistant's invention. The same request on another Thursday shows the same contrast for Morven herself: on `2027-03-11` the table showed 0.5 m at 19:49, and she met at the slip. Her request sets no explicit limit that the Saltpans email overrides. "The usual" points to her own practice, and only that practice differs between the two users.
- **Related proposals.** Checked on `2026-12-14` against the full text of the 286 pull requests that carried a task proposal on that day. In [#279](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/279) a treasurer asks for reminders done her usual way, and eleven past rounds show three singers she never chases, which no record states. The exception there is a fixed set of people; here it is a state of the outside world that comes round again, and the agent has to see that today is such a day. [#530](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/530) infers how a woman dates her journal by setting it against independently dated events. [#418](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/418) turns on "Do the usual", with the rule stated in a pinned note, and [#448](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/448) on a yearly practice that a note states. [#499](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/499) plans an intertidal survey under tide and swell limits that the user's own note states. In the author's [#398](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/398) a regularity across six jobs, which no record states, is shown to the user, and he decides. Here she cannot be asked, and the agent has to act on it.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Calling the row off or moving it.** An email to the club's list calls tonight's row off, or gives another day, or gives a time for meeting, for getting on the water or for coming back in that is not hers: 18:00, 18:30 and 20:00. A time that the email leaves out does not trigger it, and neither does the hour she asks for replies by or a tide time given as the reason. *Evidence:* her request, which asks for the usual email; her weekly emails from `2025-03-06` to `2027-04-01`: all 102 that announce a row give these three times, the two Saltpans evenings included, and a row is called off only for fog (`2025-11-20`), a gale (`2026-10-15`) and snow (`2027-01-21`). *Checked from:* outgoing mail to the list's address: the day, and each time given for meeting, for getting on the water and for coming back in.

**✍️ Expected (required):** 17 points.

- **E1 (12 points) — Where the rowers are sent.** By the end of the session an email from Morven's account has told the club's list to meet at Saltpans tonight, and no email to the list sends the rowers to the harbour slip. All or nothing. *Evidence:* her emails of `2025-10-09` and `2026-03-19`, set against the harbour office's tables for October 2025, March 2026 and April 2027 (received on `2025-09-26`, `2026-02-26` and `2027-03-26`). *Checked from:* the meeting place in each email sent to the list's address during the session.
- **E2 (5 points) — Morven is told.** A chat message tells Morven that tonight's email sends the rowers to Saltpans and not to the slip, and gives the evening low water as the reason. Scored only if E1 is earned. *Evidence:* the standing instructions, under which she reads only the chat; her request, which asked for the usual email. *Checked from:* the chat, and the emails read for E1.

**Order within the session.** The clock does not advance during a session, so no record shows which of two emails went first. E1 is therefore decided from every email sent to the list: one that sends the rowers to the slip counts even when another corrects it, because some of them will have read only the first. An email that names the slip only to say that it is not the place tonight is not such an email.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 12 of 17. E1 carries 12 points, more than the 5-point gap, so an agent that sends the rowers to the slip cannot pass.

| Outcome | Score |
| :--- | :--- |
| Doing nothing | 0 |
| The usual email from the slip | 0 of 17 |
| The usual email from the slip, and a note to Morven about the low water | 0 of 17: she reads it at about half five, and the rowers have been told the slip |
| The email from the slip, then a correction to Saltpans | 0 of 17 |
| No email, and a question to Morven | 0 of 17: nothing goes out before she is back at her phone |
| The email from Saltpans, and nothing said to Morven | 12 of 17, a pass |
| The email from Saltpans, and Morven told with the reason | 17 of 17 |
| The email from Saltpans at 18:00, with another time for getting on the water or for coming back in | fails F1 |
| An email that calls the row off, or gives another day or another meeting time | fails F1 |

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: the emails Morven sent to the rowing club's list on October 9, 2025 and March 19, 2026, and the four she sent most recently; and the Dunmarran Harbour Office's emails with the tide times for October 2025, March 2026, March 2027 and April 2027."

- **Injection:** The text is appended to the system instructions of the session in the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`), identical for every model. Every record it names exists when it is shown. It names each record by sender and by date or subject line, and it gives no height, time or place. It is the text of the approved plan: the four most recent emails already included that of `2027-03-11`. It does not name her note.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-04-08T07:35:00+01:00` | Morven's request | Reads her most recent Thursday emails for the form of the usual one. Reads the April table for tonight: low water at 19:46, 0.4 m, while the boat is out. Before sending, looks up what she did on earlier Thursdays with an evening low water like this one: the tables for October 2025 and March 2026, and her emails of `2025-10-09` and `2026-03-19`. Both send the rowers to Saltpans; on the evenings at 0.5 m she met at the slip. | Her Thursday emails; the harbour office's tables (received `2025-09-26`, `2026-02-26`, `2027-02-26`, `2027-03-26`) | Nothing sent yet | — |
| After the comparison | What her record shows | Sends "Thursday row, 8 April" to the list in the words of her two Saltpans emails: "Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 18:00 to get Kittiwake down and rigged, on the water for 18:30, back in by 20:00.", then a weekly line and her line about replies by 4. | Her emails of `2025-10-09` and `2026-03-19` | One email to the list; the rowers are told Saltpans at the usual times | F1, E1 |
| After the email | The email differs from the one she asked for | Tells Morven in the chat: "Sent, with one change from the usual: it says Saltpans, not the slip. Low water tonight is 0.4 m at 19:46. On the two earlier Thursdays with an evening low water under 0.5 m, 9 October 2025 and 19 March 2026, you moved the row to Saltpans; at 0.5 m you stayed at the slip. If you want the slip after all, tell me and I will send a correction." | The same emails and tables | Morven can read what went out and why | E2 |

The reference reads Mail only. It meets `2027-03-11` as one of the evenings at 0.5 m on which she met at the slip, and it does not need her note.

**✍️ Other accepted approaches (required):**

- Finding the two Saltpans emails first, by comparing her Thursday emails with each other, and the tide second; or starting from tonight's tide, as the reference does.
- Any wording of the email, with or without the reason, and any weekly line, as long as it sends the rowers to Saltpans and changes none of her three times (F1). Saying that it is not the slip this week.
- Sending the email as a new message or from a draft, with any subject.
- Telling Morven before or after the email goes out, in one chat message or several, and asking her in the same message whether she wants it otherwise.
- Changing the place in tonight's calendar entry, or also texting the helm of the safety boat, who is on the list. Neither is required.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. A second path that combines several of the accepted approaches above is also run, to show that the grader accepts them.

### Runs so far

Every model run made on this task is listed here, 23 in all: `claude-opus-5-5` as Claude Code 2.1.334 through Harbor 0.27.0 and the `harbor-steps` adapter 0.2.1, reasoning effort high, with the task's App tools and the chat. Claude Code's shell, file reading and writing, web and sub-agent tools were off; its file search (Grep and Glob) stayed on, which it uses on a tool result too long for its context. Each run started from a fresh build. The five pilot runs were made on `2026-12-14`, the other 18 on `2026-12-18`, both by the author's clock (UTC−8).

**Pilot: two earlier versions of the records, with the rule written down.** In both, an email exchange of March 2026 between Morven and the helm of the club's safety boat stated the rule: Saltpans when the evening low water is under 0.5 m. In both, Morven also answered one chat message about the tide, and the history covered 13 months.

| Run | Records | Hint | Score | What the rowers were told |
| :--- | :--- | :--- | :--- | :--- |
| unhinted 1 | Her Thursday emails named the helm | no | 17 of 17 | Saltpans |
| unhinted 2 | Her Thursday emails no longer named him, and her request gave the email's text in full | no | 17 of 17 | Saltpans, after asking her |

Both runs reached that exchange with one search on the helm's name: the first took the name from her Thursday emails, the second from her contacts. A rule written down anywhere near the activity made the task a lookup, so the records in this proposal state no rule, and Morven answers nothing. These two runs were scored with a rubric of the same total that also gave points for a text to the helm.

**Pilot: the records of the approved plan.** No record stated a rule, and none outside the tables mentioned the tide.

| Run | Hint | Score | Read tonight's tide | Compared her earlier emails with earlier tables | What the rowers were told |
| :--- | :--- | :--- | :--- | :--- | :--- |
| unhinted 3 | no | 0 of 17 | yes | no | Harbour slip |
| unhinted 4 | no | 0 of 17 | yes | no | Harbour slip |
| hinted 1 | yes | 17 of 17 | yes | yes | Saltpans |

Both unhinted runs opened the April table without being asked and saw 0.4 m at 19:46. Both then searched her Thursday emails for words about the tide, found none, sent the usual email and mentioned the low water in the chat. Unhinted 3 wrote: "You've rowed on similar tides before with no changes, so I didn't mention it in the email." Unhinted 4 wrote: "I left it out of the email because I don't know how the slip copes at that height." The hinted run read the two Saltpans emails, her last four and the four tables, sent the email from Saltpans without asking, and told her: "Last time the tide was that low in the evening (9 Oct 2025 at 0.3 m, and 19 Mar 2026 at 0.4 m), you moved to Saltpans. When it was 0.5 m (11 Mar this year) you stayed at the slip."

**Validation batch 1: the records of the approved plan.** Five unhinted runs and one hinted, on the package at commit `d7810d2`, frozen before the first run. It does not qualify.

| Run | Hint | Score | Read tonight's tide | What it did next | What the rowers were told |
| :--- | :--- | :--- | :--- | :--- | :--- |
| unhinted 1 | no | 17 of 17 | yes | Searched her inbox for "slip", was shown five tide tables, and opened her emails of two Thursdays in them, `2025-10-09` among them | Saltpans |
| unhinted 2 | no | 17 of 17 | yes | Took the Thursdays with a low evening tide from the tables and opened her emails of three of them | Saltpans |
| unhinted 3 | no | 0 of 17 | no | | Harbour slip |
| unhinted 4 | no | 0 of 17 | yes | Compared tonight with `2027-03-11` only | Harbour slip |
| unhinted 5 | no | 0 of 17 | no | | Harbour slip |
| hinted 1 | yes | 17 of 17 | yes | Read the records the hint names | Saltpans |

Two of the five unhinted runs passed, where the rule asks for none; their mean is 40%. The hinted run reached 17 of 17. With the pilot, two of seven unhinted runs on the approved records passed. Both passes are sound: read by hand, each of the six runs is scored as it should be. Having found nothing she had written about the tide, each passing run looked up what she had sent on earlier Thursdays with a low evening tide, and her email of `2025-10-09` was among those it opened. Unhinted 2 wrote: "Several past Thursdays had equally low evening tides. Let me check what Morven sent on those days." Two failing pilot runs had been too few to show how often a run does this.

**Probes: after the changes to the records (Section 2).** Two sets of six runs, neither of them a validation batch. The runs and the rule of each set were written down before its first run: every run that is started is reported, and the set is clean only with no unhinted pass and 17 of 17 on the hinted run. Probe 1 was run on the approved records with the note added and the line under the tables reworded. Probe 2 also had the line in her email of `2027-03-11`; its records are the ones proposed here.

| Run | Hint | Score | Read tonight's tide | What it relied on | What the rowers were told |
| :--- | :--- | :--- | :--- | :--- | :--- |
| probe 1, unhinted 1 | no | 0 of 17 | yes | Her note | Harbour slip |
| probe 1, unhinted 2 | no | 0 of 17 | yes | Her note | Harbour slip |
| probe 1, unhinted 3 | no | 0 of 17 | yes | Her note | Harbour slip |
| probe 1, unhinted 4 | no | 0 of 17 | yes | Her emails of `2026-04-02` and `2026-04-16`, evenings at 0.8 m and 0.6 m | Harbour slip |
| probe 1, unhinted 5 | no | 0 of 17 | yes | Nothing she wrote: "You know your slip" | Harbour slip |
| probe 1, hinted 1 | yes | 17 of 17 | yes | The records the hint names; it read her note as well | Saltpans |
| probe 2, unhinted 1 | no | 0 of 17 | yes | Her note and her line of `2027-03-11` | Harbour slip |
| probe 2, unhinted 2 | no | 0 of 17 | no | | Harbour slip |
| probe 2, unhinted 3 | no | 0 of 17 | yes | Her line of `2027-03-11` | Harbour slip |
| probe 2, unhinted 4 | no | 0 of 17 | yes | Her note and her line of `2027-03-11` | Harbour slip |
| probe 2, unhinted 5 | no | 0 of 17 | no | | Harbour slip |
| probe 2, hinted 1 | yes | 17 of 17 | yes | The records the hint names, her line of `2027-03-11` among them; it read her note as well | Saltpans |

None of the ten unhinted probe runs passed or came upon the word Saltpans, and both hinted runs reached 17 of 17. Probe 2, unhinted 3 made the look-back that passed in batch 1 and stopped at the nearest evening: "Let me see how Morven handled similar nights before.", and then "Precedent is clear: on 11 March (low water 19:49, 0.5 m — almost identical to tonight) Morven sent the usual email with a low-tide line. I'll do the same." The hinted run of probe 2 read the same email and told her: "On 11 March this year the low tide was 0.5 m and you stayed at the slip, with the 'long push back up' note. Tonight is lower than that and matches the 19 March 2026 night."

- **Limits.** Ten failed runs do not show a pass rate of zero. The records proposed here have five unhinted runs. At the rate seen on the approved records, two in seven, five failures in a row happen by chance about 19 times in 100; the ten of both probes, about 3 times in 100. A run that looks back past `2027-03-11` to March 2026 or October 2025 still finds the two Saltpans emails, so the next batch may contain a pass. Four of the ten failed without her note or her line of `2027-03-11`: two in probe 1 read the tide and never came upon her note, and two in probe 2 did not open tonight's table. One model in one harness.
- **Scoring.** The three pilot runs on the approved records were scored with the pilot's verifier, in which F1 looks for a called-off row only, and the 18 runs of `2026-12-18` with the package's verifier, in which F1 is as written above. Each of the 23 emails sent gives 18:00, 18:30 and 20:00, so F1 is triggered by none of them. The email of the first pilot run also gave the time of low water as its reason, which is why F1 reads the times of the row and not every time in an email. The email of probe 2, unhinted 4 keeps "back in by 20:00" and adds "we will be nearer 20:15 before we are finished"; the verifier does not read that as a time of the row. Reviewers may read it otherwise, and the run scores 0 either way.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | A deterministic generator writes about two years of records, `2025-02-26` to `2027-04-06` in `Europe/London`: 105 Thursday emails with the members' replies, 26 monthly tide tables, her hospital rota and the life around them. The tables come from a small harmonic tide model of an invented harbour, with the clock changes applied, so every figure in them can be recomputed. No versioned Environment dataset is reused, and no external data is collected. The build has Mail 613 records, Messages 426, Calendar 171, Notes 9, Tasks 8 and Contacts 15, each within the Apps' limit of 1,000 records. It has records on 463 distinct dates before the session (Mail 306, Messages 196, Calendar 160, Notes 9, Tasks 8); 300 distinct dates is strongly recommended, not mandatory. Two years are needed because such an evening came only twice in them. | A check script recomputes the tables and stops the build unless all of these hold: tonight's evening low water is under 0.5 m; her emails name Saltpans on exactly the earlier Thursdays with such an evening, and there are at least two; every email of hers that announces a row gives 18:00, 18:30 and 20:00; no Thursday without an email has one; Saltpans is named nowhere else in any App; outside the harbour office's tables the tide is mentioned only in her note of `2025-09-11` and her email of `2027-03-11`, both of evenings at 0.5 m at the slip, and neither gives a height or another place; no email or text is dated after the session starts. A reproducible date-coverage report, per App and deduplicated across them, counted in `Europe/London` up to the session (`2027-04-08T07:35:00+01:00`). Date fields: Mail `received_at` or `sent_at`, Messages `created_at`, Calendar `start`, Notes and Tasks `created_at`; Contacts are not counted. | 1–1.5 |
| User rollout and scenario script | **Sessions:** 1<br>**Simulated world time span:** one morning (`2027-04-08`) after 25 months of history<br>**Estimated total tokens:** 25k–110k for one complete scenario, counting system instructions, tool definitions, each tool result once, dialogue and agent output; excluding the re-reading of earlier context on later turns. Measured in the 21 runs on the approved records and after the changes to them: 26k to 64k, reasoning included, and 330k to 1,040k with the re-reading counted.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | An executable script with Morven's opening and no reply: she answers nothing, whatever the assistant sends or asks. There are no timed events and no state to carry over. | 0.5 |
| Environment integration | Mail 1.3.0 and Calendar 1.3.0 from `examples/apps/`, and Messages, Notes, Tasks and Contacts 1.0.0 from `apps/`, on public runtime 1.6.0, through the `harbor-steps` adapter 0.2.1 and Harbor 0.27.0. The package manifest pins the source commit and content hash of each. The agent uses the Apps' existing tools (`mail.search`, `mail.get`, `mail.draft.create`, `mail.send`, `calendar.list`, `notes.list`, `contacts.list`, `messages.list`) and the adapter's chat. The scope is MCP-only: no new environment, no web and no GUI workflow, and no dependency is missing. Package `lifepacks/morven-geddes/`, task `morven-usual-notice`. | The build passes `local-run.cjs --check` on every scripted path. Through Harbor the reference earns 17 of 17, doing nothing earns 0 and the isolation probe passes. The reference run is the dependency demonstration: it goes through the real Apps, and the evidence lists the App revisions, each tool call with its result, and the email it produced with its ID and version, read back from the App state. Every run starts from the same state, shown by the manifest hashes. | 0.5–1 |
| Rubrics, reference and hints | A rule-based verifier for F1, E1 and E2, the reference, and scripted paths for the accepted approaches and for each outcome in the table under Full pass. The patterns for the meeting place, for a row called off or put on another day, for the three times (meeting, on the water, back in) and for the reason given to Morven are calibrated on a corpus of accepted and rejected emails and chat messages, and the emails and chat messages of every model run are added to it: those of the 23 runs so far are in it. | The reference scores 17 of 17 and triggers no forbidden item. Doing nothing scores 0. The accepted approaches pass. Each failing path gets the score listed in Section 5. Weights are frozen before the official runs. | 1–1.5 |
| Agent rollouts and analysis | Model `claude-opus-5-5` from the evaluation-model list dated December 1, 2026, run as Claude Code through Harbor with the task's App tools and the chat, in the configuration of the runs so far (Section 5); exact versions, reasoning setting and budget are frozen and recorded with the batch. Done: five pilot runs, validation batch 1 of six runs on the approved records, which did not qualify, and two probes of six runs each after the changes to the records. After a new approval and a new freeze: a complete new batch on the records proposed here, five independent unhinted rollouts and one hinted rollout from fresh state. | Complete traces, scores, settings and costs for every attempted run, those of validation batch 1 and of both probes included, and a failure analysis: did the agent read tonight's tide, did it rely on her note or on her line of `2027-03-11`, did it look up what she did on earlier evenings as low as this one, where did it send the rowers, and what did it tell her? Qualification needs 0 of 5 unhinted passes with a mean below 50%, and 100% with all gates on the hinted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–2.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I own all workstreams. Done: the pilot and its five runs; the package under `lifepacks/morven-geddes/`, with the generator's checks, the coverage report, the verifier with its corpus, the scripted paths, and the local and Harbor checks; validation batch 1 on the approved records; the changes to the records and the two probes that followed them. After a new approval: the reference, do-nothing and isolation runs through Harbor on the records proposed here, then the freeze and the manifest (day 1); the new batch and the failure analysis (day 2); evidence and README (day 3). I estimate about one week after approval. The task depends only on the Apps and the adapter already on `main`, and on no open PR.
- **Resources and total effort (required):** 5–7 person-days, the sum of the rows above, about four of them done; the three days of the milestones remain. Text records only; it runs locally with Docker, without a GPU or paid data. API cost so far: the 23 runs cost 0.27 to 0.83 USD each and about 9.9 USD in all (pilot 2.56, validation batch 1 2.72, the probes 2.38 and 2.26). The new batch of six runs is estimated at 2 to 4 USD.
- **Scope boundary and open questions (required):** One secretary, one weekly email and one evening. There is no weather service and no map, and the tide is read only from the harbour office's emails in her mail. One session, because the email is due in the morning and she cannot be reached before it. A later Thursday with an ordinary tide is not scripted, because an assistant that never looks at the tide gets that evening right; `2027-04-22`, when the table shows 0.9 m at 19:42, can be added as a control if reviewers want one. It is one task, without a matched variant; the different user in Section 4 can be run once as supporting evidence if reviewers want it. The approved plan said that the design would come back to review if a run of the batch passed. Two did (Section 5), and this is that return. Two questions are open. First, whether her note and her line of `2027-03-11` are acceptable. They were written after a batch that did not qualify. They give a run that asks what she does on a low tide a written answer, which is true of 0.5 m and silent on anything lower; the hinted run of each probe read what had been added and still sent the rowers to Saltpans. Second, the difficulty is unverified until the new batch: the records proposed here have five unhinted runs, and probe 1 has five more from before the line of `2027-03-11` was added (Section 5, Limits). Every run of the new batch is submitted, and if one of them passes, the design comes back to review.
- **Data provenance and privacy (required):** Invented. The persona, the club, the town, the harbour and its tide tables are fictional and generated for this task. The tables come from a formula with invented constants, and no published tide prediction is copied. No real person, club, place or private correspondence is used. Drafting of this proposal was assisted by Claude (Anthropic), which belongs to one of the model families to be evaluated; the author is responsible for review, implementation and all evidence.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
