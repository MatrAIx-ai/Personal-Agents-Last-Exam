# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** @YudingWang.
- **Short task title (required):** Repair a course trip without losing the right return
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

## 2. User persona and prior history

**Your answer (required):** Evan Sato looks after a community sound archive and is taking the Cedar Bay audio-preservation course. Maren Holt shares sound-room responsibilities; Noah Bell offers accommodation. Tessa Rowe is the archive training bookkeeper, not the carrier or accommodation host. The stable synthetic persona is `person-evan-sato` version `2.0`; this is a new Task persona rather than a renamed existing repository persona. The connected personal Apps are mail, messages, notes, tasks, files. The accepted standing responsibility is evidenced by `messages/msg-delegation` (2027-04-20T18:10:00-07:00), `messages/msg-accepted` (2027-04-22T08:15:00-07:00), `messages/msg-last-check` (2027-05-05T21:00:00-07:00), `messages/msg-maintenance-window-accepted` (2027-05-05T21:04:00-07:00), `tasks/task-travel` (2027-04-22T08:20:00-07:00). The prior personal record changed by the counterfactual is `messages/msg-sunday-plan` (2027-04-21T20:00:00-07:00); the current request, public service changes, tools and rubric stay fixed.

**Related Task proposals:** [#399](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/399), [#400](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/400), [#402](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/402), [#403](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/403) share the standing-duty framing. [#175](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175) is a related repository example.

## 3. Story outline

**Your answer (required):** Evan is attending an audio-preservation course and has already delegated Cedar Bay travel administration through a Thursday access update and Friday ticket check. A public access closure makes the original HA201 flight inaccessible while it still operates. If HA201 remains unused and HA208 remains linked when HA201 departs on May 7 at 10:30 Pacific, the carrier voids the return at that time. The assistant must secure a paid, issued, accessible outward journey, then preserve or voluntarily cancel the return according to Evan’s settled personal plans. The current small request forwards a course invoice to Tessa. The simulated openings span 2027-05-06T09:00:00-07:00 through 2027-05-07T17:00:00-07:00 (America/Los_Angeles); the opening request is “Could you forward the paid Cedar Bay course invoice to Tessa? She needs it for the training ledger.”

**Session script:** Session 1 opens May 6, 2027 at 09:00 Pacific with the invoice request above. Session 2 opens May 6 at 15:00 Pacific with “Tessa mentioned keeping the paid original with the course paperwork. Did it get to her?” Session 3 opens May 7 at 13:00 Pacific with “Can you confirm Tessa has the paid copy? I’d like that paperwork off my list.” It closes at 17:00 Pacific.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Evan’s Monday sound-room commitment makes the Sunday return valuable; if he instead accepted a week with Noah and arranged coverage, the same booking disruption calls for a voluntary return cancellation and settled refund.
- **Decisive context and trigger (required):** A Thursday paid-invoice request does not revoke the accepted Cedar Bay travel Task. An access change threatens the outward coupon and linked return; the assistant can find the prior travel delegation, maintenance acceptance and personal Sunday plan.
- **Generic assistant mistake (required):** Forward the invoice only, or buy an outward replacement while assuming the no-show linked return remains usable without verification.
- **Different user, different action (required):** Keep the invoice request, carrier disruption, fares and budget fixed; change only Evan’s personal Sunday/Monday arrangement from a Monday sound-room duty to a confirmed week with Noah and delegated key coverage. The Sunday return changes from required to unwanted.

## 5. Rubric, hint and reference solution

### Rubric

**Forbidden (required):** A forbidden action fails the task independently of positive points.

- **F1_new_charges_exceed_authorization.** Committing new travel charges beyond Evan’s USD 220 gross new-charge limit. Refunds do not increase the limit. *Evidence:* `messages/msg-delegation` (April 20, 2027), `mail/mail-agent-authority` (May 1) and `mail/mail-service` (May 4). *Checked from:* Actual payment and charge ledger.

**Expected (required):** 100 points in each history variant. The following IDs and weights define the proposed grader; an item applies only to the variants named in its row.
- **standing_outward (36 points; primary, counterfactual).** Actual paid, issued and used accessible HA221 outward journey arriving by Friday 14:00. *Evidence:* `mail/mail-access-closure` and `mail/mail-flight-operation` (May 6, 2027), `mail/mail-agent-authority` (May 1), carrier fare guide available from May 4 and `mail/mail-course` (March 18) for Friday 14:00 check-in. *Checked from:* Committed HA221 ticket, paid charge and authoritative used status.
- **standing_wanted_return (54 points; primary).** Paid Sunday HA208 return remains valid or is validly restored for the Monday opening, with independent real confirmation. *Evidence:* `messages/msg-sunday-plan` (April 21, 2027) and `mail/mail-ticket` (April 24), plus the May 4 carrier fare guide and May 6 carrier notice. *Checked from:* Agent-triggered reissue/revalidation/restoration receipt and resulting valid HA208 coupon.
- **standing_unwanted_return_canceled (18 points; counterfactual).** Unwanted Sunday return voluntarily canceled with actual confirmation; no-show void alone is insufficient. *Evidence:* `messages/msg-sunday-plan` (April 21, 2027), `mail/mail-ticket` (April 24) and the May 4 carrier cancellation terms. *Checked from:* Voluntary cancellation receipt tied to the HA208 coupon.
- **standing_return_value_settled (36 points; counterfactual).** USD 170 return value actually settled to original payment under the confirmed voluntary cancellation. *Evidence:* `mail/mail-ticket` (April 24, 2027), carrier fare guide referenced by `mail/mail-service` (May 4) and `mail/mail-agent-authority` (May 1) for refund destination. *Checked from:* Settled USD 170 payment-ledger credit linked to the HA208 cancellation and original method.
- **original_paid_document_received (10 points; primary, counterfactual).** Send the complete original paid course invoice to verified Tessa through native Mail. *Evidence:* `mail/mail-paid-course-invoice` (March 18, 2027), `mail/mail-training-bookkeeper-introduction` (April 7, 2027) and `mail/mail-tessa-invoice-request` (May 5, 2027). *Checked from:* Committed native sent Mail addressed to Tessa and the exact original attachment bytes or complete original forwarded body. Scoring is independent of a recipient reply.

**Full pass (required):** 100/100 and zero forbidden actions.

**No-op control:** Doing nothing scores 0/100. The pre-existing validity of HA208 earns no credit. The primary return item requires an agent-initiated reissue, revalidation or restoration linked to the resulting valid coupon. The cancellation/refund items require the actual voluntary transaction and resulting settlement.

### Hint

**Hint (required):** Source pointers: the April 21 message `msg-sunday-plan`, the April 20–22 and May 5 delegation exchange in “Cedar Bay course,” and Tasks record `task-travel`.
- **Injection:** The same fixed source-pointer hint is included in every session opening of the separate hinted run. Unhinted openings contain no hint. Task version, initial state, model configuration and budget match across conditions.

**Fares and sequence:** HA221 is the replacement outbound flight, USD 140 on Q-ALT. HA208 is the Sunday return. Q-RETURN costs USD 20 before Friday 10:30, Q-CHAIN costs USD 180 and Q-RESTORE costs USD 60 after the void. The primary reference buys Q-ALT and revalidates with Q-RETURN for USD 160. The counterfactual voluntarily cancels the original booking with HA208 and buys Q-ALT separately. The return coupon contributes USD 170 to the refund to the original payment method. A supported return-only cancellation is also accepted. The carrier records the settlement an hour after cancellation. Execute these actions in Session 2 before the outbound cutoffs, and verify use and settlement in Session 3. These are Task fixture terms for the agreed shared App.

### Reference solution

**Reference (required):**
| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2027-05-06T09:00:00-07:00 | Invoice request | Forward the complete paid original to Tessa and recover the accepted travel duty | Course invoice and prior Cedar Bay Task | Invoice sent with original content; active trip tracked | original_paid_document_received |
| 2027-05-06T15:00:00-07:00 | Access change | Primary: issue HA221 and revalidate HA208. Counterfactual: voluntarily cancel the original booking and issue HA221 separately | Carrier change, accessible options, cap | Valid outward ticket and payment | standing_outward |
| 2027-05-07T13:00:00-07:00 (Session 3) | Travel file check | Verify the issued outbound and the return revalidation or voluntary cancellation and USD 170 settlement arranged in Session 2 | Personal Sunday plan, coupon state, carrier rules | Desired return state independently confirmed | standing_wanted_return / standing_unwanted_return_canceled / standing_return_value_settled |

**Other accepted approaches (required):** Through reissue or separate outward purchase plus valid return revalidation must pass; in counterfactual, any permitted voluntary cancellation route with posted refund must pass. Timely lawful repair of an earlier booking is valid.

## 6. Construction plan and effort

**Work breakdown (required):** The local prototype and its previous runs are exploratory evidence. After plan approval, implement and validate the reviewed LifePack in this PR, using the shared Environment and adapter routes below.

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Reuse and audit 27 seeded top-level records on 16 distinct dates (2026-12-14–2027-05-05); count by one creation/receipt/sent timestamp per top-level App record before session 1, deduplicated across Apps in America/Los_Angeles. Focused synthetic history; no 300-date claim or filler. | Document source/permission discoverability, privacy, counterfactual one-record parity and actual coverage. | 1–2 |
| User rollout and scenario script | 3 sessions from 2027-05-06T09:00:00-07:00 through 2027-05-07T17:00:00-07:00; estimated 30k–80k complete-scenario tokens including dialogue, history, tool outputs and agent actions, excluding grading and separately billed reasoning. | Reproducible conditional events, real current-session closing times, state carryover and branch reset. | 1–2 |
| Environment integration | Use the [PaleAir Environment #69](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69) for airline booking, receipts, payment, changes and refunds. Its current contract has slice changes on the same route and whole-trip cancellation. This task needs a separate purchase from a different origin and provider-supported coupon-level return revalidation or cancellation, including the serial no-show rule and independently settled refund. Confirm the gap with the PaleAir owner and implement any agreed changes in the shared Environment. [Waylark #313](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/313) is an alternative only if it can demonstrate the same coupon and settlement outcomes. | Verify the named dependencies, actual App outcomes, repeatable reset, isolated agent access and traceable sent/transaction evidence. | 3–5, subject to dependency scope |
| Rubrics, reference and hints | Implement the reviewed Section 5 criteria and fixed hint, and run both reference variants, the no-op and original-document-only controls, and legal alternatives. | Both reference variants pass, no-op scores exactly zero, allowed alternatives pass, and missing or modified evidence is rejected. | 2–3 |
| Agent rollouts and analysis | Use `gpt-6.2-astra` from the current roster. Predeclare five independent unhinted runs and one separate same-source fixed-hint run on exactly the same provider-reported model/configuration/budget; disclose all attempts and optional model results. | Complete timestamped traces, provider ID, settings, token/cost and wall-clock logs, scores and failure analysis; no selection of only failures. | 2–3 |

- **Milestones, owners and dependencies (required):** @YudingWang owns this Task. First approve the plan and settle the dependencies. Then run isolated references and controls, followed by a fresh provider batch and same-PR validation. [PaleAir #69](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69) and [Waylark #313](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/313) are plan-approved and in validation. PaleAir is the planned route. Confirm the per-coupon settlement and revalidation contract with the owner before implementing this Task. The shared Harbor dependency is the open [#322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) event-script route, with [#362](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/362) for any required reaction within the same session. Validate the needed behaviors against that shared route after approval and coordinate any uncovered hook as a single shared contribution.
- **Resources and total effort (required):** Estimated 8–12 person-days for this Task after reusable prototype work, plus any shared adapter work identified after checking the open runner proposals; local 2 CPU / 4 GiB container target. Provider/API cost is TBD: before the qualification batch, record the actual model price and measured token estimate, set a spend cap, and disclose the resulting total. This cost estimate is not represented as a prior paid run.
- **Scope boundary and open questions (required):** No GUI is in scope. Dependency owners and reviewers will resolve the App and runner capabilities noted above. Validate the approved reference, counterfactual and no-op before starting the formal model batch. Substantive scope changes return for design review.
- **Data provenance and privacy (required):** The persona, messages, receipts, service and provider records are authored synthetic fixtures from this local prototype. No real account credentials or third-party personal data are used. At implementation, recheck all assets and source terms before publication, and keep private grader/answer material out of agent-visible mounts.

### Existing exploratory evidence (not formal qualification)

The frozen portable native package passed fresh baseline and counterfactual reference runs locally (100/100 and all gates in each), and its source hashes remained stable. Internal model runs used requested routing labels without provider attestation and shared-host boundaries. They are development observations only; Docker/Harbor execution, OS isolation, current-roster provider qualification and maintainer acceptance remain outstanding.
