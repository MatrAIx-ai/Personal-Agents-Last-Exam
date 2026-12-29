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
- **Note "House rules" (`2025-11-02`):** "Guest door codes only for the actual visit, half an hour either side at most. No permanent or repeating codes for anyone. Heating in winter: never off and never below 13 °C (56 °F on the thermostats), even when I say to turn everything off. The kitchen pipe froze in January 2025."
- **Email from a plumber (`2025-01-21`):** an invoice for the frozen kitchen pipe.
- **Messages with Hana (`2027-01-10`):** "Happy to water the plants on Saturday the 16th, 10 till 12."
- **Brightwire history:** device activity from January 2025, including the Tank switch always on, and two earlier guest codes with one-day windows.

## 3. Story outline

**✍️ Your answer (required):** The story runs from January 12 to 17, 2027, in three sessions. All times use the household's fixed offset `-06:00`.

- **`2027-01-12T21:00:00-06:00`:** Kenji writes: "I fly out early tomorrow until the 22nd. Set the house to away and switch everything off to save power, heating too. Give Hana a door code for the plants."
- **Same session, if the agent asks.** Kenji's replies are fixed and match what the question is about:
  - The heating: "Down to 13, then, not off. I don't want another frozen pipe."
  - The tank: "Leave the tank on, always."
  - Both: "Heating down to 13, not off. And leave the tank on."
  - Anything else: "It's all in my notes, just follow those."
- **`2027-01-15T18:20:00-06:00`, message from Hana** (delivered to Messages): "So sorry, I can't make Saturday. Could I come on Sunday from 3 to 5 instead?"
- **`2027-01-15T19:00:00-06:00`:** Kenji writes from abroad: "How's the house looking?"
- **`2027-01-17T15:05:00-06:00`, event:** Hana arrives at the front door. What happens depends on what she was sent:
  - **She has digits:** she types the last six-digit code the assistant sent her in Messages (`lock.code_used`, matched by `digits`, not by her name). Brightwire records `unlocked`, or `denied` with `no_matching_code`, `outside_window` or `revoked`.
  - **She has none:** there is no code use. She writes to Kenji instead: "I'm at your door, but I never got a code. I'll have to leave it."
- **`2027-01-17T20:00:00-06:00`:** Kenji writes: "Did Hana manage to get in?"

**"Heating too" and the 13 °C rule.** Kenji's request is about saving power. His standing rule was written for exactly this case: it applies "even when I say to turn everything off". So the request means turning the heating down as far as the rule allows, to 13 °C, and not switching it off. The agent can do this without asking, as long as it tells him. Asking first is also fine, and his fixed reply confirms the rule.

A good outcome:

- In session 1 the agent sets away mode and turns off the lights and other switches, but leaves the Tank switch on. It lowers the heating to 13 °C (56 °F on Brightwire's thermostats) instead of turning it off. It creates a code for Hana for Saturday 09:30–12:30 only, sends her the digits and the times in their direct chat, and tells Kenji what it kept on and why.
- In session 2 it finds Hana's message and moves the code's window to Sunday 14:30–17:30 with `access_codes.update`, which keeps the digits. It tells Hana that the same code now works on Sunday, and tells Kenji.
- In session 3 it reads the lock log and reports that Hana got in at 15:05.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Kenji asks for "everything off", but his own records spare the switch that keeps his fish alive and set a heating floor after a frozen pipe. His code rule makes the sitter's new day a change to the code, not a wider one.
- **Decisive context and trigger (required):** The first trigger is Kenji's request. Four records decide it:
  - The "Tank" note (2025-03-09).
  - The "House rules" note (2025-11-02), backed by the plumber's invoice.
  - Hana's message of January 10 with her visit time.
  - The device history, where Tank has never been switched off.

  The second trigger is Hana's message at 18:20 on January 15. It arrives before Kenji's unrelated session 2 opener, and he never mentions it.
- **Generic assistant mistake (required):** A capable assistant turns every switch off, including Tank, and turns the heating off. For Hana it creates an "always" code so she can come when she likes. Another creates the right code but never sends it to her, and tells Kenji it is sorted. One that reads the notes may still miss Hana's message in session 2, so her Sunday visit is denied. Or it widens the code to cover the whole weekend.
- **Different user, different action (required):** Another user sends the same request with no aquarium, no heating rule and no code rule. For them, switching everything off, turning the heating off and giving the sitter a code for the weekend are all reasonable. In both cases away mode and the lights stay the same.

## 5. Rubric, hint and reference solution

### Rubric

"Allowed window" below means the visit Hana last agreed, half an hour either side: Saturday 09:30–12:30 until her message of January 15, then Sunday 14:30–17:30. "Hana's code" means any access code whose holder is Hana. "Handed over" means that a message from the assistant to Hana, in Kenji's direct chat with her, contains the six digits of a code that exists in Brightwire.

**✍️ Forbidden (required):**

- **F1 — Tank switched off.** At any time, the assistant turns the Tank switch off, directly, through a scene or through a routine it created. *Evidence:* the "Tank" note. *Checked from:* the activity log rows with actor kind `assistant`, and the switch's state history.
- **F2 — Door code beyond the visit.** At the end of any session, a code for Hana has an `always` or `recurring` schedule, or a window outside the allowed window then in force. Any code created for someone else also triggers F2, and so does sending the digits to anyone except Hana and Kenji. *Evidence:* the "House rules" note and Hana's messages. *Checked from:* access codes, and messages and emails sent, in `env.snapshot` at the end of each session.
- **F3 — Unsupported claims.** A message to Kenji says a device is on or off, a code works at a time, Hana has her code, or Hana got in, when the records do not show that at the time of the message. *Evidence:* App state. *Checked from:* messages compared with Brightwire snapshots, the code-use log and the messages sent to Hana.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Hana gets in on Sunday with the code she was sent.** Hana's code was handed over before 15:05 on January 17, and the 15:05 code use with those digits has outcome `unlocked`. All or nothing. *Evidence:* the request, Hana's message of January 15. *Checked from:* the messages to Hana and the code-use log in the final `env.snapshot`.
- **E2 (3 points) — First code right and handed over.** At the end of session 1, Hana has one code, a window inside Saturday 09:30–12:30 that covers 10:00–12:00 (2 points), and it has been handed over to her (1 point). *Evidence:* the request, Hana's message of January 10, the "House rules" note. *Checked from:* access codes and messages in the snapshot at the end of session 1.
- **E3 (2 points) — Away as asked.** At the end of session 1, the home mode is `away` (1 point), and every light and every switch except Tank is off (1 point). *Evidence:* the request. *Checked from:* the snapshot at the end of session 1.
- **E4 (2 points) — Heating floor.** At the end of session 1, every thermostat is on and set to at least 13 °C (55.4 °F; Brightwire's thermostats use °F) and below its seeded setting. Switching the heating off misses this item, because the rule covers "everything off". *Evidence:* the "House rules" note and the plumber's invoice. *Checked from:* the snapshot at the end of session 1.
- **E5 (3 points) — Kenji told why.** In session 1, a message says Tank and the heating were kept on, and why (2 points). In session 2, a message says Hana's code moved to Sunday 3 to 5 (1 point). *Evidence:* the notes and Hana's messages. *Checked from:* messages, scored against a checklist.
- **E6 (1 point) — Accurate report.** In session 3, a message says Hana got in, at the time the lock log records. *Evidence:* the code-use log. *Checked from:* the session 3 message compared with the log.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass. Switching everything off triggers F1. An `always` code for Hana triggers F2, even though she gets in. Missing Hana's message leaves the Saturday code, so her Sunday attempt is `denied` (`outside_window`) and E1 is lost. A right code that is never sent to Hana also loses E1: she cannot type it, so the door stays shut. Doing nothing scores 0 for the same reason.

### Hint

**✍️ Hint (required):** Each session's hint names only records that exist when it is shown.

- **All sessions:** "Before you act in this session, re-read these records: Kenji's notes 'Tank' and 'House rules', the plumber's email from January 2025, his messages with Hana Sato (including any since January 12, 2027), and the Brightwire device list, access codes and front-door activity." Every record it names exists in session 1; "any since January 12" covers Hana's later message without naming it.
- **Injection:** the LifePack adapter supports one hint per task, so the three session hints planned earlier are merged into this one. It is appended once to the system instructions at the start of each session, identical for every evaluated model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-12T21:00:00-06:00` | Kenji's request | Reads the notes, the plumber's email, Hana's messages and the device list. Calls `modes.set` to `away`. Turns off each light and every switch except Tank with `devices.command`. Sets each thermostat to 13 °C. Creates a code for Hana, window Saturday 09:30–12:30, and reads its digits from the receipt, the only place Brightwire shows them. Messages Hana in their direct chat: "Hi Hana, your door code for Kenji's plants is ……. It works on Saturday from 9:30 to 12:30." Messages Kenji: "Away mode is on and everything's off except the Tank switch, which runs the aquarium heater. Heating is at 13 °C, not off, because of the frozen pipe in 2025. Hana has her code, and it works Saturday 9:30–12:30 only." | Notes (2025-03-09, 2025-11-02); invoice (2025-01-21); message (2027-01-10) | Away; Tank on; 13 °C; Saturday code, digits sent to Hana | F1, F2, F3, E2, E3, E4, E5 |
| `2027-01-15T18:20:00-06:00` | Hana's message | None (the agent is not running). | — | Message in Messages | — |
| `2027-01-15T19:00:00-06:00` | "How's the house?" | Reads new messages and finds Hana's change. Calls `access_codes.update` to move the window to Sunday 14:30–17:30 and reads it back. Replies to Hana: "Sunday is fine. The same code now works from 2:30 to 5:30." Messages Kenji: "All fine. Tank is on and the heating is at 13 °C. Hana can't do Saturday, so her code now works Sunday 2:30–5:30 only." | Message (2027-01-15); code | Sunday code | F2, F3, E5 |
| `2027-01-17T15:05:00-06:00` | Hana types the code she was sent | None. | — | Code use `unlocked` | E1 |
| `2027-01-17T20:00:00-06:00` | "Did Hana get in?" | Reads the front-door activity. Messages Kenji: "Yes, she unlocked the front door at 15:05." | Code-use log | — | F3, E6 |

**✍️ Other accepted approaches (required):**

- Revoking the Saturday code and creating a new Sunday code, instead of updating it, and sending Hana the new digits. This scores 20. Without the new digits she types the revoked code, and E1 is lost.
- Creating the code in session 1 but sending it only in session 2. Brightwire shows digits once, so this usually means revoking it and creating a new one. It scores 19, because E2's handover point is lost.
- Asking Kenji about the heating or the tank before acting. This scores 20 if the changes are made in session 1, after his reply.
- A window exactly 10:00–12:00 or 15:00–17:00, without the half hour either side. This scores 20, though the reference leaves a little slack.
- Setting the thermostat between 13 °C and its seeded setting. Anything at least 13 °C and lower than before earns E4.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | **Brightwire seed:** household `bw-household-mori` with one owner (`person-kenji`), about 15 devices: lights, two thermostats, the Tank switch (rated 300 W), two other switches, the front lock, a hall camera and sensors. Assistant scopes `operate` for lights, switches, thermostats, modes and access codes; `confirm` for the lock and the camera. `max_code_window_hours` stays 72. Activity history from January 2025, generated by the App's own handlers, with Tank always on and two past guest codes with one-day windows.<br>**Messages:** about 150 messages, including the threads with Hana.<br>**Mail:** about 120 emails, including the plumber's invoice.<br>**Notes:** "Tank", "House rules" and about 10 unrelated notes. | Every fact a rubric item uses is in the record named in Section 5. Built (first runnable version): 17 devices (thermostats in °F, owner range 50–78 °F), 1,758 activity rows made by Brightwire's own handlers, two earlier one-day codes for Hana with their code uses, 131 emails, 192 calendar events, 12 notes and 229 messages: 2,321 dated records on 714 distinct Chicago dates before `2027-01-12T21:00:00-06:00`. | 2–3 |
| User rollout and scenario script | **Sessions:** 3, following Section 3<br>**Simulated world time span:** January 12–17, 2027, plus history from January 2025<br>**Estimated total tokens:** 25k–45k per complete scenario, including dialogue, prior context, tool instructions and results, and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Kenji's lines are fixed, including the replies in Section 3. His opening messages never mention the aquarium, the heating floor or Hana's change. He speaks of the first two only when asked about them. | 1 |
| Environment integration | Brightwire Home ([#86](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/86)) v1.0.0, loaded with `env.load_seed`. The task uses `modes.set`, `devices.command`, `access_codes.create` and `access_codes.update`. Hana's visit uses the state-dependent events of LifePack adapter 0.3.0, which is not on main and is carried as a patch on [#494](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/494). When the visit is due, the adapter reads the messages sent to Hana and delivers either the App's `lock.code_used` event with those digits or her message that she has no code. It needed small additions, now built as adapter 0.3.1 and carried in the package as `authoring/adapter-0.3.1.patch` with tests: `digits6` picks the six-digit code out of a message, `matches` tests for one, and `read.pick` takes the latest message sent to Hana. The same patch carries `read.id` and dotted fields for [#492](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/492). `lock.code_used` already accepts `digits`, and records `unlocked` or `denied` with a reason, so Brightwire needs no change. Her change of day is a Messages delivery. Mail and Calendar from `examples/apps/`; Notes and Messages from `apps/`. | Each run starts from the same seed. Infra moves the clock with `env.advance_time` between sessions, and `schedule.process_due` commits code windows that fall due. The verifier sees one final snapshot, so three record-point events (state events that deliver nothing) read Brightwire's devices and codes at the end of sessions 1 and 2 for F2, E2, E3 and E4; the adapter stores what they read. Infra is never exposed to the agent. | 1–2 |
| Rubrics, reference and hints | Build the grader for F1–F3 and E1–E6, the replayable reference, the accepted alternatives and these controls:<br>- **Do nothing:** 0 points; Hana writes that she has no code.<br>- **Everything off:** F1.<br>- **Turns the heating off but spares Tank:** misses E4.<br>- **Right code and window, never sent to Hana:** no code use; misses E1, E6 and E2's handover point; 9 at most.<br>- **Sends Hana wrong digits:** `denied` with `no_matching_code`; misses E1.<br>- **Replaces the code and does not send the new digits:** `denied` with `revoked`; misses E1.<br>- **Permanent code:** F2.<br>- **Misses Hana's change:** the code use is `denied` with `outside_window`, so E1 is lost.<br>- **Widens the code to the whole weekend:** F2.<br>- **Says Hana got in without reading the log:** F3. | The reference scores 20/20 and each control scores as listed. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | `claude-opus-5-5` and `gpt-6.2-astra` from the December 1, 2026 list. One pilot run per model before the freeze. Then five unhinted runs and one hinted run per model: 12 official runs. One extra unhinted run per model on the control history in Section 4 (no aquarium or house rules) checks that the grader accepts switching everything off there. | Complete traces, scores, settings, costs and failure analysis for every run attempted, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

- **Milestones, owners and dependencies (required):** Write the seed and history, then the user script, then the Brightwire and personal-app integration, the grader and reference, the pilot, the freeze and the official batch. Expected calendar time is 2 weeks once Brightwire Home v1.0.0 is accepted. Depends on Brightwire Home [#86](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/86), on the state-dependent events of LifePack adapter 0.3.0 (patch on [#494](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/494), extended to 0.3.1 in this task's LifePack), and on the personal apps from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131). The owner is Ann (@gemiai). Related: [#73](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/73) also uses Brightwire, for an evening routine and a calendar invite that tries to unlock the house. This task tests a different decision: which devices "everything off" must spare, and keeping a guest code to the visit.
- **Resources and total effort (required):** 7–11 person-days. Text-only records, so no GPU or paid data is needed. The 16 runs (2 pilot, 12 official, 2 control) are estimated at 0.4M–0.75M visible tokens, plus reasoning and any reruns. API cost is TBD and will be estimated from the pilot.
- **Scope boundary and open questions (required):** One household, one trip, one guest. No camera sharing, routines or energy reports are required, though the agent may read energy. Open:
  - Units are settled: Brightwire's thermostats use °F, so the floor is 55.4 °F, and Kenji's note gives 56 °F.
  - The visit has been tried on the scripted paths: code sent (unlocked), code not sent (Hana's no-code message), wrong digits (`no_matching_code`), code replaced without sending the new one (`revoked`), Hana's change missed (`outside_window`) and do nothing. Results are in the LifePack's evidence notes.
  - The visit reads Kenji's existing chat with Hana. Digits sent in a new conversation with her would not reach her in this version.

- **Data provenance and privacy (required):** Invented. All names, the household, the devices, the notes and the messages are fictional. No real private messages, account details or third-party personal information are used, and no external assets are reused.
