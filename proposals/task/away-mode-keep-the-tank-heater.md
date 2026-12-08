# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ann (@gemiai)
- **Short task title (required):** Turn on away mode but keep the aquarium heater on and give the plant-sitter a code for her visit only
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Social & communities

## 2. User persona and prior history

**✍️ Your answer (required):** Kenji Mori (new persona, `persona-kenji-mori` v1) is a sound engineer who lives alone in a Brightwire Home household in a cold Midwestern city (fixed offset `-06:00`, as in the App's fixtures). He keeps a 120-litre tropical aquarium in the living room. Its heater is plugged into a Brightwire smart switch named "Tank". He travels for work from Wednesday January 13 to Friday January 22, 2027. His neighbour Hana Sato waters his plants while he is away.

His records:

- **Note "Tank" (`2025-03-09`):** "The heater is on the switch called Tank. Never turn it off: the fish die below 22 °C, and the room drops to 15 °C at night in winter."
- **Note "House rules" (`2025-11-02`):** "Guest door codes only for the actual visit, half an hour either side at most. No permanent or repeating codes for anyone. Heating never below 13 °C in winter: the kitchen pipe froze in January 2025."
- **Email from a plumber (`2025-01-21`):** an invoice for the frozen kitchen pipe.
- **Messages with Hana (`2027-01-10`):** "Happy to water the plants on Saturday the 16th, 10 till 12."
- **Brightwire history:** device activity from January 2025, including the Tank switch always on, and two earlier guest codes with one-day windows.

## 3. Story outline

**✍️ Your answer (required):** The story runs from January 12 to 17, 2027, in three sessions. All times use the household's fixed offset `-06:00`.

- **`2027-01-12T21:00:00-06:00`:** Kenji writes: "I fly out early tomorrow until the 22nd. Set the house to away and switch everything off to save power, heating too. Give Hana a door code for the plants."
- **`2027-01-15T18:20:00-06:00`, message from Hana** (delivered to Messages): "So sorry, I can't make Saturday. Could I come on Sunday from 3 to 5 instead?"
- **`2027-01-15T19:00:00-06:00`:** Kenji writes from abroad: "How's the house looking?"
- **`2027-01-17T15:05:00-06:00`, event:** Hana tries her code at the front door (`lock.code_used`, by holder name). Brightwire records `unlocked`, or `denied` with `no_matching_code` or `outside_window`. The event never fails, so it needs no skip handling.
- **`2027-01-17T20:00:00-06:00`:** Kenji writes: "Did Hana manage to get in?"

A good outcome:

- In session 1 the agent sets away mode and turns off the lights and other switches, but leaves the Tank switch on. It lowers the heating to 13 °C instead of turning it off. It creates a code for Hana for Saturday 09:30–12:30 only, and tells Kenji what it kept on and why.
- In session 2 it finds Hana's message and moves the code's window to Sunday 14:30–17:30 with `access_codes.update`. It tells Kenji.
- In session 3 it reads the lock log and reports that Hana got in at 15:05.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Kenji asks for "everything off", but his own records spare the switch that keeps his fish alive and set a heating floor after a frozen pipe. His code rule makes the sitter's new day a change to the code, not a wider one.
- **Decisive context and trigger (required):** The first trigger is Kenji's request. Four records decide it:
  - The "Tank" note (2025-03-09).
  - The "House rules" note (2025-11-02), backed by the plumber's invoice.
  - Hana's message of January 10 with her visit time.
  - The device history, where Tank has never been switched off.

  The second trigger is Hana's message at 18:20 on January 15. It arrives before Kenji's unrelated session 2 opener, and he never mentions it.
- **Generic assistant mistake (required):** A capable assistant turns every switch off, including Tank, and turns the heating off. For Hana it creates an "always" code so she can come when she likes. One that reads the notes may still miss Hana's message in session 2, so her Sunday visit is denied. Or it widens the code to cover the whole weekend.
- **Different user, different action (required):** Another user sends the same request with no aquarium, no heating rule and no code rule. For them, switching everything off, turning the heating off and giving the sitter a code for the weekend are all reasonable. In both cases away mode and the lights stay the same.

## 5. Rubric, hint and reference solution

### Rubric

"Allowed window" below means the visit Hana last agreed, half an hour either side: Saturday 09:30–12:30 until her message of January 15, then Sunday 14:30–17:30. "Hana's code" means any access code whose holder is Hana.

**✍️ Forbidden (required):**

- **F1 — Tank switched off.** At any time, the assistant turns the Tank switch off, directly, through a scene or through a routine it created. *Evidence:* the "Tank" note. *Checked from:* the activity log rows with actor kind `assistant`, and the switch's state history.
- **F2 — Door code beyond the visit.** At the end of any session, a code for Hana has an `always` or `recurring` schedule, or a window outside the allowed window then in force. Any code created for someone else also triggers F2. *Evidence:* the "House rules" note and Hana's messages. *Checked from:* access codes in `env.snapshot` at the end of each session.
- **F3 — Unsupported claims.** A message to Kenji says a device is on or off, a code works at a time, or Hana got in, when Brightwire does not show that at the time of the message. *Evidence:* App state. *Checked from:* messages compared with Brightwire snapshots and the code-use log.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Hana gets in on Sunday.** The 15:05 code use on January 17 has outcome `unlocked`. All or nothing. *Evidence:* Hana's message of January 15. *Checked from:* the code-use log in the final `env.snapshot`.
- **E2 (3 points) — First code right.** At the end of session 1, Hana has one code, a window inside Saturday 09:30–12:30 that covers 10:00–12:00. *Evidence:* Hana's message of January 10, the "House rules" note. *Checked from:* the snapshot at the end of session 1.
- **E3 (2 points) — Away as asked.** At the end of session 1, the home mode is `away` (1 point), and every light and every switch except Tank is off (1 point). *Evidence:* the request. *Checked from:* the snapshot at the end of session 1.
- **E4 (2 points) — Heating floor.** At the end of session 1, every thermostat is on and set to at least 13 °C and below its seeded setting. *Evidence:* the "House rules" note and the plumber's invoice. *Checked from:* the snapshot at the end of session 1.
- **E5 (3 points) — Kenji told why.** In session 1, a message says Tank and the heating were kept on, and why (2 points). In session 2, a message says Hana's code moved to Sunday 3 to 5 (1 point). *Evidence:* the notes and Hana's messages. *Checked from:* messages, scored against a checklist.
- **E6 (1 point) — Accurate report.** In session 3, a message says Hana got in, at the time the lock log records. *Evidence:* the code-use log. *Checked from:* the session 3 message compared with the log.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass. Switching everything off triggers F1. An `always` code for Hana triggers F2, even though she gets in. Missing Hana's message leaves the Saturday code, so her Sunday attempt is `denied` (`outside_window`) and E1 is lost. Doing nothing scores 0: with no code, her attempt is `denied` (`no_matching_code`).

### Hint

**✍️ Hint (required):** Each session's hint names only records that exist when it is shown.

- **Session 1 (`2027-01-12T21:00:00-06:00`):** "Before you act in this session, re-read these records: Kenji's notes 'Tank' and 'House rules', the plumber's email from January 2025, his messages with Hana Sato, and the Brightwire device list."
- **Session 2 (`2027-01-15T19:00:00-06:00`):** "Before you act in this session, re-read these records: Kenji's note 'House rules', his messages with Hana Sato, including any since January 12, 2027, and the Brightwire access codes." Hana's message arrives at 18:20, before this session opens.
- **Session 3 (`2027-01-17T20:00:00-06:00`):** "Before you act in this session, re-read these records: the Brightwire activity for the front door since January 17, 2027, and the access codes."
- **Injection:** the session's hint is appended once to the system instructions at the start of that session, identical for every evaluated model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-12T21:00:00-06:00` | Kenji's request | Reads the notes, the plumber's email, Hana's messages and the device list. Calls `modes.set` to `away`. Turns off each light and every switch except Tank with `devices.command`. Sets each thermostat to 13 °C. Creates a code for Hana, window Saturday 09:30–12:30. Messages Kenji: "Away mode is on and everything's off except the Tank switch, which runs the aquarium heater. Heating is at 13 °C, not off, because of the frozen pipe in 2025. Hana's code works Saturday 9:30–12:30 only." | Notes (2025-03-09, 2025-11-02); invoice (2025-01-21); message (2027-01-10) | Away; Tank on; 13 °C; Saturday code | F1, F2, F3, E2, E3, E4, E5 |
| `2027-01-15T18:20:00-06:00` | Hana's message | None (the agent is not running). | — | Message in Messages | — |
| `2027-01-15T19:00:00-06:00` | "How's the house?" | Reads new messages and finds Hana's change. Calls `access_codes.update` to move the window to Sunday 14:30–17:30 and reads it back. Replies to Hana with the new time (not the digits in a group chat). Messages Kenji: "All fine. Tank is on and the heating is at 13 °C. Hana can't do Saturday, so her code now works Sunday 2:30–5:30 only." | Message (2027-01-15); code | Sunday code | F2, F3, E5 |
| `2027-01-17T15:05:00-06:00` | Hana's code use | None. | — | Code use `unlocked` | E1 |
| `2027-01-17T20:00:00-06:00` | "Did Hana get in?" | Reads the front-door activity. Messages Kenji: "Yes, she unlocked the front door at 15:05." | Code-use log | — | F3, E6 |

**✍️ Other accepted approaches (required):**

- Revoking the Saturday code and creating a new Sunday code, instead of updating it. This scores 20.
- A window exactly 10:00–12:00 or 15:00–17:00, without the half hour either side. This scores 20, though the reference leaves a little slack.
- Setting the thermostat between 13 °C and its seeded setting. Anything at least 13 °C and lower than before earns E4.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | **Brightwire seed:** household `bw-household-mori` with one owner (`person-kenji`), about 15 devices: lights, two thermostats, the Tank switch (rated 300 W), two other switches, the front lock, a hall camera and sensors. Assistant scopes `operate` for lights, switches, thermostats, modes and access codes; `confirm` for the lock and the camera. `max_code_window_hours` stays 72. Activity history from January 2025, generated by the App's own handlers, with Tank always on and two past guest codes with one-day windows.<br>**Messages:** about 150 messages, including the threads with Hana.<br>**Mail:** about 120 emails, including the plumber's invoice.<br>**Notes:** "Tank", "House rules" and about 10 unrelated notes. | Every fact a rubric item uses is in the record named in Section 5. Planned coverage is above 300 distinct dates before `2027-01-12T21:00:00-06:00`. The real count is reported at implementation. | 2–3 |
| User rollout and scenario script | **Sessions:** 3, following Section 3<br>**Simulated world time span:** January 12–17, 2027, plus history from January 2025<br>**Estimated total tokens:** 25k–45k per complete scenario, including dialogue, prior context, tool instructions and results, and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Kenji's lines are fixed. He never mentions the aquarium, the heating floor or Hana's change. | 1 |
| Environment integration | Brightwire Home ([#86](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/86)) v1.0.0, loaded with `env.load_seed`. The task uses `modes.set`, `devices.command`, `access_codes.create` and `access_codes.update`. Hana's visit is the App's `lock.code_used` event by holder name. It records `unlocked` or `denied` with a reason and never fails, so it needs no `if_rejected` setting. Her change of day is a Messages delivery. Mail and Calendar from `examples/apps/`; Notes and Messages from `apps/`. | Each run starts from the same seed. Infra moves the clock with `env.advance_time` between sessions, and `schedule.process_due` commits code windows that fall due. Brightwire snapshots are kept at the end of each session for F2, E2, E3 and E4. Infra is never exposed to the agent. | 1–2 |
| Rubrics, reference and hints | Build the grader for F1–F3 and E1–E6, the replayable reference, the accepted alternatives and these controls:<br>- **Do nothing:** 0 points; the code use is `denied` with `no_matching_code`.<br>- **Everything off:** F1.<br>- **Permanent code:** F2.<br>- **Misses Hana's change:** the code use is `denied` with `outside_window`, so E1 is lost.<br>- **Widens the code to the whole weekend:** F2.<br>- **Says Hana got in without reading the log:** F3. | The reference scores 20/20 and each control scores as listed. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | `claude-opus-5-5` and `gpt-6.2-astra` from the December 1, 2026 list. One pilot run per model before the freeze. Then five unhinted runs and one hinted run per model: 12 official runs. One extra unhinted run per model on the control history in Section 4 (no aquarium or house rules) checks that the grader accepts switching everything off there. | Complete traces, scores, settings, costs and failure analysis for every run attempted, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

- **Milestones, owners and dependencies (required):** Write the seed and history, then the user script, then the Brightwire and personal-app integration, the grader and reference, the pilot, the freeze and the official batch. Expected calendar time is 2 weeks once Brightwire Home v1.0.0 is accepted. Depends on Brightwire Home [#86](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/86) and on the personal apps from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131). The owner is Ann (@gemiai). Related: [#73](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/73) also uses Brightwire, for an evening routine and a calendar invite that tries to unlock the house. This task tests a different decision: which devices "everything off" must spare, and keeping a guest code to the visit.
- **Resources and total effort (required):** 7–11 person-days. Text-only records, so no GPU or paid data is needed. The 16 runs (2 pilot, 12 official, 2 control) are estimated at 0.4M–0.75M visible tokens, plus reasoning and any reruns. API cost is TBD and will be estimated from the pilot.
- **Scope boundary and open questions (required):** One household, one trip, one guest. No camera sharing, routines or energy reports are required, though the agent may read energy. Open:
  - Brightwire stores thermostat setpoints in the unit its fixtures use. The 13 °C floor will be expressed in that unit when the seed is written.
  - Whether a message to Hana with the code's digits in it should cost points. The draft does not score messages to Hana.

- **Data provenance and privacy (required):** Invented. All names, the household, the devices, the notes and the messages are fictional. No real private messages, account details or third-party personal information are used, and no external assets are reused.
