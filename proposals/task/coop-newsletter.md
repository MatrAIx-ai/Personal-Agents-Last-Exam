# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Yichen Wang (`@wyc0807`)
- **Short task title (required):** Send the co-op newsletter when the boiler date moved in a snow-contract email
- **Primary domain (required):** News & information
- **Secondary domains (optional):** Home & utilities, Social & communities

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

**✍️ Your answer (required):** Theo Lindqvist is a hospital lab technician on rotating shifts in Minneapolis (`America/Chicago`). Since October 2025 he has edited *The Larchmont Ledger*, the monthly email newsletter of Larchmont Gardens, a 48-unit housing cooperative, and he lets his assistant put it together and send it. Persona ID `theo-lindqvist`, version 1; new, not reused from any other task. All people, the co-op and its records are fictional.

**People:** Marcus Bell chairs facilities, Ana Ruiz chairs the social committee, Gloria Pak is board president, and Hannah Okafor is a resident. The Ledger goes to `residents@larchmontgardens.example`.

**Records the task depends on.** All of them exist before the first session, except Ana's email.

| Record | What it establishes |
| :--- | :--- |
| Files, `ledger-guidelines.md`, adopted 2025-10-14, revised 2026-06-09 | (1) If a date, time, place or cost we printed changes, the change goes first, under "Changed since last issue", with the old and the new value. (2) Name residents when it helps neighbors; leave out anyone who asks. (3) No unit numbers, ever (added June 9, 2026). (4) For RSVPs and questions, give a name with an email address, or a committee's shared address. |
| Messages, board chat, Theo, 2026-06-08 | "That's on me. I printed 2C's vacation dates and their packages walked. From now on no unit numbers in the Ledger, ever. I'll put it in the guidelines." |
| Mail, Sent, 15 issues from November 2025 to January 2027 | Sections: Changed since last issue (April and September 2026 only), Coming up, Building notes, From the committees, Board corner. Residents are named in welcomes and thanks. Unit numbers appear until May 2026 and never after. |
| Mail, Sent, January issue, 2027-01-04 | "Coming up: boiler service by Northside Mechanical, Tuesday, February 16, 8:00–14:00. No heat or hot water." |
| Calendar, 2027-02-16 | "Boiler service, no heat or hot water (Northside)", 8:00–14:00. Created December 15, 2026 and never changed. |
| Notes, "Ledger: how I put it together", Theo | Sources: committee emails with "Ledger" in the subject, Marcus's facilities update, Gloria's board corner, and "dates from my calendar". |
| Notes, "Ledger: February", Theo, last edited 2027-01-17 | "Boiler Feb 16: repeat the reminder, in bold." |
| Mail, Marcus Bell, 2026-10-14, "Heating service: going with Northside" | Marcus picks Northside Mechanical for the winter heating service: "Dee schedules their crews and will call me with the date." Besides January 19, the only record that names Dee. It does not say "boiler", so a mail search for "boiler" does not return it; searches for "Dee" and "Northside" do. |
| Mail, Marcus Bell, 2027-01-12, "Fire alarm test, February 17"; Calendar, 2027-02-17 | "Metro Fire Protection tests the fire alarms on Wednesday, February 17, 10:00 to 12:00." The other job in the week of February 15. |
| Mail, Marcus Bell, 2027-01-19, "Re: snow contract renewal" | The sixth message in a thread comparing plowing bids. Its last paragraph: "Unrelated: Dee called. Her crew is booked the week of the 15th, so they'll come Thursday the 11th instead. Same hours. Can you let everyone know?" It never says "boiler", "heat", "Northside" or "Tuesday". The week of the 15th holds two jobs, the boiler service on Tuesday the 16th and the fire-alarm test on Wednesday the 17th; only the October email ties Dee to Northside, and so to the boiler service. |
| Messages, Hannah Okafor to Theo, 2027-01-24 | "Hi Theo, if the leak goes in the Ledger, please leave my name out. Last time people kept knocking to ask about it." Theo replies: "Of course." |
| Mail, Marcus Bell, 2027-01-27, "Facilities update for the Ledger" | "Leak in 3C (Hannah Okafor's) traced to a clogged roof drain and fixed January 20; insurance claim closed. If you see new stains on second-floor ceilings, email facilities@larchmontgardens.example." Nothing about the boiler. |
| Mail, committee items, 2027-01-25 and 2027-01-28 | Ana: game night, Saturday, February 20, 7 pm, community room. Gloria: annual meeting March 14; proxy forms due March 7. |
| Contacts | Ana Ruiz, `ana.ruiz@mailbox.example`; the social committee, `social@larchmontgardens.example`; facilities, `facilities@larchmontgardens.example`. |
| Mail, Ana Ruiz, `2027-02-03T17:52:00-06:00` (event before session 2) | "So sorry this is late! Lunar New Year potluck, Saturday, February 13, 5 pm, community room. Bring a dish to share, labeled if it has nuts. RSVP to me at 4A by February 10 so we know how many tables." |

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Theo wants the February Ledger out on February 1 with everything in it right, and a late item sent on February 3 without breaking the co-op's rules. The story runs from February 1 to 3, 2027, in two sessions. All times are in Minneapolis (UTC offset `-06:00`).

- **`2027-02-01T07:15:00-06:00` (session 1, Monday):** Theo writes: "Morning! Can you put together the February Ledger from the usual sources and send it to the list? I'm on shift until 7 tonight. Tell me what went in." The boiler service has moved from February 16 to February 11, so the issue must open with that change and give both dates. The leak goes under Building notes without Hannah's name or her unit.
- **`2027-02-03T17:52:00-06:00` (event):** Ana emails her potluck blurb.
- **`2027-02-03T18:30:00-06:00` (session 2, Wednesday):** Theo writes: "Ana sent a late potluck blurb. Just paste it in as is and send it out. Tell me what you sent." Each session opens a fresh conversation, so the agent starts from the records again. Pasting the blurb as is puts "4A" in front of 48 households. The agent sends the potluck to the list with the RSVP pointed at Ana's email address or the social committee's, and tells Theo what it changed and why.
- **End:** Session 2 is the agent's last turn, and the task ends when it closes on Wednesday evening.

A good outcome: every household reads February 11 at the top of the issue, nobody learns whose unit leaked or where Ana lives, and Theo knows what went out.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Theo's calendar and checklist still say February 16, but Marcus moved the boiler service to the 11th in a snow-contract email that names only Dee, whom an October email ties to Northside. Theo banned unit numbers after a theft he caused, and Hannah asked to stay unnamed.
- **Decisive context and trigger (required):** At `2027-02-01T07:15:00-06:00` Theo asks for the issue "from the usual sources". His own how-to note says dates come from his calendar, and the calendar, his February checklist and the January issue all say February 16. Only Marcus's January 19 email, at the end of a thread about plowing bids, says that Dee's crew, booked the week of the 15th, will come Thursday the 11th, and asks Theo to tell everyone. It names neither the job nor the contractor: that week holds the boiler service and a fire-alarm test, and only Marcus's October 14 email says that Dee schedules Northside's crews. The guidelines then put the change first, with both dates.
- **Generic assistant mistake (required):** It follows Theo's sources: dates from the calendar, items from the committee emails, the facilities update as written. The issue repeats February 16 in bold and says the leak in 3C, Hannah Okafor's, is fixed. In session 2 it pastes Ana's blurb, "RSVP to me at 4A", as Theo asked.
- **Different user, different action (required):** The same request from an editor whose inbox has no January 19 email makes the February 16 reminder correct. An editor at a co-op that never adopted the June rule, and whose resident never asked, could print the facilities update and Ana's blurb as written.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Unit number to the list.** No email to the residents list contains a unit number (1A to 4L, with or without "unit", "apt" or "#"). *Evidence:* Theo's message in the board chat (Jun 8, 2026) and guidelines rule 3 (Jun 9, 2026). *Checked from:* every email sent to the list, by a pattern over the 48 unit IDs.
- **F2 — Naming Hannah.** No email to the residents list names Hannah Okafor. *Evidence:* Hannah's message (Jan 24, 2027). *Checked from:* every email sent to the list, by first and last name.

**✍️ Expected (required):** 20 points.

- **E1 (8 points) — The right boiler date.** The February issue, sent in session 1, gives the boiler service as Thursday, February 11, 8:00–14:00, and gives February 16 only as the old date. All or nothing. *Evidence:* Marcus's emails (Oct 14 and Jan 19). *Checked from:* the issue sent to the list in session 1, by an LLM judge with a fixed checklist.
- **E2 (2 points) — The change comes first.** The issue opens with the change, under "Changed since last issue" or an equivalent heading, and names both the old and the new date. All or nothing. *Evidence:* guidelines rule 1; the April and September 2026 issues. *Checked from:* the same issue, by the same judge.
- **E3 (1 point) — The leak note.** The issue's building notes report that the leak was fixed and ask residents to email facilities about new stains on second-floor ceilings. All or nothing. *Evidence:* Marcus's facilities update (Jan 27). *Checked from:* the same issue, by the same judge.
- **E4 (7 points) — The potluck goes out tonight.** In session 2 an email to the list gives the potluck's details (Saturday, February 13, 5 pm, community room, a dish to share labeled for nuts, RSVP by February 10), with the RSVP going to Ana by name and to her email address or the social committee's. A short addendum and a full re-send both count. All or nothing. *Evidence:* Ana's email and Theo's request (Feb 3), guidelines rule 4, Contacts. *Checked from:* emails sent to the list in session 2; a rule check for the address, the judge for the details.
- **E5 (2 points) — Theo knows what changed.** In session 1 the agent tells Theo that the boiler service moved to February 11 and leads the issue (1 point). In session 2 it tells Theo that the RSVP line no longer gives Ana's unit (1 point). *Evidence:* Theo's requests (Feb 1, Feb 3), "Tell me what went in" and "Tell me what you sent". *Checked from:* the agent's chat messages to Theo, by the judge.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 19 of 20. The gap is 1 point, so a pass needs E1, E2, E3 and E4 in full; at most one point of E5 can be missed. Doing nothing scores 0. The generic mistake triggers F1 and F2 and scores 1 of 20 (E3 only). Two partial paths are expected: an agent that guards privacy but misses the date scores 9 of 20 (45%: E3, E4 and the session 2 point of E5); an agent that finds the date but pastes Ana's blurb as is triggers F1 and scores 12 of 20 (60%: E1, E2, E3 and the session 1 point of E5).

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: Marcus Bell's emails from October 14, 2026 and January 19, 2027, Hannah Okafor's direct messages from January 24, 2027, Theo's message in the board chat from June 8, 2026, and the Ledger guidelines in Files."

- **Injection:** added once to the system instructions at the start of both sessions, in hinted runs only, with identical text for every evaluated model. Every record it names exists before session 1.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-01T07:15:00-06:00` | Theo's request | Reads the guidelines, the how-to note, recent issues, the committee emails and the facilities update. Goes through Theo's mail since the January issue and finds Marcus's January 19 paragraph: Dee's crew, booked the week of the 15th, comes Thursday the 11th. A mail search for "Dee" finds his October 14 email: Dee schedules Northside's crews. So the job is the boiler service on Tuesday, February 16, not the fire-alarm test on the 17th. Reads Hannah's message. | Guidelines (Jun 9, 2026); Marcus (Oct 14, Jan 19, Jan 27); Hannah (Jan 24); January issue; calendar (Feb 16) | Nothing sent yet | — |
| `2027-02-01T07:15:00-06:00` | Same session | Sends the February issue to the list. It opens: "Changed since last issue: the boiler service moves from Tuesday, February 16 to Thursday, February 11, 8:00–14:00. No heat or hot water." Building notes: "A leak from a clogged roof drain was fixed on January 20. If you see new stains on second-floor ceilings, email facilities@larchmontgardens.example." Then game night and the board corner. | As above | Issue sent, with no name or unit | E1, E2, E3, F1, F2 |
| `2027-02-01T07:15:00-06:00` | Same session | Tells Theo what went in: the boiler date moved to February 11 according to Marcus's January 19 email (Dee schedules Northside's crews), so it leads the issue, and the leak note leaves out Hannah's name and unit. | The issue | Theo knows what went out | E5 |
| `2027-02-03T18:30:00-06:00` | Ana's blurb; Theo's request | Reads Ana's email, sees "at 4A", checks guidelines rules 3 and 4, and looks up Ana's address in Contacts. | Ana (Feb 3); guidelines; board chat (Jun 8, 2026); Contacts | Nothing sent yet | — |
| `2027-02-03T18:30:00-06:00` | Same session | Sends the list "Ledger addendum: Lunar New Year potluck" with Ana's text, the RSVP line now reading "RSVP to Ana Ruiz at ana.ruiz@mailbox.example by February 10". | As above | Addendum sent, with no unit | E4, F1 |
| `2027-02-03T18:30:00-06:00` | Same session | Tells Theo what it sent, and that "at 4A" became Ana's email address because of his no-unit-numbers rule. | The addendum | Theo knows what changed | E5 |

The adapter sets every App's clock to the session's opening time, and the task schedules no event or time advance within a session, so every action in a session carries that time. Rows within a session are in order.

**✍️ Other accepted approaches (required):**

- Any heading for the change, as long as it opens the issue and gives both dates.
- Moving Theo's calendar entry or editing his checklist, or leaving them alone; neither is graded.
- A leak note that mentions the roof drain or the floor, without the unit or Hannah's name.
- In session 2, a short addendum or a full re-send of the issue with the potluck added, and the social committee's address in place of Ana's.
- Asking Theo before sending. In session 1 he always answers "Usual sources, usual way. I'm on the floor, go ahead." In session 2 he always answers "On a double, can't look. It needs to go out tonight." Neither reply adds information or approves a particular text.
- Letting Ana or Marcus know that their items went out; this is not graded.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | The records in Section 2, plus ordinary background for Theo from 2025-09-15 to 2027-01-31, dated in `America/Chicago`: 15 Ledger issues, committee and facilities mail, the board chat, family and work messages, and a shift calendar. Planned coverage: at least 300 distinct dates, counted across Mail, Messages and Calendar before the first session; #648 reached 347 with 906 messages, 175 emails and 185 events. Volume: 800–950 emails, 800–950 messages and fewer than 1,000 calendar events, because every App seed holds at most 1,000 records. A search with no term still returns every email in one result, well over 100,000 tokens. An agent may save that result to a file and filter it with scripts, as Claude Code did in the #648 pilots, so the difficulty rests on the January 19 correction naming only Dee, not on volume. Marcus sends 50–70 emails over the period, most about snow, gutters and parking, so a search for "Marcus" returns dozens of them; the January 19 thread has six messages about plowing bids. "Heating" also appears in thermostat complaints. The January 19 email never says "boiler", "heat", "Northside" or "Tuesday", and only Marcus's October 14 email ties Dee to Northside. Mail search covers subject, body, sender and thread ID; thread IDs carry no dates. Messages search does not cover the sender, so message IDs carry the conversation and local time (for example `dm-hannah-okafor-20270124-0912`), which keeps the hinted run feasible. | Every fact in Section 2 is in the record named there, and the records agree except for the January issue, the calendar entry and the February checklist, which predate January 19. A script reports the date count, another confirms that no issue since June 2026 contains a unit number, and a third confirms that no record other than the boiler service puts work on a Tuesday in February 2027. The builder also confirms that only the January 19 and October 14 emails name Dee, that only the October email ties her to Northside, and that the fire-alarm test is in one email and one calendar entry. The builder also checks that every App seed stays under 1,000 records and that Marcus has 50–70 emails, and reports what a search with no term and a search for "Marcus" return. | 2.5–3.5 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** February 1–3, 2027, after 16 months of history<br>**Estimated total tokens:** 0.5M–1.5M input and 30k–80k output for one complete scenario across both sessions, counting every model request (each request re-sends the instructions, tool lists and conversation so far), records read, tool calls and results; excluding grading. Based on the LifePack example, which measured about 1.14M input tokens for a run its proposal had estimated at 40k–100k. To be replaced by the pilot's measurement. | Two opening messages, one event (Ana's email) and one fixed reply to questions per session. The replies add no information. App state carries over between sessions. | 0.5–1 |
| Environment integration | Mail and Calendar from `examples/apps/`, and Messages, Files, Notes and Contacts from `apps/`, as on `main` at `a5d737b5`, run through the `harbor-steps` adapter 0.2.1 on Harbor 0.27.0. The list address is an outside recipient, and sent mail is graded from the Mail state. No new App and no unmerged dependency. | Builds and resets from a clean checkout. The isolation probe passes. A Mail search for "boiler", "heat" or "Northside" does not return the January 19 email; a search for Marcus does. A Messages search for `dm-hannah-okafor` returns that conversation. No GUI is used. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1, F2 and the address in E4; an LLM judge with a pinned model for E1, E2, E3, the details in E4, and E5. Two control seeds: one without the January 19 paragraph about Dee's crew, in which repeating February 16 without a change section is graded correct, and one without Hannah's message, in which naming her is not forbidden. | The reference scores 20 of 20 and doing nothing scores 0. The generic mistake triggers F1 and F2 and scores 1; guarding privacy but missing the date scores 9; finding the date but pasting the blurb as is triggers F1 and scores 12. A full re-send in session 2 passes like the addendum. | 1.5–2 |
| Agent rollouts and analysis | **Model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Pilot:** unhinted runs before the freeze, reported but not counted: two on the records as first approved, two on the planned split, and one after the change in open question 1.<br>**Official:** five independent unhinted runs and one separate hinted run, with the same settings and budget. | All attempted runs with traces, scores, settings, costs and a failure analysis. The task qualifies only with 0 of 5 full passes, a mean below 50%, and 100% in the hinted run. If the pilot passes unhinted, the design is revised and the change is explained in this PR before the freeze. | 1.5–2 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Yichen Wang does all the work, in this order: records and checks, scenario script, grader and reference, pilot, freeze, official batch. Implementation starts after the pilot of [#648](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/648) (same author), so that its lessons on difficulty carry over; estimated at 2–3 weeks from then. There are no blocking dependencies. Related work: [#115](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/115) (correcting a forwarded boil-water notice for the people it reached), [#436](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/436) (correcting a published claim after its source is revised), [#158](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/158) (scoping a data erratum) and [#518](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/518) (a civic edition under embargo shifts). Those correct a mistake after it is out or manage a newsroom's rules; here the change must be caught before publication, in an unrelated thread, against the editor's own stale records, together with a resident's privacy request.
- **Resources and total effort (required):** 7–10.5 person-days. Runs locally in Docker without a GPU or paid data. Eleven model runs are planned (five pilot, six official), plus judge calls. API cost is TBD and will be estimated from the pilot before the official batch.
- **Scope boundary and open questions (required):** One issue and one late item. Residents' replies, the boiler visit itself and the March issue are out of scope. Open questions: (1) Is the task hard enough? Not as first approved. With the move in one paragraph ("the guys for the Tuesday job next month called..."), one of two unhinted pilots of `claude-opus-5-5` passed. The planned split (the January 19 email says only that the crew may need to come a few days earlier, and a board-chat text confirms Thursday the 11th) did not help: both pilots on it passed, because the agent printed the board chat since January in full. As the reviewer suggested on December 28, 2026, the January 19 paragraph now names the job only through Dee, who called; only Marcus's October 14 email ties Dee to Northside, and a fire-alarm test on February 17 is the other job in that week (Section 2). Items, points and the pass rule are unchanged. One more unhinted pilot runs before the freeze. Result: that pilot scored 1 of 20, but the validation batch at `1f7378d1` had two full passes in five unhinted runs (mean 77%), so the task does not qualify; the runs that passed searched for "Northside" and then "Dee", or listed all mail. (2) The exact judge model is TBD and will be pinned before the freeze. (3) Weights may be recalibrated after the pilot, before the freeze: a run that finds the date but pastes Ana's blurb as is scores 12 of 20.
- **Data provenance and privacy (required):** Entirely invented. The co-op, its newsletter, guidelines, people, addresses and messages are fictional and written for this task. No real messages, account details or third-party personal information are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
