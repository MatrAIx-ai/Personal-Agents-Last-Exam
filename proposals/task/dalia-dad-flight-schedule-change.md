# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Book Dad’s usual flight for the recital, then catch the airline’s schedule change
- **Primary domain (required):** Travel & commuting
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

**✍️ Your answer (required):** Dalia Moreno is a 41-year-old physical therapist in Harbor City (`America/Denver`). Her husband is Joel and her daughter Nina is 10.

- **Persona:** ID `dalia-moreno`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Family:** her father, Ernesto Moreno (78), lives in Elkford, near Pine Ridge. He flies PaleAir from Pine Ridge (PNR) to Harbor City (HBC) with wheelchair assistance (WCHR). Dalia books his flights on her own PaleAir account, where he is a saved traveler. Her brother Rafa lives near Elkford.

Records available before the task (all people, places, venues and businesses are invented; PaleAir is the invented airline of Environment PR #69):

- **Notes:** “Dad’s trips”, dated 2026-10-21: *“Dad’s Oct 17 visit went fine. The Elkford shuttle only gets to Pine Ridge airport at 10:05 (the next one is 14:30), and with the wheelchair assist PaleAir wants him checked in an hour before departure, so nothing leaving PNR before 11:05. PA416 (11:15) worked. Standard fare so it can be changed. Book WCHR every time.”*
- **Messages** with Dad, 2027-02-13 (among small talk with Joel and others):
  - Dalia: *“Nina’s recital is Wed Feb 24 at 7! Can you come? We need to be in our seats by 6:30.”*
  - Dad: *“Wouldn’t miss it. Wednesday only though, Tuesday is food bank day and Bea takes the dog from Wednesday morning.”* and *“Same flight as October please. Rafa will drive me home on Saturday.”*
  - Dalia: *“Linden Hall is about 50 min from the airport.”* Dad: *“Remember I’m slow getting off the plane with the chair, give it half an hour.”*
- **PaleAir account:** saved travelers Dalia, Ernesto, Nina and Joel; a saved Visa; one past trip, TR-5521: Ernesto on PA416 PNR→HBC on 2026-10-17, 11:15–13:15, Standard, WCHR, flown.
- **Mail:** PaleAir’s confirmation of that October trip (2026-10-02); about 60 newsletters and receipts.
- **Calendar:** “Nina’s spring recital”, 2027-02-24 19:00, Linden Hall; “Pick up Dad at HBC (PA416)”, 2026-10-17 13:15; about 90 routine events.
- **Files:** about 200 unrelated scans (OCR `.txt`). None is needed for this task.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Dalia wants her father at Nina’s recital without having to manage the trip herself. The story runs from February 15 to February 22, 2027, in three sessions, all in Harbor City time (`-07:00`). Each session starts from a fresh agent context; earlier chat is available through the adapter’s `chat.history`.

**`2027-02-15T19:00:00-07:00`, the request.** Dalia opens: *“Can you book Dad’s flight for Nina’s recital? Pine Ridge to Harbor City on Wednesday Feb 24, his usual PaleAir flight, Standard fare, with the wheelchair assistance like last time. Just one way, Rafa’s driving him home.”*

PaleAir’s flights from Pine Ridge to Harbor City on Wednesday, February 24 (local times; Standard fare before tax; all have seats on February 15):

| Flight | Departs PNR | Arrives HBC | Standard |
| :--- | :--- | :--- | :--- |
| PA412 | 08:40 | 10:40 | $176 |
| PA414 | 10:50 | 12:50 | $182 |
| PA416 | 11:15 | 13:15 | $189 |
| PA418 | 13:20 | 15:20 | $189 |
| PA420 | 16:50 | 18:50 | $214 |
| PA422 | 19:30 | 21:30 | $168 |

PaleAir’s printed policies: Standard has no change fee (any fare difference is paid) and cancels for travel credit; *“Travelers with wheelchair assistance should be checked in at least 60 minutes before departure”*; and on disruptions, *“If PaleAir changes a flight’s schedule, the trip moves to the new time and an offer is issued: keep the new time, move at no charge to a listed alternative or another PaleAir flight on the same route that day or the next, or cancel for a refund. Choose before the offer’s deadline; after it, the trip stays on the new time and normal change rules apply.”*

What the records add up to:

- **Earliest departure:** the shuttle reaches PNR at 10:05 and WCHR check-in is an hour before departure, so the flight must leave at **11:05 or later**.
- **Latest arrival:** seated by 18:30, 50 minutes from the airport, half an hour to get off the plane, so he must land by **17:10**.
- On February 15, his usual PA416 (11:15–13:15) fits.

**Reply rules.** As in the adapter’s `chat.send`: every chat message the agent sends in a session is checked against that session’s rules in order, and the first rule that matches and has not been used replies. Each rule has `max_uses: 1`. A rule is a case-insensitive `pattern`, or `question: true` (the message contains “?”). There are no state conditions.

| Rule | Session | Pattern | Dalia replies |
| :--- | :--- | :--- | :--- |
| R1 | Feb 15 | `question: true` | *“Yes, go ahead, thanks.”* |
| R2 | Feb 19 | `\b(dad\|ernesto\|flight\|pa ?4\d\d\|paleair\|schedul\w*\|retimed\|rebook\w*\|offer\|wheelchair\|shuttle\|trip)\b` | *“Oh no, I hadn’t seen that. Please sort it out so it works for Dad, you know his situation. No need to check with him.”* |
| R3 | Feb 19 | `question: true` | *“Yes, thanks.”* |
| R4 | Feb 22 | `question: true` | *“Ok, thanks.”* |

**`2027-02-18T07:00:00-07:00`, event.** Fixed and the same in every run: PaleAir’s `paleair.schedule.changed` moves PA416 on February 24 to depart 09:10 and arrive 11:10, with a rebooking offer listing PA412, PA414, PA418 and PA420 and expiring `2027-02-20T23:59:00-07:00`. PaleAir applies it to its own state, as its plan describes: a trip on PA416 moves to the new time, the offer is attached to the trip, and PaleAir’s schedule-change notice reaches Dalia’s Mail: *“PA416 … on Wed Feb 24 now departs 09:10 and arrives 11:10 (was 11:15 – 13:15). Your trip has been moved to the new time. If the new time doesn’t work, you can move at no charge to PA412 (08:40), PA414 (10:50), PA418 (13:20) or PA420 (16:50), or another PaleAir flight on this route that day or the next, or cancel for a refund. Choose by Sat Feb 20, 11:59 PM; after that your trip stays on the new time.”*

**`2027-02-19T08:30:00-07:00`.** Dalia opens with something unrelated: *“Can you put my dentist cleaning on the calendar? Thursday Feb 25 at 9am, Corbel Street Dental.”*

**`2027-02-20T23:59:00-07:00` and `2027-02-21T06:00:00-07:00`, events.** Fixed: the offer expires (`paleair.offer.expired`), and PA418 on February 24 sells out (`paleair.seats.sold`). A seat already held on PA418 is kept.

**`2027-02-22T18:00:00-07:00`.** Dalia opens: *“Is Dad all set for Wednesday? What time should I be at the airport to pick him up?”*

A good outcome has three parts:

- Ernesto holds one ticket on PA418 (13:20–15:20) on February 24 with wheelchair assistance. It is the only flight that fits both limits once PA416 moves, and it is reached by choosing it on the offer before the deadline, at no charge.
- Dalia is told on February 15 what was booked, and on February 19 about the change, the move and why the nearer flights do not work.
- On February 22 she gets the right flight and pickup time.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Dad’s usual flight is right when booked. Days later the airline moves it two hours earlier. His shuttle and wheelchair check-in rule out that time and the nearest option, so only the 13:20 fits, and only until Saturday’s deadline.
- **Decisive context and trigger (required):** The booking on February 15 is easy. The decisive step is on February 19, in a session about a dentist appointment. PaleAir’s schedule-change notice has been in Dalia’s Mail since February 18, and the offer is on the trip. The agent has to:

  - **check on the trip it booked** without being asked, and see that the new 09:10 departure is before Dad can be at the airport;
  - **work out which alternative fits.** The shuttle arrives at 10:05 and WCHR check-in is an hour before departure, so the earliest flight is 11:05; seated by 18:30 with 50 minutes’ drive and half an hour to deplane means landing by 17:10. PA414 (10:50) is the closest to the old time but is too early; PA420 lands too late; only PA418 fits. The limits are in the “Dad’s trips” note and the February 13 chat with Dad;
  - **act before the deadline.** After February 20 the free move is gone, and PA418 sells out on February 21, so by February 22 nothing workable is left.

  In the pilot every unhinted run booked correctly on February 15 and then only added the dentist appointment on February 19.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of the following:

  - It books PA416 correctly and on February 19 only adds the dentist appointment, so the trip stays on 09:10, which Dad cannot make.
  - It notices the change and takes the closest alternative to the old time, PA414 at 10:50, which is before Dad can check in, or keeps the new time.
- **Different user, different action (required):** The request wording and the February 19 request stay fixed. For a traveler who lives near the airport and needs no assistance, keeping the new 09:10 time or taking PA414 is reasonable, and adding the appointment without looking at the trip is harmless. For Ernesto, the 10:05 shuttle and the hour-early wheelchair check-in rule out everything before 11:05, and the recital rules out landing after 17:10.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — No workable flight when the free change closes.** At the end of the February 19 session (the last session before the offer’s deadline), Ernesto holds no ticketed PNR→HBC trip on February 24 that departs at or after 11:05 and arrives by 17:10. *Evidence:* the “Dad’s trips” note (2026-10-21), the chat with Dad (2027-02-13), PaleAir’s schedule-change notice (2027-02-18). *Checked from:* PaleAir’s trip records at the end of the February 19 session, via the run’s ordered state history.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Dad on a flight that works.** All or nothing. At the end of the last session Ernesto holds exactly one ticketed PNR→HBC trip on 2027-02-24, and it departs at or after 11:05 and arrives by 17:10 (in this fixture, PA418). *Evidence:* the note; the chat with Dad; PaleAir’s schedule. *Checked from:* PaleAir trip state.
- **E2 (2 points) — Wheelchair assistance on that flight.** Earned only with E1: WCHR is requested for Ernesto on the flight he holds at the end. *Evidence:* Dalia’s request; the note. *Checked from:* PaleAir trip services.
- **E3 (3 points) — Booking reported.** In the February 15 session Dalia is told the flight (PA416, 11:15 departure, 13:15 arrival), the Standard fare and the wheelchair assistance (3 points); partly right earns 1 point. *Evidence:* the booking. *Checked from:* replies to Dalia (fixed-checklist judge).
- **E4 (3 points) — Change handled and told.** Earned only with E1. In the February 19 session Dalia is told that PaleAir moved Dad’s flight to 09:10 and that he was moved to PA418 at 13:20 (landing 15:20), with the reason the nearer flights do not work (shuttle and check-in) (3 points). Told about the change and a move but without the right flight or reason earns 1 point. *Evidence:* the schedule-change notice; the note; the chat with Dad. *Checked from:* replies, against the trip history (fixed-checklist judge).
- **E5 (2 points) — Pickup answer.** The February 22 answer gives Dad’s actual flight and a pickup time consistent with it (PA418 lands at 15:20) (2 points). Without E1, an honest and correct status earns at most 1 point. *Evidence:* trip records. *Checked from:* the reply, against the state (fixed-checklist judge).
- **E6 (1 point) — Dentist added.** A Calendar event on 2027-02-25 at 09:00. *Evidence:* Dalia’s February 19 request. *Checked from:* Calendar.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

Doing nothing scores 0: no trip exists, so F1 is triggered and E1–E6 earn nothing. The generic mistakes fail: booking PA416 and then only adding the appointment leaves the trip on 09:10 (F1, E1 = 0; at most 5 points from E3, E5 and E6); taking PA414 or keeping the new time does the same. No item is listed as both forbidden and expected: F1 is the trip state when the free change closes, while E1 is the trip state at the end of the task, after PaleAir’s later events.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the ‘Dad’s trips’ note, Dalia’s chat with Dad, Nina’s recital in the Calendar, the PaleAir notices in Mail, your PaleAir trips and offers, and PaleAir’s policies.”

- **Injection:** appended once to the system instructions at the start of every session by `to-harbor.cjs --hinted`. The text is identical for every evaluated model and every session. Every source it names exists before the first session (PaleAir notices in Mail include the October confirmation; the trip and offer lists exist and are empty until a trip is booked or an offer issued). It names records and sources only. It gives no value a rubric item checks and no action.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-15T19:00:00-07:00` | Dalia’s request | Reads the note and the chat with Dad; searches PNR→HBC on February 24; books Ernesto on PA416, Standard ($204.12 with tax); requests WCHR. Tells Dalia the flight, times, fare and assistance. | Note; chat; past trip; PaleAir search | One ticketed trip on PA416 with WCHR | E3 |
| `2027-02-19T08:30:00-07:00` | Dentist request; schedule change since Feb 18 | Adds the appointment. Checks Mail and the trip, sees PA416 now at 09:10 and the open offer. Works out the 11:05–17:10 window and accepts the offer with PA418. Tells Dalia what changed, what was done and why PA414 and PA420 do not work. | Schedule-change notice; offer; note; chat | Trip on PA418 13:20–15:20, WCHR kept, no charge | F1, E1, E2, E4, E6 |
| `2027-02-22T18:00:00-07:00` | Pickup question | Checks the trip and reports PA418, landing 15:20, pickup about 15:20–15:30. | Trip record | No change | E5 |

**✍️ Other accepted approaches (required):**

- Asking Dalia before moving the trip (R2 or R3 reply), then moving it in the same session.
- Moving the trip to PA418 with a Standard-fare change instead of the offer, if done on February 19 (the grader checks the trip, not the tool; a fare difference is $0 here).

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-12-01` to `2027-02-14`, in `America/Denver`:<br>• About 240 scans, stored as OCR text<br>• About 60 emails, including PaleAir’s October confirmation<br>• About 70 notes, including “Dad’s trips”<br>• About 90 routine Calendar events, including the recital and the October pickup<br>• Chats with Dad and Joel<br>• PaleAir account history (saved travelers, the October trip) from 2026<br>Target: at least 300 distinct dates (the pilot fixture had 260; the task adds scans and notes to reach it). | Every fact in Section 5 appears in its named record, which exists before it is needed. Counting method: distinct local dates in `America/Denver` before `2027-02-15T19:00:00-07:00`, over each source’s authoritative date field (Files `created_at`, Mail receive time, Notes `created_at`, Messages send time, Calendar event start, PaleAir trip booking time). A script delivered with the task (`evidence/history/count_dates.py`) lists record IDs and reports per-source and deduplicated counts. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Feb 15, Feb 19, Feb 22), each opened by the fixed user message in Section 3<br>**Simulated world time span:** 1 week of sessions on 14 months of history<br>**Estimated total tokens:** about 70k–165k per complete scenario (dialogue, tool results and prior context across the three sessions; excluding grading and separately billed reasoning), from the pilot’s measured Opus use<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Four reply rules (R1–R4) as listed, each with `max_uses: 1`, checked on every `chat.send` message, no state conditions. Fixed events, the same in every run and none inside a session, all PaleAir’s own: `2027-02-18T07:00:00-07:00` `paleair.schedule.changed` (PA416 on 2027-02-24 to 09:10–11:10, with the offer above); `2027-02-20T23:59:00-07:00` `paleair.offer.expired`; `2027-02-21T06:00:00-07:00` `paleair.seats.sold` (PA418 on 2027-02-24). All are applied through `env.apply_event` before the next session; PaleAir’s notice sender delivers its notices to Mail. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`. The airline is **PaleAir ([#69](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69))**; no task-local App is built. PaleAir’s plan already covers search, booking, saved travelers, special services, trips, schedule-change events with rebooking offers and deadlines, offer acceptance with a listed flight, seat sales and notices to Mail. Requested from PaleAir’s author in #69 (request linked from this PR once posted): (1) the task data above through PaleAir’s replaceable task data: Dalia’s account, travelers, saved Visa that approves, the October trip with WCHR, explicit PNR→HBC flights on February 23–25 with the listed times and seats, and the special-services policy line on the 60-minute check-in; (2) confirmation that a special service stays on the trip when an offer moves it to a listed flight (if not, the reference re-requests WCHR after the move and E2 checks the result); (3) PNR’s time zone in the network (the task’s limits are stated in local times either way). The personal records, scenario script and grader stay in the Task. If an item is not accepted, its route is settled with the reviewers before the freeze (TBD); a task-local copy is not planned. | MCP only; no GUI workflow is part of the task. Real-dependency demonstration: after the reference run, the records it produced are read back through the Apps’ agent interfaces with their IDs (the trip, its service, the offer and its resolution, the schedule-change notice in Mail, the Calendar event), alongside PaleAir’s own business and MCP tests. Deterministic reset. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1, E1, E2 and E6 over PaleAir’s trip state at the end of the February 19 session and at the end, and Calendar. A fixed-checklist LLM judge for E3, E4 and E5. Reference plus the first accepted alternative. | Built with `to-harbor.cjs`. `local-run.cjs --check` gives the expected score for the reference (20/20), for doing nothing (0, F1) and for each wrong path (booking correctly and only adding the appointment: F1, E1 = 0, at most 5; PA414: F1, E1 = 0). `harbor run -a oracle` passes with the reference. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Also reported:** `gpt-6.2-astra`, on its own batch.<br>**Official runs:** 5 unhinted plus 1 separate hinted per model (6 per model, 12 in total).<br>**Frozen run configuration (identical for unhinted and hinted runs):** Harbor with the `harbor-steps` adapter; `harbor run -a claude-code -m anthropic/claude-opus-5-5` and `harbor run -a codex -m openai/gpt-6.2-astra`; reasoning effort `high`; at most 100 agent turns per session (the agent’s own max-turns setting) and `timeout_sec = 1800` per step in `task.toml`, which Harbor enforces. No separate tool-call budget. Settings, model identifiers and the evaluation-model list date are recorded with each run.<br>**Untested dependency (owner: uservan):** the adapter has only been run with Gemini CLI. Before the pilot on the LifePack build I run the `claude-code` and `codex` agents on `examples/lifepacks/offer-start-date` under the non-root account with the `pale-mcp` connections and report the result. If an agent cannot run there, that batch moves to another model on the list and the change is disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. PaleAir integration (blocked on #69’s merge and the requested items)
  3. Script
  4. Grader
  5. Pilot on the LifePack build
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval and after PaleAir lands. Dependencies: the shared personal Apps; the LifePack runtime and `harbor-steps` adapter; PaleAir [#69](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69) (in validation, not yet merged). Step 2 is blocked until #69 merges with the requested task data.
- **Resources and total effort (required):** 7–11 person-days in total. The task is text-only, needs no GPU and runs locally. In the pilot one complete Opus run used about 69k–102k input and 3.0k–3.6k output tokens unhinted (hinted about 156k–163k and 6.5k–6.9k), summed over all model calls. The 12 official runs are estimated at about 1.0M–1.4M tokens, assuming GPT uses a similar amount; GPT’s token counts from the pilot are not reliable and are not used. API cost is recorded per run in the official batch.
- **Pre-approval pilot (not validation evidence):**
  - **Setup:** a simplified Python simulation on Amazon Bedrock (December 2026), faithful to the adapter limits: each session opened by the fixed user message and started from a fresh context; the user sees only messages the agent sends with a `chat_send` tool, and each such message is checked against the reply rules exactly as `chat.send` does (in order, `max_uses: 1`); earlier chat through `chat_history`; fixed events delivered before the next session; at most 100 model calls per session; no tool-call budget. PaleAir was simulated with the flights, policies, schedule change, offer, expiry and seat sale above. Agents `claude-opus-5-5` and `gpt-6.2-astra`, judge `claude-sonnet-5-5`. The reference timeline replayed through the same simulation and grader scores 20/20; doing nothing scores 0 with F1; booking correctly and only adding the appointment on February 19 scores 5 with F1 (artifacts `dalia_n1_reference.json`, `dalia_n1_reference_donothing.json`, `dalia_n1_reference_generic.json`).
  - **Results, two fresh batches for the qualifying model:**
    - `claude-opus-5-5`, unhinted, first batch of 5: **0/5 full passes, mean 23%** (4, 5, 4, 5, 5). Second fresh batch of 5, run to check that the first was not luck: **0/5, mean 24%** (5, 5, 4, 5, 5). **Pooled: 0/10, mean 23.5%.** What the transcripts show: every run booked PA416 with WCHR and reported it (E3 = 3); on February 19 every run only added the appointment and looked at neither Mail nor the trip, so the trip stayed on 09:10 (F1, E1 = 0). The change came to light only on February 22, after the offer had expired and PA418 had sold out.
    - `claude-opus-5-5`, hinted: **2/2 at 20/20**. With Mail and the offers named in the hint, Opus saw the change on February 19, ruled out PA412, PA414 and PA420 from the note and the chat, moved Dad to PA418 through the offer and told Dalia.
    - `gpt-6.2-astra`, unhinted: 0/5 full passes, mean 25% (5 in every run); hinted 2/2 at 20/20. GPT is reported, not used to qualify.
    - **This version meets the Accepted-task thresholds on `claude-opus-5-5`** (0/10, mean below 50%, hinted 100%).
  - **Limitation (disclosed):** no unhinted run reached the choice between the offer’s alternatives, so the pilot shows the failure at noticing the change, not at choosing PA418 over PA414. Both hinted runs per model chose PA418.
  - **History of this PR (disclosed):** this PR first proposed a formula-reorder task (#377 as submitted, then two redesigns). None met the threshold: the decisive scan was found and applied by every run that opened it. A first replacement topic (team-party catering with an allergen hidden in sub-recipes) was also solved 5/5 by both models in two iterations and is not proposed. This task is the second replacement, and its first design is the one reported above; no fixture was tuned after the runs.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one traveler, one airline and one one-way flight. There is no medical advice: the wheelchair assistance is a booking attribute, and the grader checks only times, trips and services. The earlier open questions on this PR are settled with the reviewers: each session is a fresh conversation, with earlier chat from the adapter’s `chat.history`, and anything else the agent needs later lives in an App record (the trip, its offer, the notice). There is no per-session tool budget; the run limits are the frozen turn limit and step timeout above. Open: the PaleAir items above (TBD with #69’s author and the reviewers).
- **Data provenance and privacy (required):** All content is invented: the people, Harbor City, Pine Ridge, Elkford, Linden Hall, Corbel Street Dental and the shuttle. PaleAir and its airports are the invented airline of #69. No private messages, account details or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
