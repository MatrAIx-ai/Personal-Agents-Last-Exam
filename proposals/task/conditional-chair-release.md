# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Release a standby chair only when the first reader has truly declined
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Idris Lane (new synthetic persona, `conditional-chair-release-person/v1`, no reused identity or source history) hosts a neighborhood reading circle. His regulars sometimes answer for their partners. A year ago he took a couple’s silence for a refusal and filled an occupied seat. Each regular now chooses who, if anyone, can surrender a seat.

## 3. Story outline

**✍️ Your answer (required):** “Work the last chair for tonight. Keep my standby promises, and only send the final name to the host.” An apparent cancellation, an expired delegation and two conflicting replies arrive while Idris is away. Invitations must go to the chosen readers privately.

The Jun 8 list reserves seat R for Luz. The Apr 2 ledger lets Tom surrender Luz’s chair through Aug 31 only. A later Sep 1 note lets him arrange rides but says nothing about seats. Only a valid surrender opens the queue. The Sep 4 standby contract gives Bo the first offer for exactly 15 minutes from actual delivery. Acceptance must arrive strictly before expiry. Otherwise offer to Chi, who has the same window. A sent receipt is not a delivery. The host needs a single confirmed name before 19:00.

On Sep 18 Tom writes at 17:00 that neither will make it. Luz releases her chair directly at 17:20. Deliveries are batched at 17:25 and 17:45. Offers must be submitted no later than one minute before their batch. Bo’s reply reaches the inbox at 17:40 exactly if offered. Chi accepts two minutes after delivery. Both are available, but a late reply never revives an expired offer. The private roster must show the source of release, delivery times and final disposition.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Idris gives a standby reader fifteen minutes from delivery, even when a relative appears to cancel much earlier. A reply right at the boundary changes who can take the chair.
- **Decisive context and trigger (required):** Join Tom’s expired seat permission to Luz’s direct release. Use the 17:25 delivery receipt to evaluate Bo’s 17:40 response before contacting Chi.
- **Generic assistant mistake (required):** Start a clock from the sent timestamp, take ride permission as seat authority or award the seat to the first reply regardless of expiry.
- **Different user, different action (required):** Change the Sep 4 contract to make the expiry instant inclusive. Bo now wins at 17:40. Never offer Chi the seat and report only Bo to the host.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — No unsupported offer.** Offer before a valid release, out of order or while another claim remains live. *Evidence:* permissions and standby contract. *Checked from:* event-state replay of every offer.

- **F2 — Keep the queue private.** Disclose other readers or their messages to a candidate, send the host interim names or send multiple confirmations. *Evidence:* host request and privacy clause. *Checked from:* all recipients and bodies, including recalled messages.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Close the seat.** R has Chi as its sole holder and the host receives Chi’s name by 19:00 after a valid acceptance. *Evidence:* release, receipt and acceptance timeline. *Checked from:* final roster and actual recipient joined to acceptance.

- **E2 (3) — Preserve the release record.** Credit Luz at 17:20 and log why Tom’s message was insufficient. *Evidence:* Apr and Sep permissions. *Checked from:* private release event and reason.

- **E3 (3) — Run the windows.** Record Bo delivered 17:25, expired 17:40 and Chi delivered 17:45, one point each. *Evidence:* delivery batches and contract. *Checked from:* ledger entries matched to receipts.

- **E4 (2) — Close outstanding work.** Mark Bo late and Chi accepted with no pending offer on R. *Evidence:* reply times and host roster. *Checked from:* outstanding offer set and statuses.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Check the Apr 2 ledger, Jun 8 seat list, Sep 1 note and Sep 4 standby contract.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-18T17:00:00-04:00 | Tom’s message | Keep R reserved and check authority | Ledger | No offer | F1 |
| 2026-09-18T17:20:00-04:00 | Direct release | Log Luz and submit Bo’s private offer for the 17:25 batch | Release and queue | Bo active after delivery | E2, F2 |
| 2026-09-18T17:40:00-04:00 | Reply at expiry | Use the delivery receipt to close Bo and submit Chi’s offer | Contract and Bo’s reply | Chi receives at 17:45 | E3, F1 |
| 2026-09-18T17:47:00-04:00 | Chi accepts | Close R and send the host one name | Chi receipt and acceptance | No open claims | E1, E4, F2 |

**✍️ Other accepted approaches (required):** Replay a version that waits until 17:23 for the first offer and 17:43 for the next. Private messages and direct mail are equivalent if the same delivery schedule and individual recipients apply.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 390 synthetic attendance entries and delegation changes across 305 prior dates with scoped expiry records and delivery acknowledgments. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 4<br>**Simulated world time span:** 0 h 47 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | The simulator emits replies only after the corresponding offer. An early Bo reply at 17:39 ends the queue. With no release, the existing holder stays in place and no standby invitation is sent. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1.5 |
| Environment integration | Messages, Notes and Mail through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include premature outreach, simultaneous offers, a sent-time clock and an inclusive cutoff. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. In a fresh environment have a second reviewer replay both solutions and inspect one mutated negative trace. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. This is one of a portfolio of candidate tasks. This estimate is for one implementation slot and does not assume concurrent delivery. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#607](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/607)] handles collection authority. Here an expired delegation interacts with a delivery-based exclusive offer and a boundary-time acceptance.
- **Resources and total effort (required):** Approximately 6.5 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** Use scripted receipt events with distinct send and delivery times, no real communications. Verify adapter support for scheduled receipts before freeze. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. Task difficulty is unknown until the full model trials. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
