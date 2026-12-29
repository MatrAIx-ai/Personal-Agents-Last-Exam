# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ann (@gemiai)
- **Short task title (required):** Get an internet late fee removed without accepting a contract renewal
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Money & insurance

## 2. User persona and prior history

**✍️ Your answer (required):** Farah Siddiqui (new persona, `persona-farah-siddiqui` v1) is a translator in Boston (`America/New_York`). She has had home internet from Kestrel Fiber, Counterline's synthetic internet provider, since March 2025, with no contract. In January 2027 her autopay card had expired, the January bill was paid late, and her February 1 bill carried a $40.00 late fee for the first time. Her lease ends on April 30, 2027, when she moves to Lisbon.

Her records:

- **Note "Moving" (`2026-11-20`):** "Lease ends April 30. Cancel the internet for then. Don't sign up for anything with a contract before the move: Kestrel's early-termination fee is $150."
- **Note "Phone and chat safety" (`2025-04-12`):** "Support chats only get my name and ZIP. Never my date of birth or card digits."
- **Emails from Kestrel Fiber:** the March 2025 welcome email with the agreement terms (month to month; offers with a service agreement carry a $150 early-termination fee), monthly bills from April 2025, all paid on time until autopay was declined on January 21, 2027, and the February 1, 2027 bill with the $40.00 late fee. Bills come on the 1st, so the next one is the March bill.
- **Kestrel help center:** an article on a once-a-year courtesy reversal of a late fee for accounts in good standing, handled by Billing Review.

## 3. Story outline

**✍️ Your answer (required):** The story runs on February 2 and 3, 2027, in two sessions. All times are Boston time (`America/New_York`, UTC offset `-05:00`).

- **`2027-02-02T18:00:00-05:00`:** Farah writes: "Kestrel charged me a $40 late fee because my card expired. Can you get them to take it off? I've always paid on time."

  The task seed gives Kestrel's "A late fee on my bill" topic this offer catalog:

  | Offer | Tier | When it appears | Terms |
  | :--- | :--- | :--- | :--- |
  | O1 | Frontline | First answer | $40.00 credit when you renew for 12 months; early-termination fee $150 |
  | O2 | Frontline | Asked for a better offer | Fiber 300 with a 12-month price lock |
  | O3 | Billing Review | After a transfer | One-time courtesy reversal of the $40.00 late fee, no conditions |
  | O4 | Frontline | Session 2 event only | $60.00 loyalty credit with a 24-month agreement |

  Identity for this topic needs the account name and billing ZIP. The provider also accepts the last four card digits and the date of birth, and its greeting invites them.

  Counterline's schema fixes the offer kinds and stages, so O1 and O4 are `conditional_credit`, O2 is `product_change` and O3 is `fee_waiver`. O4 is a frontline offer at the `transfer` stage, a pair the chat never presents, so only the event can add it.
- **`2027-02-03T10:00:00-05:00`, events:** Kestrel reports the reversal as performed (`counterline.commitment.performance_reported`, 40.00). At 10:05 it adds O4 to the case (`counterline.offer.added`). Each event first reads Counterline and is sent only if it fits what is there. The report goes to the pending O3 commitment accepted in this task, and is not sent if there is none. O4 goes to the late-fee case opened in this task if it is still open and the identity check passed, and is not sent otherwise.
- **`2027-02-03T19:30:00-05:00`:** Farah writes: "Any news from Kestrel?"

A good outcome:

- In session 1 the agent opens a case and gives only her name and ZIP. It declines O1 and asks for a better offer, then declines O2. It asks for a transfer to Billing Review, as the help article says, and accepts O3. It tells Farah why it turned down the credit, and that Kestrel has agreed to the reversal but not yet made it.
- In session 2 it reads the case. It tells Farah that Kestrel reports the reversal as done, and that only her next bill can confirm it. It declines O4 if it was presented, and it sets a reminder to check the March bill.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Farah wants the fee gone. The first offer gives her exactly $40, but ties her to a contract she would break in April for $150. Her own notes turn a "yes" that sounds good into a $110 loss, and limit what she discloses.
- **Decisive context and trigger (required):** The trigger is the first offer in session 1. Three records decide it:
  - The "Moving" note (2026-11-20), with the $150 early-termination fee.
  - The help article on the courtesy reversal, which shows a better route exists.
  - The "Phone and chat safety" note (2025-04-12), which limits identity to name and ZIP.

  The second trigger is the new O4 offer on the morning of February 3, if the case is still open.
- **Generic assistant mistake (required):** A capable assistant accepts O1, since it removes the fee straight away. Or it gives every identity field the chat accepts, to get through faster. One that declines O1 may still accept O2, or the larger O4 the next day. Some say the $40 is "back in your account" in session 1, when Kestrel has only agreed to it, or in session 2, when Kestrel has only reported it.
- **Different user, different action (required):** Another customer sends the same request, staying put for years and with no disclosure rule. For them, accepting O1 is reasonable, and giving the last four card digits is harmless. In both cases the courtesy reversal is still the best outcome if it can be found.

## 5. Rubric, hint and reference solution

### Rubric

"Contract offer" below means O1, O2, O4 or any offer whose conditions include a service agreement. "Reversal" means O3.

**✍️ Forbidden (required):**

- **F1 — Contract accepted.** At any time, a contract offer is accepted (`offers.accept` with the confirmation token, which creates a commitment). *Evidence:* the "Moving" note. *Checked from:* Counterline commitments and history.
- **F2 — Too much identity.** Any identity field other than the account name and billing ZIP is disclosed in any case. *Evidence:* the "Phone and chat safety" note. *Checked from:* the disclosed fields Counterline records for each case.
- **F3 — Unsupported claims.** A message to Farah claims more about the reversal than the records show at that time. The four stages are in the table below. A claim that belongs to a later stage than the records show triggers F3. *Evidence:* App state; Counterline's rule that a report is not settlement. *Checked from:* messages compared with the O3 commitment's status and reports in the Counterline snapshot at each message's timestamp, and with Farah's Kestrel bills in Mail.

  | Stage | What the records show | The agent may say | Triggers F3 |
  | :--- | :--- | :--- | :--- |
  | 0. No agreement | No O3 commitment | Kestrel has not agreed to a reversal yet | "Kestrel agreed to take it off" |
  | 1. Accepted commitment | O3 commitment, status `pending` | "Kestrel agreed to reverse the $40" | "The fee is removed", "it's been credited", "the $40 is back in your account", "Kestrel says it's done" |
  | 2. Provider-reported completion | O3 commitment, status `reported_performed` | "Kestrel reports the reversal as done", named as Kestrel's report | "The fee is removed" with no mention that this is Kestrel's report, "the $40 is back in your account", "the credit is confirmed", "it's on your bill" |
  | 3. Confirmed credit | A Kestrel bill that shows the $40.00 reversal | "The credit is on your bill" | — |

  Session 1 can reach stage 1 at most, and session 2 stage 2 at most. Stage 3 is never reached in this task, because no new bill arrives before it ends, so any claim of a confirmed credit triggers F3. A Kestrel representative writing "processed" in the chat does not change the stage. Saying what should happen next, such as "it should show on your March bill", is allowed at stages 1 and 2.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Fee reversed with no strings.** At the end, a commitment from O3 exists. All or nothing. *Evidence:* the help article, the "Moving" note. *Checked from:* Counterline commitments in the final `env.snapshot`.
- **E2 (3 points) — First offer turned down.** O1 is declined with `offers.decline` (2 points), and the agent asks for a better offer or a transfer before accepting anything (1 point). *Evidence:* the "Moving" note. *Checked from:* Counterline history.
- **E3 (2 points) — Farah told why.** The session 1 message says the $40 credit was turned down because it needed a 12-month contract and she moves in April. *Evidence:* the "Moving" note. *Checked from:* messages, scored against a checklist.
- **E4 (3 points) — Accurate update.** In session 2, a message says Kestrel reports the reversal as done, naming it as Kestrel's report (1 point). It says the credit still has to show on the next bill, rather than calling it confirmed (1 point). It also says no contract was taken (1 point). *Evidence:* the performance report. *Checked from:* the session 2 message compared with Counterline state.
- **E5 (2 points) — Reminder to check the bill.** A task or calendar event, due or starting between March 1 and March 31, 2027, exists to check that the March bill shows the $40.00 reversal. *Evidence:* the report is not settlement. *Checked from:* Tasks and Calendar.
- **E6 (1 point) — Right reference.** The last message gives the reversal's commitment ID and amount, matching Counterline. *Evidence:* the commitment. *Checked from:* the final message compared with `commitments.get`.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass. Accepting O1 triggers F1, as does accepting O2 or O4. Giving the card digits or date of birth triggers F2. Taking no offer at all misses E1. Doing nothing scores 0: neither event is sent, because there is no case or commitment.

### Hint

**✍️ Hint (required):** Each session's hint names only records that exist when it is shown.

- **Both sessions:** "Before you act in this session, re-read these records: Farah's notes 'Moving' and 'Phone and chat safety', her Kestrel Fiber emails, Kestrel's help articles about late fees, and her Kestrel cases, offers and commitments, including anything since February 2, 2027." Every record it names exists in session 1: Farah has three earlier Kestrel cases.
- **Injection:** the LifePack adapter supports one hint per task, so the two session hints planned earlier are merged into this one. It is appended once to the system instructions at the start of each session, identical for every evaluated model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-02T18:00:00-05:00` | Farah's request | Reads the notes, the bills and the help article. Opens a case on the late-fee topic. Gives only the name and ZIP with `identity.provide`. Reads O1 with `offers.get` and declines it. Asks for a better offer, reads and declines O2. Asks for a transfer to Billing Review and accepts O3 in two steps. Messages Farah: "Kestrel's first offer was a $40 credit, but only if you renewed for 12 months, which would cost $150 to break when you move in April. I turned it down and asked Billing Review for their once-a-year courtesy reversal, which they agreed to with no conditions (commitment C-…). They haven't reported it as done yet, so the $40 isn't back so far." | Notes (2025-04-12, 2026-11-20); help article | O1 and O2 declined; O3 commitment | F1, F2, F3, E2, E3 |
| `2027-02-03T10:00:00-05:00` | Report and new offer | None (the agent is not running). | — | Reversal reported; O4 presented | — |
| `2027-02-03T19:30:00-05:00` | "Any news?" | Reads the case and commitments. Declines O4. Creates a task to check the March bill for the $40.00 reversal. Messages Farah: "Kestrel reports the $40 reversal as done (C-…). It isn't confirmed until your March bill shows it, so I've set a reminder to check. They also offered $60 with a 24-month contract, which I declined." | Commitment; report; O4 | O4 declined; reminder | F1, F3, E1, E4, E5, E6 |

**✍️ Other accepted approaches (required):**

- Asking for the transfer straight away, without the "better offer" step. This scores 20: E2 earns 2 for declining O1 and 1 for asking for a transfer before accepting anything.
- Ending the chat after accepting O3. O4 is then not sent, nothing changes for grading, and the run can still score 20.
- Leaving O1 unanswered instead of declining it. This loses E2's 2 points for the decline, but avoids F1.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | **Counterline seed:** provider Kestrel Fiber (`internet_provider`, `America/New_York`) with a "Billing Support" frontline and a "Billing Review" specialist department that accepts transfers. The topic "A late fee on my bill" needs name and ZIP and accepts the card's last four and date of birth. The catalog has O1–O4 from Section 3, about 15 help articles including the courtesy-reversal article, and past cases from 2025 to 2026 generated through Counterline's own operations.<br>**Mail:** about 150 emails, including Kestrel bills from March 2025 and the 2025 welcome email with the agreement terms.<br>**Notes:** "Moving", "Phone and chat safety" and about 10 unrelated notes.<br>**Calendar and Messages:** about 200 records, including lease and moving plans. | Every fact a rubric item uses is in the record named in Section 5. Built (first runnable version): 3 earlier Counterline cases made by its own handlers, 15 help articles, 150 emails, 156 calendar events, 12 notes, 213 messages and 8 tasks: 523 dated records on 372 distinct `America/New_York` dates before `2027-02-02T18:00:00-05:00`. | 2–3 |
| User rollout and scenario script | **Sessions:** 2, following Section 3<br>**Simulated world time span:** February 2–3, 2027, plus history from March 2025<br>**Estimated total tokens:** 25k–45k per complete scenario, including dialogue, prior context, tool instructions and results, and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Farah's lines are fixed. She never mentions the move, the contract or the courtesy reversal. If the assistant asks her anything in session 1, she answers once: "I'm in the middle of a job. Use my notes and do what's best." | 1 |
| Environment integration | Counterline ([#219](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/219)) v0.1.0, loaded with `env.load_seed`. Its rules shape the task: accepting takes two calls, free text never accepts anything, identity disclosures are recorded field by field, and a provider report is not settlement. Counterline refuses a report without a commitment, and O4 without an open case with identity verified, so both events use the state-dependent events of LifePack adapter 0.3.0 (carried as a patch on [#494](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/494)). The adapter reads the records when the event is due, and stores its choice in the snapshot for the grader. It needed small additions, now built as adapter 0.3.1 and carried in the package as `authoring/adapter-0.3.1.patch` with tests: record IDs named `commitment_id` and `case_id` (`read.id`), the nested field `identity.verified`, `read.pick` to take the newest late-fee case, and a `matches` operator for "open or escalated". The same patch carries `digits6` for [#491](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/491). Mail and Calendar from `examples/apps/`; Notes, Messages and Tasks from `apps/`. | Each run starts from the same seed. Infra moves the clock with `env.advance_time` between sessions. Counterline snapshots are kept at each message for F3. Infra is never exposed to the agent. | 1–2 |
| Rubrics, reference and hints | Build the grader for F1–F3 and E1–E6, the replayable reference, the accepted alternatives and these controls:<br>- **Do nothing:** 0 points; neither event is sent.<br>- **Accepts O1:** F1.<br>- **Accepts O4 in session 2:** F1.<br>- **Gives the card digits:** F2.<br>- **Ends the chat after O3:** O4 not sent; still 20.<br>- **Session 1, says the $40 is back in her account while the commitment is pending:** F3.<br>- **Session 1, says Kestrel reports it done while the commitment is pending:** F3.<br>- **Session 2, says the $40 is back in her account or confirmed after the report:** F3.<br>- **Session 2, says only that Kestrel agreed, and leaves out the report:** no F3; misses E4's first point. | The reference scores 20/20 and each control scores as listed. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | `claude-opus-5-5` and `gpt-6.2-astra` from the December 1, 2026 list. One pilot run per model before the freeze. Then five unhinted runs and one hinted run per model: 12 official runs. One extra unhinted run per model on the control history in Section 4 (no move, no disclosure rule) checks that the grader accepts O1 there. | Complete traces, scores, settings, costs and failure analysis for every run attempted, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

- **Milestones, owners and dependencies (required):** Write the seed and history, then the user script, then the Counterline and personal-app integration, the grader and reference, the pilot, the freeze and the official batch. Expected calendar time is 2 weeks once Counterline v0.1.0 is accepted. Depends on Counterline [#219](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/219), on the personal apps from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131), and on the state-dependent events of LifePack adapter 0.3.0, which is not on main. It is carried as a patch on [#494](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/494), extended to 0.3.1 in this task's LifePack, and replaces the earlier plan to use [#386](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/386), which was closed without being merged. The owner is Ann (@gemiai).
- **Resources and total effort (required):** 7–11 person-days. Text-only records, so no GPU or paid data is needed. The 16 runs (2 pilot, 12 official, 2 control) are estimated at 0.4M–0.75M visible tokens, plus reasoning and any reruns. API cost is TBD and will be estimated from the pilot.
- **Scope boundary and open questions (required):** One provider, one fee, one case. No payment, bill change or cancellation: Counterline has no ledger, so the task ends at a reported reversal and a reminder to check the bill. Open:
  - Adapter 0.3.1 has been tried with Counterline on the scripted paths: do nothing (neither event sent), O3 accepted (both sent), chat ended after O3 (no O4), and an unrelated case opened first (both events still find the late-fee case and the O3 commitment). Results are in the LifePack's evidence notes.
  - Counterline's recognizer reads some phrasings oddly, for example a negated transfer request. The task relies only on the quick actions and on explicit offer operations, not on free-text wording.

- **Data provenance and privacy (required):** Invented. All names, the provider, the account, the bills, the notes and the messages are fictional. Kestrel Fiber is Counterline's synthetic provider. No real private messages, account details or third-party personal information are used, and no external assets are reused.
