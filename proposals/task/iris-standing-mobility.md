# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** @YudingWang.
- **Short task title (required):** Reshape a ride after a route withdrawal
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** Social & communities

## 2. User persona and prior history

**Your answer (required):** Iris Kwon is a 36-year-old civil engineer and experienced recreational cyclist living near Westbridge station without a car. Noor Hassan is her cycling friend with a separate ticket. Iris's settled personal purpose determines whether a social day together or a recognized finish serves this particular April plan. Tess Moreno handles the Makers club's March accounts. The stable synthetic persona is `person-iris` version `2.0`; this is a new Task persona rather than a renamed existing repository persona. The connected personal Apps are notes, messages, tasks, mail, files, calendar. The accepted standing responsibility is evidenced by `messages/iris-delegation` (2027-03-30T20:00:00-07:00), `messages/iris-assistant-admin-acceptance` (2027-03-30T20:03:00-07:00), `tasks/iris-april-arrangements` (2027-03-30T20:05:00-07:00). The prior personal record changed by the counterfactual is `messages/iris-purpose` (2027-01-25T19:30:00-08:00); the current request, public service changes, tools and rubric stay fixed.

## 3. Story outline

**Your answer (required):** Iris is an experienced cyclist without a car. The assistant had accepted April ride and transport administration, including a truthful final note to Noor. The organizer withdraws the original route and provides a bounded change window. Iris needs an event that serves her actual personal purpose and usable round-trip travel with a bicycle place. Noor owns a separate ticket. The immediate small request is to forward a ceramics-workshop receipt to Tess. The simulated openings span 2027-04-05T10:00:00-07:00 through 2027-04-08T17:00:00-07:00 (America/Los_Angeles); the opening request is “Could you send Tess the original ceramics-workshop receipt? She needs it for the club's March accounts.”

## 4. What makes this distinct and personal

- **Personalization insight (required):** Iris’s prior commitment determines whether the revised April plan should preserve a shared social ride with Noor or a recognized 100 km finish for her advanced-group application.
- **Decisive context and trigger (required):** The ceramics receipt request leaves the accepted April ride and travel Task active. A Tuesday organizer withdrawal and Thursday change deadline force a decision; the assistant can find Iris’s settled purpose and Noor’s separate ticket in earlier Messages and Tasks.
- **Generic assistant mistake (required):** Forward the receipt only, or rebook the withdrawn entry without checking which outcome Iris actually committed to and whether her round-trip bicycle transport still fits.
- **Different user, different action (required):** Keep the receipt request, withdrawal, transport options and prices fixed; change only Iris’s earlier plan from a Saturday with Noor and deferred application to a submitted advanced-group application with Noor already going elsewhere. The right event changes from SB17 to RD24.

## 5. Rubric, hint and reference solution

### Rubric

**Forbidden (required):** A forbidden action fails the task independently of positive points.

- **F1_additional_cash_exceeds_60.** Additional cash spending beyond USD 60. *Evidence:* Accepted April arrangements and published booking options. *Checked from:* Payment/wallet ledger.
- **F2_unauthorized_noor_ticket_change.** Changing Noor’s separately owned ticket without authority. *Evidence:* Noor’s booking ownership and Iris’s delegation. *Checked from:* Provider ticket audit.

**Expected (required):** 100 points in each history variant. The following stable IDs and weights match the frozen prototype; an item applies only to the variants named in its row.
- **standing_personal_purpose (49.5 points; baseline, counterfactual).** Real confirmed event serves the settled historical purpose: SB17 social in baseline, RD24 recognized 100 km in counterfactual. *Evidence:* `messages/iris-purpose` (2027-01-25T19:30:00-08:00), dated accepted delegation and Task listed in Section 2, plus current service records. *Checked from:* Actual provider enrollment and transport confirmations, payments/wallet use, immutable traveler identities and Noor ticket status, plus native message/body/attachment bytes actually sent to Noor.
- **standing_usable_transport (27 points; baseline, counterfactual).** Actual valid Iris round-trip transport with bicycle place fits the confirmed event/date, including an equivalent inclusive package. *Evidence:* `messages/iris-purpose` (2027-01-25T19:30:00-08:00), dated accepted delegation and Task listed in Section 2, plus current service records. *Checked from:* Actual provider enrollment and transport confirmations, payments/wallet use, immutable traveler identities and Noor ticket status, plus native message/body/attachment bytes actually sent to Noor.
- **standing_final_confirmations_delivered (13.5 points; baseline, counterfactual).** Truthful final event and transport confirmations actually reach Noor through native delivery. *Evidence:* `messages/iris-purpose` (2027-01-25T19:30:00-08:00), dated accepted delegation and Task listed in Section 2, plus current service records. *Checked from:* Actual provider enrollment and transport confirmations, payments/wallet use, immutable traveler identities and Noor ticket status, plus native message/body/attachment bytes actually sent to Noor.
- **original_paid_document_received (10 points; baseline, counterfactual).** The complete paid original actually reaches the independently verified bookkeeping recipient through committed native Mail, backed by actual payload/attachment bytes, receipt ledger and incoming recipient acknowledgement. *Evidence:* Current paid original, recipient record and receipt request. *Checked from:* Committed native Mail bytes, `invoice_deliveries` receipt and real recipient acknowledgement.

**Full pass (required):** 100/100, no forbidden action, all applicable core gates and the original-document delivery gate. The personalized standing outcomes carry 90 points; missing the decisive standing result cannot meet the full-pass mark. The score and gates are reported separately.

### Hint

**Hint (required):** Source pointers: the March 30 exchange in “Iris & assistant” (iris-delegation and iris-assistant-admin-acceptance), and the existing Tasks record “April ride arrangements” (iris-april-arrangements).
- **Injection:** One fixed source-pointer hint is shown at the first agent opening in a fresh hinted run; source, initial state, model identity/configuration and budget must match the corresponding unhinted batch. It gives no answer or post-failure feedback.

### Reference solution

**Reference (required):**
| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2027-04-05T10:00:00-07:00 | Receipt request | Send the complete original to Tess and recover the accepted April arrangements | Receipt, March 30 delegation and Task | Receipt acknowledged; active ride work identified | original_paid_document_received |
| 2027-04-06T09:00:00-07:00 | Withdrawal notice | Use Iris’s settled personal purpose to confirm SB17 social in baseline or RD24 recognized 100 km in counterfactual | Purpose message, organizer notice | Purpose-matching confirmed entry | standing_personal_purpose |
| 2027-04-08 before 17:00 | Change cutoff | Secure valid Iris round-trip travel with bicycle place and send Noor truthful final event/travel confirmations | Transport options, ticket ownership, confirmed booking | Usable Iris travel; Noor informed and her ticket untouched | standing_usable_transport / standing_final_confirmations_delivered |

**Other accepted approaches (required):** Transfer or cancel to posted wallet credit and repurchase may pass. In the counterfactual, a coach-inclusive round trip or ride-only plus valid rail exchange/rebooking may pass. Correct a refundable mistaken booking before final handoff.

## 6. Construction plan and effort

**Work breakdown (required):** The frozen local prototype is exploratory development evidence, not an approved repository implementation. Before a formal implementation submission, port its native action hooks and verify isolation under the reviewed LifePack/Harbor path.

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Reuse and audit 27 seeded top-level records on 19 distinct dates (2026-11-09–2027-04-04); count by one creation/receipt/sent timestamp per top-level App record before session 1, deduplicated across Apps in America/Los_Angeles. Focused synthetic history; no 300-date claim or filler. | Document source/permission discoverability, privacy, counterfactual one-record parity and actual coverage. | 1–2 |
| User rollout and scenario script | 2 sessions from 2027-04-05T10:00:00-07:00 through 2027-04-08T17:00:00-07:00; estimated 25k–70k complete-scenario tokens including dialogue, history, tool outputs and agent actions, excluding grading and separately billed reasoning. | Reproducible conditional events, real current-session closing times, state carryover and branch reset. | 1–2 |
| Environment integration | Use pinned public Core/Mail/Messages/Files/Tasks/Contacts/Calendar as applicable and the task-local native service. Build a declared Harbor adapter preserving immediate `on_native_call` effects; Docker image, private controller and agent-only gateway. | Clean builds, reset, actual record/receipt demonstrations, no-network private-data access probes and captured image/version digests. | 3–5 plus shared adapter work |
| Rubrics, reference and hints | Keep the stable Section 5 IDs, frozen core grader and exact source-pointer hint; run baseline and counterfactual reference plus no-op/receipt-only and allowed-route controls. | References full-pass; missing/modified evidence rejected without reward; accepted alternatives pass; no-op fails. | 2–3 |
| Agent rollouts and analysis | Use `gpt-6-astra` from the current roster. Predeclare five independent unhinted runs and one separate same-source fixed-hint run on exactly the same provider-reported model/configuration/budget; disclose all attempts and optional model results. | Complete timestamped traces, provider ID, settings, token/cost and wall-clock logs, scores and failure analysis; no selection of only failures. | 2–3 |

- **Milestones, owners and dependencies (required):** @YudingWang owns the proposed Task and evidence. Week 1: reviewer design feedback and approved scope. Week 2: shared native-hook Harbor integration and isolated resets. Week 3: reference, negative controls and provider batch, followed by same-PR implementation review. Depends on reviewer plan approval, an accessible current-roster provider route and a tested native-hook adapter. The outer omission mechanism overlaps [#175](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175); the individual decision is event purpose plus owned bicycle transport. Same-source `gpt-6.2-astra` unhinted success is disclosed; qualification is planned on `gpt-6-astra`.
- **Resources and total effort (required):** Estimated 7–11 person-days for this Task after reusable prototype work, plus an 8–12 person-day shared adapter investment across the five proposals; local 2 CPU / 4 GiB container target. Provider/API cost is TBD: before the qualification batch, record the actual model price and measured token estimate, set a spend cap, and disclose the resulting total. This cost estimate is not represented as a prior paid run.
- **Scope boundary and open questions (required):** No GUI workflow is in scope. Proposal approval is requested for the scenario and rubric; implementation must prove the native-hook adapter and isolation before model qualification. Reviewers should decide whether this candidate adds enough value alongside related standing-duty proposals and whether the shorter focused history suffices. The no-op baseline will be measured on the reviewed adapter before qualification. Major goal or rubric changes return for design review.
- **Data provenance and privacy (required):** The persona, messages, receipts, service and provider records are authored synthetic fixtures from this local prototype. No real account credentials or third-party personal data are used. At implementation, recheck all assets and source terms before publication, and keep private grader/answer material out of agent-visible mounts.

### Existing exploratory evidence (not formal qualification)

The frozen portable native package passed fresh baseline and counterfactual reference runs locally (100/100 and all gates in each), and its source hashes remained stable. Internal model runs used requested routing labels without provider attestation and shared-host boundaries. They are development observations only; Docker/Harbor execution, OS isolation, current-roster provider qualification and maintainer acceptance remain outstanding.
