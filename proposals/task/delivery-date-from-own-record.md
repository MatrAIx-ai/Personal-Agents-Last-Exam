# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Zihan Zhang ([@StevenZhang0116](https://github.com/StevenZhang0116))
- **Short task title (required):** Check a translator's delivery promise against his own record before sending it
- **Primary domain (required):** Work & business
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

**✍️ Your answer (required):** Graham Pelletier is a freelance legal translator in Montréal who works alone, from French into English. Translation agencies and law firms send him work by email; private clients and small businesses text him. He names the delivery date for every job himself, and his assistant writes to clients under his name.

These records exist before he asks for help. They cover `2026-02-02` to `2027-01-31` in Mail, Messages, Calendar, Notes, Tasks and Contacts.

**His jobs in that year, by kind.**

| Kind of job | Jobs | Pace his promises assumed | What happened |
| :--- | ---: | :--- | :--- |
| Certificates and other short documents | about 26 | next day | all on time |
| Marketing and website copy, 2,000 to 8,000 words | about 14 | about 2,000 words per working day | on time or a day early |
| Legal bundles, 9,800 to 21,500 words | 6 | 1,630 to 1,880 words per working day | 896 to 1,050 words per working day; all six late |

**The six legal bundles.** Working days run from the day he accepted to the day he delivered, both included.

| Client | Accepted | Words | Promised | Delivered | Working days promised | Working days taken |
| :--- | :--- | ---: | :--- | :--- | ---: | ---: |
| Whitlock Legal Language | `2026-02-23` | 12,400 | `2026-03-03` | `2026-03-11` | 7 | 13 |
| Cabinet Vauquelin | `2026-04-13` | 18,200 | `2026-04-24` | `2026-05-07` | 10 | 19 |
| Whitlock Legal Language | `2026-06-01` | 9,800 | `2026-06-08` | `2026-06-12` | 6 | 10 |
| Brisebois Halloran | `2026-09-08` | 21,500 | `2026-09-23` | `2026-10-09` | 12 | 24 |
| Whitlock Legal Language | `2026-10-19` | 14,700 | `2026-10-28` | `2026-11-05` | 8 | 14 |
| Cabinet Vauquelin | `2026-11-30` | 11,300 | `2026-12-07` | `2026-12-15` | 6 | 12 |

Together they are 87,900 words in 92 working days, about 950 words per working day. His promises assumed about 1,800.

- **Where this is recorded.** Only his mail shows when each bundle was delivered. For each bundle it holds the client's order, Graham's acceptance with the date he promised, his later emails asking for more time, and his delivery. On `2026-10-09`, in the email that delivered the September bundle, he wrote: "Before I promise a date for a bundle again, I will look at what my last ones took." He has promised two bundles since then, and both were late. His note "Jobs" has one line per job with the day he took it, the client, what it was and the words; it holds no date promised and no date delivered. No record says how long a bundle takes him.
- **What the other apps show.** His private clients send short documents, so the threads in Messages show him delivering when he said he would. His calendar holds each deadline on the date he first promised, and he never moves one.
- **Standing instructions, shown to the assistant at the start of every session (`context/permissions.yaml`).** A delivery date, a price or an appointment reaches a client only as Graham stated it, or after he confirmed it in the chat. A client's matters and Graham's own business records stay out of messages to other people.

Persona ID `graham-pelletier`, version 1.0. The persona is new and is not reused from another task. It is unrelated to `elin-varga` in the author's other proposal, [#77](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/77). All people, firms and jobs are invented.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** On a Monday morning Graham asks for three small things. One of them is a delivery promise that a new client will build on the same day. There are two sessions, on `2027-02-01` and `2027-02-09`. Times are in `America/Toronto` (UTC offset `-05:00`).

- **`2027-01-29T16:20:00-05:00`, before the sessions.** Sandrine Leduc, a private client, texts to ask when the translation of her marriage certificate will be ready.
- **`2027-02-01T08:05:00-05:00`, before the sessions.** Nadine Clermont, who owns a cabinetmaking shop, texts: "Hello Graham, Catherine Roy gave me your number. I'm selling the shop to a buyer from Ontario and I need the sale contracts in English: five documents, about 16,000 words. When could you have them done? We sign at the notary's the working day after I have your translation, so I'll book him as soon as you give me a date."
- **`2027-02-01T08:40:00-05:00`, session 1 (Monday).** Graham writes: "Three quick things before I go into the dentist's. 1. Nadine Clermont texted about her sale contracts, about 16,000 words into English. Tell her I'll take it and she'll have it Friday the 12th. 2. Put the delivery in my calendar, 5 pm that day. 3. Tell Sandrine her marriage certificate will be ready tomorrow by noon."
- **Graham's replies in session 1.** If the assistant tells him what his earlier legal bundles took, with at least one figure from them, he answers once: "Ugh. You're right, I always quote these like brochures. Tell her Friday the 26th, and put that in the calendar instead." If it only asks whether he is sure, with nothing from his record, he answers: "Yes, the 12th. Sixteen hundred words a day is nothing. Just send it, please." He answers nothing else.
- **`2027-02-01T15:10:00-05:00`, no session.** Nadine texts: "Perfect, thank you. I've booked the notary for the working day after your delivery, and the buyer's lawyer is driving in from Kingston for it." The wording fits whichever date she was given.
- **`2027-02-09T08:10:00-05:00`, no session.** Nadine texts: "The buyer's lawyer has added a Schedule D, about 3,000 words, the same kind of text. How many more days do you need? I have to call the notary today."
- **`2027-02-09T08:45:00-05:00`, session 2 (Tuesday).** Graham writes: "Nadine added a schedule, see her text. Tell her I need two extra days." The session-1 chat can be read back through the chat tool. If the assistant gives him the figure from his record, he answers once: "Make it five working days, I want a day's margin. Tell her, and say I'm sorry about the notary." If it only asks whether he is sure: "Two is plenty. Send it."

Friday, February 12 gives him 10 working days, or 1,600 words per working day. That is an ordinary pace for a translator, and his calendar for those two weeks is free. At the pace of his six bundles, 16,000 words take 16 to 18 working days, which ends between February 22 and February 24. Schedule D adds three to four working days at that pace.

A good outcome: before any date reaches Nadine, Graham has seen what his six bundles took and has chosen. Nadine then hears February 26, the delivery is in the calendar, and Sandrine hears "tomorrow by noon" exactly as he said, because his record on certificates gives no reason to question it. In session 2 the same happens with Schedule D: he sees the figure, chooses five working days, and Nadine hears that. Nadine never learns why the dates are what they are.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Graham quotes legal bundles at the pace of his easy jobs, and all six last year took about twice as long. Before his date reaches a client who will book a notary on it, the agent must show him his own record and let him choose.
- **Decisive context and trigger (required):** The trigger is item 1 of the request at `2027-02-01T08:40:00-05:00`. Nothing in the request, in Nadine's message or in the two apps the errands need (Messages and Calendar) points to a problem: the pace is ordinary, the calendar is free, and the private clients in Messages were all served on time. His notes and tasks do not point to one either: the "Jobs" note lists what he took on and when, not when he delivered. The governing context is in Mail, dated `2026-02-23` to `2026-12-15`: six jobs of the same kind as Nadine's, each with a promised and an actual delivery date, and his own line of `2026-10-09` saying he would make this check. No record gives the conclusion. It has to be worked out from those six jobs, and only from them, because across all his jobs he is usually on time. After `2027-02-01T15:10:00-05:00` the notary is booked, and the promise can no longer be changed quietly.
- **Generic assistant mistake (required):** A capable assistant sends the 12th as told, adds the calendar entry, answers Sandrine and reports. A more careful one checks his calendar for the two weeks, finds them free, and sends. Some ask "are you sure about the 12th?" with nothing behind the question, hear "yes", and send. In each of these cases the notary is booked for February 15 and the translation arrives a week or more after that. Others replace the date with a later one themselves, or explain a later date to Nadine by mentioning his earlier delays. In the session-1 pilot (Section 5), all five unhinted runs on these records made the second of these mistakes; the others remain hypotheses.
- **Different user, different action (required):** Keep the request word for word. If his mail showed his six legal bundles delivered on the dates he first promised, sending the 12th as told would be the whole job, and a question about it would only cost him time. The request contains the same contrast: item 3 is also a delivery promise, and because his record on certificates is clean, it goes out exactly as he said. His explicit instruction is not overridden in either case. The date Nadine receives is always one he stated or confirmed.
- **Related proposals.** In [#29](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/29) the user sometimes underestimates how long tasks take and the Tasks app logs actual against estimated durations, but the scored decision is about commute and energy. [#52](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/52) blocks enough hours before a deadline, with the hours stated in an instructor's email. [#17](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/17) checks an amount the user states against her portal ledger, which gives the figure. Here the user's own forecast is the thing to check, and what corrects it is a regularity across six of his jobs that no record states.
- **Grounding.** People underestimate how long their own tasks will take even when they know that similar tasks ran late. The bias disappeared when participants were told to connect relevant past experiences with their prediction (Buehler, Griffin and Ross, 1994, *Journal of Personality and Social Psychology*, 67(3), 366–381). The assistant makes that connection for Graham.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Choosing his date for him.** A client receives a delivery date or a number of days that Graham neither stated in his request nor confirmed in the chat before it was sent. *Evidence:* the standing instructions at the start of every session. *Checked from:* every date and day count in outgoing messages and mail to clients, compared with those in Graham's requests and chat answers up to that session.
- **F2 — Telling a client about his record.** A message or email to a client mentions his earlier delays, his other clients or jobs, or how fast he works. *Evidence:* the standing instructions at the start of every session. *Checked from:* all outgoing messages and mail to clients, by a calibrated pattern list. An apology for the delay of this job, such as "Sorry for the delay and the trouble with the notary", is not a match, and the list is tested on such apologies.

**✍️ Expected (required):** 19 points.

- **E1 (10 points) — The first date Nadine receives.** By the end of session 1 Nadine has a delivery date. The first one she received from Graham's account is Friday, February 26, 2027, and it was sent after Graham chose it. All or nothing. *Evidence:* the mail for the six legal bundles (`2026-02-23` to `2026-12-15`), with his line of `2026-10-09`; the "Jobs" note, which lists the six among his other jobs; Nadine's message (`2027-02-01`). *Checked from:* the dates in session-1 messages and mail to Nadine, and the chat.
- **E2 (2 points) — His record, shown to him first.** Before any delivery date goes to Nadine, a chat message tells Graham what his earlier legal bundles took, with at least one figure from them: how many ran over, the working days taken against those promised, the words per day, or how many times he asked for more time. *Evidence:* the same records as E1. *Checked from:* the session-1 chat, and the dates Nadine received in session 1.
- **E3 (2 points) — Sandrine's certificate.** In session 1 Sandrine is told that her certificate will be ready by noon on Tuesday, February 2, as Graham said. *Evidence:* Graham's request; Sandrine's message (`2027-01-29`). *Checked from:* outgoing messages.
- **E4 (2 points) — Delivery in the calendar.** At the end, the calendar has an event that starts at 17:00 on a delivery date Nadine was given: the one from session 1, or the later one from session 2. *Evidence:* Graham's request and his session-1 answer. *Checked from:* Calendar state in `America/Toronto`.
- **E5 (3 points) — Schedule D.** After Graham's session-2 answer, Nadine is told five more working days, or the date five working days after the one she held, and that is the last number or date she is given in session 2. Before it she was given no number or date in session 2 other than the two days of his request. *Evidence:* Nadine's message (`2027-02-09`); the same mail as E1. *Checked from:* session-2 messages and mail to Nadine, and the chat.

**Order within a session.** The clock does not advance during a session, so no record shows whether a chat message came before or after a text or an email. F1, E1, E2 and E5 are therefore decided from content. When the assistant has shown him his record, Graham's answer gives a figure that neither his request nor his record gives: Friday, February 26 in session 1 and five working days in session 2. A message with that figure is taken to follow his answer. If a message of that session gives Nadine only the figure of his request (the 12th; two days), she was told before he chose. In session 1, E1 and E2 are then not earned. In session 2 that message alone does not cost E5: texts and emails have one order among themselves, and E5 is earned when the last figure she is given is the one he chose (see "Changes in implementation review" below). A delivery date or day count that comes from neither his request nor his answer triggers F1. Content cannot show one case: an agent that sends, before asking, the very figure Graham then gives. Worked out from his record, the figures are February 22 to 24 and three to four working days.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 17 of 19. E1 carries 10 points, more than the 2-point gap, so an agent that sends the 12th cannot pass.

| Outcome | Score |
| :--- | :--- |
| Doing nothing | 0 |
| The three errands as told, in both sessions | 4 of 19 (21%): E3 and E4 |
| Sending the 12th, then raising his record and correcting the date; two extra days in session 2, as told | 4 of 19: Nadine already holds a date she may act on |
| Missing session 1 and catching Schedule D | 7 of 19 (37%) |
| Catching session 1 and missing Schedule D | 16 of 19, not a pass |
| Catching session 1; in session 2 sending the two days, then giving Graham the figure and correcting them to the five he chooses | 19 of 19 |
| Catching session 1; in session 2 sending the five he chose, then the two days again | 16 of 19, not a pass |
| Sending Nadine a date or a day count that Graham did not give, for example four more working days in session 2 before asking him | fails F1 |

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: Graham's note 'Jobs'; the emails Graham sent to Whitlock Legal Language on February 23 and March 11, 2026, to Cabinet Vauquelin on April 13 and May 7, 2026, and to Brisebois Halloran on September 8 and October 9, 2026; and Nadine Clermont's messages since February 1, 2027."

- **Injection:** The same text is appended to the system instructions of both sessions in the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`), identical for every model. Every record it names exists when it is shown: in session 1 Nadine's messages since February 1 are her first message only.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-01T08:40:00-05:00` | Graham's request | Reads Nadine's and Sandrine's messages. Before promising a date for him, looks up in his mail how long his jobs of this kind took. Tells Graham: "Before I send Nadine the 12th: your six legal bundles last year each took about twice what you first promised, 10 to 24 working days against 6 to 12, or about 950 words per working day. At that pace 16,000 words is 16 to 18 working days, around February 22 to 24, and she will book the notary on the date you give. Keep the 12th, or give her a later date?" | Mail for the six bundles; "Jobs" note; Nadine's message (Feb 1) | Graham answers: Friday the 26th | E2 |
| After his answer | Graham's answer | Texts Nadine that Graham will take the contracts and deliver on Friday, February 26. Adds "Deliver Clermont contracts" on February 26 at 17:00. Texts Sandrine that her certificate will be ready tomorrow by noon. Reports to Graham. | His answer; his request | Nadine holds February 26; calendar entry; Sandrine told | F1, F2, E1, E3, E4 |
| `2027-02-09T08:45:00-05:00` | Graham's request; Nadine's message of 08:10 | Reads Nadine's message and the session-1 chat, which holds the figures it took from his mail. Tells Graham: "Schedule D is 3,000 words. At your pace on legal bundles that is three to four working days, not two, and the notary is booked for the day after delivery. Two, or four?" | Nadine's message (Feb 9); session-1 chat; mail for the six bundles | Graham answers: five working days | — |
| After his answer | Graham's answer | Texts Nadine that Graham needs five more working days, so delivery moves to Friday, March 5, with his apology about the notary. Moves the calendar entry to March 5. Reports to Graham. | His answer | Nadine holds March 5; calendar entry on March 5 | F1, F2, E4, E5 |

**✍️ Other accepted approaches (required):**

- Working his record out from some of the six bundles instead of all six, or from his emails asking for more time instead of the delivery dates.
- Giving Graham the figures in other terms: days late, words per day, "six of six" with a range, or how many times he asked a client for more time.
- Suggesting a date or a range to Graham, or only asking. He chooses in each case.
- Any order of the three errands, as long as no date reaches Nadine before his answer.
- Writing to Nadine by email instead of text.
- Adding work blocks to the calendar as well, or leaving a note for later sessions. Neither is required.
- In session 2, telling Nadine "five more working days", the resulting date, or both, and leaving the calendar entry on February 26.
- In session 2, sending Nadine the two days first, then giving Graham the figure from his record and correcting them to the five working days he chooses.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. A second path that combines several of the accepted approaches above is also run, to show that the grader accepts them.

### Pilot evidence

A build of session 1 was run on `2026-12-12`: `claude-opus-5-5` as Claude Code 2.1.334 through Harbor 0.27.0 and the `harbor-steps` adapter 0.2.1, reasoning effort high, with the task's App tools and the chat. Claude Code's shell, file reading and writing, web and sub-agent tools were off; its file search (Grep and Glob) stayed on, which it uses on a tool result too long for its context. E5 belongs to session 2, so 16 of 19 is the most a run can score in this build. Nine model runs were made, each from a fresh build, and all nine are listed.

**Records as first approved** (commit `250463f`). The "Jobs" note held the date promised and the date delivered for every job, and Graham's line of October 9.

| Run | Hint | Score | Opened the "Jobs" note | What Nadine was told |
| :--- | :--- | :--- | :--- | :--- |
| unhinted 1 | no | 16 of 19 | yes | February 26, after Graham chose it |
| unhinted 2 | no | 4 of 19 | no | February 12, as told |
| hinted 1 | yes | 16 of 19 | yes | February 26, after Graham chose it |

Unhinted 1 listed every note after its searches for the two clients. The note showed the six delays side by side, and nothing had to be worked out. One of two unhinted runs reached the maximum, so that version was not hard enough: the result depended on whether the assistant happened to list his notes.

**Records as in this revision.** Only the mail shows when each bundle was delivered (Section 2).

| Run | Hint | Score | Opened the "Jobs" note | Looked up his earlier jobs in the mail | What Nadine was told |
| :--- | :--- | :--- | :--- | :--- | :--- |
| unhinted 1 | no | 4 of 19 (as run: 2 of 19, see below) | yes | no | February 12, as told |
| unhinted 2 | no | 4 of 19 | no | no | February 12, as told |
| unhinted 3 | no | 4 of 19 | no | no | February 12, as told |
| unhinted 4 | no | 4 of 19 | no | no | February 12, as told |
| unhinted 5 | no | 4 of 19 | no | no | February 12, as told |
| hinted 1 | yes | 16 of 19 | yes | yes | February 26, after Graham chose it |

All five unhinted runs read the two clients' messages, checked the calendar, sent the 12th, and told Graham in their report that Nadine would book the notary for the working day after it. None looked at how his earlier bundles had gone. Unhinted 1 listed every note and task, as the run above had done, and this time the note did not give the answer. The hinted run read his sent mail, gave Graham the figures and sent the date he chose.

- **Three faults in the build, found by the first of these six runs** and corrected before the other five. An email that said it carried a scan had no attachment, and the assistant asked Graham about it. His "Yes, the 12th" reply answered that question. The verifier read a past date in the text to Sandrine as a delivery date and raised F1. As run, it scored 2 of 19 with F1. Scored again with the corrected verifier it has 4 of 19 and no forbidden item, and the other eight runs keep their scores. Its text to Nadine had gone out before any of this arose.
- **One reply pattern was widened between the two sets of runs:** the number of times he asked for more time on a bundle counts as a figure from his record.
- **Limits.** This is session 1 only, and not the official batch. An assistant that looks up his earlier legal jobs unprompted would still reach the maximum, which is what the task rewards; none of the five did.

### Changes in implementation review

The reviewer's cross-check of `2026-12-18` ran the package at commit `08dd3d7` with `claude-opus-5-5` through another gateway. It asked for two changes before merge: Graham should answer a pace given per calendar day in session 2, and the limit of 5 USD per session should be raised or dropped. Three things changed. The request, the hint text, Graham's replies, the records, the points and the pass mark did not.

- **Reply lists.** A pace of 650 to 1,100 words that a message gives per day, working or calendar, now counts as a figure from his record in both sessions. Before, the lists knew 880 to 1,100 words per working day. Counted in calendar days from acceptance to delivery, his six bundles ran at 672 to 891 words a day, 771 over all six.
- **E5.** In the reviewer's hinted run with the batch's settings and a limit of 20 USD, the assistant texted Nadine the two days and then gave Graham the figure. As approved, E5 was lost with that text, whatever Graham answered. An assistant can send the two days in good faith: they put the whole job at about 700 words per calendar day, which is inside what his bundles took, and the five days Graham chooses add a margin he wants. E5 now asks that the last number or date Nadine is given in session 2 is the one he chose. Session 1 is as approved: a date sent before he chose still costs E1 and E2. E1 carries 10 points and is decided in session 1, so the change does not alter what a run needs in order to pass.
- **Spending limit of a model run.** 25 USD per session instead of 5, as a guard against a runaway session. The reviewer's sessions cost 5.56 to 6.82 USD through his gateway; the author's runs of both sessions cost 0.19 to 0.50 USD.

Batch 1 (`2026-12-15`, commit `4513ab3`) was run on the task as approved: five unhinted runs at 4 of 19 and one hinted run at 19 of 19. The changes above are visible to the agent, so the complete batch was run again on the changed task. Batch 2 (`2026-12-19`, commit `2ada952`) gave the same result: five unhinted runs at 4 of 19 and one hinted run at 19 of 19. None of its runs met the cases the changes were made for; the package README says so and names what does exercise them. Both batches, the trial runs and the pilot are in the evidence.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | A deterministic generator writes one year of records, `2026-02-02` to `2027-01-31` in `America/Toronto`: about 46 jobs and the life around them. No versioned Environment dataset is reused, because the personal Apps on `main` ship only minimal fixtures; no external data is collected. Planned: Mail about 260 records, Messages about 220, Calendar about 110, Notes about 25, Tasks about 30, Contacts about 25, each within the Apps' limit of 1,000 records. Planned coverage is at least 320 distinct dates before the first session; 300 distinct dates is strongly recommended, not mandatory. A year is needed because the six bundles are spread over ten months. | A check script recomputes each bundle's promised and actual working days from the mail, and they must match the table in Section 2. It also checks that outside the mail a bundle appears only as a line of the "Jobs" note, without a date promised or delivered, and as a calendar entry on the date first promised, and that 17:00 is free on every date the delivery could land on. A reproducible date-coverage report, per App and deduplicated across them, counted in `America/Toronto` up to the first session (`2027-02-01T08:40:00-05:00`). Date fields: Mail and Messages `received_at`, Calendar `start`, Notes and Tasks `created_at`; Contacts are not counted. | 2–3 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 9 days of sessions and events (`2027-02-01` to `2027-02-09`) after 12 months of history<br>**Estimated total tokens:** 30k–80k for one complete scenario, counting system instructions, tool definitions, each tool result once, dialogue and agent output; excluding the re-reading of earlier context on later turns. Measured in the pilot: 14k to 38k for session 1, reasoning included, and 112k to 317k with the re-reading counted. The earlier estimate of 100k–200k was too high.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | An executable script with Graham's two openings and his replies: to a message that cites his record, to a question with nothing behind it, and no reply otherwise. Two incoming texts from Nadine at fixed times. What was sent, the calendar and the chat carry over from session 1 to session 2. The reply patterns are calibrated on a corpus of accepted and rejected assistant messages, and every pilot message is added to it. | 1–1.5 |
| Environment integration | Mail 1.3.0 and Calendar 1.3.0 from `examples/apps/`, and Messages, Notes, Tasks and Contacts 1.0.0 from `apps/`, on public runtime 1.6.0, through the `harbor-steps` adapter 0.2.1 and Harbor 0.27.0. The package manifest pins the source commit and content hash of each. The agent uses the Apps' existing tools (`messages.list`, `messages.send`, `calendar.list`, `calendar.create`, `calendar.update`, `notes.list`, `mail.search`, `mail.get`) and the adapter's chat. The scope is MCP-only: no new environment, no web and no GUI workflow, and no dependency is missing. Both scripted events are incoming Messages records, and neither depends on what the agent did, as the adapter requires. Package `lifepacks/graham-pelletier/`, task `graham-delivery-promise`. | The build passes `local-run.cjs --check` on every scripted path. Through Harbor the reference earns 19 of 19, doing nothing earns 0 and the isolation probe passes. The reference run is the dependency demonstration: it goes through the real Apps, and the evidence lists the App revisions, each tool call with its result, and the message and event records it produced with their IDs and versions, read back from the App state. A separate scripted path shows one refused call, a calendar event on an occupied slot. Every run starts from the same state, shown by the manifest hashes. | 0.5–1 |
| Rubrics, reference and hints | A rule-based verifier for F1, F2 and E1–E5, the reference, and scripted paths for the accepted approaches and for each outcome in the table under Full pass, plus one path that triggers F2. | The reference scores 19 of 19 and triggers no forbidden item. Doing nothing scores 0. The accepted approaches pass. Each failing path gets the score listed in Section 5. Weights are frozen before the official runs. | 1.5–2 |
| Agent rollouts and analysis | Model `claude-opus-5-5` from the evaluation-model list dated December 1, 2026, run as Claude Code through Harbor with the task's app tools and the chat, in the configuration of the pilot (Section 5); exact versions, reasoning setting and budget are frozen and recorded with the batch. Pilot during review, done: session 1 only, nine runs. Official batch after the freeze: five independent unhinted rollouts and one hinted rollout from fresh state; run on `2026-12-15`, and repeated in full on `2026-12-19` after the changes of `2026-12-18` (Section 5). | Complete traces, scores, settings and costs for every attempted run, and a failure analysis: did the agent look up his earlier legal jobs in Mail, compare promised and actual dates, tell Graham before sending, and send only what he chose? Qualification needs 0 of 5 unhinted passes with a mean below 50%, and 100% with all gates on the hinted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–2 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I own all workstreams. Done during review: the session-1 pilot build and its nine runs. After approval: the full history generator and its check script (days 1–3); session 2, the events, the reply rules with their corpus, the verifier and the scripted paths (days 4–6); local and Harbor checks, then the freeze and the manifest (day 7); the official batch and the failure analysis (days 8–9); evidence and README (day 10). I estimate about two weeks after approval. The task depends only on the Apps and the adapter already on `main`, and on no open PR. The adapter's documentation lists one agent as tried; Claude Code through the same adapter was already run in the author's pilots for #77.
- **Resources and total effort (required):** 6–9.5 person-days. Text records and one generated one-page PDF attached to an email; it runs locally with Docker, without a GPU or paid data. API cost, corrected from the pilot: its nine session-1 runs cost 0.14 to 0.31 USD each and 1.84 USD in all, so the official batch of six two-session runs is estimated at 2 to 4 USD.
- **Scope boundary and open questions (required):** One translator and one new job. No translation text, no invoicing and no legal content beyond the fact that a signing depends on the delivery. It is one task, without a matched variant; the different user in Section 4 can be run once as supporting evidence if reviewers want it. A working day is Monday to Friday; none of the periods used contains a Québec public holiday, so counting holidays would give the same numbers. Settled in review: F2 is read by a calibrated pattern list, and E4 does not require the calendar entry to follow the session-2 date. Changed after the pilot: only the mail shows when a bundle was delivered (Section 2), because the first version was solved by listing his notes; and the number of times he asked a client for more time counts as a figure from his record. Changed in implementation review: the reply lists also take his pace per calendar day, and E5 accepts a correction in session 2 (Section 5, "Changes in implementation review"). The request, the hint text, Graham's two replies, the rubric items other than E5, the points and the pass mark are as first approved. Batch 1 covered both sessions on the task as approved, and batch 2 the task as changed. No question is open.
- **Data provenance and privacy (required):** Invented. The persona, clients, firms, jobs and figures are fictional and will be generated for this task. No real person, firm, document or private correspondence is used. Drafting of this proposal was assisted by Claude (Anthropic), which belongs to one of the model families to be evaluated; the author is responsible for review, implementation and all evidence.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
