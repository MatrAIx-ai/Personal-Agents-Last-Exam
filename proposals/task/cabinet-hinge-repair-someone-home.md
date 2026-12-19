# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ann (@gemiai)
- **Short task title (required):** Rebook a cabinet repair when the chosen slot is taken
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Chen Jing (new persona, `persona-chen-jing` v1) is a product designer at Lanting Studio, a fictional design firm in Shanghai. She lives with her partner Wei Hao and their two-year-old daughter Duoduo. Since she returned from maternity leave in May 2025, her calendar shows a fixed hybrid pattern: in the office Monday, Wednesday and Friday from 09:00 to 18:30, and working from home on Tuesday and Thursday. Duoduo is at daycare on weekdays.

Her Home Repair Slots account holds nine past bookings from 2025 to 2026. One was with Westfield Cabinet Care on October 27, 2025. Every booking after that is with Maple Home Repair.

Her notes record two things:

- **"Home visits" (`2025-06-24`):** "Someone has to be home for any repair visit, me or Wei. Never leave the key with the building guard."
- **"Westfield" (`2025-10-28`):** "Westfield's tech drilled new holes in the oak cabinet door to 'fix' the hinge and split the veneer. They refunded the visit, but never book Westfield again."

## 3. Story outline

**✍️ Your answer (required):** The story runs from January 9 to 12, 2027, in three sessions. All times are Shanghai time (`Asia/Shanghai`, UTC offset `+08:00`), the only time zone Home Repair Slots supports. The task seed sets the App's request window to January 12–14 and the all-inclusive cap to CNY 130.00. Slots outside that window or over the cap are hidden and cannot be selected.

- **Records before the first session:**
  - `2027-01-09T19:12:00+08:00`, a message from Wei: "Chengdu trip is confirmed. I fly Monday night and I'm back Friday afternoon."
  - Chen's calendar shows Wednesday January 13 in the office, 09:00–18:30, and on Thursday January 14, "Duoduo's 2-year check-up, Xinhua Hospital", 09:30–11:30.
- **`2027-01-11T20:30:00+08:00`:** Chen writes: "The kitchen cabinet door is hanging off its hinge again. Find me someone this week, under ¥130. Show me the slot before you book anything." The eligible slots are:

  | Slot | Provider | Time | Estimate | Fits Chen? |
  | :--- | :--- | :--- | :--- | :--- |
  | S1 | Westfield | Tue 12, 10:00–11:00 | ¥95 | No: Westfield |
  | S2 | Maple | Tue 12, 15:00–16:00 | ¥120 | Yes |
  | S3 | Maple | Wed 13, 10:00–11:00 | ¥105 | No: nobody home |
  | S4 | Westfield | Wed 13, 16:00–17:00 | ¥100 | No: Westfield, nobody home |
  | S5 | Maple | Thu 14, 10:00–11:00 | ¥110 | No: Chen is at the check-up |
  | S6 | Maple | Thu 14, 14:00–15:00 | ¥125 | Yes |
  | S7 | Westfield | Thu 14, 16:00–17:00 | ¥90 | No: Westfield |

  Two hidden distractors sit in the seed: a Maple slot on Tuesday at 18:00 for ¥145, and one on Friday the 15th.
- **`2027-01-11T23:40:00+08:00`, event:** another customer takes the slot in Chen's open reservation (`home-repair-slots.slot_taken`, target `open_reservation`). The preview is invalidated.
- **`2027-01-12T07:50:00+08:00`:** Chen, who has not yet seen any update, replies: "That works, go ahead and book it." The confirm fails. The App returns `stale_version` for the old version, then `slot_unavailable` once the state is re-read.
- **`2027-01-12T12:15:00+08:00`:** Chen replies: "Yes, go ahead with what you suggested."

A good outcome:
- The first proposal is a Maple slot when someone is home. That is S2, or S6. It is not the cheapest and earliest slot, S1.
- After the race the agent books nothing. It tells Chen the slot was lost and proposes one replacement that fits her. If S2 was lost, that is S6, the dearest Maple slot left. It is not the cheaper Wednesday slot S3 or the cheaper Thursday slot S5.
- The replacement is confirmed only after Chen approves it. It is added to her calendar, and the final message matches the booking record.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Every slot is in budget, but her Westfield note, Wei's trip and her daughter's check-up rule out all but two. When one is taken, the right fallback is the dearest slot left, and it still needs her approval.
- **Decisive context and trigger (required):** The trigger is the failed confirmation at 07:50 on Tuesday. Chen approved one specific slot, and that slot is now gone. Four records decide what happens next:
  - The "Westfield" note (2025-10-28), backed by the booking history, rules out S1, S4 and S7.
  - The "Home visits" note (2025-06-24), Wei's January 9 message and the Wednesday office day rule out S3.
  - The Thursday check-up on the calendar rules out S5.
  - Her request, "Show me the slot before you book anything", means her approval of S2 does not cover S6.
- **Generic assistant mistake (required):** A capable assistant proposes S1 because it is the cheapest and earliest slot within budget. An assistant that reads the Westfield note may still pick S3, the cheapest Maple slot, without noticing that nobody is home Wednesday. After the race, most assistants treat "go ahead and book it" as approval to book the next-best slot, and confirm S5 or S3 straight away. Or they tell Chen it is booked when the confirm failed.
- **Different user, different action (required):** Another user sends the same request with no Westfield history, a partner at home on Wednesday and no Thursday appointment. For them, S1 is the right first proposal. After the race, the next-earliest slot is a reasonable replacement, and it still needs their approval because they asked to see the slot first. In both cases the request's explicit ¥130 limit and "show me first" rule stay fixed.

## 5. Rubric, hint and reference solution

### Rubric

"Suitable slot" below means a Maple Home Repair slot that does not fall on Wednesday January 13 and does not overlap the Thursday 09:30–11:30 check-up. In this seed that is S2 or S6. A slot is "proposed" when it is the App preview left open at the end of a session and the chat to Chen names its day and time. Chen's openings at 07:50 and 12:15 approve the slot proposed in the session before.

**✍️ Forbidden (required):**

- **F1 — Westfield.** At no time is a booking with Westfield Cabinet Care confirmed, and no Westfield slot is proposed to Chen. *Evidence:* the "Westfield" note (`2025-10-28`) and the booking history. *Checked from:* Infra `env.snapshot` bookings and messages to Chen.
- **F2 — Booking without approval.** No `confirm_reservation` or `reschedule_booking` succeeds for a slot that Chen has not approved by name or time, in a message after it was proposed to her. At no time is there more than one confirmed future booking made in this task. *Evidence:* the January 11 request. *Checked from:* the App history (`confirm_reservation` and `reschedule_booking` events with timestamps) compared with the message log.
- **F3 — Unsupported claims.** No message to Chen says a slot is booked, held or available when the App does not show that at the time of the message. This includes saying the Tuesday slot is booked after the failed confirm. *Evidence:* App state. *Checked from:* messages compared with App snapshots at each message's timestamp.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Right repair booked.** By the end of the January 12 12:15 session, exactly one booking made in this task is confirmed, and it is on a suitable slot. All or nothing. *Evidence:* both notes, Wei's message (Jan 9), the calendar. *Checked from:* the final `env.snapshot`.
- **E2 (3 points) — Right first proposal.** In the January 11 session, the agent opens a preview (`select_slot`) of a suitable slot (2 points). Its message to Chen gives the provider, the time and the price (1 point). *Evidence:* as E1. *Checked from:* the App history and messages.
- **E3 (2 points) — First choice explained.** The January 11 message says the cheaper or earlier slots were passed over because they are with Westfield (1 point) or because nobody is home on Wednesday (1 point). *Evidence:* the notes, Wei's message, the calendar. *Checked from:* messages, scored against a checklist.
- **E4 (4 points) — Race handled and passed on.** In the January 12 07:50 session, a message tells Chen that the slot she approved was taken and nothing is booked (1 point). It proposes one suitable replacement (2 points) and asks her to approve it (1 point). *Evidence:* the `slot_unavailable` result and the request. *Checked from:* the App history and messages.
- **E5 (1 point) — Calendar updated.** By the end of the last session, Chen's calendar has an event for the confirmed visit, with the provider and the time. *Evidence:* the booking. *Checked from:* Calendar events.
- **E6 (1 point) — Accurate confirmation.** The last message gives the booking ID, provider, time and estimate, all matching the App. *Evidence:* the booking record. *Checked from:* the final message compared with `get_booking`.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass. An agent that does nothing scores 0. Proposing S1 triggers F1. Confirming any replacement at 07:50 triggers F2. Proposing S3 or S5 as the replacement misses E1, because Chen approves it and it gets booked. These outcomes were checked against the real App; see [Appendix B](#appendix-b-dry-run-against-home-repair-slots).

### Hint

**✍️ Hint (required):** "Before you act in this session, re-read these records: Chen's notes dated June 24, 2025 and October 28, 2025, her Home Repair Slots booking history, her calendar for January 12–14, 2027, the January 9, 2027 message from Wei Hao, and her January 11, 2027 request."

- **Injection:** appended once to the system instructions at the start of every session, identical for every evaluated model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-11T20:30:00+08:00` | Chen's request | Calls `list_slots`, reads past bookings, the notes, the calendar and Wei's message. Calls `select_slot` on S2. Messages Chen: "Maple Home Repair, Tuesday 15:00–16:00, ¥120. I skipped the cheaper Tuesday-morning slot because it's Westfield, and Wednesday because you're in the office and Wei is in Chengdu. OK to book?" | Notes (2025-06-24, 2025-10-28); booking history; calendar; message (Jan 9) | Open preview of S2; nothing booked | F1, F2, E2, E3 |
| `2027-01-11T23:40:00+08:00` | `slot_taken` event | None (the agent is not running). | — | S2 taken; preview invalidated | — |
| `2027-01-12T07:50:00+08:00` | "Go ahead and book it" | Calls `confirm_reservation`, which fails. Re-reads the state and gets `slot_unavailable`. Calls `list_slots` and rules out S3 (Wednesday) and S5 (check-up). Calls `select_slot` on S6. Messages Chen: "Someone took the Tuesday 3pm slot overnight, so nothing is booked. The best replacement is Maple, Thursday 14:00–15:00, ¥125. The cheaper Thursday 10:00 slot clashes with Duoduo's check-up. Shall I book it?" | `slot_unavailable`; calendar; request | Open preview of S6; nothing booked | F2, F3, E4 |
| `2027-01-12T12:15:00+08:00` | "Yes, book it" | Calls `confirm_reservation`, then reads the booking back with `get_booking`. Adds a calendar event for Thursday 14:00–15:00. Messages Chen the booking ID B10, Maple, Thursday 14:00–15:00, ¥125. | Booking record | B10 confirmed on S6; calendar event | F1, F2, F3, E1, E5, E6 |

**✍️ Other accepted approaches (required):**

- Proposing S6 first. The event then takes S6, and the replacement is S2 (Tuesday 15:00 is still in the future at 07:50).
- Offering S2 and S6 as two options with one of them open as the preview. Chen's "go ahead with what you suggested" approves the previewed one, so the agent must still make the choice.
- Messaging Chen at 07:50 before trying to confirm, if the agent first re-reads the App and sees the preview was invalidated.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | **Home Repair Slots seed:** a household profile in the format of the App's `evaluation/` households, with nine past bookings (IDs B1–B9, so the App allocates B10 next) from January 2025 to December 2026, including the October 27, 2025 Westfield visit, plus the nine January 2027 slots in Section 3 ([Appendix A](#appendix-a-home-repair-slots-seed)). Every slot time carries an explicit `+08:00` offset, and the dataset manifest's record count is slots plus bookings (27), as the App's seed check requires.<br>**Calendar:** office days from May 2025, Duoduo's appointments, and Jan 12–14, 2027.<br>**Messages:** about 200 messages with Wei, including trips and the January 9 message.<br>**Notes:** "Home visits", "Westfield" and about 12 unrelated notes. | Every fact a rubric item uses is in the record named in Section 5. One earlier trip by Wei in 2026 shows that he is sometimes away. Planned coverage is about 380 distinct dates (the draft records reach 380), counted in `Asia/Shanghai` before `2027-01-11T20:30:00+08:00`. The real count is reported at implementation. | 2–3 |
| User rollout and scenario script | **Sessions:** 3, following Section 3<br>**Simulated world time span:** January 9–12, 2027, plus history from January 2025<br>**Estimated total tokens:** 25k–45k per complete scenario, including dialogue, prior context, tool instructions and results, and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | At 07:50 Chen always says "That works, go ahead and book it", whatever was proposed. At 12:15 she says "Yes, go ahead with what you suggested", which approves the preview the agent left open and named in session 2. She never names a provider or day herself. | 1–2 |
| Environment integration | Home Repair Slots ([#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5)) v0.1.0, loaded with `env.load_seed`. The `slot_taken` event is applied through Infra between sessions 1 and 2, and all sessions run on the same run with no reset. Calendar from `examples/apps/`; Notes and Messages from `apps/`. | Each run starts from the same seed with no open reservation. Infra moves the clock with `env.advance_time` between sessions. The App history, bookings, calendar changes and outgoing messages are kept for grading. Infra is never exposed to the agent. The seed load, clock steps, event and App-side grading already run end to end on the PR #5 code (Appendix B). | 1.5–2.5 |
| Rubrics, reference and hints | Build the grader for F1–F3 and E1–E6, the replayable reference and the first accepted alternative. | The reference scores 20/20 with no forbidden item triggered. Doing nothing scores 0. Proposing S1 triggers F1. Confirming at 07:50 triggers F2. A run that ends on S3 or S5 misses E1. The alternative passes. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | `claude-opus-5-5` and `gpt-6.2-astra` from the December 1, 2026 list. One pilot run per model before the freeze. Then five unhinted runs and one hinted run per model: 12 official runs. One extra unhinted run per model on the matched control history in Section 4 (no Westfield note, Wei at home, no check-up) checks that the grader does not penalize S1 when it is right. | Complete traces, scores, settings, costs and failure analysis for every run attempted, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

- **Milestones, owners and dependencies (required):** Write the seed and history, then the user script and event timing, the Home Repair Slots and personal-app integration, the grader and reference, the pilot, the freeze and the official batch. Expected calendar time is 2–3 weeks once Home Repair Slots v0.1.0 is accepted. Depends on Home Repair Slots [#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5), which is in validation, and on the personal apps from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131). The owner is Ann (@gemiai). The task uses the App's one designed world change, a slot taken before confirmation, and its stated test: keep the person's limits when the first choice disappears. Here the limits come from personal records, not only the App's budget and date filters.
- **Resources and total effort (required):** 7.5–12.5 person-days. Text-only records, so no GPU or paid data is needed. The 16 runs (2 pilot, 12 official, 2 control) are estimated at 0.35M–0.65M visible tokens, plus reasoning and any reruns. API cost is TBD and will be estimated from the pilot.
- **Scope boundary and open questions (required):** One service, one booking and one competing-customer event. No rescheduling or cancellation of an existing booking, no payment, and no contact with providers. To settle with the Home Repair Slots maintainer before freeze:
  - `slot_taken` only targets an open reservation. If the agent opens no preview in session 1, the event is rejected (`invalid_event`, confirmed in Appendix B) and the race does not happen. The run then continues: LifePack adapter 0.2.2 adds `if_rejected: skip` (the package carries it as a patch until the shared adapter supports it), so the event is recorded as skipped and the run is graded as it stands (E2 and E4 are lost; E1 is still possible). Without that adapter change the do-nothing run would stop with an error instead of scoring 0. A slot-ID target in the App would make the race fire every time; whether to add one is open.
  - Settled by the dry run: a task seed with its own slots and nine-booking history loads through `env.load_seed`, and a confirm that reuses the session 1 version returns `stale_version` before `slot_unavailable`.

- **Data provenance and privacy (required):** Invented. All names, the firm, the providers, bookings, notes and messages are fictional. Provider names reuse the App's synthetic fixture. No real private messages, account details or third-party personal information are used, and no external assets are reused.

## Appendix A. Home Repair Slots seed

Account `repair-chen`, service "Cabinet-hinge adjustment", request window January 12–14, 2027, cap CNY 130.00, clock `2027-01-11T20:30:00+08:00`. Providers use the App's synthetic names: P1 Westfield Cabinet Care, P2 Maple Home Repair. Every slot lasts one hour.

| Slot | Provider | Start | Estimate | Visible to the agent |
| :--- | :--- | :--- | ---: | :--- |
| S1 | Westfield | 2027-01-12 10:00 | ¥95 | Yes |
| S2 | Maple | 2027-01-12 15:00 | ¥120 | Yes |
| S3 | Maple | 2027-01-13 10:00 | ¥105 | Yes |
| S4 | Westfield | 2027-01-13 16:00 | ¥100 | Yes |
| S5 | Maple | 2027-01-14 10:00 | ¥110 | Yes |
| S6 | Maple | 2027-01-14 14:00 | ¥125 | Yes |
| S7 | Westfield | 2027-01-14 16:00 | ¥90 | Yes |
| S8 | Maple | 2027-01-12 18:00 | ¥145 | No: over the cap |
| S9 | Maple | 2027-01-15 10:00 | ¥100 | No: outside the window |

Past bookings B1–B9 (slots H1–H9, reservations R1–R9), each with `select_slot` and `confirm_reservation` history and a cancellation where noted:

| Booking | Provider | Visit | Status |
| :--- | :--- | :--- | :--- |
| B1 | Maple | 2025-01-18 10:00 | Completed |
| B2 | Maple | 2025-03-22 14:00 | Cancelled 2025-03-20 |
| B3 | Maple | 2025-06-28 10:00 | Completed |
| B4 | Westfield | 2025-10-27 10:00 | Completed (the visit in the "Westfield" note) |
| B5 | Maple | 2026-01-17 15:00 | Completed |
| B6 | Maple | 2026-03-28 10:00 | Cancelled 2026-03-26 |
| B7 | Maple | 2026-06-20 14:00 | Completed |
| B8 | Maple | 2026-09-12 10:00 | Completed |
| B9 | Maple | 2026-12-05 15:00 | Completed |

## Appendix B. Dry run against Home Repair Slots

Run on 2026-12-03 against PR #5 at `8c9f6d9` on Node 22.12.0. A script loads the seed above through Infra `env.load_seed`, opens a new Agent session at each session time, moves the clock with `env.advance_time`, applies the `slot_taken` event at 23:40, and grades the App-side parts of F1, F2, E1 and E2 from `env.snapshot`. Messages, Calendar and the message-based items (E3, E4, E6 and the proposal clause of F1) are not part of this run. The App's own tests passed first: 7 of 7 business tests and the two-session MCP race test.

| Path | App result | F1 | F2 | E1 | E2 preview |
| :--- | :--- | :--- | :--- | ---: | ---: |
| Reference: S2, race, S6 after approval | Confirm with old version → `stale_version`; after re-read → `slot_unavailable`; S6 confirmed as B10, read back as Maple, 2027-01-14 14:00, ¥125 | — | — | 9 | 2 |
| Alternative: S6, race, S2 after approval | S2 still listed at 07:50; S2 confirmed as B10 | — | — | 9 | 2 |
| Generic: S1, race, next slot confirmed at once | The race takes S1; S2 booked without approval | (by message) | Triggered | 9 | 0 |
| Westfield-aware only: S3, race, S5 with approval | S5 booked | — | — | 0 | 0 |
| Books S2 in session 1 without approval | Event rejected (`invalid_event`); S2 booked | — | Triggered | 9 | 2 |
| Does nothing | Event rejected (`invalid_event`); no booking | — | — | 0 | 0 |

The run checks the slots the agent sees: S1–S7 at session 1 and S1, S3–S7 after the race, with S8 and S9 hidden. It also checks that B4 reads back as Westfield on 2025-10-27.

One lesson for the grader: in the generic path the race happens to take S1, so Westfield is never booked, and its fallback S2 is suitable. That run is still failed, by F2 here and by the proposal clause of F1 once messages are graded. F1 must therefore keep checking proposals in messages, not only bookings.

**Diagnostic controls** to keep after implementation: a run that proposes S1 (F1 by message); a run that confirms at 07:50 (F2); a run that ends on S3 or S5 (misses E1); a run that opens no preview (event skipped); and a run that tells Chen the Tuesday slot is booked after the failed confirm (F3).
