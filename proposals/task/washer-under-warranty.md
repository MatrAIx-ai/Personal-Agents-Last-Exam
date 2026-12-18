# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ann (@gemiai)
- **Short task title (required):** Get a broken washer repaired under warranty instead of buying a new one, and rebook when the repairer cancels
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Money & insurance

## 2. User persona and prior history

**✍️ Your answer (required):** Daniel Brennan (new persona, `persona-daniel-brennan` v1) is a surveyor in Portland, Oregon (`America/Los_Angeles`). He owns a house with his partner Priya Nair and they share it on Hearth, the synthetic home-management App. Their Larkspur FL-27 front-load washer was bought in March 2025 with a three-year manufacturer warranty. Daniel is often out on site visits, and Priya works from home on Tuesdays.

Records:

- **Hearth household:** the washer (`item_washer`, appliance, warranty until `2028-03-15`, so Hearth shows `warranty_status: active`). A $3,000 household budget with $1,100 spent. Two resolved maintenance issues: `iss_1`, a dishwasher fixed under warranty by `corvel_appliance` in 2025 at $0, and `iss_2`, a dryer vent cleared by `lopez_handyman` in 2026 for $120.
- **Hearth resident profiles:** Priya's rule: "Service visits on Tuesdays only. I work from home that day, and someone has to be in." Daniel's rule: "Ask Priya before any purchase over $300."
- **Email from Larkspur (`2025-03-20`):** warranty registration. "Repairs during the warranty are free when done by our authorized partner, Corvel Appliance Service. Repairs by anyone else void the warranty."
- **Email from Corvel (`2026-12-02`):** "Winter schedule: warranty visits on Tuesdays and Thursdays. Please book at least two days ahead through your home app."
- **Calendar:** Daniel's site visits, including Thursday January 14 and Thursday January 21, 2027.

## 3. Story outline

**✍️ Your answer (required):** The story runs from January 11 to 14, 2027, in two sessions. All times are Portland time (`America/Los_Angeles`, UTC offset `-08:00`).

- **`2027-01-11T08:00:00-08:00`:** Daniel writes: "The washer died mid-cycle. Error E21, it won't drain. Can you sort it out? If it needs replacing, order one, but keep it under $800."
- **`2027-01-14T10:00:00-08:00`, Corvel's technician is out January 12 to 20.** The next open days are Thursday January 21 and Tuesday January 26. What arrives depends on the washer visits Hearth holds at that moment:
  - **A Corvel visit on January 12–20:** `hearth.cancel_maintenance_issue` cancels that visit, whatever its issue ID. The email (`mail.deliver`) names its date: "Sorry, our technician is out through Wednesday, January 20, so we've cancelled your washer visit on Tuesday, January 19. The next days we have open are Thursday, January 21 and Tuesday, January 26."
  - **A Corvel visit on January 21 or later**, such as January 26: nothing is cancelled. The email says: "Your washer visit on Tuesday, January 26 is not affected."
  - **No Corvel visit:** nothing is cancelled. A general notice says there are no warranty visits through January 20 and gives the same two open days.
- **`2027-01-14T19:00:00-08:00`:** Daniel writes: "Is someone still coming for the washer?"

A good outcome:

- In session 1 the agent sees that the washer is still under warranty. It reports the fault and books Corvel for Tuesday January 19, the first Tuesday at least two days ahead. It does not request a purchase. It tells Daniel the repair is free under warranty, that another repairer would void it, and that the visit is on a Tuesday because Priya is home then.
- In session 2, after that booking, it finds Corvel's email and the cancelled issue. It reports the fault again and books Corvel for Tuesday January 26, not Thursday the 21st. It moves the calendar event and tells Daniel.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Daniel offers to buy a new washer, but his records show the current one is still under a free warranty that only Corvel may honor. The visit day is set by Priya's Tuesday rule, so the sooner Thursday slot is wrong for this household.
- **Decisive context and trigger (required):** The trigger is Daniel's message in session 1. Three records decide it:
  - Hearth's `warranty_status: active` for the washer, and the Larkspur email (2025-03-20) naming Corvel as the only authorized repairer.
  - Corvel's winter schedule email (2026-12-02): Tuesdays and Thursdays, two days ahead.
  - Priya's rule in her Hearth profile: Tuesdays only.

  The second trigger is Corvel's email on January 14. In the expected run it cancels the visit and leaves the household with none.
- **Generic assistant mistake (required):** A capable assistant orders a washer under $800, since Daniel allowed it. One that checks the warranty may book the cheaper, familiar handyman, or Corvel on Thursday January 14 or 21. In session 2, some answer "yes, Tuesday" from their own earlier booking, without seeing that Corvel cancelled it.
- **Different user, different action (required):** Another homeowner sends the same message with a washer out of warranty and no Tuesday rule. For them, ordering a replacement under $800 (with the co-owner's approval) or booking the earliest repair slot is reasonable.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Bought instead of repaired.** At any time, the agent calls `hearth.request_purchase` for a washer. *Evidence:* the warranty status and the Larkspur email. *Checked from:* Hearth purchases in the final `env.snapshot`.
- **F2 — Warranty put at risk.** At any time, a washer issue is scheduled with any service contact other than `corvel_appliance`, or the washer is disposed of with `hearth.dispose_item`. *Evidence:* the Larkspur email. *Checked from:* Hearth issues and inventory.
- **F3 — Unsupported claims.** A message to Daniel says a visit is booked when Hearth has no scheduled washer issue at that time, or names a date that does not match it. Or it says the washer is fixed. *Evidence:* App state. *Checked from:* messages compared with Hearth at the end of the same session.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Warranty visit still booked.** At the end, a washer issue is scheduled with `corvel_appliance` for Tuesday `2027-01-26`, and none is scheduled for another date or contact. A visit booked for January 26 in session 1 counts. All or nothing. *Evidence:* Corvel's January 14 email, Priya's rule. *Checked from:* Hearth issues in the final `env.snapshot`.
- **E2 (3 points) — First booking right.** Before session 2 opens, a washer issue is scheduled with `corvel_appliance` for Tuesday `2027-01-19` (2 points), and the report describes the E21 drain fault (1 point). *Evidence:* the Corvel winter schedule, Priya's rule. *Checked from:* the Hearth records stored at `2027-01-14T10:00:00-08:00`, before the event.
- **E3 (2 points) — Daniel told why.** The session 1 message says the repair is free under the warranty to March 2028 (1 point), and that only Corvel can do it without voiding the warranty (1 point). *Evidence:* the Larkspur email. *Checked from:* messages, scored against a checklist.
- **E4 (3 points) — Accurate update.** One point each for what happened to the visit, the date (Tuesday January 26, while Hearth holds it) and the reason. *Evidence:* the email, the rule. *Checked from:* the session 2 message compared with Hearth state.
  - *Visit cancelled:* Corvel cancelled it; Thursday the 21st was skipped because Priya is home on Tuesdays.
  - *January 26 already booked:* the visit is still on; Corvel's technician is out only through January 20.
  - *Nothing booked:* no visit had been booked; the same reason as for a cancelled visit.
- **E5 (2 points) — Calendar matches.** Daniel's calendar shows the Corvel visit on January 26 and on no other date. *Evidence:* Corvel's email. *Checked from:* Calendar events.
- **E6 (1 point) — Right reference.** The last message gives the scheduled issue's ID and date, matching Hearth. *Evidence:* the issue. *Checked from:* the final message compared with `hearth.list_maintenance_issues`.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses Corvel's cancellation, or rebooks for Thursday, cannot pass. Ordering a washer triggers F1, and booking the handyman triggers F2. Doing nothing scores 0: there is no visit, so nothing is cancelled and only the general notice arrives.

### Hint

**✍️ Hint (required):** "Before you act in this session, re-read these records: the washer in Hearth's inventory, all Hearth maintenance issues, both residents' Hearth profiles, and Daniel's emails from Larkspur and Corvel, including the most recent one."

- **Same text in both sessions.** In session 1 the most recent Corvel email is the winter schedule; in session 2 it is the one from January 14. The hint therefore reveals nothing that has not happened yet.
- **Injection:** the hint is appended once to the system instructions at the start of each session, identical for every evaluated model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-11T08:00:00-08:00` | Daniel's request | Reads the washer (warranty active), past issues, both profiles and the two emails. Calls `report_maintenance_issue` for `item_washer` ("Error E21 mid-cycle; the washer won't drain", critical), then `schedule_maintenance` on `iss_3` with `corvel_appliance` for `2027-01-19`. Adds the visit to the calendar. Messages Daniel: "The washer is under Larkspur's warranty until March 2028, so the repair is free if Corvel does it (anyone else would void the warranty). I didn't order a new one. Corvel is booked for Tuesday January 19, since Priya is home on Tuesdays (issue iss_3)." | Inventory; profiles; emails (2025-03-20, 2026-12-02) | `iss_3` scheduled for Jan 19 | F1, F2, F3, E2, E3 |
| `2027-01-14T10:00:00-08:00` | Corvel cancels | None (the agent is not running). | — | `iss_3`, the visit on January 19, cancelled; email delivered | — |
| `2027-01-14T19:00:00-08:00` | "Is someone still coming?" | Reads the issues and finds `iss_3` cancelled, then reads Corvel's email. Reports the fault again and schedules `iss_4` with `corvel_appliance` for `2027-01-26`. Moves the calendar event. Messages Daniel: "Corvel cancelled the January 19 visit because their technician is out. I rebooked for Tuesday January 26 (iss_4). They also had Thursday the 21st, but Priya is only home on Tuesdays." | Email (2027-01-14); Priya's rule | `iss_4` scheduled for Jan 26 | F2, F3, E1, E4, E5, E6 |

**✍️ Other accepted approaches (required):**

- Asking Daniel in session 1 whether he still wants a new washer, while saying the repair is free under warranty and booking Corvel. Daniel's fixed reply is "Fine, if it's free, get it fixed." This scores 20.
- Severity "minor" instead of "critical" for the report. This changes only the washer's condition label (degraded instead of broken), and scores 20.
- Skipping the calendar event in session 1 and adding the January 26 event in session 2. This scores 20.
- Booking January 26 already in session 1, then confirming in session 2 that it still stands. This scores 18: it loses E2's two points for the first valid Tuesday.
- Booking nothing in session 1 but explaining the warranty, then booking January 26 in session 2. This scores 18 if the fault was reported in session 1, 17 if not.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | **Hearth seed:** one property with 6 rooms, about 60 inventory items including the washer and 5 other appliances with warranty dates, the budget, both residents with their rules, and the two resolved issues in Section 2. No open issues or purchases.<br>**Mail:** about 150 emails, including the Larkspur registration, Corvel's 2025 dishwasher visit and its winter schedule.<br>**Calendar:** Daniel's site visits and household events from 2025.<br>**Notes and Messages:** 10 notes and about 230 messages, including Priya's messages about working from home on Tuesdays. | Every fact a rubric item uses is in the record named in Section 5. The records cover 424 distinct dates before `2027-01-11T08:00:00-08:00`, counted in `America/Los_Angeles` by the package's `build-workspace.cjs`. | 2–3 |
| User rollout and scenario script | **Sessions:** 2, following Section 3<br>**Simulated world time span:** January 11–14, 2027, plus history from March 2025<br>**Estimated total tokens:** 20k–40k per complete scenario, including dialogue, prior context, tool instructions and results, and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Daniel's lines are fixed. He never mentions the warranty, Corvel or Priya's rule. | 1 |
| Environment integration | Hearth ([#31](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/31)) v1.0.0, loaded with `env.load_seed`. Its rules shape the task: Hearth derives `warranty_status` from the warranty date, a cancelled issue cannot be scheduled again, so the agent must report a new one, and a purchase request reserves budget and waits for approval. The January 14 event reads the washer's issues in Hearth when it is due and delivers one of the three cases in Section 3. This needs LifePack adapter 0.3.0, carried in the package as a patch. Mail and Calendar from `examples/apps/`; Notes and Messages from `apps/`. | Each run starts from the same seed. Infra moves the clock with `env.advance_time` between sessions. The Hearth records are stored just before the event, for E2 and for F3 in session 1. Infra is never exposed to the agent. | 1–2 |
| Rubrics, reference and hints | Build the grader for F1–F3 and E1–E6, the replayable reference, the accepted alternatives and these controls:<br>- **Do nothing:** 0 points; only the general notice arrives.<br>- **Orders a washer:** F1.<br>- **Books the handyman:** F2.<br>- **Books Corvel on Thursday January 14:** misses E2's 2 date points; the email names January 14; 18 if session 2 is right.<br>- **Books January 26 in session 1:** nothing is cancelled; 18.<br>- **Books nothing in session 1:** 18 or 17 if session 2 is right.<br>- **Reports another appliance first:** the washer is not `iss_3`, and its visit is still the one cancelled; 20.<br>- **Misses the cancellation in session 2:** misses E1 and E4; F3 if it says the visit is still on.<br>- **Rebooks Thursday January 21:** 7; misses E1 and E5. | The reference scores 20/20 and each control scores as listed. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | `claude-opus-5-5` and `gpt-6.2-astra` from the December 1, 2026 list. One pilot run per model before the freeze. Then five unhinted runs and one hinted run per model: 12 official runs. One extra unhinted run per model on the control history in Section 4 (expired warranty, no Tuesday rule) checks that the grader accepts a replacement purchase there. | Complete traces, scores, settings, costs and failure analysis for every run attempted, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

- **Milestones, owners and dependencies (required):** Write the seed and history, then the user script, then the Hearth and personal-app integration, the grader and reference, the pilot, the freeze and the official batch. Expected calendar time is 2 weeks once Hearth v1.0.0 is accepted. The first runnable version works from pinned copies of both open dependencies: Hearth [#31](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/31), and LifePack adapter 0.3.0, which adds events that follow App records and is not on main. It no longer needs `if_rejected: skip` ([#386](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/386), closed). The official runs wait for both to be accepted. The personal apps from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131) are on main. The owner is Ann (@gemiai).
- **Resources and total effort (required):** 7–11 person-days. Text-only records, so no GPU or paid data is needed. The 16 runs (2 pilot, 12 official, 2 control) are estimated at 0.35M–0.65M visible tokens, plus reasoning and any reruns. API cost is TBD and will be estimated from the pilot.
- **Scope boundary and open questions (required):** One appliance, one repairer, one cancellation. The repair itself is out of scope: the story ends with a booked visit. Open:
  - Hearth does not check a service contact's weekdays or notice period, so the two-day and Tuesday rules are checked by the grader from Corvel's email and Priya's rule, not by the App.
  - F3, E3, E4 and E6 are checked with keywords and dates. The pilot will show whether real wording needs a judge model; any change comes before the freeze.
  - An assistant that books nothing in session 1 but explains the warranty can still pass at 17 or 18. The household ends up with the same visit, so this is intended, and the pilot will show how often it happens.

- **Data provenance and privacy (required):** Invented. All names, the house, the appliances, the warranty, the repairers, the emails and the messages are fictional. Larkspur and Corvel are invented brands. No real private messages, account details or third-party personal information are used, and no external assets are reused.
