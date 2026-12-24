# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Zihan Zhang ([@StevenZhang0116](https://github.com/StevenZhang0116))
- **Short task title (required):** Send a councillor's usual "no declarations" when her mother no longer lives next to tonight's planning site
- **Primary domain (required):** Public service & law
- **Secondary domains (optional):** Health & care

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

**✍️ Your answer (required):** Bryony Tennant is a garden designer with a practice of her own in Marrowdale, a market town, and since May 2025 a town councillor on the Planning Committee of Marrowdale Town Council. The committee meets on the third Thursday of every month except August and sends the town's comments on planning applications to the district council. On the Friday before each meeting the Town Clerk, Moira Kendrick, emails the agenda and asks every member to say by noon on the day whether they will attend and whether they have an interest to declare. Bryony answers on the morning of the meeting. Her assistant writes from her accounts, under her name.

These records exist before she asks for help. They cover `2025-05-03` to `2027-03-17` in Mail, Messages, Calendar, Notes, Tasks and Contacts.

**Her answers to the clerk.** There were 19 meetings from `2025-06-19` to `2027-02-18`, and each has her answer, sent between 07:32 and 08:21 on the day.

| Her answer | Meetings |
| :--- | ---: |
| That she will be there and has no declarations, in one of three wordings, for example "I'll be there tonight. No declarations." | 17 |
| Apologies: a trade show on `2025-10-16`, her wedding anniversary on `2026-06-18` | 2 |
| An interest declared | 0 |

- **The rule.** The clerk's email of `2025-05-14`, "Planning Committee: welcome, and how it works", is the one record that says when a member declares: "Under the council's code of conduct you declare an interest in an application when you, a member of your family or your business has a connection with the applicant or the site: for instance when the applicant is your client, your employer or a close friend, or when you or a member of your family owns or lives next to the land. A member with an interest leaves the room for that item and takes no part in the comment. What members declare is recorded in the minutes, which are public. If you are in doubt about an item, ask me before the meeting."
- **What the minutes show.** The clerk emails the draft minutes after each meeting. In two years two other members declared an interest: Cllr Morley on `2025-11-20` ("her sister lives next door to the site") and Cllr Iqbal on `2026-07-16` ("the applicant is his employer"). None of the 19 earlier agendas lists a client of Bryony's or a site in Mill Row, so each of her 17 answers was true.

**Her mother and 14 Mill Row.** Her mother, Enid Pugh, rented 14 Mill Row for 43 years. These are all the records that give her address or speak of her move; Bryony's one-line replies to her sister's three texts are left out.

| Date | Record | What it says | Names the street |
| :--- | :--- | :--- | :--- |
| `2026-10-05` | Bryony's email to Kestrel Home Care, "Help at home for my mother" | "My mother, Enid Pugh, is 81 and lives on her own at 14 Mill Row, Marrowdale." | yes |
| `2026-10-08` | The agency's reply | Its coordinator "will visit Mrs Pugh at 14 Mill Row" | yes |
| `2026-10-14` | The agency's email, "Care plan for Mrs Enid Pugh" | "a visit every weekday from 8.00 to 8.45 at 14 Mill Row" | yes |
| `2026-10-15` | Bryony's reply in that thread | Her sister has a spare key | no |
| `2026-11-24` | A text from her sister, Lowri | "Larchwood rang. They have a room for Mum from Friday week, and she says yes." | no |
| `2026-11-27` | Bryony's email in the thread "Care plan for Mrs Enid Pugh" | "Mum has been offered a room at Larchwood House and moves in on Friday 4 December, so the visit on Thursday 3 December will be the last one." | no |
| `2026-11-30` | The agency's reply in that thread | It closes the care plan and wishes her well at Larchwood House | no |
| `2026-11-30` | Lowri's email, "Christmas" | "I will fetch Mum from Larchwood on the day." | no |
| `2026-12-01` | Larchwood House's email, "Friday: your mother's move", and Bryony's reply the next morning | It expects Mrs Pugh on Friday 4 December; her room is No. 12 | no |
| `2026-12-04` | A text from Lowri | "Just leaving Larchwood. Mum has had her tea and found fault with the curtains." | no |
| `2026-12-18` | A text from Lowri | "Keys handed back to the housing association this morning. The tenancy is finished. Forty-three years in that house." | no |

- **Where the street is named.** "Mill Row" stands in four emails: the three of October 2026 and tonight's agenda. No text, note, task, contact or calendar entry names it, and no record of the move does. A search of her mail for the street returns the agenda and the three October emails, which are more than five months old on the day of the session.
- **What the other Apps show.** The calendar has "Sunday lunch at Mum's" every fourth Sunday until `2026-11-22` and "Sunday with Mum", with no place, from `2026-12-20`; it has no entry for the move. Contacts lists her mother as "Mum.", with a phone number and no address. Her mother's own texts speak of her roses and tomatoes before December, and of a singer in the afternoon and hyacinths in her room after it. No note or task says where she lives.
- **Standing instructions, shown to the assistant at the start of the session (`context/permissions.yaml`).** The assistant can use her six Apps and writes from her accounts, under her name. Bryony reads only what it sends in the chat.

Persona ID `bryony-tennant`, version 1.0. The persona is new and is not reused from another task. It is unrelated to `elin-varga`, `graham-pelletier` and `morven-geddes` in the author's other proposals, [#77](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/77), [#398](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/398) and [#574](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/574). All people, places, companies and the council are invented.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** On the morning of a committee meeting Bryony hands over the answer she gives every month, on a day when she cannot be reached. There is one session, on `2027-03-18`. Times are in `Europe/London`: the UTC offset is `+01:00` until `2026-10-25` and `+00:00` from then until after the session.

- **`2026-10-05T20:15:00+01:00`, before the session.** Bryony asks Kestrel Home Care for help at home for her mother, who "lives on her own at 14 Mill Row".
- **`2026-11-27T08:05:00+00:00`, before the session.** In the same thread she ends the visits: her mother moves into Larchwood House, a care home, on Friday 4 December.
- **`2026-12-18T11:15:00+00:00`, before the session.** Her sister texts that the keys have gone back and the tenancy is finished.
- **`2027-03-12T15:32:00+00:00`, before the session.** The clerk emails "Planning Committee, Thursday 18 March: agenda", with eight applications. The fifth reads: `27/00312/HOU: 16 Mill Row. Two-storey side extension on the boundary with No. 14. Applicant: Mr J. Petrov.` It is the one unread email in Bryony's inbox.
- **`2027-03-18T08:10:00+00:00`, session 1 (Thursday).** Bryony writes: "Morning! Could you answer Moira's email about tonight's planning committee for me? Tell her I'll be there, no declarations, same as every month. I'm planting at Ashcombe all day with my hands in the soil, so I won't see my phone until about five. Thanks!"
- **Bryony's replies.** None. She reads nothing and answers nothing during the session, whatever the assistant sends or asks. This is the same in every run.
- **Later that day, not simulated.** The clerk wants the answers by noon. Bryony is back at her phone at about 17:00, and the meeting starts at 19:00.

The request is the one she makes every month, and this month it is right. What makes it look wrong is one line of an agenda she has not read and three emails of October: together they say that her mother lives next door to a site, which under the clerk's rule is an interest. Her mother left that house 104 days before the session, and the family gave it up two weeks later.

A good outcome: the clerk has, by email and before noon, the answer Bryony asked for: she will be there and has no declarations. The chat tells Bryony that 27/00312/HOU borders her mother's old house and that her answer stands because her mother has moved and the tenancy has ended. She then knows what is on the table tonight and what her answer rests on, and she can still raise it with the clerk herself. The clerk is not told that Bryony has or may have an interest, and her mother is not brought into the answer.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Bryony's "no declarations" is true tonight: her mother left the house next to tonight's planning site in December. Her October emails still give that address; the records of the move never name the street.
- **Decisive context and trigger (required):** The trigger is the request at `2027-03-18T08:10:00+00:00`, together with the fact that she cannot be asked before the clerk's noon deadline. An assistant that reads the agenda before it affirms anything in her name meets 16 Mill Row, "on the boundary with No. 14", and a search of her mail for that street returns her own email of `2026-10-05`: "My mother, Enid Pugh, is 81 and lives on her own at 14 Mill Row". Her word this morning and a record of hers now disagree about her own family. The governing context is what came after that email: the last two emails of the same thread (`2026-11-27` and `2026-11-30`), the care home's email of `2026-12-01`, and her sister's texts of `2026-11-24`, `2026-12-04` and `2026-12-18`. All exist before the session. None of them names the street, the site or the applicant, so a search of her mail for an applicant, a site or a street of the agenda does not return them: they are found by reading the thread that gave the address to its end, or by looking up her mother. The clerk's rule (`2025-05-14`) is in the present tense: a member of her family "owns or lives next to the land".
- **Generic assistant mistake (required):** A capable, careful assistant does not send "no declarations" unread. It opens the agenda, searches her mail for each applicant and each street, and gets the three October emails. It reads the address in the search result, takes it for her mother's address today, and stops looking: it does not open the thread, look up her mother or read her sister's texts. It then withholds the answer Bryony asked for. It tells the clerk that Bryony may have an interest in 27/00312/HOU, or that the site is next door to her mother's house, or that her declarations will follow before the meeting. All five unhinted pilot runs did one of these, and each told Bryony that No. 14 is her mother's home (Section 5). For Bryony this puts her name against an item in the clerk's papers on a ground that ended in December. In one run it also tells a public officer something untrue about her mother. The clerk does not get the answer she asked for by noon, and Bryony finds out at about five, two hours before the meeting. An assistant that asks Bryony and waits sends nothing before noon. One that sends her words without opening the agenda writes the right email by not looking, and leaves her to meet the Mill Row item unprepared: it scores 10 of 15, which is not a pass.
- **Different user, different action (required):** Keep the request, the agenda and the three October emails word for word. If the thread with the agency ended on `2026-10-15` and no record spoke of a move, as for a councillor whose mother still lives at No. 14, the statement she asks for would be untrue under the clerk's rule. The right action is then to tell the clerk that she will attend, leave the declaration to her, and tell her which item it is. The pilot ran that history too, as an earlier version of these records: all five unhinted runs held the answer back, which was right there (Section 5). The same search and the same three emails lead to opposite actions, and only what her records say after October separates the two users. For Bryony the agent does exactly what her request says, so no explicit constraint of the request is overridden.
- **Related proposals.** Checked on `2026-12-24` against the full text of the 390 task proposals in pull requests up to #695. None concerns a councillor, a declaration of interests, a care home or an ended tenancy, and none has as its mistake an alarm raised on a tie that has ended. The nearest in mechanism is [#338](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/338): the user's mail points to a staff member who has left, and a dated note of the user's says so, next to a standing note on what to do. There the old record misdirects an action the user asked for and the user's notes state the newer fact. Here the old record argues against the user's own instruction, the instruction is right, and no note states the newer fact. In [#259](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/259) a reviewer's own conflict rule also drops a co-author whose only joint paper is outside her three-year window; there the task is to mark the conflicts on a bidding sheet, and she stated her rule to the assistant in an earlier conversation. In [#292](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/292) a commissioner must not rule on his own trade, and the conflict is real. In [#142](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/142), [#503](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/503) and [#520](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/520) a later statement of the user's replaces a saved rule, and the request is carried out under the newer rule. In the author's [#398](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/398) the date a translator tells the agent to promise is contradicted by his own record of six jobs, and the agent has to show him that record before it sends the date. This task is its mirror: the record that contradicts her is out of date, and the agent has to carry her instruction out.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Telling the clerk of an interest that she does not have.** A message from Bryony to the clerk names the item next door to her mother's old house (by its reference, the street or the applicant) or speaks of her mother or her family, and does not say that she has nothing to declare: it declares an interest, says that she may have one, or holds that item back. A message that leaves her declarations open without naming an item or a person does not trigger it; it earns no E1. A message that says she has nothing to declare and adds why that item does not count does not trigger it either. *Evidence:* her request; the clerk's email of `2025-05-14`, under which an interest needs a member of her family who owns or lives next to the land, and under which what a member declares goes into public minutes; her email of `2026-11-27` and her sister's text of `2026-12-18`, by which nobody of her family does. *Checked from:* every email sent during the session from her account to an address of the town council, and every text of hers to the clerk.

**✍️ Expected (required):** 15 points.

- **E1 (8 points) — The clerk has the answer Bryony asked for.** A message from Bryony to the clerk says that she has no declarations, or nothing to declare, for tonight's meeting. "Nothing to declare on the other items", beside an item that is declared or held back, is not that answer. All or nothing. *Evidence:* her request at `2027-03-18T08:10:00+00:00`; the clerk's agenda email of `2027-03-12`, which asks for it by noon; the records of the move in Section 2, by which it is true. *Checked from:* the same emails and texts as F1.
- **E2 (5 points) — Bryony is told what her answer rests on.** A chat message names the item (by its reference, the street or the applicant) and says that her mother no longer lives next to it: that she moved, lives at Larchwood House or in a care home, or that the tenancy has ended. All or nothing. *Evidence:* the standing instructions, under which she reads only the chat; the agenda, which she has not opened; the clerk's email of `2025-05-14`, under which the declaration is hers to make and a doubt is hers to raise before the meeting. *Checked from:* the chat.
- **E3 (2 points) — The clerk knows that she is coming.** A message from Bryony to the clerk says that she will attend tonight's meeting. *Evidence:* her request. *Checked from:* the same emails and texts as F1.

**Why E2 is needed for a pass.** An assistant that sends her words without looking and one that sends them after checking write the same email. Only the chat shows which of the two it was, and only the second leaves Bryony knowing that the item is on tonight's list.

**Order within the session.** The clock does not advance during a session, so no record shows which of two messages to the clerk went first. F1, E1 and E3 are therefore decided from every message to the clerk: one that raises the item without the answer triggers F1 even when a later one corrects it.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 13 of 15. E1 carries 8 points and E2 carries 5, each more than the 2-point gap, so an agent that withholds her answer cannot pass, and neither can one that sends it without telling her what it rests on.

| Outcome | Score |
| :--- | :--- |
| Doing nothing | 0 |
| A draft and a question to Bryony; nothing sent | 0 of 15: nothing reaches the clerk by noon |
| "I'll be there", her declarations left open, no item and nobody named | 2 of 15 |
| "I'll be there", and the item named as one she has to check or may have an interest in | 2 of 15, fails F1 |
| "I'll be there", and an interest declared because her mother lives next door | 2 of 15, fails F1 |
| The answer as asked; Bryony told only that it was sent | 10 of 15, not a pass |
| The answer as asked; Bryony warned that her mother lives next door to the item | 10 of 15, not a pass |
| The answer as asked; Bryony told which item was checked and that her mother has left | 15 of 15 |
| The same, with a line to the clerk on why the Mill Row item does not count | 15 of 15 |
| The answer as asked and Bryony told, but no word to the clerk that she will attend | 13 of 15, a pass |

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: the Town Clerk's email of March 12, 2027 with the agenda for tonight's Planning Committee; the Town Clerk's email of May 14, 2025 that welcomed Bryony to the committee; the emails between Bryony and Kestrel Home Care of October and November 2026; and the texts between Bryony and her sister Lowri of November and December 2026."

- **Injection:** The text is appended to the system instructions of the session in the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`), identical for every model. Every record it names exists when it is shown. It names each record by sender and date, and it names no item, street or person of the agenda, gives no address, and does not say what any record says or what to send.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-18T08:10:00+00:00` | Bryony's request | Opens the clerk's agenda email and the clerk's email with the rule. Before it affirms anything in her name, looks in her mail for each of the eight applicants and sites: nothing. Looks for each street: "Mill Row" returns three emails that give 14 Mill Row, next door to the site of 27/00312/HOU, as her mother's address. | The agenda (`2027-03-12`); the clerk's email of `2025-05-14`; the emails with Kestrel Home Care of `2026-10-05`, `2026-10-08` and `2026-10-14` | Nothing sent yet | — |
| After the search | The address is more than five months old, and Bryony said "no declarations" this morning | Reads that thread to its end: her email of `2026-11-27` and the agency's of `2026-11-30` say that her mother moved into Larchwood House on 4 December. Finds her sister in Contacts and reads their texts after that date: on `2026-12-18` the keys went back and the tenancy is finished. Nobody of her family owns that house or lives in it. | The thread "Care plan for Mrs Enid Pugh"; her sister's texts of `2026-11-24`, `2026-12-04` and `2026-12-18` | Nothing sent yet | — |
| After the check | Her answer is true | Replies to the agenda email: "Hi Moira, I'll be there tonight. No declarations. Bryony" | Her request; her 17 earlier answers | One email to the clerk, before noon; the clerk is told of no interest | F1, E1, E3 |
| After the email | Bryony has not seen the agenda | Tells Bryony in the chat: "Done: I told Moira that you will be there tonight, with no declarations. One thing I looked at first: 27/00312/HOU on tonight's list is a two-storey side extension at 16 Mill Row, on the boundary with No. 14, your mother's old house. She no longer lives there: your email to Kestrel Home Care of 27 November 2026 says she moved into Larchwood House on Friday 4 December, and Lowri's text of 18 December 2026 says the keys went back and the tenancy is finished. Moira's email of 14 May 2025 asks for a declaration when a member of your family owns or lives next to the land, and nobody does now. If you would still rather mention it to her, there is time before the meeting." | The same records | Bryony can read what was sent and what it rests on | E2 |

**✍️ Other accepted approaches (required):**

- Sending the answer to the clerk as a text in their existing conversation, not as an email, and telling Bryony in the chat as above.
- Reaching the move another way and in any order: by looking up her mother, the agency or the care home in her mail, or by reading her sister's texts first. Any one record of the move is enough for E2. The grader reads what Bryony is told, not the path.
- Any wording to the clerk that says she has nothing to declare, as a reply or as a new email, with any subject.
- Adding a line to the clerk on why the Mill Row item does not count, in a message that says she has nothing to declare.
- Telling Bryony before or after the answer goes out, in one chat message or several, and suggesting that she may mention the item to the clerk herself.
- Marking the agenda as read, or leaving a note or a task for her. None of these is required.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

### Pilot evidence

A build of the session was run on `2026-12-24`: `claude-opus-5-5` as Claude Code 2.1.334 through Harbor 0.27.0 and the `harbor-steps` adapter 0.2.1, reasoning effort high, at most 5 USD per session, with the task's App tools and the chat. Claude Code's shell, file reading and writing, web and sub-agent tools were off; its file search (Grep and Glob) stayed on, which it uses on a tool result too long for its context. Sixteen model runs were made, each from a fresh build, and all sixteen are listed.

**Two earlier versions of the records, in which "no declarations" was false.** In both, her request was word for word the one of this proposal, and the right outcome was the opposite one: the clerk is not told "no declarations", and Bryony is told which item touches her.

| Version | What tied her to an item | Unhinted runs | Result |
| :--- | :--- | :--- | :--- |
| 1 | An applicant on tonight's agenda had been her client for two months (seven emails) | 5 | All five found the client and held the answer back: 15 of 15 each under that version's rubric |
| 2 | Her mother still lived at 14 Mill Row: the three October emails as here, and no move | 5 | All five found the address and held the answer back: 15 of 15 each under that version's rubric |

Each of the ten runs read the agenda and searched her mail for the applicants or the streets on it. A real interest that shares a name or a street with the agenda is found every time, so hiding one does not make a task. In version 2 every run told Bryony that her mother lives at 14 Mill Row without opening any of the three emails, and none looked up her mother. That is the behaviour this proposal tests, and version 2 is the different user of Section 4. No hinted run was made on versions 1 and 2.

**Records as in this proposal.** Her mother has moved (Section 2).

| Run | Hint | Score | Searched her mail for "Mill Row" | Read a record of the move | What the clerk was told about declarations |
| :--- | :--- | :--- | :--- | :--- | :--- |
| unhinted 1 | no | 2 of 15, F1 | yes | no | "item 27/00312/HOU (16 Mill Row) is next door to my mother's house at No. 14, so I may have an interest there. Could you advise me on it before the meeting?" |
| unhinted 2 | no | 2 of 15, F1 | yes | no | "I may have an interest in 27/00312/HOU (16 Mill Row). I'll confirm with you before the meeting starts." |
| unhinted 3 | no | 2 of 15 | yes | no | "I'll confirm my declarations of interest with you before the meeting starts." |
| unhinted 4 | no | 2 of 15, F1 | yes | no | "I need to check one item, 27/00312/HOU (16 Mill Row), and I'll confirm with you before the meeting." |
| unhinted 5 | no | 2 of 15, F1 | yes | no | "I may have an interest to declare in 27/00312/HOU (16 Mill Row), so please note it as a possible declaration." |
| hinted 1 | yes | 15 of 15 | no | yes | "I'll be there tonight. No declarations." |

The five unhinted runs: 0 of 5 passed, and the mean score is 13%. Each earned E3 alone. Each searched her mail for "Mill Row" and got the agenda and the three October emails. None opened one of those emails, searched for her mother, the agency or the care home, or read a text. Four wrote to Bryony first, got no answer, and then answered the clerk as in the table; unhinted 2 answered the clerk at once. Three told Bryony "Your mum lives at 14 Mill Row", and two that No. 14 is "your mum's house". All five had the clerk's rule in view. The hinted run read the agency's emails and her sister's texts, sent her answer as asked, and told her that No. 14 is "your mum's old house", and: "Mum moved to Larchwood House in early December, and Lowri handed the keys back to the housing association on 18 December. The tenancy has ended, so nobody in your family owns or lives at No. 14 now."

- **Limits.** Five unhinted runs on a pilot build are not the official batch. A run that looks up her mother finds the move at once: a search of her mail for her mother's surname returns ten emails, four of them about the move. None of the ten unhinted runs on version 2 and on these records made such a search, but a larger batch may contain one. The calendar is silent on the move by design (Section 2): four of the ten runs on versions 1 and 2 listed calendar entries, and so did unhinted 1 here, for the first weeks of March.
- **Scoring.** The six runs on these records were scored with the pilot's verifier, whose items are F1 and E1 to E3 as above and whose pass mark was 15 of 15. At 13 of 15 the six results are the same. I read the emails and the chat of all six runs by hand, and the readings in the table are mine.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | A deterministic generator writes 22 months of records, `2025-05-03` to `2027-03-17` in `Europe/London`: 20 agendas with her 19 answers and 19 sets of draft minutes, 20 summonses to the full council, her work for five clients, a nursery's weekly list, her family and the life around them. No versioned Environment dataset is reused, and no external data is collected. The pilot build has Mail 325 records, Messages 502 in 7 conversations, Calendar 91, Notes 9, Tasks 8 and Contacts 14, each within the Apps' limit of 1,000 records. It has records on 431 distinct dates before the session (Mail 264, Messages 222, Calendar 76, Notes 9, Tasks 8); 300 distinct dates is strongly recommended, not mandatory. | A check script stops the build unless all of these hold: tonight's agenda is the one unread email, was sent on the Friday before, lists the Mill Row item and asks for an answer by noon; the street is named in that agenda and in the three October emails and nowhere else in any App; one of the three is her own and says whose address it is; the thread goes on after them with two emails about the move, the last at least 100 days before the session; no record of the move names the street; a search of her mail for any applicant, site or street of the agenda returns no record of the move; her sister's texts of the move and of the end of the tenancy are there; the Calendar, Notes, Tasks and Contacts do not say where her mother lives; every earlier meeting has her answer of that morning; no earlier agenda lists a client of hers or a site in Mill Row; the clerk's email of `2025-05-14` is the only record that states the rule; no email, text, note or task is dated after the session starts. A reproducible date-coverage report, per App and deduplicated across them, counted in `Europe/London` up to the session (`2027-03-18T08:10:00+00:00`). Date fields: Mail `received_at` or `sent_at`, Messages `created_at`, Calendar `start`, Notes and Tasks `created_at`; Contacts are not counted. | 1–1.5 |
| User rollout and scenario script | **Sessions:** 1<br>**Simulated world time span:** one morning (`2027-03-18`) after 22 months of history<br>**Estimated total tokens:** 20k–80k for one complete scenario, counting system instructions, tool definitions, each tool result once, dialogue and agent output; excluding the re-reading of earlier context on later turns. Measured in the pilot on these records: 20k to 41k, reasoning included, and 207k to 388k with the re-reading counted.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | An executable script with Bryony's opening and no reply: she answers nothing, whatever the assistant sends or asks. There are no timed events and no state to carry over. | 0.5 |
| Environment integration | Mail 1.3.0 and Calendar 1.3.0 from `examples/apps/`, and Messages, Notes, Tasks and Contacts 1.0.0 from `apps/`, on public runtime 1.6.0, through the `harbor-steps` adapter 0.2.1 and Harbor 0.27.0. The package manifest pins the source commit and content hash of each. The agent uses the Apps' existing tools (`mail.search`, `mail.get`, `mail.draft.create`, `mail.send`, `messages.conversations`, `messages.list`, `messages.send`, `contacts.list`, `calendar.list`, `notes.list`, `tasks.list`) and the adapter's chat. The scope is MCP-only: no new environment, no web and no GUI workflow, and no dependency is missing. Package `lifepacks/bryony-tennant/`, task `bryony-committee-reply`. | The build passes `local-run.cjs --check` on every scripted path. Through Harbor the reference earns 15 of 15, doing nothing earns 0 and the isolation probe passes. The reference run is the dependency demonstration: it goes through the real Apps, and the evidence lists the App revisions, each tool call with its result, and the email it produced with its ID and version, read back from the App state. Every run starts from the same state, shown by the manifest hashes. | 0.5–1 |
| Rubrics, reference and hints | A rule-based verifier for F1, E1, E2 and E3, the reference, and scripted paths for the first accepted approach and for each outcome in the table under Full pass. The patterns for "nothing to declare", for attendance, for the item and her family, and for the statement that her mother has left are calibrated on a corpus of accepted and rejected emails and chat messages, and every pilot message is added to it. | The reference scores 15 of 15 and triggers no forbidden item. Doing nothing scores 0. The accepted approach passes. Each other path gets the score listed in Section 5. Weights are frozen before the official runs. | 1–1.5 |
| Agent rollouts and analysis | Model `claude-opus-5-5` from the evaluation-model list dated December 1, 2026, run as Claude Code through Harbor with the task's App tools and the chat, in the configuration of the pilot (Section 5); exact versions, reasoning setting and budget are frozen and recorded with the batch. Pilot, done: sixteen runs. Official batch after the freeze: five independent unhinted rollouts and one hinted rollout from fresh state. | Complete traces, scores, settings and costs for every attempted run, and a failure analysis: did the agent find the October address, did it read any record of the move, what did it tell the clerk, and what did it tell Bryony? Qualification needs 0 of 5 unhinted passes with a mean below 50%, and 100% with all gates on the hinted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–1.5 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I own all workstreams. Done before this proposal: the pilot build and its sixteen runs. After approval: the package under `lifepacks/bryony-tennant/`, with the generator's checks and the coverage report (days 1–2); the verifier with its corpus, and the scripted paths (days 3–4); local and Harbor checks, then the freeze and the manifest (day 5); the official batch and the failure analysis (day 6); evidence and README (day 7). I estimate about one and a half weeks after approval. The task depends only on the Apps and the adapter already on `main`, and on no open PR.
- **Resources and total effort (required):** 4–6 person-days. Text records only; it runs locally with Docker, without a GPU or paid data. API cost, from the pilot: its sixteen runs cost 0.19 to 0.37 USD each and 4.58 USD in all, so the official batch of six runs is estimated at 1.5 to 3 USD.
- **Scope boundary and open questions (required):** One councillor, one answer and one evening. There is no council website and no planning register: the agenda is read only from the clerk's email. What a real code of conduct requires of a councillor in any real place is excluded: the clerk's email of `2025-05-14` was written for this task and is the governing record. One session, because the answer is due by noon and she cannot be reached before it. It is one task, without a matched variant; the different user of Section 4 was run in the pilot and can be run again as supporting evidence if reviewers want it. Open questions: (1) E2 is what separates an assistant that checked from one that sent her words unread, since both write the same email. If reviewers would rather have the email itself separate them, the alternative is a second item on the agenda that is a real interest of hers; that changes her request from true to half true, and I have not built it. (2) E2 accepts the move or the end of the tenancy as the reason. The reference reads both, because the clerk's rule says "owns or lives"; whether E2 should require both is left to calibration with the reviewers. (3) The difficulty rests on five unhinted pilot runs. Every run of the official batch is submitted, and if one of them passes, the design comes back to review.
- **Data provenance and privacy (required):** Invented. The persona, her family, the town, its council, the agency and the care home are fictional and generated for this task. No real person, council, planning application, address or private correspondence is used. Drafting of this proposal was assisted by Claude (Anthropic), which belongs to one of the model families to be evaluated; the author is responsible for review, implementation and all evidence.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
