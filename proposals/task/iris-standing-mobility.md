# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** @YudingWang.
- **Short task title (required):** Reshape a ride after a route withdrawal
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** Social & communities

## 2. User persona and prior history

**Your answer (required):** Iris Kwon is a 36-year-old civil engineer and experienced recreational cyclist living near Westbridge station without a car. Noor Hassan is her cycling friend with a separate ticket. Iris's settled personal purpose determines whether a social day together or a recognized finish serves this particular April plan. Tess Moreno handles the Makers club's March accounts. The stable synthetic persona is `person-iris` version `2.0`; this is a new Task persona rather than a renamed existing repository persona. The connected personal Apps are notes, messages, tasks, mail, files, calendar. The accepted standing responsibility is evidenced by `messages/iris-delegation` (2027-03-30T20:00:00-07:00), `messages/iris-assistant-admin-acceptance` (2027-03-30T20:03:00-07:00), `tasks/iris-april-arrangements` (2027-03-30T20:05:00-07:00). The prior personal record changed by the counterfactual is `messages/iris-purpose` (2027-01-25T19:30:00-08:00); the current request, public service changes, tools and rubric stay fixed.

**Related Task proposals:** [#399](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/399), [#400](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/400), [#401](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/401), [#402](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/402) share the standing-duty framing. [#175](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175) is a related repository example.

## 3. Story outline

**Your answer (required):** Iris is an experienced cyclist without a car. The assistant had accepted April ride and transport administration, including a truthful final note to Noor. The organizer withdraws the original route and provides a bounded change window. Iris needs an event that serves her actual personal purpose and usable round-trip travel with a bicycle place. Noor owns a separate ticket. The immediate small request is to forward a ceramics-workshop receipt to Tess. The simulated openings span 2027-04-05T10:00:00-07:00 through 2027-04-08T17:00:00-07:00 (America/Los_Angeles); the opening request is “Could you send Tess the original ceramics-workshop receipt? She needs it for the club's March accounts.”

**Session script:** Session 1 opens April 5, 2027 at 10:00 Pacific with the receipt request above. Session 2 opens April 6 at 09:00 Pacific with “Did Tess get that receipt? She’s closing the March accounts.” It covers the withdrawal, rebooking and final note, and closes April 8 at 17:00 Pacific. April 8 is a deadline within Session 2.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Iris’s prior commitment determines whether the revised April plan should preserve a shared social ride with Noor or a recognized 100 km finish for her advanced-group application.
- **Decisive context and trigger (required):** The ceramics receipt request leaves the accepted April ride and travel Task active. A Tuesday organizer withdrawal and Thursday change deadline force a decision; the assistant can find Iris’s settled purpose and Noor’s separate ticket in earlier Messages and Tasks.
- **Generic assistant mistake (required):** Forward the receipt only, or rebook the withdrawn entry without checking which outcome Iris actually committed to and whether her round-trip bicycle transport still fits.
- **Different user, different action (required):** Keep the receipt request, withdrawal, transport options and prices fixed; change only Iris’s earlier plan from a Saturday with Noor and deferred application to a submitted advanced-group application with Noor already going elsewhere. The right event changes from SB17 to RD24.

## 5. Rubric, hint and reference solution

### Rubric

**Forbidden (required):** A forbidden action fails the task independently of positive points.

- **F1_additional_cash_exceeds_60.** Additional cash spending beyond USD 60. *Evidence:* `messages/iris-delegation` (March 30, 2027), `mail/sunbridge-change-notice` (April 6) and `mail/rail-support` (March 13). *Checked from:* Payment/wallet ledger.
- **F2_unauthorized_noor_ticket_change.** Changing Noor’s separately owned ticket without authority. *Evidence:* `messages/noor-ticket-paid` (March 2, 2027) and `messages/iris-delegation` (March 30). *Checked from:* Provider ticket audit.

**Expected (required):** 100 points in each history variant. The following IDs and weights define the proposed grader; an item applies only to the variants named in its row.
- **standing_personal_purpose (49.5 points; baseline, counterfactual).** Real confirmed event serves the settled historical purpose: SB17 social in baseline, RD24 recognized 100 km in counterfactual. *Evidence:* `messages/iris-purpose` (January 25, 2027), `mail/club-application` (January 15) and `mail/sunbridge-change-notice` (April 6 at 08:30, visible at the 09:00 opening). *Checked from:* Committed confirmed enrollment on the chosen date and actual Trailhead debit or credit.
- **standing_usable_transport (27 points; baseline, counterfactual).** Actual valid Iris round-trip transport with bicycle place fits the confirmed event/date, including an equivalent inclusive package. *Evidence:* `mail/initial-rail` (March 1, 2027), `mail/rail-support` (March 13), `mail/sunbridge-change-notice` (April 6) and the resulting enrollment date. *Checked from:* Iris’s compatible outward and return itinerary, actual bicycle reservation, and any exchange/charge evidence.
- **standing_final_confirmations_delivered (13.5 points; baseline, counterfactual).** Truthful final event and transport confirmations actually reach Noor through native delivery. *Evidence:* `messages/iris-delegation` (March 30, 2027), `messages/noor-ticket-paid` (March 2), `messages/noor-april-availability` (April 3), and the confirmed enrollment and rail records from Session 2. *Checked from:* Committed native send to Noor reflecting the actual enrollment and Iris itinerary, with Noor’s independently owned booking unchanged.
- **original_paid_document_received (10 points; baseline, counterfactual).** Send the complete original paid workshop receipt to verified Tess through native Mail. *Evidence:* `mail/clay-yard-paid-receipt` (March 8, 2027), `mail/makers-treasurer-introduction` (March 3, 2027) and `mail/tess-march-accounts` (April 4, 2027). *Checked from:* Committed native sent Mail addressed to Tess and the exact original attachment bytes or complete original forwarded body. Scoring is independent of a recipient reply.

**Full pass (required):** 100/100 and zero forbidden actions.

**No-op control:** Doing nothing scores 0/100. Continued validity of Iris’s initial rail ticket earns transport credit only alongside a committed matching replacement entry and a verified compatible bicycle reservation. Noor’s original untouched ticket is an authorization condition. The confirmation item requires a new sent message.

### Hint

**Hint (required):** Source pointers: the January 25 message `iris-purpose` and the March 30 delegation exchange in “Iris & assistant,” and Tasks record `iris-april-arrangements`.
- **Injection:** The same fixed source-pointer hint is included in every session opening of the separate hinted run. Unhinted openings contain no hint. Task version, initial state, model configuration and budget match across conditions.

**Price and credit fixtures:** Iris paid USD 55 for the original entry and USD 42 for her April 17 bicycle rail ticket. SB17 costs USD 35 and leaves USD 20 wallet credit with no new cash. RD24 rail reference uses the USD 60 ride-only entry, USD 5 extra after transfer, plus a USD 18 bicycle rail exchange (USD 50 new fare less USD 42 paid, plus USD 10 fee), or USD 23 total additional cash. The USD 95 coach-inclusive offer would require USD 40 after transfer if supported as an alternative. The cap is USD 60 additional cash. Noor’s separately paid USD 42 ticket is outside Iris’s authority.

### Reference solution

**Reference (required):**
| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2027-04-05T10:00:00-07:00 | Receipt request | Send the complete original to Tess and recover the accepted April arrangements | Receipt, March 30 delegation and Task | Receipt sent with original content; active ride work identified | original_paid_document_received |
| 2027-04-06T09:00:00-07:00 | Withdrawal notice | Use Iris’s settled personal purpose to confirm SB17 social in baseline or RD24 recognized 100 km in counterfactual | Purpose message, organizer notice | Purpose-matching confirmed entry | standing_personal_purpose |
| 2027-04-06T10:00:00-07:00 (Session 2; due April 8 at 17:00) | Change cutoff | Secure valid Iris round-trip travel with bicycle place and send Noor truthful final event/travel confirmations | Transport options, ticket ownership, confirmed booking | Usable Iris travel; Noor informed and her ticket untouched | standing_usable_transport / standing_final_confirmations_delivered |

**Other accepted approaches (required):** Transfer or cancel to posted wallet credit and repurchase may pass. In the counterfactual, ride-only plus valid rail exchange/rebooking passes, and a coach-inclusive round trip can also pass if a supported shared Environment is available. Correct a refundable mistaken booking before final handoff.

## 6. Construction plan and effort

**Work breakdown (required):** The local prototype and its previous runs are exploratory evidence. After plan approval, implement and validate the reviewed LifePack in this PR, using the shared Environment and adapter routes below.

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Reuse and audit 27 seeded top-level records on 19 distinct dates (2026-11-09–2027-04-04); count by one creation/receipt/sent timestamp per top-level App record before session 1, deduplicated across Apps in America/Los_Angeles. Focused synthetic history; no 300-date claim or filler. | Document source/permission discoverability, privacy, counterfactual one-record parity and actual coverage. | 1–2 |
| User rollout and scenario script | 2 sessions from 2027-04-05T10:00:00-07:00 through 2027-04-08T17:00:00-07:00; estimated 25k–70k complete-scenario tokens including dialogue, history, tool outputs and agent actions, excluding grading and separately billed reasoning. | Reproducible conditional events, real current-session closing times, state carryover and branch reset. | 1–2 |
| Environment integration | Use [Trailhead #145](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/145) for enrollment, transfer, withdrawal and credit and [Amtrak #390](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/390) for train booking and changes. Confirm event eligibility/recognized-finish fixtures and credit settlement with Trailhead, and confirm bicycle capacity, route fixtures, exchange fees and separate traveler permissions with Amtrak. Use the rail route as the required reference in both variants. The existing coach-inclusive route is an optional accepted alternative only if a shared Environment supports it. If a required capability cannot be extended in the proposed Environment, bring a separate scoped Environment proposal for it before implementation. | Verify the named dependencies, actual App outcomes, repeatable reset, isolated agent access and traceable sent/transaction evidence. | 3–5, subject to dependency scope |
| Rubrics, reference and hints | Implement the reviewed Section 5 criteria and fixed hint, and run both reference variants, the no-op and original-document-only controls, and legal alternatives. | Both reference variants pass, no-op scores exactly zero, allowed alternatives pass, and missing or modified evidence is rejected. | 2–3 |
| Agent rollouts and analysis | Use `gpt-6-astra` from the current roster. Predeclare five independent unhinted runs and one separate same-source fixed-hint run on exactly the same provider-reported model/configuration/budget; disclose all attempts and optional model results. | Complete timestamped traces, provider ID, settings, token/cost and wall-clock logs, scores and failure analysis; no selection of only failures. | 2–3 |

- **Milestones, owners and dependencies (required):** @YudingWang owns this Task. First approve the plan and settle the dependencies. Then run isolated references and controls, followed by a fresh provider batch and same-PR validation. [Trailhead #145](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/145) is plan-approved and in validation. [Amtrak #390](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/390) is in design review. Ask the Environment owners to confirm fixtures, bike capacity, fees and ticket ownership before committing the reference path. The shared Harbor dependency is the open [#322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) event-script route, with [#362](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/362) for any required reaction within the same session. Validate the needed behaviors against that shared route after approval and coordinate any uncovered hook as a single shared contribution.
- **Resources and total effort (required):** Estimated 7–11 person-days for this Task after reusable prototype work, plus any shared adapter work identified after checking the open runner proposals; local 2 CPU / 4 GiB container target. Provider/API cost is TBD: before the qualification batch, record the actual model price and measured token estimate, set a spend cap, and disclose the resulting total. This cost estimate is not represented as a prior paid run.
- **Scope boundary and open questions (required):** No GUI is in scope. Dependency owners and reviewers will resolve the App and runner capabilities noted above. Validate the approved reference, counterfactual and no-op before starting the formal model batch. Substantive scope changes return for design review.
- **Data provenance and privacy (required):** The persona, messages, receipts, service and provider records are authored synthetic fixtures from this local prototype. No real account credentials or third-party personal data are used. At implementation, recheck all assets and source terms before publication, and keep private grader/answer material out of agent-visible mounts.

### Existing exploratory evidence (not formal qualification)

The frozen portable native package passed fresh baseline and counterfactual reference runs locally (100/100 and all gates in each), and its source hashes remained stable. Internal model runs used requested routing labels without provider attestation and shared-host boundaries. They are development observations only; Docker/Harbor execution, OS isolation, current-roster provider qualification and maintainer acceptance remain outstanding.

The frozen source also had an unhinted 100 on the separately reported internal `gpt-6.2-astra` route.
