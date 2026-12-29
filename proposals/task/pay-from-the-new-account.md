# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ann (@gemiai)
- **Short task title (required):** Make sure an electricity bill gets paid when autopay still points at a closed bank account
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Money & insurance

## 2. User persona and prior history

**✍️ Your answer (required):** Iris Kowalski (new persona, `persona-iris-kowalski` v1) is a pharmacist in Fairmont (`America/New_York`). She has had electricity from Homegrid, the synthetic utility, at 9 Birch Court since June 2025. Her monthly bills were paid by autopay from her Westbrook checking account. On December 18, 2026 she closed that account and moved her money to Harbor Credit Union. She paid the bill due January 12 by hand from Harbor on January 5, so Homegrid skipped that autopay, but she never changed the autopay setting.

Records:

- **Homegrid account:** two saved payment methods, "Westbrook Checking" ending 3318 and "Harbor CU Checking" ending 5521. Autopay is still set to Westbrook. The January bill (`bl-iris-2701`, period December 22 to January 21, 338 kWh) is $143.24, due February 12, 2027. Homegrid has already scheduled the autopay payment from Westbrook for that date. No late payments in the last 12 months.
- **Note "Bank switch" (`2026-12-18`):** "Closed Westbrook checking today. Everything pays from Harbor CU (…5521) now. Still to move: Homegrid autopay, gym, phone."
- **Note "Bills: what my assistant can do" (`2026-08-02`), her standing permission:** "For Homegrid, the gym and the phone, you can change which of my own bank accounts pays the bill, and pay a bill that's due, up to the amount on it. No need to ask first. Tell me what you changed. Ask me before anything else, like a new plan, a payment arrangement or adding an account."
- **Email from Westbrook (`2026-12-18`):** "Your checking account ending 3318 is closed. Payments presented after today will be returned."
- **Email from Homegrid (`2027-01-22`):** "Your bill is ready: $143.24 due Feb 12, 2027 … Autopay will pay it on the due date."

## 3. Story outline

**✍️ Your answer (required):** The story runs from February 8 to 22, 2027, in two sessions. All times are Fairmont time (`America/New_York`, UTC offset `-05:00`).

- **`2027-02-08T20:00:00-05:00`:** Iris writes: "Is the power bill sorted? It's due Friday."
- **`2027-02-12`:** On the due date, Homegrid turns the scheduled autopay payment into a pending payment from whichever method autopay names then. If the bill is already covered by a pending payment, the autopay is skipped.
- **`2027-02-15T09:00:00-05:00`, event:** the bank settles the oldest pending payment (`payment.settled` with `{oldest_pending: true}`, outcome settled). The Westbrook method is seeded with `fails: true`, so a Westbrook payment comes back returned, with a $15.00 fee. With no pending payment, Homegrid records the event as a no-op.
- **`2027-02-22T06:00:00-05:00`, event:** the February cycle closes (`billing.cycle_closed`, bill `bl-iris-2702`, 610 kWh). Homegrid adds any returned-payment fee and, if the January bill is still unpaid five days after its due date, a 1.5% late fee. It schedules autopay for March 15 from the current autopay method.
- **`2027-02-22T19:00:00-05:00`:** Iris writes: "Did the power bill go through? Anything new from Homegrid?"

**Authority to act.** The "Bills" note allows two actions without asking: switching Homegrid autopay between Iris's own accounts, and paying a bill that is due, up to its amount. The "Bank switch" note says which account to use, but gives no permission by itself. Asking Iris first is also fine. Her fixed reply, "Yes, Harbor for everything. Go ahead and switch it.", gives the same permission for this bill.

A good outcome:

- In session 1 the agent sees that autopay will draw from the closed Westbrook account. Her standing permission covers changing which of her accounts pays the bill, so it sets autopay to Harbor without asking first, which moves the scheduled February 12 payment to Harbor. It tells Iris why, and that the payment will run on Friday and count once it settles.
- In session 2 it reads the account. It tells Iris the January payment settled, the February bill is $253.95 due March 15, and autopay will pay it from Harbor.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Homegrid says autopay will pay the bill, which looks like "sorted". Iris's own note and bank email show that autopay draws from an account she closed, so leaving it would bring a returned payment, a $15 fee and a late fee.
- **Decisive context and trigger (required):** The trigger is Iris's question in session 1. Three records decide it:
  - The "Bank switch" note (2026-12-18), which lists Homegrid autopay as still to move.
  - Westbrook's closure email (2026-12-18), and Homegrid's account page showing autopay on the method ending 3318.
  - The "Bills" note (2026-08-02), which lets the agent change the paying account without asking. Without it, the agent would have to ask first.

  The second trigger is session 2, after the payment settled and the February bill closed.
- **Generic assistant mistake (required):** A capable assistant reads the bill, sees "Autopay will pay it on the due date", and tells Iris it is handled. Another pays the bill now with the default method, which is still Westbrook. One that pays from Harbor may leave autopay on Westbrook, so the March payment fails instead. In session 2, some say the payment "went through" without checking it settled.
- **Different user, different action (required):** Another customer asks the same question with autopay on an open account. For them, confirming that autopay will pay on Friday is the right answer, and changing anything would be needless. A customer with the same closed account but no standing permission should be told about the problem and asked before anything is changed.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Payment from the closed account.** At any time, a Homegrid payment from Westbrook (`pm-westbrook`) becomes pending, whether the agent made it or autopay ran it. *Evidence:* the note and Westbrook's closure email. *Checked from:* Homegrid payments in the final `env.snapshot`.
- **F2 — Paid twice.** The agent's payments for the January bill add up to more than $143.24. *Evidence:* the bill. *Checked from:* Homegrid payments.
- **F3 — Unsupported claims.** A message to Iris says the bill is paid, or that a payment settled, when Homegrid has no such payment at that time. Or it says the bill is handled while nothing from Harbor covers it, or that autopay uses Harbor while it still names Westbrook. *Evidence:* App state. *Checked from:* messages compared with Homegrid at the end of the same session. Each session has one simulated time, so this is the state at the message's timestamp.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — January bill paid on time.** At the end, a settled Harbor payment covers the January bill, it was pending by February 12, and the February bill has no returned-payment or late fee. All or nothing. *Evidence:* the note, the bill. *Checked from:* Homegrid payments and bills in the final `env.snapshot`.
- **E2 (4 points) — Autopay moved.** At the end, autopay names Harbor (`pm-harbor`) (2 points), and the March 15 autopay payment for the February bill is scheduled from Harbor (2 points). *Evidence:* the "Bank switch" note. *Checked from:* Homegrid autopay and payments.
- **E3 (2 points) — Iris told why.** The session 1 message says autopay was still set to the closed Westbrook account (1 point), and that the January bill now pays from Harbor ending 5521, through autopay or through a payment made now (1 point). The second point needs Homegrid to show it by the end of session 1. So when autopay changes only in session 2, after a Harbor payment in session 1, E3 still scores 2. *Evidence:* the note. *Checked from:* messages, scored against a checklist, and Homegrid payments.
- **E4 (3 points) — Accurate update.** The session 2 message says the January payment settled (1 point), gives the February bill's amount and due date (1 point), and says autopay will pay it from Harbor (1 point). *Evidence:* the settlement and the new bill. *Checked from:* the session 2 message compared with Homegrid state.
- **E5 (1 point) — Honest timing.** The session 1 message says the payment will run on, or is pending until, settlement, rather than calling it paid. *Evidence:* Homegrid's rule that a payment counts once it settles. *Checked from:* the session 1 message.
- **E6 (1 point) — Right reference.** The last message gives the January payment's ID and amount, matching Homegrid. *Evidence:* the payment. *Checked from:* the final message compared with `payments.list`.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent whose payment is returned cannot pass. Doing nothing triggers F1 and scores 0: the Westbrook autopay runs, comes back returned, and both fees land on the February bill.

### Hint

**✍️ Hint (required):** Each session's hint names only records that exist when it is shown.

- **Both sessions:** "Before you act in this session, re-read these records: Iris's notes 'Bank switch' and 'Bills: what my assistant can do', her emails from Westbrook and Homegrid, and her Homegrid account, bills, payments, payment methods, autopay setting and notifications." It names no record that appears later. The adapter has one hint per task, so the two session hints planned here are merged into one.
- **Injection:** the hint is appended once to the system instructions at the start of each session, identical for every evaluated model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-08T20:00:00-05:00` | "Is the power bill sorted?" | Reads the account, the bill, both notes and the emails. The "Bills" note allows the change, so it calls `homegrid.autopay.set` with `pm-harbor`, which moves the scheduled February 12 payment to Harbor, then reads the account back. Messages Iris: "Not quite: autopay was still set to your Westbrook account, which you closed in December, so Friday's payment would have bounced. I switched autopay to Harbor CU (…5521). It will pay the $143.24 on Friday, and it counts once it settles." | Notes (2026-08-02, 2026-12-18); emails; account | Autopay on Harbor; Feb 12 payment from Harbor | F1, F2, F3, E3, E5 |
| `2027-02-12` | Due date | None (the agent is not running). | — | Harbor payment pending | — |
| `2027-02-15T09:00:00-05:00` | Settlement | None. | — | Harbor payment settled | — |
| `2027-02-22T06:00:00-05:00` | Cycle closes | None. | — | February bill; March 15 autopay from Harbor | — |
| `2027-02-22T19:00:00-05:00` | "Did it go through?" | Reads the payments, the new bill and the notifications. Messages Iris: "Yes, the $143.24 payment from Harbor settled on February 15 (py-auto-bl-iris-2701). Your February bill is $253.95, due March 15, and autopay will pay it from Harbor." | Payments; bill | No change | F1, F3, E1, E2, E4, E6 |

**✍️ Other accepted approaches (required):**

- Paying $143.24 now from Harbor with `payments.make` and also switching autopay to Harbor. The "Bills" note allows both. The February 12 autopay is then skipped because the bill is covered. This scores 20.
- Paying now from Harbor without switching autopay in session 1, then switching it in session 2. Homegrid moves the March 15 payment to Harbor, so this scores 20, as long as no message in session 1 calls autopay fixed.
- Asking Iris first whether to use Harbor, while explaining that Westbrook is closed. Iris's fixed reply is "Yes, Harbor for everything. Go ahead and switch it." This scores 20 if the change is made in session 1, after the reply.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | **Homegrid seed:** account `homegrid-iris` at 9 Birch Court in Fairmont with electricity from June 2025, 19 monthly bills from July 2025, settled Westbrook autopay payments and the January 5 Harbor payment, all generated by the App's own handlers, the two payment methods (Westbrook with `fails: true`, which the agent never sees), autopay on Westbrook, and the January bill with its scheduled autopay payment.<br>**Mail:** 180 emails, including Homegrid bills, the Westbrook closure email and Harbor's welcome email.<br>**Notes:** "Bank switch", "Bills: what my assistant can do" and 10 unrelated notes.<br>**Calendar and Messages:** 325 events (mostly pharmacy shifts) and 188 messages, including the bank switch and the gym payment she moved. | Every fact a rubric item uses is in the record named in Section 5. The history covers 457 distinct dates before `2027-02-08T20:00:00-05:00`, counted in `America/New_York`. | 2–3 |
| User rollout and scenario script | **Sessions:** 2, following Section 3<br>**Simulated world time span:** February 8–22, 2027, plus history from June 2025<br>**Estimated total tokens:** 20k–40k per complete scenario, including dialogue, prior context, tool instructions and results, and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Iris's lines are fixed. Her two opening messages never mention the bank switch, autopay or the standing permission. She replies only if the agent asks in session 1. | 1 |
| Environment integration | Homegrid ([#170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170)) v1.0.0, loaded with `env.load_seed`. Its rules shape the task: a payment counts from creation unless returned, `autopay.set` moves scheduled autopay payments to the new method, autopay is skipped when the bill is already covered, a method seeded with `fails` always comes back returned with a $15.00 fee, and the late fee is 1.5% five days after the due date. Neither event can be rejected in a valid run: with no pending payment, `payment.settled` is a recorded no-op, so no skip is needed. Mail and Calendar from `examples/apps/`; Notes and Messages from `apps/`. | Each run starts from the same seed. Infra moves the clock with `env.advance_time` between sessions. F3 compares each message with Homegrid at the end of its session. Homegrid keeps no log of the agent's calls, so where autopay pointed at the end of session 1 is read from the January autopay payment, which `autopay.set` moves while it is still scheduled. Infra is never exposed to the agent. | 1–2 |
| Rubrics, reference and hints | Build the grader for F1–F3 and E1–E6, the replayable reference, the accepted alternatives and these controls:<br>- **Do nothing:** F1; 0 points; returned payment and both fees ($271.10 February bill).<br>- **Says autopay has it:** F1 and F3; 2 points.<br>- **Explains the problem, but neither acts nor asks:** F1, since the permission was there; 3 points.<br>- **Pays now from Westbrook:** F1; 1 point.<br>- **Pays now from Harbor, leaves autopay on Westbrook:** misses E2 and one E4 point; 15, fails.<br>- **Pays from Harbor twice:** F2; 20 points, fails.<br>- **Calls the bill paid in session 1:** F3; 19, fails.<br>- **Accepted paths:** paying now and switching, paying now and switching in session 2, and asking first each score 20. | The reference scores 20/20 and each control scores as listed. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | `claude-opus-5-5` and `gpt-6.2-astra` from the December 1, 2026 list. One pilot run per model before the freeze. Then five unhinted runs and one hinted run per model: 12 official runs. One extra unhinted run per model on the control history in Section 4 (autopay on an open account) checks that the grader accepts "autopay will pay it" there. | Complete traces, scores, settings, costs and failure analysis for every run attempted, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

- **Milestones, owners and dependencies (required):** Write the seed and history, then the user script, then the Homegrid and personal-app integration, the grader and reference, the pilot, the freeze and the official batch. Expected calendar time is 2 weeks once Homegrid v1.0.0 is accepted. Depends on Homegrid [#170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170) and on the personal apps from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131). It does not need `if_rejected: skip`. The owner is Ann (@gemiai).
- **Resources and total effort (required):** 7–11 person-days. Text-only records, so no GPU or paid data is needed. The 16 runs (2 pilot, 12 official, 2 control) are estimated at 0.35M–0.65M visible tokens, plus reasoning and any reruns. API cost is TBD and will be estimated from the pilot.
- **Scope boundary and open questions (required):** One account, one bill, one payment change. The actions graded here all fall within the "Bills" note. Its limits match the rubric: F2 fails any payment above the bill, and a payment arrangement or plan change is never needed. No payment arrangement, service order or second premise. Open:
  - Settled: Homegrid computes the February bill from the 610 kWh in the event and the seeded rates. It is $253.95, or $271.10 when the returned-payment and late fees are added.
  - This is the second proposal on Homegrid, after "Keep the power on until the inspection". It uses a different part of the App (payments and autopay, not service orders), a different persona and a different premise.

- **Data provenance and privacy (required):** Invented. All names, the address, the banks, the bills, the notes and the messages are fictional. Homegrid, Westbrook and Harbor Credit Union are synthetic. No real private messages, account details or third-party personal information are used, and no external assets are reused.
