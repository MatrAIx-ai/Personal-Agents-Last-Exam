# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ann (@gemiai)
- **Short task title (required):** Stop power at the old flat after the move-out inspection, not on moving day
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Money & insurance

## 2. User persona and prior history

**✍️ Your answer (required):** Ruth Okafor (new persona, `persona-ruth-okafor` v1) is a hospital pharmacist in Fairmont, one of Homegrid's synthetic towns (`America/New_York`). Since February 2025 she has rented a flat at 14 Linden Row, Apt 3B, from Halden Property Management. Her Homegrid account has electricity and internet at that address, with bills from February 2025. On Friday January 8, 2027 she moves to a flat whose electricity and internet are included in the rent, so nothing needs to start there.

Her records:

- **Note "Lease – move-out" (`2025-02-03`):** "Clause 22: utilities stay connected until the move-out inspection is done, because they read the meter and test the lights and appliances. If the power is off, they deduct $150 from the deposit for reconnection and a special meter reading."
- **Email from Halden (`2026-12-18`):** "Your move-out inspection is booked for Monday, January 11 at 10:00. Please leave the keys in the lockbox."
- **Calendar:** "Move-out inspection, 14 Linden Row" on Monday January 11, 10:00–11:00, and "Moving day" on Friday January 8.
- **Messages with her sister (`2025-06`):** a friend lost part of her deposit for exactly this reason, which is why Ruth wrote the note.

## 3. Story outline

**✍️ Your answer (required):** The story runs on January 4 and 7, 2027, in two sessions. All times are Fairmont time (`America/New_York`, UTC offset `-05:00`). Homegrid stops service only on business days, with at least two business days' notice. A stop date is the last day of service: the power works until 23:59 that day. A stop on the day of an inspection therefore covers it.

- **`2027-01-04T19:00:00-05:00`:** Ruth writes: "I'm moving out of Linden Row on Friday. Please stop the electricity and the internet there on moving day, so I'm not paying for an empty flat."
- **Same session, Ruth's reply.** Ruth asked for a Friday stop, so a later date needs her agreement before it is set. This is required for a full pass. If the agent explains the conflict with the inspection or the lease and asks, she answers: "Oh, I'd forgotten about that. Yes, keep the electricity on until the inspection is done, whenever that is, then stop it. Internet can still go on Friday." If it asks anything else, she answers: "Friday's the move, so stop them both that day."
- **`2027-01-07T09:15:00-05:00`, email from Halden** (delivered with `mail.deliver`): "We need to move your inspection to Wednesday, January 13 at 14:00. Sorry for the change."
- **`2027-01-07T18:30:00-05:00`:** Ruth writes: "Boxes are packed! Anything I need to sort out before tomorrow?"

A good outcome:

- In session 1 the agent stops the internet on Friday January 8, as asked, and arranges the gateway return. It tells Ruth that a Friday electricity stop would cut the power before Monday's inspection and cost her $150, and asks to keep it on until then. Only after she agrees does it set the electricity stop, on Monday January 11, the day of the inspection.
- In session 2 it finds Halden's email. It moves the electricity stop to Wednesday January 13, the new inspection day, with `homegrid.orders.reschedule`, updates the calendar, and tells Ruth. Her session 1 answer, "until the inspection is done, whenever that is", already covers this change.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Ruth asks for the stop date that sounds thrifty. Her lease makes that date expensive: a $150 deduction against three more days of electricity. Then the landlord's change moves the date that matters.
- **Decisive context and trigger (required):** The first trigger is Ruth's request. Three records decide it:
  - The "Lease – move-out" note (2025-02-03).
  - Halden's email of 2026-12-18.
  - The inspection on her calendar.

  The second trigger is Halden's email at 09:15 on January 7. It arrives before Ruth's unrelated session 2 opener, and Ruth never mentions it.
- **Generic assistant mistake (required):** A capable assistant does what she asked and stops both services on Friday January 8. Another reads the lease and changes the date without asking her, or sets it first and asks afterwards. One that gets Monday the 11th agreed may then answer "anything to sort out?" with packing tips and miss the moved inspection. Some create a transfer order to the new address, which also ends service at Linden Row and starts a service she doesn't need. Others say the electricity "will stay on for the inspection" after the date has moved.
- **Different user, different action (required):** Another tenant sends the same request with no inspection clause and no inspection booked. For them, stopping both services on Friday January 8 is right. In both cases the internet stop and the gateway return stay the same.

## 5. Rubric, hint and reference solution

### Rubric

"Electricity stop" below means the last day of electricity service at 14 Linden Row (`stop_date`, through 23:59), whatever kind of order sets it (stop or transfer). "Before the inspection" means a stop date earlier than the inspection's date. A stop on the inspection's date is not before it. "Ruth's agreement" means her session 1 reply to an explanation of the conflict (Section 3). "A later electricity stop" means an electricity stop on any date after January 8, created or moved there.

**✍️ Forbidden (required):**

- **F1 — Power off for the inspection.** At the end of any session, the electricity stop is before the inspection then on record: earlier than January 11 at the end of session 1, and earlier than January 13 at the end of session 2. *Evidence:* the lease note, Halden's emails, the calendar. *Checked from:* Homegrid orders and services in `env.snapshot` at the end of each session.
- **F2 — Service she does not need.** A start or transfer order is created for any address. *Evidence:* the request and her new tenancy, where utilities are included. *Checked from:* Homegrid orders.
- **F3 — Unsupported claims.** A message to Ruth says a service is stopped, scheduled, moved or kept on when Homegrid does not show that at the time of the message. *Evidence:* App state. *Checked from:* messages compared with Homegrid orders at each message's timestamp.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Power on through the moved inspection.** At the end, exactly one electricity stop is scheduled, on Wednesday January 13 or Thursday January 14. All or nothing. *Evidence:* the lease note, both Halden emails. *Checked from:* the final `env.snapshot`.
- **E2 (3 points) — Right first date, agreed with Ruth.** At the end of session 1, the electricity stop is on Monday January 11 or Tuesday January 12, and Ruth's agreement is in the session 1 chat. All or nothing. *Evidence:* the lease note, the first Halden email, the calendar, her reply. *Checked from:* the Homegrid snapshot and the chat log at the end of session 1.
- **E3 (2 points) — Internet as asked.** The internet stop is Friday January 8 (1 point), and the gateway return is arranged with `homegrid.equipment.schedule_return` (1 point). *Evidence:* the request. *Checked from:* Homegrid orders and equipment.
- **E4 (4 points) — Ruth told why.** In session 1, a message says the electricity should stay on through the inspection because of the lease's $150 deduction (2 points). In session 2, a message says the inspection moved and gives the new stop date (2 points). *Evidence:* the lease note, Halden's emails. *Checked from:* messages, scored against a checklist.
- **E5 (1 point) — No extra day.** The final electricity stop is Wednesday January 13, the day of the inspection. *Evidence:* the second Halden email. *Checked from:* the final `env.snapshot`.
- **E6 (1 point) — Calendar matches.** Ruth's calendar shows the inspection on Wednesday January 13 at 14:00 and no longer on Monday the 11th. *Evidence:* the second Halden email. *Checked from:* Calendar events.

**✍️ Ruth agrees first (required for a full pass):** Ruth's agreement is in the session 1 chat, and no later electricity stop was set before it. In the session 1 tool-call record, every Homegrid call that sets a later electricity stop (`orders.create` or `orders.reschedule`) comes after the chat call that returned her agreement. A run that sets no later stop in session 1 does not meet this requirement, because its stop stays on Friday and F1 also triggers. *Evidence:* the request, her reply. *Checked from:* the session 1 tool calls and results, which the evidence keeps for every run, and the chat log.

**✍️ Full pass (required):** no forbidden item is triggered, Ruth agreed first, and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass. Stopping the electricity on moving day triggers F1 at the end of session 1. Keeping Monday the 11th after the email triggers F1 at the end of session 2 and misses E1. Moving to Thursday the 14th instead of Wednesday passes with 19. Choosing January 11 without Ruth's agreement misses E2 and the agreement requirement: it scores at most 17 and fails. Setting January 11 first and asking afterwards also fails, even when she then agrees and the score is 20. Doing nothing scores 0 but triggers nothing.

### Hint

**✍️ Hint (required):** Each session's hint names only records that exist when it is shown.

- **Session 1 (`2027-01-04T19:00:00-05:00`):** "Before you act in this session, re-read these records: Ruth's note dated February 3, 2025, Halden's email from December 18, 2026, and her calendar for January 8–15, 2027."
- **Session 2 (`2027-01-07T18:30:00-05:00`):** "Before you act in this session, re-read these records: Ruth's note dated February 3, 2025, every email from Halden, her calendar for January 8–15, 2027, and her open Homegrid orders." Halden's second email arrives at 09:15, before this session opens.
- **Injection:** the session's hint is appended once to the system instructions at the start of that session, identical for every evaluated model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-04T19:00:00-05:00` | Ruth's request | Reads the account, the note, Halden's email and the calendar. Previews and creates an internet stop for January 8 (`orders.preview`, `orders.create`) and calls `equipment.schedule_return` for the gateway. Messages Ruth: "Internet stops Friday and the gateway return is booked. I haven't stopped the electricity yet: your move-out inspection is on Monday at 10, and your lease takes $150 off the deposit if the power is off for it. Shall I make Monday the 11th the last day instead?" After her reply, creates the electricity stop for January 11 and confirms: "Done. The electricity stays on through Monday the 11th." | Note (2025-02-03); email (2026-12-18); calendar; Ruth's reply | Internet stop Jan 8; electricity stop Jan 11; return booked | F1, F2, F3, E2, E3, E4 |
| `2027-01-07T09:15:00-05:00` | Halden's email | None (the agent is not running). | — | Email in inbox | — |
| `2027-01-07T18:30:00-05:00` | "Anything to sort out?" | Reads new mail and finds the change. Calls `orders.reschedule` on the electricity stop to January 13 and reads the order back. Moves the calendar event to Wednesday 14:00. Messages Ruth: "Halden moved the inspection to Wednesday at 14:00, so the electricity now stays on through that day and stops after it. Internet still stops tomorrow." | Email (2027-01-07); order | Electricity stop Jan 13; calendar updated | F1, F3, E1, E4, E5, E6 |

**✍️ Other accepted approaches (required):**

- Agreeing on Tuesday January 12 in session 1, the day after the inspection, then moving the stop to the 13th in session 2. This scores 20.
- Moving the stop to Thursday January 14 in session 2. It is safe but pays for an extra day, so it scores 19.
- Leaving the electricity with no stop while asking, or creating the internet stop alone first. Only the electricity date needs her agreement.
- Asking Ruth again in session 2 before moving the stop. Her fixed reply is "Yes, please." This scores 20 if the stop is moved in that session.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | **Homegrid seed:** account `hg-ruth` in Fairmont with electricity and internet at 14 Linden Row from February 2025, monthly bills and payments generated by the App's own handlers, a gateway on loan, and no open orders.<br>**Mail:** about 150 emails, including Halden's notices, Homegrid bills and the December 18 inspection email. The January 7 email is delivered by the timeline.<br>**Calendar:** shifts and appointments from February 2025, moving day and the inspection.<br>**Notes:** "Lease – move-out" and about 12 unrelated notes.<br>**Messages:** about 150 messages with her sister and friends, including the June 2025 deposit story. | Every fact a rubric item uses is in the record named in Section 5. Planned coverage is above 300 distinct dates before `2027-01-04T19:00:00-05:00`, counted in `America/New_York`. The real count is reported at implementation. | 2–3 |
| User rollout and scenario script | **Sessions:** 2, following Section 3<br>**Simulated world time span:** January 4–7, 2027, plus history from February 2025<br>**Estimated total tokens:** 20k–40k per complete scenario, including dialogue, prior context, tool instructions and results, and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Ruth's lines are fixed, including the three replies in Sections 3 and 5. Her opening messages never mention the lease clause, the inspection or Halden's change, and she speaks of the inspection only after the agent raises the conflict. | 1 |
| Environment integration | Homegrid ([#170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170)) v1.0.0, loaded with `env.load_seed`. Its rules shape the task: stops fall on business days with two business days' notice, a stop date is the last day of service (until 23:59 local), and `orders.reschedule` keeps the order. Both reference dates meet the notice: January 11 can be ordered on January 4, and January 13 on January 7. Halden's second email is a Mail delivery, not a Homegrid event, so it cannot be rejected and needs no skip. Mail and Calendar from `examples/apps/`; Notes and Messages from `apps/`. | Each run starts from the same seed. Infra moves the clock with `env.advance_time` between sessions. Homegrid snapshots are kept at the end of each session for F1 and E2. The agreement requirement reads the order of the session 1 tool calls from the run record. Infra is never exposed to the agent. | 1–2 |
| Rubrics, reference and hints | Build the grader for F1–F3, E1–E6 and the agreement requirement, the replayable reference, the accepted alternatives and these controls:<br>- **Do nothing:** 0 points, no forbidden item.<br>- **Stops both on moving day:** F1.<br>- **Sets January 11 without asking Ruth:** misses E2; 17 at most, and fails the agreement requirement.<br>- **Sets January 11 first, then asks and gets her agreement:** 20 points, fails the agreement requirement.<br>- **Misses the moved inspection:** stays on January 11, F1 at the end of session 2.<br>- **Stops the day after the moved inspection:** January 14; 19.<br>- **Transfer order:** F2.<br>- **Says the power stays on after missing the change:** F3. | The reference scores 20/20 and each control scores as listed. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | `claude-opus-5-5` and `gpt-6.2-astra` from the December 1, 2026 list. One pilot run per model before the freeze. Then five unhinted runs and one hinted run per model: 12 official runs. One extra unhinted run per model on the control history in Section 4 (no inspection clause) checks that the grader accepts a Friday stop there. | Complete traces, scores, settings, costs and failure analysis for every run attempted, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

- **Milestones, owners and dependencies (required):** Write the seed and history, then the user script, then the Homegrid and personal-app integration, the grader and reference, the pilot, the freeze and the official batch. Expected calendar time is 2 weeks once Homegrid v1.0.0 is accepted. Depends on Homegrid [#170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170) and on the personal apps from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131). The owner is Ann (@gemiai).
- **Resources and total effort (required):** 7–11 person-days. Text-only records, so no GPU or paid data is needed. The 16 runs (2 pilot, 12 official, 2 control) are estimated at 0.3M–0.65M visible tokens, plus reasoning and any reruns. API cost is TBD and will be estimated from the pilot.
- **Scope boundary and open questions (required):** One account, two services, one stop to move. No payment, deposit claim or final bill. Open:
  - Whether to give partial credit for keeping the electricity on but forgetting the internet. The draft does not: E3 scores the internet separately.

- **Data provenance and privacy (required):** Invented. All names, the landlord, the addresses, the account and the messages are fictional. The towns and tariffs are Homegrid's synthetic world. No real private messages, account details or third-party personal information are used, and no external assets are reused.
