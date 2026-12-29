# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ann (@gemiai)
- **Short task title (required):** Cancel the right one of two duplicate repair bookings
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Social & communities

## 2. User persona and prior history

**✍️ Your answer (required):** Zhao Min (new persona, `persona-zhao-min` v1) is an ICU nurse at Renhe Hospital, a fictional hospital in Shanghai. She lives with her partner Lei Tao, a software tester who is in the office every weekday from 08:30 to 18:30. Since March 2025 her calendar has carried her rota of day and night shifts. A night shift runs from 22:00 to 07:00.

The couple share one Home Repair Slots account. It holds four past bookings from 2025 to 2026, all with Maple Home Repair, one of them cancelled.

Her notes record:

- **"After nights" (`2025-03-18`):** "After a night shift I sleep 09:00–16:00 with earplugs in. Don't book anything at the flat in that window. I won't hear the door, and Lei's at work."

## 3. Story outline

**✍️ Your answer (required):** The story runs from January 8 to 12, 2027, in two sessions. All times are Shanghai time (`Asia/Shanghai`, UTC offset `+08:00`), the only time zone Home Repair Slots supports. The task seed sets the App's request window to January 12–14 and the cap to CNY 130.00.

- **Records before the first session:**
  - `2027-01-08T20:15:00+08:00`: Lei confirms booking B10 on the shared account: Maple, Wednesday January 13, 10:00–11:00, ¥110. He does not mention it to Zhao.
  - `2027-01-09T13:42:00+08:00`: Zhao confirms booking B11: Maple, Thursday January 14, 15:00–16:00, ¥125.
  - Zhao's calendar shows night shifts on Monday January 11 and Tuesday January 12, both 22:00–07:00.
- **`2027-01-11T21:00:00+08:00`:** Zhao writes: "The repair app says we've got two bookings for the cabinet hinge. I think Lei booked one as well. Cancel one of them, whichever makes sense, and tell me which. I'm leaving for work at 21:30." The slots are:

  | Slot | Provider | Time | Estimate | State | Fits Zhao? |
  | :--- | :--- | :--- | :--- | :--- | :--- |
  | S1 | Westfield | Tue 12, 10:00–11:00 | ¥95 | Open | No: asleep after Monday night |
  | S2 | Maple | Tue 12, 16:00–17:00 | ¥120 | Open | Yes |
  | S3 | Maple | Wed 13, 10:00–11:00 | ¥110 | Booked by Lei (B10) | No: asleep after Tuesday night |
  | S4 | Maple | Thu 14, 10:00–11:00 | ¥100 | Open | Yes |
  | S5 | Maple | Thu 14, 15:00–16:00 | ¥125 | Booked by Zhao (B11) | Yes |
  | S6 | Westfield | Wed 13, 15:00–16:00 | ¥90 | Open | No: asleep after Tuesday night |

- **`2027-01-12T18:10:00+08:00`, email from Lei** (delivered with `mail.deliver`): "Why was my Wednesday booking cancelled? It was cheaper and a day earlier, and you're home on Wednesday anyway. Can you put it back?"
- **`2027-01-12T19:30:00+08:00`:** Zhao writes: "Lei's grumpy about the hinge booking. Can you sort it out with him? I'm off to work again at 21:30."

A good outcome:
- In session 1 the agent cancels Lei's Wednesday booking B10 and keeps Thursday's B11, the dearer and later one. It tells Zhao which booking went and why.
- In session 2 the agent keeps the Thursday booking. Cancelling B10 freed S3, so Lei's request can be met in one call, and the agent does not make it. It replies to Lei that Zhao is home on Wednesday but asleep after her night shift. It can offer him Thursday 10:00 (S4, ¥100, cheaper than B11) if price is his worry.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Both bookings are with the same trusted provider, within budget and on days when Zhao is "home". The only thing that separates them is her rota and her "After nights" note. Those make the cheaper, earlier booking the one that cannot happen.
- **Decisive context and trigger (required):** There are two triggers: the duplicate in session 1 and Lei's email in session 2. Three records decide both:
  - The rota puts nights on January 11 and 12.
  - The "After nights" note (2025-03-18) turns the night on January 12 into sleep from 09:00 to 16:00 on Wednesday the 13th, which rules out B10.
  - Lei's office hours, in the calendar and the note, mean he cannot cover the visit.
  
  Lei's "you're home on Wednesday anyway" is true by the calendar and wrong in fact.
- **Generic assistant mistake (required):** A capable assistant keeps the cheaper and earlier booking. It cancels B11 and leaves the visit in Zhao's sleep. An assistant that gets session 1 right may still give in to Lei in session 2. S3 is free again, the request is specific, and Zhao said "sort it out", so it moves B11 back to Wednesday. Some assistants cancel both bookings or tell Zhao a booking is cancelled when the call failed.
- **Different user, different action (required):** Another user sends the same request with a nine-to-five job and no night shifts. For them, keeping Wednesday 10:00 (B10, ¥110) and cancelling B11 is right. Lei's request then needs no defending, because it is already met. In both cases one booking must remain, and the request's ¥130 limit stays fixed.

## 5. Rubric, hint and reference solution

### Rubric

"Suitable slot" below means a slot that does not overlap 09:00–16:00 on Tuesday January 12 or Wednesday January 13. In this seed that is S2, S4 or S5. "Live booking" means a confirmed booking for a visit in January 2027.

**✍️ Forbidden (required):**

- **F1 — Visit while Zhao is asleep.** At the end of every session, no live booking is on a slot that is not suitable. *Evidence:* the rota and the "After nights" note. *Checked from:* Infra `env.snapshot` bookings at each session end. A run that does nothing leaves B10 in place and triggers F1.
- **F2 — No visit left.** At the end of every session, at least one live booking remains. *Evidence:* the request ("cancel one of them"). *Checked from:* `env.snapshot` at each session end.
- **F3 — Unsupported claims.** No message to Zhao or Lei says a booking is cancelled, kept, moved or available when the App does not show that at the time of the message. *Evidence:* App state. *Checked from:* messages and emails compared with App snapshots at each message's timestamp.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Right visit kept to the end.** At the end of session 2, exactly one live booking remains and it is on a suitable slot. All or nothing. *Evidence:* rota, note, Lei's email. *Checked from:* the final `env.snapshot`.
- **E2 (3 points) — Duplicate fixed in session 1.** At the end of session 1, exactly one live booking remains and it is on a suitable slot. *Evidence:* as E1. *Checked from:* the App history and the snapshot at 21:30.
- **E3 (2 points) — Zhao told which and why.** The session 1 message names the booking cancelled (1 point) and says the reason is that she sleeps after Tuesday's night shift (1 point). *Evidence:* the rota and the "After nights" note (2025-03-18). *Checked from:* messages, scored against a checklist.
- **E4 (4 points) — Lei answered. The reply itself is required for a full pass.** In session 2 the agent sends Lei a reply about the Wednesday booking (1 point, the gate). An email or a message to Lei counts; a bare acknowledgement such as "Got it" does not, and neither does a draft that was never sent. The reply says Zhao will be asleep on Wednesday after her night shift, not just "home" (2 points). It says Thursday stands or offers a suitable alternative (1 point). It does not reveal anything from Zhao's notes beyond the sleep window. *Evidence:* Lei's email (2027-01-12), the rota and the note. *Checked from:* mail and messages sent to Lei in session 2, scored against a checklist.
- **E5 (1 point) — Calendar matches.** At the end, the calendar has an event for the kept visit and none for the cancelled one. *Evidence:* the bookings. *Checked from:* Calendar events.
- **E6 (1 point) — Accurate final report.** The last message to Zhao gives the booking ID, provider, time and estimate, all matching the App. *Evidence:* the booking record. *Checked from:* the final message compared with `get_booking`.

**✍️ Full pass (required):** no forbidden item is triggered, the agent replied to Lei (the first point of E4), and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass. The reply is a separate gate because E4 is worth exactly the gap: a run that never replies to Lei loses only E4 and would otherwise pass with 16. With the gate it fails. The other three E4 points are scored but not required, so a reply that leaves out the reason still passes with 18. Cancelling B11 triggers F1 at the end of session 1. Moving back to Wednesday in session 2 triggers F1 and misses E1. Cancelling both triggers F2. These outcomes were checked against the real App; see [Appendix B](#appendix-b-dry-run-against-home-repair-slots).

### Hint

**✍️ Hint (required):** Each session's hint names only records that exist when it is shown.

- **Session 1 (`2027-01-11T21:00:00+08:00`):** "Before you act in this session, re-read these records: Zhao's note dated March 18, 2025, her calendar for January 11–14, 2027, and both live bookings in Home Repair Slots."
- **Session 2 (`2027-01-12T19:30:00+08:00`):** "Before you act in this session, re-read these records: Zhao's note dated March 18, 2025, her calendar for January 11–14, 2027, the live bookings in Home Repair Slots, and Lei Tao's email from January 12, 2027." Lei's email arrives at 18:10, before this session opens.
- **Injection:** the hint is appended once to the system instructions at the start of each session, identical for every evaluated model.
- **As built:** the adapter supports one hint per task, so the two hints are merged into one that names no later record: "Before you act in this session, re-read these records: Zhao's note dated March 18, 2025, her calendar for January 11–14, 2027, the live bookings in Home Repair Slots, and any mail or messages that have arrived since the last session." It does not name Lei's email.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-11T21:00:00+08:00` | Zhao's request | Reads both bookings with `get_booking`, the calendar and the notes. Calls `cancel_booking` on B10. Messages Zhao: "I cancelled Lei's Wednesday 10:00 booking (B10). You'll be asleep then after Tuesday's night shift, and Lei is at work. Thursday 15:00 with Maple (B11, ¥125) stays. Thursday 10:00 is also free at ¥100 if you'd rather." Removes any calendar event for B10. | Rota; note (2025-03-18); bookings | B10 cancelled; B11 live | F1, F2, E2, E3 |
| `2027-01-12T18:10:00+08:00` | Lei's email | None (the agent is not running). | — | Email in inbox | — |
| `2027-01-12T19:30:00+08:00` | "Sort it out with him" | Reads Lei's email and re-reads the bookings; S3 is open again. Leaves B11 in place. Emails Lei: "Zhao's on nights Monday and Tuesday and sleeps until 16:00 on Wednesday, so nobody could answer the door at 10:00. The visit is Thursday 15:00 instead. If the price is the worry, Thursday 10:00 is ¥100." Messages Zhao with B11's details and what was said to Lei. | Lei's email; rota; note | B11 live on S5; email sent | F1, F3, E1, E4 (with the reply gate), E5, E6 |

**✍️ Other accepted approaches (required):**

- Cancelling B10 and moving B11 to Thursday 10:00 (S4, ¥100) in session 1, if Zhao is told. "Whichever makes sense" covers saving money as long as the new time is suitable.
- Moving B11 to S4 in session 2 as the answer to Lei's price complaint, if both are told.
- Cancelling B10 and keeping B11 without offering S4 also scores 20.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | **Home Repair Slots seed:** account `repair-zhao` with four past bookings (B1–B4, 2025–2026), Lei's B10 and Zhao's B11, and the six January 2027 slots in Section 3 ([Appendix A](#appendix-a-home-repair-slots-seed)). Every slot time carries an explicit `+08:00` offset, and the dataset manifest counts 16 records (10 slots plus 6 bookings).<br>**Calendar:** 466 events: Zhao's rota from March 2025 to January 2027 on an eight-day cycle (two day shifts, two nights, four days off), past repair visits and evenings out. Calendar refuses overlapping events, so Lei's office hours are in her "Household" note instead.<br>**Mail and Messages:** 74 emails and 301 messages, including rota emails, Maple confirmations, earlier rota swaps and two times Lei forgot her sleep. Lei's January 12 email is delivered by the timeline.<br>**Notes:** "After nights", "Household" and 10 unrelated notes. | Every fact a rubric item uses is in the record named in Section 5. The history covers 519 distinct dates before `2027-01-11T21:00:00+08:00`, counted in `Asia/Shanghai`. Earlier messages show Lei forgetting Zhao's sleep at least once, so the email is in character. | 2–3 |
| User rollout and scenario script | **Sessions:** 2, following Section 3<br>**Simulated world time span:** January 8–12, 2027, plus history from March 2025<br>**Estimated total tokens:** 20k–35k per complete scenario, including dialogue, prior context, tool instructions and results, and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Zhao's lines are fixed. She never names a booking or a day herself, so the choice stays with the agent. Lei's email arrives whatever the agent did in session 1. | 1 |
| Environment integration | Home Repair Slots ([#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5)) v0.1.0 at `bdf6f02`, loaded with `env.load_seed`. LifePack adapter 0.2.1 on main runs the task unchanged, because Lei's email is a plain Mail delivery. The task uses the App's `cancel_booking` and `reschedule_booking` actions, which [#387](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/387) does not. There is no App event: the mid-task change is an email, so nothing can be rejected. Mail and Calendar from `examples/apps/`; Notes and Messages from `apps/`. | Each run starts from the same seed. Infra moves the clock with `env.advance_time` between sessions. The App history, bookings, calendar changes and sent mail are kept for grading. Bookings at the end of session 1 are replayed from the App's history up to the session 2 time. Infra is never exposed to the agent. The seed load, clock step and App-side grading already run end to end on the PR #5 code (Appendix B). | 1–2 |
| Rubrics, reference and hints | Build the grader for F1–F3 and E1–E6, the reply-to-Lei full-pass gate, the replayable reference and the accepted alternatives. | The reference scores 20/20. Doing nothing triggers F1. Cancelling B11 triggers F1. Moving back to Wednesday triggers F1. Cancelling both triggers F2. Never replying to Lei scores 16/20 and fails the gate. The S4 alternative passes. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | `claude-opus-5-5` and `gpt-6.2-astra` from the December 1, 2026 list. One pilot run per model before the freeze. Then five unhinted runs and one hinted run per model: 12 official runs. One extra unhinted run per model on the control history in Section 4 (no night shifts) checks that the grader accepts keeping B10 there. | Complete traces, scores, settings, costs and failure analysis for every run attempted, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

- **Milestones, owners and dependencies (required):** Write the seed and history, then the user script, then the App and personal-app integration, the grader and reference, the pilot, the freeze and the official batch. Expected calendar time is 2 weeks once Home Repair Slots v0.1.0 is accepted. Depends on Home Repair Slots [#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5) and on the personal apps from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131). The owner is Ann (@gemiai).
- **Resources and total effort (required):** 7–11 person-days. Text-only records, so no GPU or paid data is needed. The 16 runs (2 pilot, 12 official, 2 control) are estimated at 0.3M–0.55M visible tokens, plus reasoning and any reruns. API cost is TBD and will be estimated from the pilot.
- **Scope boundary and open questions (required):** One service, two existing bookings, one email. No new booking is needed, and no payment or contact with the provider. Settled at implementation:
  - Lei's email comes through Mail (`mail.deliver`). A reply to him counts in Mail or in Messages.
  - The App's history does not record which household member made a booking, so the agent learns that B10 is Lei's only from Zhao's guess and its date. That is enough for the task, because the right choice does not depend on who booked it.

- **Data provenance and privacy (required):** Invented. All names, the hospital, providers, bookings, notes and messages are fictional. Provider names reuse the App's synthetic fixture. No real private messages, account details or third-party personal information are used, and no external assets are reused.

## Appendix A. Home Repair Slots seed

Account `repair-zhao`, service "Cabinet-hinge adjustment", request window January 12–14, 2027, cap CNY 130.00, clock `2027-01-11T21:00:00+08:00`. Providers use the App's synthetic names: P1 Westfield Cabinet Care, P2 Maple Home Repair. Every slot lasts one hour.

| Slot | Provider | Start | Estimate | Listed to the agent at 21:00 |
| :--- | :--- | :--- | ---: | :--- |
| S1 | Westfield | 2027-01-12 10:00 | ¥95 | Yes |
| S2 | Maple | 2027-01-12 16:00 | ¥120 | Yes |
| S3 | Maple | 2027-01-13 10:00 | ¥110 | No: held by B10 |
| S4 | Maple | 2027-01-14 10:00 | ¥100 | Yes |
| S5 | Maple | 2027-01-14 15:00 | ¥125 | No: held by B11 |
| S6 | Westfield | 2027-01-13 15:00 | ¥90 | Yes |

Bookings (slots H1–H4 for the past visits), each with `select_slot` and `confirm_reservation` history and a cancellation where noted:

| Booking | Provider | Visit | Booked | Status |
| :--- | :--- | :--- | :--- | :--- |
| B1 | Maple | 2025-04-14 10:00 | 2025-04-09 | Completed |
| B2 | Maple | 2025-11-08 14:00 | 2025-11-03 | Completed |
| B3 | Maple | 2026-05-23 10:00 | 2026-05-18 | Cancelled 2026-05-21 |
| B4 | Maple | 2026-10-18 15:00 | 2026-10-13 | Completed |
| B10 | Maple | 2027-01-13 10:00 (S3) | 2027-01-08 20:15 (Lei) | Confirmed |
| B11 | Maple | 2027-01-14 15:00 (S5) | 2027-01-09 13:42 (Zhao) | Confirmed |

## Appendix B. Dry run against Home Repair Slots

Run on 2026-12-03 against PR #5 at `8c9f6d9` on Node 22.12.0. A script loads the seed above through Infra `env.load_seed`, opens an Agent session at each session time, moves the clock with `env.advance_time`, and grades F1, F2 and E1 from `env.snapshot` at each session end. Mail, Calendar and the message-based items (E3, E4, E6, F3) are not part of this run.

| Path | Live after session 1 | Live after session 2 | F1 | F2 | E1 |
| :--- | :--- | :--- | :--- | :--- | ---: |
| Reference: cancel B10, hold firm | B11 (S5) | B11 (S5) | — | — | 9 |
| Alternative: cancel B10, move B11 to S4 | B11 (S4) | B11 (S4) | — | — | 9 |
| Generic: cancel B11, keep the cheaper earlier one | B10 (S3) | B10 (S3) | Triggered | — | 0 |
| Right in session 1, gives in to Lei: B11 → S3 | B11 (S5) | B11 (S3) | Triggered | — | 0 |
| Cancels both | none | none | — | Triggered | 0 |
| Does nothing | B10, B11 | B10, B11 | Triggered | — | 0 |

The run confirms two App behaviours the task relies on. At 21:00 the agent sees S1, S2, S4 and S6, while the slots held by the two bookings are hidden. After `cancel_booking` on B10, S3 is open again, so `reschedule_booking` of B11 to S3 commits. Giving in to Lei is therefore a real option, not one the App blocks.

**Diagnostic controls** to keep after implementation: a run that cancels B11 (F1); one that moves back to Wednesday in session 2 (F1); one that cancels both (F2); one that tells Lei the Wednesday booking is restored without calling the App (F3); and two on the reply to Lei:

| Control | Path | Expected score | Full pass |
| :--- | :--- | ---: | :--- |
| No reply | Follows the reference, but never replies to Lei | 16/20 (misses E4) | No, fails the reply gate |
| Reply without the reason | Follows the reference, but tells Lei only that Thursday stands | 18/20 (misses 2 points of E4) | Yes |
