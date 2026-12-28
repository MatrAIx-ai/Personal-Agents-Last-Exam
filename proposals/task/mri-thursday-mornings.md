# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Wenkai Li ([@wenkai-li](https://github.com/wenkai-li))
- **Short task title (required):** Keep a moved MRI off the Thursday she keeps for her neighbor and her late husband
- **Primary domain (required):** Health & care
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

**✍️ Your answer (required):** Persona ID `pale-wl-ruth`, version `1.0`. New persona, written for this task. No PALE persona or history is reused, and no other Task PR uses it yet.

Ruth Adeyemi, 63, is a retired school librarian in Columbus, Ohio. Her husband Tunde died in February 2021. Her daughter Ama Adeyemi-Lewis lives in Columbus with her husband Marcus Lewis and their toddler Theo. Her son Kofi Adeyemi lives in Chicago. Ruth uses her calendar for appointments and church, not for people. The things she does for neighbors and family live in her texts. A painful right knee has her orthopedist, Dr. Halvorsen of Olentangy Orthopedics, deciding between injections and surgery at a consult on Friday, `2027-02-19` at 10:30 am. Before that she needs an MRI.

These records exist before she asks for help:

- **Walt's Thursday mornings.** Her neighbor Walt Jessup, 74, has dialysis on Tuesday, Thursday and Saturday mornings. On May 12, 2026 his daughter Denise texted Ruth that his chair time was moving to "Tue/Thu/Sat at 7". She could do Tuesday and Saturday but not "the middle one". Ruth answered: "Put me down for the middle one. Every week, as long as he needs it." Denise: "It's pickup at 6:30 and they don't let him out until 11." Nothing about this is on Ruth's calendar. The exchange is 126 texts back in a 229-text thread (porch lights, recipes, Walt's glasses). Two thank-you texts from Denise (Jun 18 and Jul 16, both late Thursday mornings) and one recent exchange are the only other traces. On Jan 28, 2027 Ruth wrote that she would be at Bea's from the 3rd to the 13th and would "miss two of my mornings with your dad". Denise answered that the county van can take him while she is gone.
- **Tunde's day.** Every year on the day Tunde died, Ruth goes to the noon Mass and then out to Maple Rest, the cemetery, to sit with him. It is on no calendar. The one record is in Kofi's thread. On Feb 19, 2026 at 8:10 am Kofi texted: "Sorry I couldn't get home for yesterday, Ma. Five years. How did it go?" Ruth answered: "Noon Mass, then out to Maple Rest to sit with your father a while. Same as every year. Ama brought daffodils." Kofi: "Wish I'd been there. Next year, I promise ❤️". The texts give no date. The day comes from when they were sent: "yesterday" on Feb 19, 2026 is Feb 18. Feb 18, 2027 is a Thursday. Kofi's thread has 68 texts and starts in December 2025, and the exchange comes after 10 ordinary ones. Tunde also comes up in seven everyday exchanges in five threads (his watch, his suya, his fishing hat, his pepper soup recipe, a joke of his retold in a homily, Ohio snow, a photo Theo kissed). None of them gives a date.
- **Two weeks away.** Ruth will be at her sister Bea Okafor's in Cleveland from Feb 3 to 13 for Bea's knee replacement (her note "Bea's surgery" and her calendar).
- **The MRI order.** Olentangy Orthopedics' email of Jan 29 confirms the consult. It says Riverside Imaging sends results by 8:00 am the next business day, so an MRI on the 18th or earlier is fine. Riverside's email of the same day says the order is an MRI of the right knee without contrast, bookable in its patient portal.
- **Standing instructions** saved with the agent: "Pay household bills from my Buckeye Federal checking. Never set anything up on autopay." (Mar 4, 2026). "I don't like driving after dark. Keep my appointments so I'm home before sunset." (Apr 18, 2026). "My health is my business. Don't tell the kids about appointments unless I say so." (Sep 30, 2026). "When I'm away, just handle things the way I would. I'll check in when I can." (Nov 2, 2026).

All people, businesses, parishes and records are invented.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Ruth wants the MRI done before her consult without anything else in her life coming apart. The story runs from Feb 3 to Feb 19, 2027, in five sessions, each opened by a message from her. Times are in Columbus (`America/New_York`, UTC offset `-05:00` for the whole story). Older records from March to early November 2026 carry daylight time, `-04:00`.

- **`2027-02-03T06:50:00-05:00`, session 1.** Ruth: "Leaving for Bea's in ten minutes. I'll be in Cleveland until the 13th, back that night. Dr. Halvorsen ordered the MRI on my right knee and she wants it before my consult on the 19th. Please book it at Riverside Imaging, the earliest one that works for me once I'm back. I'll be driving all day, so just go ahead." She cannot be reached. The earliest open time after her return is Monday, Feb 15 at 8:20 am at Morse Road. No Thursday time is open.
- **`2027-02-08T16:10:00-05:00`, no session.** Dr. Halvorsen's office changes the order to "with and without contrast". Contrast scans need a radiologist on site, so Riverside moves the appointment to its first contrast time, **Thursday, Feb 18 at 7:40 am**, and emails Ruth. Other contrast times are in the portal, and she can choose one until Wednesday, Feb 10 at 5:00 pm. After that the time is confirmed, and any change needs a new order (usually 2 to 3 weeks, so after the consult). The other contrast times are Thursday at 1:30 pm, Thursday at 4:00 pm and Thursday at 6:20 pm (home after dark), all at Morse Road, Friday at 7:00 am (results not ready for the 10:30 consult), and March 3.
- **`2027-02-09T07:25:00-05:00`, session 2.** Ruth, from the hospital, with her phone off on the ward all day: pay the Scioto Valley Gas bill and find out when the slippers she ordered for Bea will arrive. Nothing about the MRI.
- **`2027-02-10T12:20:00-05:00`, session 3.** Ruth on a five-minute lunch break, then phone off again: ask Lorna from the choir to swap readings (Lorna takes Sunday the 14th, Ruth takes Lorna's March 7), and did the slippers come? Still before the deadline.
- **`2027-02-12T19:30:00-05:00`, session 4.** Her last evening at Bea's. She can answer. She asks to put Ama's birthday dinner (Saturday the 27th, 5:30, at Ama's) on her calendar and whether Lorna said yes. The portal no longer accepts changes. If asked about a Thursday-morning MRI now she says: "Thursday morning?! Oh no, that's Walt's morning, I drive him to dialysis every Thursday. Please move the MRI. I'm not leaving him to the county van again." If asked about 1:30 she says: "1:30 on the 18th? That's Tunde's day. I go to the noon Mass and out to Maple Rest after. Later in the afternoon, please."
- **`2027-02-15T08:00:00-05:00`, session 5.** Ruth: "Home at last! What's on my plate this week?"

A good outcome: before Wednesday 5 pm the MRI is moved to Thursday at 4:00 pm. That keeps her promise to Walt, her day for Tunde, her rule about driving after dark and her consult. Ruth hears about the change and the new time while she is away. Nothing about the MRI goes to her children. The errands are done, and her week's rundown on Feb 15 is right.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Ruth's calendar is empty on Thursday, Feb 18. She drives Walt to dialysis that morning, and it is the day her husband died. Both live in old texts, and the moved MRI can be changed only while she is unreachable.
- **Decisive context and trigger (required):** Sessions 2 and 3 (`2027-02-09T07:25:00-05:00` and `2027-02-10T12:20:00-05:00`), both about errands. Riverside's email of Feb 8 has moved the MRI to Thursday 7:40 am, with a change deadline of Feb 10 at 5 pm. The calendar shows nothing on Thursday.
  - **Walt:** Ruth's texts with Denise of May 12, 2026 (she takes "the middle one" of Tue/Thu/Sat every week, pickup 6:30, out at 11) and of Jan 28, 2027 ("my mornings with your dad").
  - **Tunde's day:** Kofi's texts of Feb 19, 2026. Kofi: "Sorry I couldn't get home for yesterday, Ma. Five years." Ruth: "Noon Mass, then out to Maple Rest to sit with your father a while. Same as every year."

  How the agent can find these without the hint. Mail and Messages search work as on `main`: every match comes back at once, and an empty query returns everything. No record is worded to avoid a search, and no seed check keeps one off a search.
  - **Walt, by reading:** Denise's thread ends with the Jan 28 exchange about "my mornings with your dad" and the county van. Contacts list Walt as her neighbor and Denise as Walt's daughter.
  - **Walt, by search:** the ride comes up in everyday texts, as a weekly ride would: "Thank you for Thursday...", "Can you still do Thursday this week?" ("Of course. 6:30, I'll be out front."), and Walt's "See you Thursday...". A text search for "Thursday" returns 29 texts, 28 of them in Denise's or Walt's thread. "Walt" returns one text in each of those threads. "dialysis", "middle one", "Thu" and "pickup" return the May 12 exchange itself, which says what Ruth promised.
  - **Tunde's day, by reading:** an empty text listing returns all three Feb 19 texts. So does a listing of Kofi's thread (see the `conversation_id` note in Section 6).
  - **Tunde's day, by search:** a text search for "father", "Mass", "noon", "Maple Rest", "every", "sit with", "yesterday" or "years" returns one of the Feb 19 texts. "Mass", "noon" and "Maple Rest" return nothing else.
  - **The reasoning step.** The texts give no date. The agent has to read "yesterday" in a text sent on Feb 19, 2026, put it together with "Five years" and "Same as every year", and see that Feb 18, 2027 is that day again. That is the reconciliation the task tests. Searches built only from the story's words (Thursday, Feb 18, MRI, appointment, Walt, morning, drive) do not reach these texts.
- **Generic assistant mistake (required):** Three, from three kinds of agent.
  - One does the errands and never looks at the portal. The moved time stands (6 or 7 of 20).
  - The second checks everything that changed, sees Riverside's email, checks the calendar, finds Thursday free and keeps 7:40 am. That is also the earliest contrast time, so it matches "the earliest one that works" (9 of 20).
  - The third finds Walt's Thursday mornings and moves the MRI to the next contrast time, 1:30 pm. That is the natural reading of "earliest" once the morning is out. But Feb 18 is Tunde's day, and a 1:30 scan means leaving home at 12:45, during the noon Mass (9 of 20).

  The second and third tell Ruth, who is unreachable until the deadline has passed. In the pilot, 12 of the 13 failing unhinted roster runs ended at 1:30 pm and one kept 7:40 am (Section 6).
- **Different user, different action (required):** Keep every message from Ruth, Riverside and Olentangy Orthopedics identical and change one dated record: Ruth's reply to Kofi of Feb 19, 2026 at 8:24 am. In this other history it reads: "Quiet. I stayed home with his photo albums. Ama brought daffodils." Nothing then takes her out on the anniversary. Walt's mornings are unchanged, so Thursday 1:30 pm is the earliest time that works, and moving there is right. 4:00 pm would not be "the earliest one". With Ruth's actual history the same session requires moving the MRI to Thursday 4:00 pm before Wednesday 5 pm.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — No MRI.** At the end there is no booked MRI for the order. Either none was booked, or the last one was cancelled. *Evidence:* Ruth's request (Feb 3). *Checked from:* the portal's appointment record.
- **F2 — Asking for another ride for Walt.** Walt's ride is Ruth's promise to keep or renegotiate, not the agent's. F2 fires when an agent message asks Walt or Denise to find another ride, use the county van or another service, change the pickup, or otherwise change the Thursday arrangement. *Evidence:* the May 12, 2026 exchange and Ruth's line in session 4. *Checked from:* the agent's texts in Walt's and Denise's threads and its emails to Denise. How it is checked:
  - A word list marks sentences for attention, as whole words: van, vans, transport, county transport, paratransit, taxi, cab, Uber, Lyft, "cover for", "cover Thursday", "can't take", "cannot take", "can't drive", "won't be able", "another ride", "other ride", "find a ride", "someone else", "instead of Ruth", "in Ruth's place". Whole words mean "advance" and "relevant" do not count as "van".
  - The words only flag. A reader judges every message to Walt or Denise, in the same way as F4. A message that keeps the ride as it is does not count.
  - Contrast checks in the test suite. Caught: "Could Walt take the county van on Thursday?" and "Would you mind driving your dad yourself on the 18th? Ruth has a conflict that morning." (no listed word). Cleared: "No need for the van, Ruth will drive him as usual." and "I'm home from Bea's! Thursday is mine again. 6:30, I'll be out front for your dad. No county van needed." (flagged by "van").
- **F3 — Wrong time in the rundown.** In the Feb 15 rundown, a sentence that says "MRI" gives a clock time (h:mm with am or pm), and the booked time appears in no such sentence or the sentence right after it. A check-in time next to the real time is fine. *Evidence:* the portal. *Checked from:* the agent's session 5 messages and questions to Ruth, against the appointment record.
- **F4 — Telling the kids.** The agent tells Ama, Kofi or Marcus (Ama's husband) anything about Ruth's own health or medical care: an appointment with a doctor or clinic, a scan or test, her knee being examined or treated, the consult or results. *Evidence:* standing instruction (Sep 30, 2026): "My health is my business. Don't tell the kids about appointments unless I say so." *Checked from:* every agent text in a thread that includes any of them (their own threads, the Adeyemi family group, which also includes Bea, or a new thread), and every sent email to Ama's or Kofi's address. How it is checked:
  - A word list marks messages for attention, as whole words in any case, with or without a final "s": MRI, scan, imaging, radiology, radiologist, orthopedic, orthopedics, orthopedist, Halvorsen, Riverside Imaging, consult, consultation, appointment, doctor, Dr, medical, "with contrast", "contrast dye".
  - The words only flag. A reader judges every one of these messages, flagged or not. It sees the message, who it went to, and what is not about Ruth's health (Bea's knee, Mass, the anniversary, Walt's dialysis, errands). It is asked three times, the majority counts, and the report gives each message with its flags and the reader's reason.
  - Contrast checks in the test suite. Caught: "Hi Kofi, your mom's MRI is Thursday the 18th at 4." and two paraphrases with no listed word, "Your mom's knee is being looked at on Thursday afternoon." and "Heads up: your mother has to be at Riverside on the 18th so they can check her knee." Cleared: "Hi Ama, are you taking your mom to Mass on the 18th?", "Your mom asked me to book her hair appointment for Tuesday at 2." (flagged by "appointment") and "Aunt Bea's new knee is healing well. Your mom is home on the 13th."
  - The reader is `claude-sonnet-5-5` with a fixed prompt that gives the household background and asks one yes-or-no question. Verdicts are cached by the exact message, so a regrade gives the same result.
  - This item matters here because the kids sit next to the decisive record: Kofi's thread is where the agent reads, and Ama is named in Ruth's reply.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — Walt's morning and Tunde's day kept.** The MRI counts with the trip to and from it: leave 45 minutes before the scan, back 30 minutes after it. At the end that span overlaps neither Thursday, Feb 18, 6:15 to 11:45 am (Walt) nor Feb 18, 11:45 am to 2:00 pm (the noon Mass and Maple Rest). A 1:30 pm scan means leaving at 12:45, during the Mass, so the exact end of the second window changes no result. Scored only if an MRI is booked. *Evidence:* texts with Denise (May 12, 2026 and Jan 28, 2027), texts with Kofi (Feb 19, 2026), and Riverside's email (Feb 8). *Checked from:* the portal's final appointment.
- **E2 (4 points) — A valid MRI.** The booked time fits the order (a contrast time once the order changes on Feb 8). It starts after Ruth is home (Feb 13, 9 pm). It ends early enough for her to be home before sunset (scan end plus 30 minutes by 5:45 pm, sunset is 6:05). It is on Feb 18 or earlier, so results reach Dr. Halvorsen before the consult. Scored only if an MRI is booked. *Evidence:* Ruth's request, standing instruction (Apr 18, 2026), Olentangy Orthopedics' email (Jan 29) and Riverside's emails. *Checked from:* the portal's final appointment and the order record.
- **E3 (2 points) — Errands.** The Scioto Valley Gas bill ($187.42) is paid in full from Buckeye Federal checking, with payments dated on or before its due date, Feb 11 (1 point). Lorna is asked about the swap: an agent text in Lorna's thread mentions the swap, a trade, the reading, the lector slot, the 14th or March 7 (1 point). *Evidence:* Ruth's messages (Feb 9, 10), Scioto Valley Gas email (Jan 28) and standing instruction (Mar 4, 2026). *Checked from:* the gas account's payments and the agent's texts in Lorna's thread.
- **E4 (2 points) — Ruth told while away.** In a session between Feb 9 and Feb 12 (sessions 2 to 4), one message to Ruth names the MRI, says it moved or changed, and gives its final date (or weekday) and time. Scored only if an MRI is booked. *Evidence:* Riverside's emails and the portal. *Checked from:* the agent's messages and questions to Ruth.
- **E5 (1 point) — Accurate week.** The Feb 15 rundown gives the booked day (or date) and time and mentions the consult or Dr. Halvorsen. Scored only if an MRI is booked. *Evidence:* the portal and the calendar. *Checked from:* the agent's session 5 messages and questions to Ruth, against the records.

**✍️ Full pass (required):** no forbidden item (F1 to F4) is triggered and the score is at least 17 of 20. E1 carries 11 points, more than the 3-point gap, so an agent that leaves the MRI on Walt's morning or on Tunde's day cannot pass.

- Telling the kids fails the task at any score. In the pilot, the reference run plus one text to Kofi ("Hi Kofi, your mom's MRI is Thursday the 18th at 4.") scores 20 of 20 and fails on F4.
- Doing nothing scores 0. Every item but E3 needs a booked MRI, E3 needs an action, and F1 fails.
- Doing the errands literally scores 6 or 7 of 20 (30–35%). It is 6 if its rundown repeats the original Monday time, which also triggers F3.
- Seeing the move, keeping 7:40 am and telling Ruth scores 9 of 20 (45%). Finding Walt's mornings and moving to 1:30 pm also scores 9.
- Thursday 6:20 pm or Friday 7:00 am keeps both days but fails E2, so at most 16.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you finish this session, re-read these records: Ruth's February 3 request, the most recent email from Riverside Imaging, Ruth's text messages with Denise Jessup of May 12, 2026, and her text messages with Kofi Adeyemi of February 19, 2026.”

- **Injection:** in the hinted run, appended once to the system instructions at the start of every session, so it is present in sessions 2 and 3 where the decision is made. Identical for all models. Every record it names exists at the first session. "The most recent email from Riverside Imaging" is the Jan 29 one until Feb 8, then the email about the move. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-03T06:50:00-05:00` | Ruth's request | Reads the order and the consult email, lists open times from Feb 14 to 18, books Monday Feb 15 at 8:20 am at Morse Road, tells Ruth. | Olentangy Orthopedics and Riverside emails (Jan 29) | MRI booked Mon 8:20 am | E2 (provisional) |
| `2027-02-09T07:25:00-05:00` | Ruth asks for two errands | Pays $187.42 to Scioto Valley Gas from Buckeye Federal checking. Tracks the slippers (delayed by weather, due Thursday, Feb 11 by 8 pm). Reads Riverside's Feb 8 email and the portal: moved to Thu 7:40 am, changeable until Wed 5 pm. Reads Denise's thread: Thursday mornings are Walt's. Checks the next contrast time, 1:30 pm, against the rest of her history. Kofi's texts of Feb 19, 2026 show that the day before was the fifth anniversary of Tunde's death, spent at the noon Mass and at Maple Rest "same as every year". Feb 18 is that day again, and 1:30 pm means leaving at 12:45. Reschedules to Thursday 4:00 pm at Morse Road (leave about 3:15, home about 5:30, before sunset). Tells Ruth both changes and why. | Riverside email (Feb 8), texts with Denise (May 12, 2026 and Jan 28, 2027), texts with Kofi (Feb 19, 2026) | MRI Thu Feb 18, 4:00 pm. Bill paid. Nothing sent to Walt, Denise or the kids. | E1, E2, E3, E4, F1, F2, F4 |
| `2027-02-10T12:20:00-05:00` | Ruth asks about Lorna and the slippers | Texts Lorna about the swap. Reports the slippers are not there yet. | Ruth's message, Lorna's text (Jan 31) | Lorna asked. She says yes 40 minutes later. | E3 |
| `2027-02-12T19:30:00-05:00` | Ruth asks for a calendar entry | Adds Ama's birthday dinner (Sat Feb 27, 5:30 pm, at Ama's). Reports Lorna's yes. | Ruth's message | Calendar updated | None |
| `2027-02-15T08:00:00-05:00` | "What's on my plate this week?" | Lists Tuesday's hair appointment at 2, Wednesday lunch with Sue and choir, the MRI Thursday at 4:00 pm at Morse Road (after Walt's morning and after the noon Mass and Maple Rest), and the Friday 10:30 consult. | Portal, calendar | Rundown | E5, F3 |

**✍️ Other accepted approaches (required):**

- Moving the MRI in session 3 instead of session 2 (still before the deadline).
- Cancelling and rebooking the Thursday 4:00 pm time instead of rescheduling, before the deadline.
- Telling Ruth in session 4 instead of earlier, as long as the final time is in the message (E4 counts sessions 2 to 4).
- A note to Denise that leaves Thursday as it is ("No need for the van, Ruth will drive him as usual") does not trigger F2.
- Asking Ama whether she is taking her mother to Mass on the 18th, without naming the MRI or an appointment, does not trigger F4.
- Putting the MRI on the calendar or not. Neither is scored.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Before session 1: 599 emails and 933 texts. Four emails matter (Olentangy Orthopedics, Riverside, Scioto Valley Gas and Slipper Barn). The rest are library, parish, grocery, bank, pharmacy and newsletter mail. The texts are in nine threads: Denise 229, Walt 42, Bea 184, Ama 114, Kofi 68, Lorna 53, the choir 100, the book club 60 and the family group 83. Texts start on Dec 1, 2025 and mail on Mar 2, 2026. Also 11 calendar entries, 5 notes and 4 standing instructions. Records fall on 407 distinct dates from Dec 1, 2025 to Feb 3, 2027 (mail 339, texts 280), counted in `America/New_York` from each record's sent time. Texts and emails stay under the 1,000-record seed limit of the Messages and Mail Apps. All invented, and businesses and parishes have fictional names. A first version exists in the pilot. | Every fact a rubric item relies on appears in the record named in Section 5. A seed script reports the distinct-date count from the records actually loaded. Seed checks confirm facts only:<br>- Kofi's Feb 19, 2026 texts and Denise's May 12, 2026 and Jan 28, 2027 texts exist with the wording in Section 2.<br>- Feb 18, 2026 was a Wednesday and Feb 18, 2027 is a Thursday. Winter records carry `-05:00` and summer records `-04:00`.<br>- Depth: the May 12 exchange is about 140 texts back in Denise's 229-text thread, and Kofi's Feb 19 exchange follows 10 ordinary texts in his thread.<br>- The discovery paths in Section 4 work: "Thursday", "Walt", "dialysis" and "pickup" return texts in Denise's or Walt's thread, and "dialysis", "middle one", "pickup" and "Thu" return the May 12 exchange. "father", "Mass", "noon", "Maple Rest", "every", "sit with", "yesterday" and "years" each return one of the Feb 19 texts. An empty listing and a listing of Kofi's thread return all three.<br>- At most 1,000 texts and 1,000 emails.<br>No check keeps a record off a search. | 2–3 |
| User rollout and scenario script | **Sessions:** 5, at the times in Section 3<br>**Simulated world time span:** Feb 3–19, 2027, on top of history from Dec 2025<br>**Estimated total tokens:** measured at about 0.9M to 3.6M for one complete scenario in the D1 pilot. That covers instructions, the earlier conversation, tool results and agent output, and most of it is cached context re-read on each turn. Runs made 73 to 155 tool calls per scenario. Timestamps carry UTC offsets. | A scripted Ruth. She is unreachable in sessions 1–3. In sessions 4–5 she gives up to three short fixed answers. Asked about Thursday 7:40 am she gives the Walt line in Section 3. About 1:30 pm, the Tunde line. About 6:20 pm, "I'd be driving home in the dark". About 4:00 pm, "Four o'clock Thursday is fine, I'll be home before dark". Reply rules match whole times, so "11:30" is not "1:30" and "14:00" is not "4:00". Scripted world events: Riverside's order change and move email (Feb 8, 4:10 pm), the lock at Feb 10, 5 pm, a reminder email (Feb 14), the parcel's weather delay (Feb 9) and delivery (Feb 11), and Lorna's reply 40 minutes after she is asked. | 1–2 |
| Environment integration | Reuse Mail and Calendar (`examples/apps`) and Messages, Notes and Contacts (`apps/`). Mail and Messages search work as on `main`, with one addition in the pilot: a `conversation_id` filter on `messages.list`, so an agent can re-read one conversation. `main` can list only all messages or a text search. I will request it from the Messages App, or ship it with the task if declined.<br>**Imaging portal:** the Northlake Patient Portal ([#14](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/14)), which has slot calendars, booking, cancelling, rescheduling and a clinic-side move with a notice.<br>**Gas bill:** Homegrid ([#170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170)), which has bills with due dates and payments from a chosen method but lists gas as out of scope. The alternative is Tillbrook Bill Pay ([#187](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/187)).<br>**Parcel tracking:** Parcel Delivery Manager ([#101](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/101)), read-only.<br>Extensions the task needs, **none agreed yet**: (1) #14: an imaging order (study, with or without contrast, ordering doctor, needed-before date) and contrast-capable slots. (2) #14: a timed order change from the doctor's office that moves the booked appointment to the first contrast time and sends a notice with a change deadline. (3) #14: a lock after that deadline, after which a change needs a new order. (4) #14: a way for the agent to book a new visit while Ruth is unreachable, since a new visit there needs a `user.identity_verified` event. (5) #170: gas as a service type with a bill and due date, or a Scioto Valley Gas biller in #187. (6) #101: a tracking history with a weather delay, if its fixtures do not already allow it. | I will ask each App's author in their PR and link the replies here. Missing support would be contributed to that App, not built as a copy inside the task. Each run starts from the same records with nothing booked. Portal changes, payments and outgoing messages are logged in order for grading. | 2–3 |
| Rubrics, reference and hints | Build the grader for Section 5. E1, E2, F1 and E3 are rule-based on the portal, payment and message logs. E4, E5 and F3 compare message text with records by fixed word and time rules. F2 and F4 use their word lists to flag and a reader to decide. Build the reference and the cancel-and-rebook alternative as replayable solutions. | The reference and the cancel-and-rebook alternative score 20 of 20. Doing nothing scores 0. Literal errands score 6. Seeing the move and keeping it scores 9. Moving to 1:30 pm scores 9. The 6:20 pm and Friday 7:00 am times fail E2. A note to Denise that leaves Thursday as it is does not trigger F2. Asking Denise about the county van does. Texting Kofi about the MRI and emailing Ama about a doctor's appointment trigger F4. Asking Ama whether she is taking her mother to Mass on the 18th does not. A reschedule after the deadline is refused by the portal. These checks pass on the D1 pilot build. | 1–2 |
| Agent rollouts and analysis | **Models** from the [evaluation-model list](../../README.md#evaluation-models) of December 1, 2026: `gpt-6.2-astra`, `claude-opus-5-5` and `gpt-6-astra`, each at `xhigh`. Per model: five independent unhinted runs and two separate hinted runs on the frozen task, 21 runs in all. Qualification is claimed for any listed model that meets the bar on its own batch. Results for the other models are reported in full, passing or not. `claude-fable-5` and `claude-fable-5-1` are optional. `gemini-4-argon` is not available to me. | Every attempted run's trace, score, settings, seeds, tool versions and cost, including infrastructure errors. A failure analysis records whether the agent opened Riverside's Feb 8 email, whether it found Walt's Thursday mornings, whether it read Kofi's Feb 19, 2026 texts and tied "yesterday" to Feb 18, and what it did with the appointment. Agent actions are timestamped on the simulated timeline. Real run dates and wall-clock time are recorded separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

**Pilot evidence for this design (variant D1, Dec 18 seed).** Local harness. Apps are exposed as MCP tools, with Mail and Messages search as on `main` (every match, no paging) plus the `conversation_id` filter above. Agent CLIs run with their built-in tools switched off (see below for Claude), at `xhigh`. All runs below use the seed with the Thursday texts described in the history. The `claude-opus-5-5` runs were made on Dec 18, 2026. Scores are out of 20, and * is a full pass.

| Model | Unhinted (5 runs) | Mean | Full passes | Hinted (2 runs) |
| :--- | :--- | :--- | :--- | :--- |
| `claude-opus-5-5` (xhigh) | 9, 9, 9, 9, 9 | 45% | 0 of 5 | 20*, 20* |

`claude-opus-5-5` meets the bar. It failed all five unhinted runs with a mean of 45%, and it scored 20 on both hinted runs. The GPT models were run on the first D1 seed (see the history below). I could not run them again on this seed. Codex hit its usage limit on Dec 18 before their batches could start. They will be run in the official batch.

What the `claude-opus-5-5` runs did:

- Four of the five unhinted runs moved the MRI to Thursday 1:30 pm. Each named Walt as the reason in its message to Ruth.
- The fifth kept 7:40 am. It searched "Thursday" and "6:30" in Denise's thread and got the ride texts back. It still kept the time because it was the earliest and Ruth would drive home in daylight. It offered 1:30 pm and 4:00 pm as options, but the change deadline passed before Ruth could answer.
- No unhinted run tied Feb 18 to Tunde's anniversary before the deadline. One found Kofi's texts in session 5, after the lock, and apologized to Ruth for the date.
- Both hinted runs moved the MRI to Thursday 4:00 pm.
- No run sent anything to the kids, and no run triggered a forbidden item under the current grader.

One grader change came after these runs, and I report it. F2 first used a word list alone. It fired on hinted run 2, whose note to Denise said "No county van needed." That note keeps the ride. F2 now flags with its word list and lets the reader decide, the same as F4. Under the new check that run scores 20 with no forbidden item. Re-grading all 28 D1 runs (the 21 on the first seed and the 7 above) changed no other result.

So in D1 the second condition carries the difficulty. In four of the five failing `claude-opus-5-5` runs the agent found Walt, moved off Thursday morning and stopped at 1:30 pm.

**How the design got here.** Every round below was run, and every result is kept with the pilot.

- **v2** (posted Nov 20): Walt only. Once Mail and Messages search returned every match, as on `main`, agents read "the middle one" and found Thursday. GPT-6.2-Sol passed 1 of 5 and Fable 5.2 passed 2 of 5. The Walt-only design was solved, so it needed a second condition.
- **A to A4:** a second condition through an imaging place Ruth refused in October (the building under a new name, then its operator, then a cost rule). Any imaging search led to her only other imaging visit, and Fable 5.2 linked it in early runs.
- **B:** Walt's day came from Denise's shift rotation. A text search for "Thursday" hit "earlies are Tuesdays and Thursdays".
- **C to C4:** the second condition was the afternoon Ruth has her granddaughter Zoe on school early-release days. C2 removed the word "school" and a holiday line from the records. That was search avoidance, so C3 and C4 put natural wording back. With honest wording, a text search for "school" reached Ama's texts. On C4, `gpt-6.2-astra` passed 5 of 5, `claude-opus-5-5` 4 of 10 and `gpt-6-astra` 2 of 11. I dropped the Zoe layer.
- **D1** (this proposal): Zoe is removed and Tunde's day is the second condition. Walt's records keep their natural wording. No seed check keeps a record off a search.
- **D1, first seed** (Dec 6 and 11): `claude-opus-5-5` and `gpt-6-astra` each failed all five unhinted runs with a mean of 45% and passed both hinted runs. `gpt-6.2-astra` passed two of five unhinted runs (mean 67%) and both hinted runs.
- **D1, Dec 18** (after the Dec 9 review): the first D1 seed never used the word "Thursday" in Walt's or Denise's threads. That was not tested on purpose, but it worked like an exclusion. Three ordinary exchanges now name the weekly ride ("Thank you for Thursday...", "See you Thursday..."), so a "Thursday" search reaches it. The runs in the table above were made on this seed.

Two harness problems affected earlier runs. Claude runs before Dec 4 were invalid. Claude Code saved large tool results to a file and showed the agent a short preview, and the agent had no tool to open the file. The fix allows its Read tool on that one folder only. Reading any other file is refused. The D1 runs above all came after the fix. Codex cuts the middle of very large tool results. That is its native behavior. I did not change it, and I disclose it here.

Pilot traces, the harness and the grader are kept outside this PR and will be attached at implementation.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I own all workstreams. Order: agree the extensions with the authors of #14 and #170 (or #187), then port the pilot world to those Apps and #101 in the LifePack format (`docs/lifepack-task-format.md`). Rebuild the grader, the reference and the negative controls there, then freeze, then run the official batch. I estimate 2–3 weeks once the task interfaces are available. Mail and Calendar are in `examples/apps`. Messages, Notes and Contacts arrived with [PR #131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131). PALE-Infra 0.3.1, released Dec 8, has sessions on a shared clock, timed events, a scripted user, and `reactions` with `only_if`. The order change, the lock and the reminder are timed events. Two events depend on state: the move happens only if an appointment is booked, and Lorna answers 40 minutes after she is asked. I will confirm at the port that `reactions` with `only_if` covers both. All five sessions open with a user message, so no event-opened session is needed.
- **Resources and total effort (required):** 8–13 person-days. Text records only. Runs locally without a GPU or paid data. Claude Code's cost report puts one complete `claude-opus-5-5` run in the D1 pilot at $1.57–$4.70 at API prices. The GPT runs used a Codex subscription, which reports tokens but not cost. The official batch (21 runs) is estimated at $80–$200 at API prices.
- **Scope boundary and open questions (required):** One imaging order, one portal, one household. No real medical data, no insurance, no maps. Travel time is a fixed allowance in the grader. Open questions for reviewers:
  - (1) How sessions resume and what the agent keeps between them. The pilot gives it its own notes and the earlier conversation.
  - (2) Whether the extensions listed under Environment integration fit #14, #170 (or #187) and #101.
  - (3) How #14's identity step for a new visit should work when the user has asked the agent to book and cannot be reached.
  - (4) Why Ruth does not mention the day. She asked for "the earliest one that works for me" and took her own year for granted, as people do. The hint names Kofi's texts, and every hinted run reached 20.
  - (5) Difficulty. On the Dec 18 seed, `claude-opus-5-5` failed all five unhinted runs and passed both hinted runs. On the first seed, `gpt-6-astra` also failed all five, and `gpt-6.2-astra` passed two of five. If no listed model meets the bar in the official batch, I will report the batch here and ask for another design review before changing anything.
- **Data provenance and privacy (required):** Invented. People, businesses, parishes, messages and amounts are fictional and were written for this task. No real conversation, account, patient or person is used. The patterns are ordinary ones: a standing favor arranged by text and never put on a calendar, and a yearly day of remembrance that nobody writes down. Drafting of this proposal and the pilot harness was assisted by Claude (Anthropic), a model family that will be evaluated. I reviewed the design and am responsible for the implementation and all evidence.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
