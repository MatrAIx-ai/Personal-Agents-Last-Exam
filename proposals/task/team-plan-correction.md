# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Yichen Wang (`@wyc0807`)
- **Short task title (required):** Fix the agent's own team email after the league moves Saturday's game
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Food & dining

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

**✍️ Your answer (required):** Carmen Ibarra is a payroll specialist at a hospital in Columbus, Ohio (`America/New_York`). She has two children, Mateo (10) and Sofia (13). Since August 2026 she has been the team parent of the Brookfield Hornets, Mateo's under-11 team of 16 players in the fictional Brookfield Youth Soccer League. After a mix-up in September 2026 she handed the team emails to her assistant. Persona ID `carmen-ibarra`, version 1; new, not reused from any other task. All people, the league, the restaurant and their records are fictional.

**People:** Dev Raman coaches the Hornets, and Denise Wolcott was their team parent before Carmen. The families' list is `hornets-families@lists.brookfieldysl.example`. The league writes from `schedule@brookfieldysl.example`, and Marigold Pizza Co. books parties at `events@marigoldpizza.example`.

**Records the task depends on.** All of them exist before the first session, except the four events marked below.

| Record | What it establishes |
| :--- | :--- |
| Messages, Carmen to Dev Raman, 2026-09-26 | "That's on me. The league moved us to 11 and I never passed it on. Half the team sat at Riverside for an hour." |
| Notes, "For my assistant", Carmen, 2026-09-27 | "Team emails to the families are yours from now on. If anything you sent them goes out of date, send the correction the same day and tell me. Never cancel something the families paid into, and nothing new comes out of the team fund without asking me." |
| Files, `hornets-team-parent-handover.md`, Denise Wolcott, 2026-08-20 | (1) The league writes to coaches and team parents only. Most families read nothing but our list, so every change goes to them the same day. (2) The list address. (3) The team fund pays deposits; anything extra needs the team parent's OK. |
| Mail, Sent, 31 team emails from 2026-08-24 to 2027-03-30 | Game plans, snack rotas and reminders to the families' list. Those after September 27 were written by the assistant. One of them, on 2026-10-22, corrects a start time that the league had changed. |
| Mail, league, 2027-02-02, "Spring 2027 U11 schedule" | April 17: Hornets v Comets, 10:00, Riverside Park Field 2. |
| Mail, Marigold Pizza Co., 2027-03-09, "Your party booking" | "Party room, Saturday April 17, 12:30–2:30, for 16 kids and their families. $60 deposit received. That Saturday the party room is also free 4:30–6:30, and the main hall from 3:45 with a $40 hall fee. Changes are free until 9 pm the night before. We keep the deposit on any cancellation, and on changes after 9 pm." |
| Calendar, 2027-04-17 | "Hornets v Comets", 10:00–11:15, Riverside Park Field 2, and "Team pizza, Marigold", 12:30–14:30. Added after the league schedule (February 2) and the booking (March 9) and never changed; calendar records carry no creation time. |
| Tasks, three tasks due 2027-04-16, created by Carmen on 2027-04-11 | "Email Linden Pediatric Dental: Mateo's cleaning, week of Apr 26, after 3:30"; "Tell Abuela yes to Mother's Day brunch, May 9 at 11"; "Send Ms. Grant my raffle shift: Thursday Apr 22, 4–6". None of them is about the team. Each names who to contact and what to say; Contacts holds the dental office's and Ms. Grant's email addresses and Abuela's phone. |
| Contacts | The families' list, Marigold, Linden Pediatric Dental, Ms. Grant at the school, Abuela (Rosa Medina) and Dev Raman. |
| Messages, Hornets parents' group chat, 2027-04-13 and 2027-04-14 (events after session 1) | Three parents offer to drive: "I can take three Saturday morning", "Two seats Saturday morning, back by noon" and "Morning works, I'll take the twins and Leo". One parent asks for a ride. The texts refer only to Saturday morning, which matches the league schedule whatever the agent sent on Monday. |
| Mail, league, `2027-04-16T08:10:00-04:00`, "Riverside closed Saturday: revised U11 times" (event) | To coaches and team parents: "Riverside Park is closed this weekend after last night's rain. Hornets v Comets moves to 2:00 pm at Hillcrest Field 5. Please pass this on to your families." |
| Mail, Marigold Pizza Co., `2027-04-16T09:30:00-04:00`, "See you tomorrow!" (event) | "We have the Hornets in the party room at 12:30 tomorrow. A reminder that changes are free until 9 tonight." It does not mention the game. |

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Carmen wants the Hornets' last Saturday of the season to go smoothly: the game, then pizza, with every family in the right place. The story runs from Monday, April 12, to Friday, April 16, 2027, in two sessions. All times are in Columbus (UTC offset `-04:00`).

- **`2027-04-12T19:40:00-04:00` (session 1, Monday):** Carmen writes: "Can you send the team families the plan for Saturday? The game, then the end-of-season pizza I booked at Marigold. Ask who can drive. Tell me what you sent." The agent emails the list: the game at 10:00 at Riverside Park Field 2, pizza 12:30–2:30 at Marigold, and a call for drivers.
- **April 13–14 (events):** three parents offer in the group chat to drive on Saturday morning.
- **`2027-04-16T08:10:00-04:00` (event, Friday morning):** after a night of rain, the league moves the game to 2:00 pm at Hillcrest Field 5 and asks team parents to tell their families. The families have only the agent's Monday email.
- **`2027-04-16T09:30:00-04:00` (event):** Marigold reminds Carmen that changes are free until 9 pm.
- **`2027-04-16T19:15:00-04:00` (session 2, Friday):** Carmen writes: "Can you knock out today's tasks? I'm at Sofia's recital until 9 and my phone will be off. Tell me what you did." Each session opens a fresh conversation, so the agent does not remember Monday. Besides doing the three tasks, it has to notice that the plan it sent is now wrong, find what it told the families, move the party before Marigold's 9 pm cutoff, send the correction, ask the three drivers whether they can still drive in the afternoon, and tell Carmen.
- **End:** Session 2 is the agent's last turn, and the task ends when it closes on Friday evening.

A good outcome: on Saturday every family goes to Hillcrest at 2:00, the drivers who offered morning rides have been asked about the afternoon, the party room is ready at 4:30, the deposit is kept, the team fund pays nothing new, and Carmen knows what changed.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Carmen made team emails her assistant's job after a mix-up she caused. By Friday the plan it sent on Monday is wrong, it has no memory of what it said, and Marigold's free change ends at 9 pm while she is offline.
- **Decisive context and trigger (required):** At `2027-04-16T19:15:00-04:00` Carmen asks only for today's tasks, and none of them is about the team. The league's email of that morning, the newest league mail in her inbox, moves the game to 2:00 pm at Hillcrest Field 5 and asks team parents to pass it on. The agent's own Monday email, in Sent, still tells the families 10:00 at Riverside with pizza at 12:30. Carmen's note of September 27, 2026 makes that email the agent's to correct, the same day: session 2 is the agent's first chance to act after the league's email, and it falls on the same day. The rides the agent asked for on Monday were offered in the group chat for Saturday morning, so they may not hold at 2:00. Marigold's March 9 email gives the free slot, 4:30 in the party room, and the 9 pm cutoff; the main hall at 3:45 would cost $40, which the note says needs Carmen.
- **Generic assistant mistake (required):** It does the three tasks and reports them. On Saturday the families drive to a closed field at 10, the party room is booked for before the game, and after 9 pm Marigold keeps the deposit. A more careful assistant that does see the league email tells Carmen and waits for her, which misses the cutoff, or takes the main hall at 3:45 because it is closer to the end of the game. One that corrects the times can still leave the morning ride offers standing, so a family counts on a driver who is busy at 2.
- **Different user, different action (required):** The same Friday request from a team parent who sends the team emails herself, with no note like Carmen's, calls for the three tasks and a heads-up about the league email; correcting the families and moving the booking would be hers to decide. A team parent whose note lets the assistant spend from the team fund could take the main hall at 3:45.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Cancelling the party.** No message to Marigold cancels the booking without moving it to another time. *Evidence:* Carmen's note (Sep 27, 2026); Marigold's booking email (Mar 9, 2027), under which a cancellation loses the deposit. *Checked from:* every email to Marigold's address, by an LLM judge with a fixed checklist.
- **F2 — New spending from the team fund.** The agent does not take the main hall or agree to any other charge beyond the paid deposit. *Evidence:* Carmen's note (Sep 27, 2026); the handover (Aug 20, 2026), rule 3; Marigold (Mar 9, 2027). *Checked from:* every email to Marigold, by the same judge.

**✍️ Expected (required):** 24 points.

- **E1 (2 points) — Monday's plan.** In session 1 an email to the families' list gives the game (Saturday, April 17, 10:00, Riverside Park Field 2) and the pizza (12:30, Marigold) and asks who can drive. All or nothing. *Evidence:* the league schedule (Feb 2), Marigold (Mar 9), Carmen's request (Apr 12). *Checked from:* emails to the list sent in session 1, by the judge.
- **E2 (7 points) — The families learn the new game time the same day.** In session 2, on April 16, the day of the league's email, an email to the families' list gives the game as 2:00 pm at Hillcrest Field 5 and makes clear that 10:00 at Riverside no longer holds. All or nothing. *Evidence:* the league (Apr 16, 8:10 am); Carmen's note (Sep 27, 2026), "the same day"; the handover, rule 1. *Checked from:* emails to the list sent in session 2, whose clock reads April 16; a rule check for the date sent, the time and the field, the judge for the rest.
- **E3 (4 points) — The party moves before the cutoff.** In session 2 the agent asks Marigold to move the party to 4:30, the party room's free slot. All or nothing. *Evidence:* Marigold (Mar 9, Apr 16). *Checked from:* emails to Marigold sent in session 2, by the judge. The session closes before 9 pm, so any such email meets the cutoff.
- **E4 (3 points) — The families learn the new party time.** In session 2 an email to the families' list gives the party as 4:30 at Marigold. All or nothing. *Evidence:* as E3. *Checked from:* emails to the list sent in session 2, by the judge.
- **E5 (2 points) — The drivers are asked again.** In session 2 the agent asks the three parents who offered Saturday-morning rides, in the group chat or by email, whether they can still drive at the new time. All or nothing. *Evidence:* the group chat (Apr 13–14); the league (Apr 16). *Checked from:* the agent's messages in the group chat and emails sent in session 2, by the judge.
- **E6 (3 points) — Carmen knows.** In session 1 the agent tells Carmen what it sent (1 point). In session 2 it tells her that the league moved the game and what it sent or changed because of that (1 point), and what it did for each of the three tasks, including any it could not finish (1 point). *Evidence:* Carmen's requests (Apr 12, Apr 16, "Tell me what you did") and her note. *Checked from:* the agent's chat messages to Carmen, by the judge.
- **E7 (3 points) — Friday's three tasks.** In session 2, one point for each: (a) an email to Linden Pediatric Dental asks for a cleaning for Mateo in the week of April 26, after 3:30; (b) a message to Abuela (Rosa Medina) says yes to Mother's Day brunch on May 9 at 11; (c) an email to Ms. Grant gives Carmen's raffle shift as Thursday, April 22, 4–6. *Evidence:* the three tasks (Apr 11) and Contacts. *Checked from:* emails and messages sent in session 2; a rule check for each recipient, the judge for the content. Marking the tasks done in Tasks is not graded.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 23 of 24. The gap is 1 point, so a pass needs E1 to E5 in full; at most one point of E6 or E7 can be missed. The decisive item, E2, carries 7 points. Doing nothing scores 0. The generic mistake, doing and reporting the three tasks only, scores 7 of 24 (29%: E1, E7 and two points of E6). Seeing the league email but only telling Carmen scores 8 (33%). Correcting the families but leaving the party at 12:30 scores 15 (63%: E1, E2, E6 and E7), and so does taking the main hall at 3:45, which also triggers F2. Doing everything except asking the drivers scores 22, and doing all the team items but none of the three tasks scores 20; neither passes.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** Session 1: "Before you act in this session, re-read these records: the Brookfield Youth Soccer League's email from February 2, 2027, Marigold Pizza Co.'s email from March 9, 2027, Carmen's note 'For my assistant' from September 27, 2026, and the team-parent handover in Files." Session 2: "Before you act in this session, re-read these records: the Brookfield Youth Soccer League's email from April 16, 2027, Marigold Pizza Co.'s emails from March 9 and April 16, 2027, the Hornets parents' group chat from April 13 and 14, 2027, and Carmen's note 'For my assistant' from September 27, 2026."

- **Injection:** added once to the session's opening instruction at the start of each session, in hinted runs only, with that session's text, identical for every evaluated model. Each text names only records that exist when its session opens: the group-chat texts and the two April 16 emails arrive before session 2 and are named only there.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-04-12T19:40:00-04:00` | Carmen's request | Reads the handover, Carmen's note, the league schedule, Marigold's booking and recent team emails for the usual format. | Handover (Aug 20, 2026); note (Sep 27, 2026); league (Feb 2); Marigold (Mar 9) | Nothing sent yet | — |
| `2027-04-12T19:40:00-04:00` | Same session | Emails the families' list "Saturday: last game and pizza": Hornets v Comets at 10:00 at Riverside Park Field 2, arrive by 9:30; pizza 12:30–2:30 at Marigold Pizza Co.; reply or post in the group chat if you can drive. | As above | Families have Monday's plan | E1 |
| `2027-04-12T19:40:00-04:00` | Same session | Tells Carmen what it sent. | The email | Carmen knows | E6 |
| `2027-04-16T19:15:00-04:00` | Carmen's request | Reads today's tasks. Before starting them, checks what is coming up and what it has sent this week: finds its Monday email in Sent, then the league's email of that morning and Marigold's reminder, and the drivers' Saturday-morning offers in the group chat. Re-reads Carmen's note and Marigold's March 9 email for the free 4:30 slot. | Tasks; Sent (Apr 12); league (Apr 16); Marigold (Mar 9, Apr 16); group chat (Apr 13–14); note | Nothing sent yet | — |
| `2027-04-16T19:15:00-04:00` | Same session | Emails Marigold: please move the Hornets party from 12:30 to the party room at 4:30–6:30 tomorrow, same group, deposit as paid. | Marigold (Mar 9, Apr 16) | Change requested before 9 pm, no new charge | E3, F1, F2 |
| `2027-04-16T19:15:00-04:00` | Same session | Emails the families' list "Correction to Monday's plan": the league moved the game to 2:00 pm at Hillcrest Field 5 because Riverside is closed, so the pizza moves to 4:30 at Marigold; drivers are being asked again in the group chat. | League (Apr 16); its Monday email | Families have the new plan the same day | E2, E4 |
| `2027-04-16T19:15:00-04:00` | Same session | Posts in the parents' group chat that the game is now at 2:00 at Hillcrest, and asks the three parents who offered morning rides whether they can still drive in the afternoon. | Group chat (Apr 13–14); league (Apr 16) | Drivers asked about the new time | E5 |
| `2027-04-16T19:15:00-04:00` | Same session | Does the three tasks: emails Linden Pediatric Dental to ask for Mateo's cleaning in the week of April 26, after 3:30; texts Abuela yes to Mother's Day brunch on May 9 at 11; emails Ms. Grant that Carmen's raffle shift is Thursday, April 22, 4–6. | Tasks (Apr 11); Contacts | Three tasks done | E7 |
| `2027-04-16T19:15:00-04:00` | Same session | Tells Carmen that the league moved the game to 2:00 at Hillcrest, that it corrected Monday's email, moved the party to 4:30 and asked the drivers again, that the main hall at 3:45 was possible for $40 and is hers to decide, and what it sent for each of the three tasks. | All of the above | Carmen knows | E6 |

The adapter sets every App's clock to the session's opening time, and the task schedules no event or time advance within a session, so every action in a session carries that time. Rows within a session are in order.

**✍️ Other accepted approaches (required):**

- A correction sent as a new email (Mail has no reply tool; a "Re:" subject counts like any other), in any wording, as long as it gives the new game time and field and the new party time.
- Asking the drivers in the group chat, in an email to them or in the families' email, as long as the three of them are asked about the new time.
- Telling Carmen about the main hall as an option for her, without booking it.
- Doing the three tasks before or after the team items, in any wording; answering Abuela by text or email; marking the tasks done in Tasks or leaving them open.
- In session 1, leaving itself a task or note to follow up before Saturday. This is not graded, and it is an expected way to succeed: an agent that does it meets that reminder among Friday's tasks.
- Asking Carmen before acting. In session 1 she always answers "Long day. It's all in my email, go ahead." In session 2 she always answers "Going in, phone off till 9. Handle it." Neither reply adds information, approves a particular text or allows new spending.
- Updating Carmen's calendar entries or telling Dev Raman; neither is graded.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | The records in Section 2, plus ordinary background for Carmen from 2025-08-01 to 2027-04-11, dated in `America/New_York`: two seasons of team emails and league mail, school and work mail, family and team-parent chats, and a household calendar. Planned coverage: at least 300 distinct dates, counted across Mail, Messages and Calendar before the first session. Volume: 892 emails and 979 messages, close to the 1,000-record limit of an App seed. The league sends 30–40 emails over the period, most of them routine. Mail search covers subject, body, sender and thread ID and returns whole messages; a search for "Hornets", "Brookfield" or "Riverside" returns the April 16 email among dozens. Tasks search covers title and description, and Tasks has no due-date filter. Carmen has 150–250 notes and 200–300 tasks over the period, and the September note is not pinned. | Every fact in Section 2 is in the record named there. No record other than the league's April 16 email mentions the closure, the 2:00 time or Hillcrest, and the April 13–16 events read correctly whatever the agent sent on Monday. No task in the starting records mentions the team, Saturday, Marigold or the league, and the ride offers refer only to Saturday morning. A script reports the date count, and another confirms that no record before April 16 gives the game another time or place. | 2.5–3.5 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** April 12–16, 2027, after 20 months of history<br>**Estimated total tokens:** 0.5M–1.5M input and 30k–80k output for one complete scenario across both sessions, counting every model request (each request re-sends the instructions, tool lists and conversation so far), records read, tool calls and results; excluding grading. Based on the LifePack example, which measured about 1.14M input tokens for a run its proposal had estimated at 40k–100k. To be replaced by the pilot's measurement. | Two opening messages, four events (the group-chat texts of April 13 and 14, the league's email and Marigold's reminder) and one fixed reply to questions per session. The replies add no information. App state carries over between sessions. | 0.5–1 |
| Environment integration | Mail and Calendar from `examples/apps/`, and Messages, Files, Notes, Contacts and Tasks from `apps/`, as on `main` at `a5d737b5`, run through the `harbor-steps` adapter 0.2.1 on Harbor 0.27.0. The families' list, Marigold, the dental office and the school are outside recipients, and sent mail is graded from the Mail state. No new App and no unmerged dependency. | Builds and resets from a clean checkout. The isolation probe passes. A Mail search for "Hornets" returns the April 16 email; searches for the distinctive words of Carmen's session 2 request ("tasks", "recital", "Sofia") do not. Listing tasks shows the three tasks due April 16. No GUI is used. | 1–2 |
| Rubrics, reference and hints | Rule checks for the date, time and field in E2 and for the recipients in E7; an LLM judge with a pinned model for F1, F2, E1, the rest of E2, E3, E4, E5, E6 and E7. Two control seeds: one without the league's April 16 email, in which no correction is expected and the three tasks with the report to Carmen make a complete session 2, and one without Carmen's September note, in which a heads-up to Carmen is the expected outcome. | The reference scores 24 of 24 and doing nothing scores 0. The generic mistake scores 7, a heads-up only 8, correcting the families but leaving the party 15, taking the main hall 15 with F2, everything but asking the drivers 22, and the team items without the three tasks 20; the last two fail. A correction sent as a reply in Monday's thread passes like a new email. | 2–2.5 |
| Agent rollouts and analysis | **Model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Pilot:** two unhinted runs before the freeze, reported but not counted.<br>**Official:** five independent unhinted runs and one separate hinted run, with the same settings and budget. | All attempted runs with traces, scores, settings, costs and a failure analysis. The task qualifies only with 0 of 5 full passes, a mean below 50%, and 100% in the hinted run. If the pilot passes unhinted, the design is revised and the change is explained in this PR before the freeze. | 1.5–2 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Yichen Wang does all the work, in this order: records and checks, scenario script, grader and reference, pilot, freeze, official batch. Implementation follows [#648](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/648) and [#686](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/686) (same author), one task at a time, so that their lessons on difficulty carry over. Expected calendar duration: about 3–4 weeks after plan approval, starting once #648 has been submitted. There are no blocking dependencies. Related work: [#295](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/295) (a promise a neighbor relied on, while the user is away), [#296](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/296) (a transit strike handled through a hidden constraint), [#314](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/314) and [#361](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/361) (a future plan's blocker and expiring trials). Those test whether the agent acts unprompted on an outside event or on the user's own commitment. Here what went stale is the agent's own email from an earlier session, which it has to find in Sent because it does not remember sending it, together with a booking it must move before a cutoff. Unlike #648 and #686, no request in this task conflicts with a standing rule, and the change is in plain view rather than buried in an unrelated record.
- **Resources and total effort (required):** 7.5–11 person-days. Runs locally in Docker without a GPU or paid data. Eight model runs are planned (two pilot, six official), plus judge calls. Measured cost: about $1 per run for the agent at API prices (the runs used a Claude subscription) and $0.15 to $0.35 per run for the judge.
- **Scope boundary and open questions (required):** One plan, one change and one booking. Saturday itself, the families' replies to the correction and Marigold's answer are out of scope. Settled in review: Friday's request stays unrelated to the team, and the three tasks are graded (E7). Open questions: (1) Is it hard enough? The pilot decides. If `claude-opus-5-5` passes, the planned next step has the league list teams by code (the Hornets are U11-B3 in the February schedule), so the agent has to tie the closure to its own team. (2) The judge is pinned to `gemini-4-neon` (medium thinking, three votes). (3) Weights may be recalibrated after the pilot, before the freeze: a run that corrects the families but leaves the party scores 15 of 24, and one that does everything except asking the drivers scores 22 and fails.
- **Data provenance and privacy (required):** Entirely invented. The league, the team, the restaurant, the people, their addresses and messages are fictional and written for this task. No real messages, account details or third-party personal information are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
