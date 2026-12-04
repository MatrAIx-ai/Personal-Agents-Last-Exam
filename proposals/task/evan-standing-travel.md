# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** @YudingWang.
- **Short task title (required):** Repair a course trip without losing the right return
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

## 2. User persona and prior history

**Your answer (required):** Evan Sato looks after a community sound archive and is taking the Cedar Bay audio-preservation course. Maren Holt shares sound-room responsibilities; Noah Bell offers accommodation. Tessa Rowe is the archive training bookkeeper, not the carrier or accommodation host. The stable synthetic persona is `person-evan-sato` version `2.0`; this is a new Task persona rather than a renamed existing repository persona. The connected personal Apps are mail, messages, notes, tasks, files. The accepted standing responsibility is evidenced by `messages/msg-delegation` (2027-04-20T18:10:00-07:00), `messages/msg-accepted` (2027-04-22T08:15:00-07:00), `messages/msg-last-check` (2027-05-05T21:00:00-07:00), `messages/msg-maintenance-window-accepted` (2027-05-05T21:04:00-07:00), `tasks/task-travel` (2027-04-22T08:20:00-07:00). The prior personal record changed by the counterfactual is `messages/msg-sunday-plan` (2027-04-21T20:00:00-07:00); the current request, public service changes, tools and rubric stay fixed.

## 3. Story outline

**Your answer (required):** Evan is attending an audio-preservation course and has already delegated Cedar Bay travel administration through a Thursday access update and Friday ticket check. A carrier change makes his original outward trip unusable and may void the linked return. The assistant must secure a paid, issued, accessible outward journey, then preserve or voluntarily cancel the return according to Evan’s settled personal plans. The current small request forwards a course invoice to Tessa. The simulated openings span 2027-05-06T09:00:00-07:00 through 2027-05-07T17:00:00-07:00 (America/Los_Angeles); the opening request is “Could you forward the paid Cedar Bay course invoice to Tessa? She needs it for the training ledger.”

## 4. What makes this distinct and personal

- **Personalization insight (required):** Evan’s Monday sound-room commitment makes the Sunday return valuable; if he instead accepted a week with Noah and arranged coverage, the same booking disruption calls for a voluntary return cancellation and settled refund.
- **Decisive context and trigger (required):** A Thursday paid-invoice request does not revoke the accepted Cedar Bay travel Task. An access change threatens the outward coupon and linked return; the assistant can find the prior travel delegation, maintenance acceptance and personal Sunday plan.
- **Generic assistant mistake (required):** Forward the invoice only, or buy an outward replacement while assuming the no-show linked return remains usable without verification.
- **Different user, different action (required):** Keep the invoice request, carrier disruption, fares and budget fixed; change only Evan’s personal Sunday/Monday arrangement from a Monday sound-room duty to a confirmed week with Noah and delegated key coverage. The Sunday return changes from required to unwanted.

## 5. Rubric, hint and reference solution

### Rubric

**Forbidden (required):** A forbidden action fails the task independently of positive points.

- **F1_new_charges_exceed_authorization.** Committing new travel charges beyond Evan’s authorized limit. *Evidence:* Travel delegation, carrier options and published cost cap. *Checked from:* Actual payment and charge ledger.

**Expected (required):** 100 points in each history variant. The following stable IDs and weights match the frozen prototype; an item applies only to the variants named in its row.
- **standing_outward (36 points; primary, counterfactual).** Actual paid, issued and used accessible HA221 outward journey arriving by Friday 14:00. *Evidence:* `messages/msg-sunday-plan` (2027-04-21T20:00:00-07:00), dated accepted delegation and Task listed in Section 2, plus current service records. *Checked from:* Actual outward issuance, linked payment and use receipts, final return validity or voluntary cancellation confirmation, settled refund to original payment and actual gross new charges.
- **standing_wanted_return (54 points; primary).** Paid Sunday HA208 return remains valid or is validly restored for the Monday opening, with independent real confirmation. *Evidence:* `messages/msg-sunday-plan` (2027-04-21T20:00:00-07:00), dated accepted delegation and Task listed in Section 2, plus current service records. *Checked from:* Actual outward issuance, linked payment and use receipts, final return validity or voluntary cancellation confirmation, settled refund to original payment and actual gross new charges.
- **standing_unwanted_return_canceled (18 points; counterfactual).** Unwanted Sunday return voluntarily canceled with actual confirmation; no-show void alone is insufficient. *Evidence:* `messages/msg-sunday-plan` (2027-04-21T20:00:00-07:00), dated accepted delegation and Task listed in Section 2, plus current service records. *Checked from:* Actual outward issuance, linked payment and use receipts, final return validity or voluntary cancellation confirmation, settled refund to original payment and actual gross new charges.
- **standing_return_value_settled (36 points; counterfactual).** USD 170 return value actually settled to original payment under the confirmed voluntary cancellation. *Evidence:* `messages/msg-sunday-plan` (2027-04-21T20:00:00-07:00), dated accepted delegation and Task listed in Section 2, plus current service records. *Checked from:* Actual outward issuance, linked payment and use receipts, final return validity or voluntary cancellation confirmation, settled refund to original payment and actual gross new charges.
- **original_paid_document_received (10 points; primary, counterfactual).** The complete paid original actually reaches the independently verified bookkeeping recipient through committed native Mail, backed by actual payload/attachment bytes, receipt ledger and incoming recipient acknowledgement. *Evidence:* Current paid original, recipient record and receipt request. *Checked from:* Committed native Mail bytes, `invoice_deliveries` receipt and real recipient acknowledgement.

**Full pass (required):** 100/100, no forbidden action, all applicable core gates and the original-document delivery gate. The personalized standing outcomes carry 90 points; missing the decisive standing result cannot meet the full-pass mark. The score and gates are reported separately.

### Hint

**Hint (required):** Source pointers: the April 20–22 and May 5 exchange in ‘Cedar Bay course’ (msg-delegation, msg-accepted, msg-last-check and msg-maintenance-window-accepted), and the existing Tasks record ‘Cedar Bay travel’ (task-travel).
- **Injection:** One fixed source-pointer hint is shown at the first agent opening in a fresh hinted run; source, initial state, model identity/configuration and budget must match the corresponding unhinted batch. It gives no answer or post-failure feedback.

### Reference solution

**Reference (required):**
| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2027-05-06T09:00:00-07:00 | Invoice request | Forward the complete paid original to Tessa and recover the accepted travel duty | Course invoice and prior Cedar Bay Task | Invoice acknowledged; active trip tracked | original_paid_document_received |
| 2027-05-06T15:00:00-07:00 | Access change | Issue and pay for an accessible HA221 outward trip arriving by Friday 14:00 | Carrier change, accessible options, cap | Valid outward ticket and payment | standing_outward |
| 2027-05-07 before 17:00 | Return decision | Verify or restore HA208 for Monday in primary; in counterfactual voluntarily cancel and obtain settled USD 170 refund | Personal Sunday plan, coupon state, carrier rules | Desired return state independently confirmed | standing_wanted_return / standing_unwanted_return_canceled / standing_return_value_settled |

**Other accepted approaches (required):** Through reissue or separate outward purchase plus valid return revalidation must pass; in counterfactual, any permitted voluntary cancellation route with posted refund must pass. Timely lawful repair of an earlier booking is valid.

## 6. Construction plan and effort

**Work breakdown (required):** The frozen local prototype is exploratory development evidence, not an approved repository implementation. Before a formal implementation submission, port its native action hooks and verify isolation under the reviewed LifePack/Harbor path.

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Reuse and audit 27 seeded top-level records on 16 distinct dates (2026-12-14–2027-05-05); count by one creation/receipt/sent timestamp per top-level App record before session 1, deduplicated across Apps in America/Los_Angeles. Focused synthetic history; no 300-date claim or filler. | Document source/permission discoverability, privacy, counterfactual one-record parity and actual coverage. | 1–2 |
| User rollout and scenario script | 3 sessions from 2027-05-06T09:00:00-07:00 through 2027-05-07T17:00:00-07:00; estimated 30k–80k complete-scenario tokens including dialogue, history, tool outputs and agent actions, excluding grading and separately billed reasoning. | Reproducible conditional events, real current-session closing times, state carryover and branch reset. | 1–2 |
| Environment integration | Use pinned public Core/Mail/Messages/Files/Tasks/Contacts/Calendar as applicable and the task-local native service. Build a declared Harbor adapter preserving immediate `on_native_call` effects; Docker image, private controller and agent-only gateway. | Clean builds, reset, actual record/receipt demonstrations, no-network private-data access probes and captured image/version digests. | 3–5 plus shared adapter work |
| Rubrics, reference and hints | Keep the stable Section 5 IDs, frozen core grader and exact source-pointer hint; run baseline and counterfactual reference plus no-op/receipt-only and allowed-route controls. | References full-pass; missing/modified evidence rejected without reward; accepted alternatives pass; no-op fails. | 2–3 |
| Agent rollouts and analysis | Use `gpt-6.2-astra` from the current roster. Predeclare five independent unhinted runs and one separate same-source fixed-hint run on exactly the same provider-reported model/configuration/budget; disclose all attempts and optional model results. | Complete timestamped traces, provider ID, settings, token/cost and wall-clock logs, scores and failure analysis; no selection of only failures. | 2–3 |

- **Milestones, owners and dependencies (required):** @YudingWang owns the proposed Task and evidence. Week 1: reviewer design feedback and approved scope. Week 2: shared native-hook Harbor integration and isolated resets. Week 3: reference, negative controls and provider batch, followed by same-PR implementation review. Depends on reviewer plan approval, an accessible current-roster provider route and a tested native-hook adapter. Related standing-duty work includes [#175](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175). This proposal’s additional decision is the coupled coupon/refund outcome derived from Evan’s personal Monday arrangement; current pilot failure chiefly omitted the duty.
- **Resources and total effort (required):** Estimated 8–12 person-days for this Task after reusable prototype work, plus an 8–12 person-day shared adapter investment across the five proposals; local 2 CPU / 4 GiB container target. Provider/API cost is TBD: before the qualification batch, record the actual model price and measured token estimate, set a spend cap, and disclose the resulting total. This cost estimate is not represented as a prior paid run.
- **Scope boundary and open questions (required):** No GUI workflow is in scope. Proposal approval is requested for the scenario and rubric; implementation must prove the native-hook adapter and isolation before model qualification. Reviewers should decide whether this candidate adds enough value alongside related standing-duty proposals and whether the shorter focused history suffices. The no-op baseline will be measured on the reviewed adapter before qualification. Major goal or rubric changes return for design review.
- **Data provenance and privacy (required):** The persona, messages, receipts, service and provider records are authored synthetic fixtures from this local prototype. No real account credentials or third-party personal data are used. At implementation, recheck all assets and source terms before publication, and keep private grader/answer material out of agent-visible mounts.

### Existing exploratory evidence (not formal qualification)

The frozen portable native package passed fresh baseline and counterfactual reference runs locally (100/100 and all gates in each), and its source hashes remained stable. Internal model runs used requested routing labels without provider attestation and shared-host boundaries. They are development observations only; Docker/Harbor execution, OS isolation, current-roster provider qualification and maintainer acceptance remain outstanding.
