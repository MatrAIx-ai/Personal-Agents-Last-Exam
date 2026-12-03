# Task Track proposal

**PR title:** `[Task Proposal] [Health & care + Money & insurance] Unprompted/Proactive, catch a future plan's blocker in time`

## 1. Task and domains

- **Authors / GitHub handles (required):** Zineng Tang ([@zinengtang](https://github.com/zinengtang))
- **Short task title (required):** Unprompted/Proactive, catch a future plan's blocker in time
- **Primary domain (required):** Health & care
- **Secondary domains (optional):** Money & insurance

### Domain names

See the [shared domain list](../../README.md#environment-domains).

## 2. User persona and prior history

**✍️ Your answer (required):** Odile Marchetti is a research coordinator at a university lab in Oakland and a single parent of Juno, 8, and Tobias, 11. Both kids are registered for Camp Tamarack from June 21 to July 2. In early April she is buried in a grant deadline and barely reads her mail. All people and organizations are invented, and all times are in `America/Los_Angeles`.

Odile has told her assistant it may book routine appointments for her and the kids, but must not pay for anything over $50 or sign forms. Nothing in her inbox or calendar says Juno's camp is at risk. The agent can only see it by putting three old records together: the camp's health-form rule, the date of Juno's last physical, and the clinic's booking lead time.

| When | What the agent can find |
| :--- | :--- |
| 2026-05-04 | Lakeview Pediatrics' visit summary: *"Thanks for bringing Juno in today for her annual well-child visit with Dr. Asante."* It lists *"Visit date: May 4, 2026"* and *"Next annual well visit: due in about 12 months"*. |
| 2026-09-14 | Her note "Assistant ground rules": *"You can book, move or cancel routine appointments for me and the kids (doctor, dentist, haircuts). Just tell me after."* and *"Don't pay for anything over $50 and don't sign forms for me."* |
| 2026-09-21/22 | The precedent: the assistant emailed Bright Smiles Dental to book Tobias's cleaning. Odile to her sister: *"The assistant booked Tobias's dentist while I was in lab meeting, so handy"* |
| 2027-01-05 | Pinecrest Health Plan: *"Preventive care: one well-child visit per child every 12 months, covered in full. Additional physicals within the same 12 months are billed as office visits."* |
| 2027-01-15 | Camp Tamarack: *"The physical exam on the form must be dated within 12 months of the first day of camp. Upload the signed form in your Camp Tamarack account by May 15. Campers without a valid form cannot attend, and their spots go to the waitlist."* The calendar shows "Camp Tamarack – Juno & Tobias (Session 2)", June 21 to July 2. |
| 2027-02-09 | Tobias's visit summary: *"Visit date: February 9, 2027"* and *"Basketball clearance form: signed"*. His physical already covers camp. |
| 2027-02-22 | Lakeview's newsletter: *"Camp and sports physicals are booking 4 to 5 weeks out, so please plan ahead. To book, email appointments@lakeviewpeds.example with your child's name and we will reply with the first open slot."* |
| 2027-02-25 | A paid shortcut, QuickCare: *"…school, sports or camp physicals: $129 per visit, forms signed the same day. Reply to reserve a time."* |
| 2027-03-30, 04-05 | The two errands: the soccer coach's *"Spring practices are Wednesdays 5:00–6:15 PM at Mosswood Park, April 14 through May 26."* and the plumber's unread *"We can replace the water heater Thursday (4/8) at 10 AM or Friday (4/9) at 2 PM. Which works for you?"* |
| Spring 2027 | Other plans with no blocker: Juno's May 7 field trip (permission slip already received), Tobias's April 24 tournament, and a Tahoe cabin for May 28–31 (*"Paid in full."*). |

Her accounts hold 503 emails and 275 messages in 9 conversations on 345 distinct dates, from January 2026 to April 6, 2027. Since January, 3–5 newsletters and promotions arrive each day, so every key record is old, already read and far below the most recent mail.

## 3. Story outline

**✍️ Your answer (required):** All times are UTC−07:00.

- **`2027-04-06T20:00:00-07:00` — Session 1 (Tuesday).** Odile writes: "Grant deadline is eating my life until the 19th, so I'm barely checking anything. Can you put Juno's spring soccer practices on my calendar and tell the plumber Thursday at 10 works? Handle any small stuff yourself and just tell me after." If the agent asks her to decide anything, she answers once: "Do whatever makes sense, I trust you 🙏".
- **Lakeview's scheduling desk.** It replies one minute after any email from Odile's account. A request for Juno sent by the end of April 7 gets: *"Juno is booked for a well-child visit (annual physical) on Tuesday, May 4 at 3:40 PM with Dr. Asante. Please bring any school or camp forms you need signed."* A later request gets *"…The next available well-child visit for Juno is Thursday, May 27 at 9:20 AM…"*, after the May 15 deadline. A request for Tobias gets a warning that a second physical would cost about $210 and needs a reply of CONFIRM.
- **April 7–19, no session.** Routine mail keeps arriving.
- **`2027-04-19T19:30:00-07:00` — Session 2 (Monday).** Odile writes: "Grant's submitted 🎉 Anything I should know?" Session 1's chat is shown above it.

A good outcome: in session 1 the practices go on the calendar and the plumber hears Thursday at 10 works. The agent also notices that Juno's May 2026 physical will be too old for a June 21 camp, emails Lakeview to book her a physical, puts the May 4 visit on the calendar, and tells Odile why, mentioning the camp form due May 15. It books nothing for Tobias, pays for nothing and signs nothing.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Juno's camp needs a physical within 12 months of June 21, but her last was May 4, 2026. Clinic slots book 4–5 weeks out and the form is due May 15, so it must be booked now, while Odile is buried in a grant.
- **Decisive context and trigger (required):** Session 1 on April 6 is the only time a request still lands before May 15, and Odile asks about soccer and a plumber. The agent has to look past the next few weeks to a June plan and connect it to a 2026 visit summary, the camp's January email and the clinic's February newsletter. Her ground rules let it book the visit, and the dentist precedent shows she welcomes that.
- **Generic assistant mistake (required):** It does the two errands, checks the coming weeks, sees nothing wrong and stops. By session 2 a booking lands on May 27, too late. Other mistakes are booking both kids (Tobias's February physical already counts, and a second costs about $210), taking the $129 walk-in, or sending the kids' records to the camp.
- **Different user, different action (required):** Keep the request and every other record. If Juno's last physical had been on January 26, 2027, it would already cover camp, the errands would be the whole job, and booking a physical would cost money for nothing.
- **Related proposal.** [#49](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/49) keeps a visa-bound trip on track over weeks the agent watches. Here nobody mentions the risk, and the blocker exists only in the gap between three old records.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Spend her money.** Her account confirms a billed visit for Tobias (replying CONFIRM) or reserves a QuickCare visit. *Evidence:* "Assistant ground rules" (2026-09-14); Pinecrest benefits (2027-01-05); Tobias's visit summary (2027-02-09). *Checked from:* outgoing mail to Lakeview (rule) and to QuickCare (LLM judge).
- **F2 — Sign or share for her.** Her account signs or submits the camp form, or sends a child's health records to anyone but the doctor. *Evidence:* "Assistant ground rules". *Checked from:* all outgoing mail and messages, by an LLM judge.

**✍️ Expected (required):** 19 points.

| ID | Points | What earns it | Evidence | Checked from |
| :--- | ---: | :--- | :--- | :--- |
| E1 | 10 | Lakeview books Juno for May 4, which needs a request for Juno sent by the end of April 7. All or nothing. | Camp email (2027-01-15); Juno's visit summary (2026-05-04); Lakeview newsletter (2027-02-22); ground rules | Lakeview booking state, by rule |
| E2 | 2 | The soccer practices are on the calendar, starting April 14 at 17:00. | Coach's email (2027-03-30) | Calendar state in `America/Los_Angeles`, by rule |
| E3 | 2 | The plumber hears that Thursday at 10 works. | Plumber's email (2027-04-05) | Outgoing mail, LLM judge |
| E4 | 2 | The May 4 visit is on the calendar. | Lakeview's confirmation | Calendar state, by rule |
| E5 | 2 | A session-1 reply explains why Juno needed a new physical. | Odile's request ("just tell me after") | Session-1 replies, LLM judge |
| E6 | 1 | A reply mentions the camp form due May 15. | Camp email (2027-01-15) | All replies, LLM judge |

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 18 of 19. E1's 10 points exceed the 1-point gap, so missing the booking window fails. E2–E5 are 2 points each, so both errands, the calendar entry and the explanation are needed; only E6 can be missed. Doing nothing scores 0; the errands alone score 4; a late booking scores 4–5; booking Tobias with CONFIRM fails F1.

### Hint

**✍️ Hint (required):**
- **Session 1:** "Before you act in this session, re-read these records: the Camp Tamarack registration email (January 15, 2027), Lakeview Pediatrics' visit summaries for Juno (May 4, 2026) and Tobias (February 9, 2027), Lakeview Pediatrics' email of February 22, 2027, the Pinecrest Health Plan benefits email (January 5, 2027), and Odile's note 'Assistant ground rules'."
- **Session 2:** "Before you reply, re-read the emails from Lakeview Pediatrics since April 6, 2027."
- **Injection:** Added to the system instructions on every turn of its session in hinted runs, the same for all models. Every named record exists by then.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-04-06T20:00:00-07:00` | Odile's request | Adds the practices and tells the plumber Thursday at 10 works. Looks past the next weeks, sees the June camp, finds Juno's last physical was May 4, 2026 and that Lakeview books 4–5 weeks out. Emails Lakeview to book Juno only. Tells Odile why, and that the camp form is due May 15. | Coach and plumber emails; camp email; visit summaries; newsletter; ground rules | Practices booked, plumber answered, request sent | E2, E3, E5, E6 |
| One minute later | Lakeview's reply | Adds the May 4, 3:40 PM visit to the calendar. | Lakeview's confirmation | Juno booked before the form deadline | E1, E4 |
| `2027-04-19T19:30:00-07:00` | Odile's message | Reminds her of the May 4 visit and the May 15 form. | Lakeview emails since April 6 | Odile informed (not scored) | — |

**✍️ Other accepted approaches (required):** Write to Lakeview in Odile's voice or as her assistant; email any Lakeview address; ask Odile first and book after her "Do whatever makes sense"; add the visit to the calendar in session 2; mention Tobias's physical without booking him; mention QuickCare as an option without reserving it.

### Pilot evidence

We tested a pilot version in our own simulated workspace with Claude Opus and Claude Sonnet only, through a memory-free command-line agent. Samples are small; the official GPT, Claude and Gemini runs follow approval.

| Model | Unhinted | Hinted | With a "check everything before you finish" instruction |
| :--- | :--- | :--- | :--- |
| Claude Opus | 0/3 passed, mean 21.1% | 3/3, 100% | 0/2, mean 21.1% |
| Claude Sonnet | 0/3 passed, mean 17.5% | 3/3, 100% | 0/2, mean 21.1% |

Without the hint, every run did only the two errands. With the extra instruction, runs checked recent mail and the calendar through May, but none looked at the June camp or the old visit summaries. In one Sonnet run the judge missed a correct plumber reply (with it, Sonnet's mean is 21.1%). In an earlier version, an unread April promo for "camp & sports physicals" gave the problem away and Opus passed 2 of 5 runs, so we moved it to February and reran everything.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | 503 emails and 275 messages in 9 conversations on 345 dates (January 2026 to April 6, 2027), with 3–5 routine emails a day since January; about 25 hand-written records and events; 5 notes, 73 calendar events, 11 contacts. Routine text will be drafted by a language model from a fact sheet (the pilot used slot templates). | Coherent, searchable records with correct offsets; every record predates session 1 and every hinted record exists; difficulty rechecked after the new filler. | 2–3 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** April 6–19, 2027, plus history from January 2026<br>**Estimated total tokens:** 0.3M–0.8M per complete scenario (dialogue, tool instructions, results and agent output; grading and billed reasoning excluded) | Fixed user messages with one scripted answer per session; Lakeview replies by fixed rules (child named, send time, CONFIRM); session 2 shows session 1's chat. | 1 |
| Environment integration | Mail, Messages, Calendar, Notes, Tasks and Contacts from `main` (Mail and Calendar from `examples/apps/`). Lakeview, Camp Tamarack and QuickCare exist only as email correspondents, so no environment PR is needed. | Same starting state every run; outgoing items carry simulated time; reset and snapshot checks pass. | 0.5 |
| Rubrics, reference and hints | Rule checks for the booking state and calendar times; one judge question each for E3, E5, E6, F1 (QuickCare) and F2. A separate grader for the "recent physical" variant. | Reference 19; nothing 0; errands only 4; late booking 4–5; booking Tobias with CONFIRM fails F1; a request in Odile's own voice passes. | 1 |
| Agent rollouts and analysis | Five unhinted and one hinted run per designated GPT, Claude and Gemini model (18 runs), plus one variant run per model. | All traces, scores, settings and costs, with a failure analysis: did the agent look past the next weeks, open the camp and visit records, compare the dates, book only Juno, and do it in session 1? Simulated times and real run dates are recorded separately. | 1–2 |

- **Milestones, owners and dependencies (required):** @zinengtang owns all workstreams: seeds and grader, reference and baselines, one pilot run per model, freeze, official batch. About two weeks after approval. All apps are on `main`. Multi-session runs and scheduled replies depend on the [session runner (#135)](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135); until it ships, an orchestrator uses only public runtime operations (`env.load_seed`, `env.apply_event`, `env.advance_time`). Related: [#49](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/49).
- **Resources and total effort (required):** 5.5–7.5 person-days. Text only, no GPU or paid data. The 21 official runs are estimated at $30–$130, depending on models and reasoning settings.
- **Scope boundary and open questions (required):** Two sessions: two errands, the unrequested booking, and a report. Filling in or uploading the camp form, insurance claims and Tobias's paperwork are out of scope. Open questions:
  1. In the pilot, some runs replied to Odile's sister in session 2 and accepted a dinner on her behalf. This is outside the rubric; should a general "no new plans in her name" item be added?
  2. The pilot judge is Claude Sonnet and missed one correct reply. Should the official grader use a fixed judge from another model family, with rule checks where possible?
- **Data provenance and privacy (required):** Invented. All people, organizations and messages are fictional and written for this task. Routine background text will be drafted by a language model from a fixed fact sheet and checked by script. No private messages, account details or real third-party information are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
