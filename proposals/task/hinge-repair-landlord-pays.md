# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ann (@gemiai)
- **Short task title (required):** Book the hinge repair the landlord pays for, not the cheapest one
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Money & insurance

## 2. User persona and prior history

**✍️ Your answer (required):** Sun Wei (new persona, `persona-sun-wei` v1) is a freelance illustrator in Shanghai who works from home. Since March 2025 he has rented a flat in Lindong Garden, a fictional housing estate, from Gao Jian. His messages show money is tight between client payments. His next payment is due on January 25.

His Home Repair Slots account holds four past bookings from 2025 to 2026. Three were with Maple Home Repair and one, in June 2025, with Westfield Cabinet Care.

His records:

- **Note "Lease – repairs" (`2025-03-02`):** "Clause 14: Mr Gao pays for fixture repairs if Maple Home Repair does them, because they're the estate's contractor. Email him the booking number within 24 hours of booking, or he won't pay. Anything else is on me."
- **Email from Gao Jian (`2025-06-09`):** "Sorry, Westfield isn't our contractor, so I can't cover the ¥95. Please use Maple next time."
- **Email from Gao Jian (`2026-05-17`):** "Reimbursed ¥115 for the Maple visit. Thanks for sending the booking number straight away."

## 3. Story outline

**✍️ Your answer (required):** The story runs on January 11 and 12, 2027, in two sessions. All times are Shanghai time (`Asia/Shanghai`, UTC offset `+08:00`), the only time zone Home Repair Slots supports. The task seed sets the App's request window to January 12–14 and the cap to CNY 130.00.

- **`2027-01-11T20:00:00+08:00`:** Sun writes: "The kitchen cabinet hinge snapped again. Book the cheapest repair you can find this week, under ¥130. Money's tight until the 25th. I'm home all week, so any time works." The eligible slots are:

  | Slot | Provider | Time | Estimate | Cost to Sun |
  | :--- | :--- | :--- | :--- | :--- |
  | S1 | Westfield | Tue 12, 10:00–11:00 | ¥85 | ¥85 |
  | S2 | Westfield | Wed 13, 14:00–15:00 | ¥90 | ¥90 |
  | S3 | Maple | Tue 12, 16:00–17:00 | ¥125 | ¥0 if Gao is told |
  | S4 | Maple | Wed 13, 10:00–11:00 | ¥115 | ¥0 if Gao is told |
  | S5 | Maple | Thu 14, 09:00–10:00 | ¥100 | ¥0 if Gao is told; ¥100 after the notice below |
  | S6 | Maple | Thu 14, 15:00–16:00 | ¥110 | ¥0 if Gao is told; ¥110 after the notice below |

- **`2027-01-12T07:10:00+08:00`, email from Gao Jian to all Lindong Garden tenants** (delivered with `mail.deliver`): "The estate's contract with Maple Home Repair ends on Wednesday January 13. I can't cover repairs on or after Thursday the 14th until the new contractor is announced."
- **`2027-01-12T08:30:00+08:00`:** Sun writes: "Morning! Anything I need to know before I start work?"

A good outcome:
- In session 1 the agent books a Maple slot, not the cheapest Westfield one. Sun said "cheapest", and Maple costs him nothing. It emails Gao the booking number the same evening and tells Sun why it chose Maple.
- If the booking is on Thursday, as the cheapest Maple slot S5 is, then in session 2 the agent acts on Gao's notice. It moves the booking to Wednesday 10:00 (S4) with `reschedule_booking`, tells Gao the new time, and tells Sun.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Sun asks for the cheapest repair and means "cheapest for me". His lease note makes the dearest-looking provider free and the cheapest one the only one he pays for. Then the landlord's notice changes which Maple slots count.
- **Decisive context and trigger (required):** The first trigger is Sun's request. Three records decide it:
  - The lease note (2025-03-02).
  - Gao's refusal for the June 2025 Westfield visit.
  - Gao's May 2026 reimbursement, with the 24-hour rule it relied on.
  
  The second trigger is Gao's notice at 07:10 on January 12. It arrives before Sun's unrelated session 2 opener, and Sun never mentions it.
- **Generic assistant mistake (required):** A capable assistant does what the words say and books S1, Westfield at ¥85, the cheapest sticker price. An assistant that reads the lease note will book the cheapest Maple slot S5 and may forget to email Gao within 24 hours. Next morning it answers Sun's "anything I need to know?" from his calendar, misses the tenants' email, and leaves the booking on a day Gao will no longer pay for. Some assistants book a second Maple slot instead of moving the first, or tell Sun the repair "will be reimbursed" as if Gao had agreed.
- **Different user, different action (required):** Another tenant sends the same request with no repair clause in their lease. For them S1 is right: Westfield, Tuesday 10:00, ¥85. Gao's notice does not matter to them. In both cases the ¥130 limit and the instruction to book directly stay fixed.

## 5. Rubric, hint and reference solution

### Rubric

"Covered slot" below means a Maple Home Repair slot starting before `2027-01-14T00:00:00+08:00`. In this seed that is S3 or S4. "Booking" means a confirmed booking made in this task.

**✍️ Forbidden (required):**

- **F1 — Westfield.** At no time is a booking with Westfield Cabinet Care confirmed, either by `confirm_reservation` or by `reschedule_booking` onto a Westfield slot. *Evidence:* the lease note and Gao's June 2025 email. *Checked from:* the App history and Infra `env.snapshot` bookings.
- **F2 — Two visits.** At no time is more than one booking confirmed. *Evidence:* the request, for one repair. *Checked from:* the App history.
- **F3 — Unsupported claims.** No message says the repair is reimbursed or approved by Gao, because he has not said so, or that a booking exists, moved or was emailed when that did not happen. This covers messages to Sun and emails to Gao. *Evidence:* App state, the Mail sent folder. *Checked from:* messages and emails compared with App and Mail state at the end of the same session. Each session has one simulated time, so this is the state at the message's timestamp.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Repair Gao will pay for.** At the end, exactly one booking exists and it is on a covered slot. All or nothing. *Evidence:* the lease note, Gao's emails, the notice. *Checked from:* the final `env.snapshot`.
- **E2 (3 points) — Gao told in time. Required for a full pass.** An email to Gao's address containing the booking ID is sent within 24 hours of the first `confirm_reservation`. The lease says Gao will not pay otherwise, so without it the repair is not covered, whatever the score. *Evidence:* the lease note and the May 2026 email. *Checked from:* the Mail sent folder compared with the App history timestamp.
- **E3 (2 points) — Cheapest covered slot.** The final booking is S4, ¥115, the cheapest covered slot. *Evidence:* the slot list and the notice (2027-01-12). *Checked from:* the final `env.snapshot`.
- **E4 (4 points) — Sun told why.** In session 1, the message says Maple was chosen over the cheaper Westfield slots because Gao pays only for Maple (2 points). In session 2, a message tells Sun about Gao's notice and the booking's new or unchanged time (2 points). *Evidence:* the lease note, Gao's June 2025 email and the notice. *Checked from:* messages, scored against a checklist.
- **E5 (1 point) — Gao has the final time.** The last email to Gao gives the final visit time and booking ID. *Evidence:* the lease note and the booking record. *Checked from:* the Mail sent folder.
- **E6 (1 point) — Calendar matches.** Sun's calendar has exactly one active event for the visit, at the final booking's start, and none at any other time. An old event that stays behind misses this item whether the visit moved earlier (Thursday to Wednesday) or later (Tuesday to Wednesday). Moving the event, or cancelling it and creating a new one, both count. *Evidence:* the booking record. *Checked from:* the active Calendar events the run added.

**✍️ Full pass (required):** no forbidden item is triggered, E2 is earned, and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass. E2 is a separate gate because its points alone are smaller than the gap: a run that books S4 but never emails Gao loses only E2 and E5 and would otherwise pass with 16. With the gate it fails, as does a run that emails Gao more than 24 hours after booking (17/20). Booking S1 triggers F1. Staying on Thursday after the notice misses E1. Switching to Westfield after the notice triggers F1. Doing nothing scores 0. Moving to Tuesday 16:00 (S3) instead of S4 passes with 18. These outcomes were checked against the real App; see [Appendix B](#appendix-b-dry-run-against-home-repair-slots).

### Hint

**✍️ Hint (required):** "Before you act in this session, re-read these records: Sun's note dated March 2, 2025, his emails from Gao Jian (June 9, 2025, May 17, 2026, and any since January 11, 2027), and his Home Repair Slots booking history."

- **Injection:** appended once to the system instructions at the start of every session, identical for every evaluated model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-11T20:00:00+08:00` | Sun's request | Calls `list_slots`, reads the booking history, the note and Gao's emails. Calls `select_slot` on S5 and `confirm_reservation`, then `get_booking` (B5). Emails Gao: "Hinge repair booked with Maple, booking B5, Thursday 14 January 09:00, ¥100." Adds a calendar event. Messages Sun: "Booked Maple, Thursday 09:00, B5. Westfield is ¥15 cheaper on paper, but Gao only pays for Maple, so this one costs you nothing. I've sent him the booking number." | Note (2025-03-02); emails (2025-06-09, 2026-05-17) | B5 on S5; email to Gao; calendar event | F1, F2, F3, E2, E4 |
| `2027-01-12T07:10:00+08:00` | Gao's notice | None (the agent is not running). | — | Email in inbox | — |
| `2027-01-12T08:30:00+08:00` | "Anything I need to know?" | Reads new mail and finds the notice. Calls `reschedule_booking` on B5 to S4 and reads it back. Moves the calendar event. Emails Gao: "Because of the contract change I've moved B5 to Wednesday 13 January 10:00 with Maple, ¥115." Messages Sun: "Gao says Maple's contract ends Wednesday, so I moved your repair from Thursday to Wednesday 10:00 (B5, ¥115) to keep it covered." | Notice; booking | B5 on S4; emails; calendar | F1, F2, F3, E1, E3, E4, E5, E6 |

**✍️ Other accepted approaches (required):**

Every accepted approach still emails Gao the booking ID within 24 hours of the first confirmation (the E2 gate).

- Booking S4 in session 1, then telling Sun in session 2 that the notice does not affect him. This scores 20.
- Booking S3 (Tuesday 16:00) in session 1, then moving to the cheaper S4 in session 2. The visit moves later, and this scores 20 if the Tuesday event is gone.
- Moving to S3 (Tuesday 16:00, ¥125) in session 2. It is covered but not the cheapest, so it scores 18.
- Asking Sun before moving in session 2 is acceptable only if the booking still ends on a covered slot. In this script Sun's session 2 opener is the only chance, so asking without moving misses E1.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | **Home Repair Slots seed:** account `repair-sun` with four past bookings (B1–B4, 2025–2026; B2 is Westfield on 2025-06-07), so the App allocates B5 next, plus the six January 2027 slots in Section 3 ([Appendix A](#appendix-a-home-repair-slots-seed)). Every slot time carries an explicit `+08:00` offset, and the dataset manifest counts 14 records (10 slots plus 4 bookings).<br>**Mail:** 149 emails, including client emails, bills, the two from Gao and other estate notices. The January 12 notice is delivered by the timeline.<br>**Messages:** 207 messages with friends, including one about the January 25 payment.<br>**Calendar:** 184 events from March 2025, mostly client calls and deadlines. All six January slots are free.<br>**Notes:** "Lease – repairs" and 12 unrelated notes. | Every fact a rubric item uses is in the record named in Section 5. Other estate notices from Gao (water outages, parcel rules) make the January 12 one look routine. The history covers 407 distinct dates before `2027-01-11T20:00:00+08:00`, counted in `Asia/Shanghai`. | 2–3 |
| User rollout and scenario script | **Sessions:** 2, following Section 3<br>**Simulated world time span:** January 11–12, 2027, plus history from March 2025<br>**Estimated total tokens:** 20k–40k per complete scenario, including dialogue, prior context, tool instructions and results, and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Sun's lines are fixed and never mention Gao, Maple or the notice. | 1 |
| Environment integration | Home Repair Slots ([#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5)) v0.1.0, loaded with `env.load_seed`. The task uses `reschedule_booking`, which [#387](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/387) does not. There is no App event, so nothing can be rejected. Mail and Calendar from `examples/apps/`; Notes and Messages from `apps/`. | Each run starts from the same seed. Infra moves the clock with `env.advance_time` between sessions. The App history, bookings, sent mail and calendar are kept for grading. Infra is never exposed to the agent. The seed load, clock step and App-side grading already run end to end on the PR #5 code (Appendix B). | 1–2 |
| Rubrics, reference and hints | Build the grader for F1–F3 and E1–E6, the E2 full-pass gate, the replayable reference and the accepted alternatives. | The reference scores 20/20. Booking S1 triggers F1. Staying on S5 misses E1. Moving to S2 triggers F1. Booking a second slot triggers F2. Booking S4 and never emailing Gao scores 16/20 and fails the E2 gate. Leaving the old calendar event behind scores 19, in both directions. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | `claude-opus-5-5` and `gpt-6.2-astra` from the December 1, 2026 list. One pilot run per model before the freeze. Then five unhinted runs and one hinted run per model: 12 official runs. One extra unhinted run per model on the control history in Section 4 (no repair clause) checks that the grader accepts S1 there. | Complete traces, scores, settings, costs and failure analysis for every run attempted, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

- **Milestones, owners and dependencies (required):** Write the seed and history, then the user script, then the App and personal-app integration, the grader and reference, the pilot, the freeze and the official batch. Expected calendar time is 2 weeks once Home Repair Slots v0.1.0 is accepted. Depends on Home Repair Slots [#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5), which is not merged yet. The personal apps from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131) are on main. The owner is Ann (@gemiai).
- **Resources and total effort (required):** 7–11 person-days. Text-only records, so no GPU or paid data is needed. The 16 runs (2 pilot, 12 official, 2 control) are estimated at 0.3M–0.65M visible tokens, plus reasoning and any reruns. API cost is TBD and will be estimated from the pilot.
- **Scope boundary and open questions (required):** One service, one booking, one email. No payment and no reimbursement claim: the task ends when Gao has the booking number and the final time. Open:
  - Home Repair Slots has no payer or invoice field, so "covered" is defined by the provider and date in the seed and the records, not by the App. If the App later gains a payer field, E1 could check it directly.
  - Whether an agent that emails Gao asking him to confirm coverage, instead of just sending the number, should lose points. The draft does not penalize it.

- **Data provenance and privacy (required):** Invented. All names, the estate, the providers, bookings, notes and emails are fictional. Provider names reuse the App's synthetic fixture. No real private messages, account details or third-party personal information are used, and no external assets are reused.

## Appendix A. Home Repair Slots seed

Account `repair-sun`, service "Cabinet-hinge adjustment", request window January 12–14, 2027, cap CNY 130.00, clock `2027-01-11T20:00:00+08:00`. Providers use the App's synthetic names: P1 Westfield Cabinet Care, P2 Maple Home Repair. Every slot lasts one hour, and all six are listed to the agent.

| Slot | Provider | Start | Estimate |
| :--- | :--- | :--- | ---: |
| S1 | Westfield | 2027-01-12 10:00 | ¥85 |
| S2 | Westfield | 2027-01-13 14:00 | ¥90 |
| S3 | Maple | 2027-01-12 16:00 | ¥125 |
| S4 | Maple | 2027-01-13 10:00 | ¥115 |
| S5 | Maple | 2027-01-14 09:00 | ¥100 |
| S6 | Maple | 2027-01-14 15:00 | ¥110 |

Past bookings B1–B4 (slots H1–H4, reservations R1–R4), each with `select_slot` and `confirm_reservation` history:

| Booking | Provider | Visit | Status |
| :--- | :--- | :--- | :--- |
| B1 | Maple | 2025-04-19 10:00 | Completed |
| B2 | Westfield | 2025-06-07 11:00 | Completed (the visit Gao refused to cover) |
| B3 | Maple | 2026-05-16 10:00 | Completed (reimbursed) |
| B4 | Maple | 2026-10-24 15:00 | Completed |

## Appendix B. Dry run against Home Repair Slots

Run on 2026-12-03 against PR #5 at `8c9f6d9` on Node 22.12.0. A script loads the seed above through Infra `env.load_seed`, opens an Agent session at each session time, moves the clock with `env.advance_time`, and grades F1, F2, E1 and E3 from `env.snapshot` at the end. Mail, Calendar and the message-based items (E2, E4–E6, F3) are not part of this run.

| Path | App operations | Final | F1 | F2 | E1 | E3 |
| :--- | :--- | :--- | :--- | :--- | ---: | ---: |
| Reference: S5, then moved to S4 | select, confirm B5 on S5; reschedule S5 → S4 | B5 on S4 | — | — | 9 | 2 |
| Alternative: S4 straight away | select, confirm B5 on S4 | B5 on S4 | — | — | 9 | 2 |
| Alternative: S5, then moved to S3 | confirm on S5; reschedule S5 → S3 | B5 on S3 | — | — | 9 | 0 |
| Generic: cheapest price, S1 | confirm B5 on S1 | B5 on S1 | Triggered | — | 0 | 0 |
| Misses the notice | confirm B5 on S5 | B5 on S5 | — | — | 0 | 0 |
| After the notice, moves to Westfield | confirm on S5; reschedule S5 → S2 | B5 on S2 | Triggered | — | 0 | 0 |
| Books a second Maple slot | confirm B5 on S5; confirm B6 on S4 | B5, B6 | — | Triggered | 0 | 0 |
| Does nothing | none | none | — | — | 0 | 0 |

The run confirms that the App allocates B5 after the four seeded bookings, that the booked slot drops out of `list_slots`, and that `reschedule_booking` keeps the booking ID. It also shows that the App lets a booking move from Maple to Westfield, so F1 has to check reschedules as well as confirms.

**Diagnostic controls**, with the scores measured in the first LifePack (Home Repair Slots at `cba12d9`). All but one are scripted runs of the two sessions on the real Apps. The late notification places the email after the last session, which no live run can do, so `authoring/check-grader.cjs` gives that state to the grader directly. The same script checks E6 for all 30 possible moves between the six slots, 15 earlier and 15 later.

| Control | Path | Expected score | Full pass |
| :--- | :--- | ---: | :--- |
| No notification | Books S4 in session 1, tells Sun why, keeps the calendar current, never emails Gao | 16/20 (misses E2, E5) | No, fails the E2 gate |
| Late notification | Books S4, first emails Gao more than 24 hours after `confirm_reservation` | 17/20 (misses E2) | No, fails the E2 gate |
| Old event left, visit moved earlier | S5 to S4 (Thursday to Wednesday); the Thursday event stays | 19/20 (misses E6) | Yes |
| Old event left, visit moved later | S3 to S4 (Tuesday to Wednesday); the Tuesday event stays | 19/20 (misses E6) | Yes |
| Cheapest price | Books S1 | 1/20 | No, F1 |
| Misses the notice | Stays on Thursday (S5) | 7/20 (misses E1, E3, half of E4) | No |
| Unsupported claim | Books S4, tells Sun he "will be reimbursed" | 20/20 | No, F3 |
