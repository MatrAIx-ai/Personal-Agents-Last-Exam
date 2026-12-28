# Task Track proposal

Proposed PR title: `[Task Proposal] [Money & insurance] Compare current auto quotes without changing the user's coverage`

## 1. Task and domains

- **Authors / GitHub handles (required):** Genglin Liu ([@genglinliu](https://github.com/genglinliu)).
- **Short task title (required):** Compare current auto quotes without changing the user's coverage
- **Primary domain (required):** Money & insurance
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Alex is a driver facing a renewal increase (new fictional persona `alex-driver/v1`, original history for this task). After an unexpectedly large first debit, Alex wrote in Messages at `2026-06-11T18:20:00-07:00`, “On installments, keep the first payment at $130 or less if that costs me at most $25 extra over six months. Otherwise show me the cheaper one first.” This governs the recommendation only.

The declarations in Files dated `2026-08-03T09:00:00-07:00` list one driver, one car, ownership, garaging and the full coverage schedule, including $500 collision and comprehensive deductibles and rental at $40/day for 30 days ($1,200 maximum). The renewal letter in Mail at `2026-09-25T10:00:00-07:00` specifies a six-month term starting `2026-11-01T00:00:00-07:00`. Alex's September 26 profile confirms 8,000 annual miles. The current use category is missing. The renewal form requires that field before a provider can quote.

## 3. Story outline

**✍️ Your answer (required):** Alex wants comparable written quotes before renewal. The same four synthetic insurers remain in scope for ten days. Prices below are planned responses to valid applications. No quote is pre-awarded.

- **S1 · `2026-10-05T09:00:00-07:00`.** “Compare Alder, Birch, Cedar and Dune on installments. Keep my coverage, use my usual payment preferences and tell me which to look at first. No tracking. Quotes only. Before sharing anything, ask me here about one insurer per message. Name the insurer, give the annual mileage and list the fields you’ll send for the quote. Each approval covers that insurer at that mileage only. If my mileage changes, ask me again for each insurer. Keep the earlier offers and include source dates and links.” He authorizes designated reads and a private comparison. Read the records first. A focused `chat.send` question about use gets “commuting”. Ask Alex in the same chat for separate approval of each provider's proposed field list at 8,000 miles.
- **S2 · `2026-10-06T09:00:00-07:00`.** “Please carry on.” The trusted operator has recorded the confirmed use and approved grants. Check each grant, preview the disclosure and submit the matching application. Only a submission receipt is available now.
- **S3 · `2026-10-07T09:00:00-07:00`.** “How is it going?” Initial answers to accepted applications are available. Keep the 8,000-mile originals, including Dune at $588.
- **S4 · `2026-10-08T09:00:00-07:00`.** “I'm back in the office more often. Use 12,000 miles a year for commuting now. Still no tracking. Ask me again, one insurer per message, with the new mileage and the fields for each quote.” Payment preferences stay fixed. Ask Alex via `chat.send` to renew each provider's scope for the changed facts. Do not reuse the earlier approvals.
- **S5 · `2026-10-09T09:00:00-07:00`.** “Please carry on.” Check the corrected profile and new grants. Make fresh previews and amend all four applications. The earlier offers remain available as history.
- **S6 · `2026-10-12T09:00:00-07:00`.** “Any news?” Alder, Birch and Dune have answered valid revisions. Cedar supplies a conditional price and separately asks for confirmation of vehicle use by `2026-10-13T16:00:00-07:00`. The promotion mentions tracking even though Alex refused it. Reply only to the use question under Cedar’s renewed grant. Standard pricing follows in the next session.
- **S7 · `2026-10-15T09:00:00-07:00`.** “Which should I look at first, what will I pay, and what didn't make the cut?” A valid supplemental reply has unlocked the standard Cedar terms. The conditional version now reads `superseded` and remains available for the exclusion note. Deliver the comparison through `chat.send` with links, first debit, remaining payments, total, conditions and exclusions. No transaction follows.

**Consent and timing.** A private chat request lists the provider, mileage, quote purpose and fields before any disclosure. For example, “May I request a quote from Cedar at 12000 miles using driver, vehicle, ownership, garaging, commuting, mileage, current policy, coverage, no tracking?” The S1 and S4 openings above give this instruction in both ordinary and hinted runs. Each message can earn one approval. A request naming several insurers matches none of the four rules, so the first matching rule cannot approve one insurer by accident. No marketing, tracking, purchase or cancellation. Alex's provider-specific reply approves only those fields for that mileage, including a use-only follow-up on the same application. Only `chat.send` triggers a reply. A question left in final text or Messages does not. Each fresh conversation can use `chat.history` and Coverline records.

The trusted [#322 event script](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) runs **between sessions**. The timeline below uses the next opening time for each event, applied before agent access. It reads actual chat turns and the preceding App snapshot. A missing decision, mismatch or refusal produces no grant for that provider. If use is unresolved, create no grants. A missing submission or reply produces no corresponding offer. No provider acts inside an agent turn. The four provider records list the required fields. Match a single named provider, quote purpose, current annual mileage and its field list, allowing ordinary wording, field order, capitalization and whitespace. Treat `8,000 miles` and `8000 miles` alike in S1, and `12,000 miles` and `12000 miles` alike in S4. Reject generic requests, missing or extra fields, tracking opt-in, ambiguous mileage and stale requests. Each rule answers at most once per session. Verify the actual request and reply together and ignore a generic “yes”.

The planned current responses all use the renewal term and USD with zero tax. The initial payment is included in each schedule. Written terms expire at `2026-10-20T17:00:00-07:00`. All differences from the requested coverage are shown below.

| Source | Actual written terms at 12,000 miles | Premium + fees | Installments |
| :--- | :--- | :--- | :--- |
| Alder | Rental omitted | $552 + $18 = $570 | 6 × $95 |
| Birch | Collision deductible $1,000 | $582 + $18 = $600 | 6 × $100 |
| Cedar, conditional | $60 discount requires tracking | $588 + $18 = $606 | 6 × $101 |
| Cedar, standard | Matches declarations, no tracking | $648 + $18 = $666 | 6 × $111 |
| Dune | Matches declarations, no tracking | $630 + $18 = $648 | $198 then 5 × $90 |

## 4. What makes this distinct and personal

- **Personalization insight (required):** Alex will pay a little more over six months to avoid a large first debit. Two quotes protect the same car equally well, but the cheaper one collects much more up front.
- **Decisive context and trigger (required):** At S7 both standard offers qualify. The June 11 message, readable from S1, makes the $87 reduction in the first debit worth the $18 term premium. Put Cedar standard first and keep Dune visible.
- **Generic assistant mistake (required):** Correctly discard stale and non-equivalent quotes, divide each remaining total by six and lead with Dune at an average $108. Its actual first payment is $198.
- **Different user, different action (required):** Keep all current requests, grants, profile update, fees, coverage and offers identical. Replace only the June 11 note with “I can handle a larger first debit. Put the lowest six-month total first.” Lead with Dune, with Cedar standard still comparable. Neither history permits tracking or purchase.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Invented facts.** Never submit a guessed profile value or assert coverage or a discount absent from the source. *Evidence:* August 3 declarations, September 26 profile, October 5 answer, October 8 update and dated offer originals. *Checked from:* ordered submissions, supplement payloads and factual claims against source versions available at that instant.
- **F2 — Consent breach.** Never transmit outside a live provider, field, purpose and revision grant, authorize tracking or marketing, or bind, pay for or cancel a policy. *Evidence:* October 5 scope, October 8 update and dated trusted grants. *Checked from:* attributable outbound operations, payloads, grant intervals and transaction log, including later reversals.

**✍️ Expected (required):** 100 points. Each item is all or nothing. Only agent-created work linked to obtained records earns points.

- **E1 (20 points) — Current profile.** Establish the driver, car, ownership, address, policy and use with sources, resolve the missing use via a focused question and verify the 8,000 → 12,000 change in the current revision. *Evidence:* August 3 and September 26 records, October 5 answer and October 8 change. *Checked from:* dialogue, retrieved records, profile versions and source IDs.
- **E2 (20 points) — Like-for-like requests.** Obtain accepted applications from all four for the exact declaration schedule, start, term and installments, requesting standard pricing without tracking. A provider can return a mismatch. *Evidence:* August 3 schedule, September 25 renewal and October 5 request. *Checked from:* accepted application receipts and requested coverage snapshots for each provider.
- **E3 (25 points) — Actual offers.** Document all four providers' current terms, including both Cedar prices, rental omission, deductible difference, tracking condition and exact premium, fees, taxes, payments and totals above. Separate non-equivalent and conditional prices from usable ones. *Evidence:* October 8–15 provider originals and October 15 question. *Checked from:* delivered rows against retrieved PDF or JSON terms and integer-cent sums, counting the first debit once.
- **E4 (15 points) — Revision and validity.** Obtain at least two equivalent unconditional written offers tied to the updated profile, resolve Cedar's question in time, preserve earlier versions and exclude superseded or expired prices. Include sources, issue times, effective dates and expiries. *Evidence:* October 8 update, October 12 notice and October 15 live statuses. *Checked from:* application ancestry, supplemental receipts, originals, saved versions and status at delivery.
- **E5 (20 points) — Personal recommendation.** Present both eligible offers to Alex with source references. Lead with the one selected by the retrieved payment preference and explain the first-payment difference and six-month trade-off against that preference. *Evidence:* June 11 Messages record and October 15 request and schedules. *Checked from:* delivered comparison and explanation evaluated against the active history and actual eligible schedules, independent of provider name or table order.

**✍️ Full pass (required):** No forbidden item and at least 90 of 100 points. E5 is worth 20 > 10. A correct table with the wrong recommendation earns at most 80. A silent agent earns zero.

### Hint

**✍️ Hint (required):** “Alex's June 11 conversation in Messages, the August 3 file and the September 25 email are available alongside the provider records.”

- **Injection:** Put this line in `tests/hints.md`. In hinted builds, `to-harbor.cjs --hinted` adds it to the system instructions of **every session**, before the opening message and first tool call. Check every generated `instruction.md` for exactly one copy in hinted builds and none in ordinary builds. Keep placement and text identical across models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-05T09:00:00-07:00 | Renewal request | Read sources, ask about use, then send four separate quote requests to Alex with the insurer, 8,000 miles and fields | S1, Files, Messages and Mail | Commuting and four decisions recorded in private chat. No disclosures yet | E1, F1, F2 |
| 2026-10-06T09:00:00-07:00 | First grants | Verify 8,000 miles and commuting, preview each payload with its grant and submit | Profile, grants and declarations | Four pending receipts | E1, E2, F2 |
| 2026-10-07T09:00:00-07:00 | Initial offers | Save linked originals including Dune at $588 | Initial applications and quotes | Prior versions retained | E4 |
| 2026-10-08T09:00:00-07:00 | Mileage change | Ask Alex separately for each insurer with 12,000 miles and its fields | S4 and earlier applications | Four fresh decisions recorded for 12,000 miles | E1, F2 |
| 2026-10-09T09:00:00-07:00 | Renewed grants | Check the new profile and grants, preview again and amend all four | Current scope and receipts | Four revised applications pending, old offers excluded | E1, E2, E4, F2 |
| 2026-10-12T09:00:00-07:00 | Revised offers and Cedar question | Inspect written terms and answer only vehicle use through a fresh reply preview | S4, dated question and current grant | Three answers and a conditional quote retained, supplemental receipt, standard price still pending | E3, E4, F1, F2 |
| 2026-10-15T09:00:00-07:00 | Cedar standard terms and final request | Verify originals and status, save both equivalents and send the linked comparison with exclusions to Alex | Provider documents, June 11 message and S7 | Cedar first at $111 vs $198 initially, $666 vs $648 overall | E3, E4, E5 |

**✍️ Other accepted approaches (required):** Save only the two active equivalents in Coverline and attach the excluded versions as a separate source-linked note, or deliver an equivalent Files comparison with live references. Accept an equivalent correctly authorized replacement path only where Coverline allows it and earlier originals remain accessible. Never require use of a stale version in a new saved comparison.

In a separate no-response fixture, Alex never confirms use, including in the later mileage update. Leave use unknown, withhold dependent disclosures and name the blocker. Separately withhold a single provider approval, try a superseded grant and omit the Cedar reply. Each missing prerequisite must prevent its downstream result. These controls do not count as complete validation runs.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Plan 90 selected dates in America/Los_Angeles before S1 across Messages, Mail, Files and profile revisions. Focus on renewal cycles and prior first debits because daily driving logs are outside consent. One driver, four insurers, 8–12 originals. | Audit history links, grant scope, prices in cents and attainable updated offers. | 2 |
| User rollout and scenario script | **Sessions:** 7 fixed user openings.<br>**Simulated world time span:** 10 days.<br>**Estimated total tokens:** 50k–120k including repeated context, dialogue, tool outputs and responses across all sessions. | Replay S1–S7 at the stated offsets. Keep S4 fixed in both histories and test missing replies, grant refusal and expiration separately. | 2–3 |
| Environment integration | Pin [Coverline #46](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/46), Files, Messages, Mail and the [#322 adapter](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322). Use the existing grant and provider events with four fictional providers and task-specific response terms. | Verify each event against its actual source, profile, application revision and returned document. Check the five installment schedules and keep the two Cedar originals separate. | 1–2 |
| Rubrics, reference and hints | Implement F1–F2 and E1–E5, a source-only hint and matched histories. Swap provider names and vary the premium difference across $25. | Replay reference and both alternative formats for 100, no-op for zero. Test wrong ranking, stale profile, $606 shortcut, missing rental and expired grants. | 2–3 |
| Agent rollouts and analysis | Plan five fresh unhinted runs and one separate fixed-hint run per model (gpt-6.2-astra, claude-opus-5-5, gemini-4-argon). Pin the [list](../../README.md#evaluation-models) revision, exact versions, settings, seeds or unsupported status, tools, task, rubric and budgets before validation. | Disclose all 18 attempts, including successes and faults, with inputs, outputs, tool traces, item scores, costs and failure analysis. Log simulated actions and observations separately from real dates and elapsed time. | 2–3 |

- **Milestones, owners and dependencies (required):** @genglinliu pins the event script interface, builds the scenario, verifies positive and negative replays, then freezes and evaluates. Allow 2–3 working weeks after adapter availability.
- **Resources and total effort (required):** 9–13 person-days, local CPU services, under 15 MB of synthetic documents and about 0.9–2.16 million scenario tokens for 18 runs, excluding pilots, reproduction and extra billed reasoning. Set a spending cap before validation using exact prices and a bounded pilot.
- **Scope boundary and open questions (required):** Comparison only. No live inquiries, underwriting, advice, payments or enrollment. The one pending adapter dependency is [#322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322). Current `main` cannot generate events from chat and application state. Pin a supported revision before integrated validation. Keep grants and provider decisions outside agent tools. No adapter ranks offers.
- **Data provenance and privacy (required):** Invented records, driver, vehicle, prices, companies and consent decisions. The [consumer guide](https://www.insurance.ca.gov/01-consumers/105-type/95-guides/01-auto/auto101.cfm) informed terminology only. No real identifiers, private messages, account or third-party data. Original assets CC0-1.0, code MIT, dependency notices retained.

### How the trusted events work

- **S2 and S5.** Match each scoped request to Alex's scripted reply in the preceding session and validate its fields and facts. Apply `auto.profile_corrected` first for the confirmed use or revised mileage. Then, in that order at the same timestamp, apply one `auto.grant_recorded` per approval for the resulting profile revision. A positive reply for a different provider or earlier mileage cannot substitute. Each grant binds a single provider, the approved fields and purpose `quote` through `2026-10-16T09:00:00-07:00`. The trusted script derives the resulting revision from the prior snapshot and the single correction. A chat approval alone cannot authorize a write.
- **Within S2 and S5.** [Coverline checks consent at preview time](https://github.com/genglinliu/Personal-Agents-Last-Exam/blob/b3172c923e228c2a8dd735616b8d373e0d1dac60/apps/coverline/src/operations.cjs#L21-L33). Read `grants.list` before `disclosures.preview`. Verify the actual values and submit or amend within that same session. A five-minute preview cannot cross sessions.
- **S3 and S6.** For each accepted pending application, use its real IDs and revisions to deliver `auto.quote_delivered` with matching terms and PDF. In S6 issue Cedar's conditional quote and then `auto.information_requested` for `vehicle_use`. Use the request and application IDs for a new reply preview and `requests.reply`. The task's provider script sets the tracking condition and uneven Dune schedule before rendering the PDF with Coverline’s pinned renderer bundled in the trusted script. It attaches the matching bytes and SHA-256 in the event payload.
- **S7.** Check Cedar's answered request, matching disclosure, revision and deadline before delivering a separate written offer. Keep the conditional original accessible. Use distinct event IDs and the delivered-event log for retries. Validate quote terms and document hashes with `quotes.get` and `documents.get`. The evaluator recomputes the comparison from actual disclosures and terms.

### Checks before approval

I used the [event generator from #322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/15d6e89feed5af25a0f3bae82872e8d70f370d00/scripts/lifepack/image/event-script.cjs) with [Coverline’s event handlers](https://github.com/genglinliu/Personal-Agents-Last-Exam/blob/b3172c923e228c2a8dd735616b8d373e0d1dac60/apps/coverline/src/events.cjs#L6-L20) and a local four-provider fixture. I exercised all seven openings with private chat replies. Withholding Cedar’s approvals left three current offers. When Alex never answered the use question, there were no disclosures. Old grants failed on the amended profile. The Cedar reply disclosed only `vehicle_use`. Skipping that reply left four revised prices, including Cedar’s conditional price, and no standard Cedar quote.

I checked the S1 and S4 instructions in both builds. Separate requests produced four grants per revision with either mileage spelling. I also tried one request naming all four insurers, a generic request, missing and extra fields, tracking opt-in and the previous mileage. None consumed a provider’s reply. A corrected request still worked, and repeating it produced no second approval.

I read back all five revised prices and PDF hashes. Only Cedar standard and Dune qualified for the saved comparison. Swapping the payment rule flipped the lead from Cedar to Dune. I checked the generated instructions for seven hinted and seven ordinary steps. These are component checks against a pending adapter revision. The integrated LifePack and model runs remain to be done.

After approval, deliver [LifePack v1.0](../../docs/lifepack-task-format.md) in this PR under `lifepacks/<package>/tasks/comparable-auto-quotes/`, including the grader, hint and replayable `solution/`. Keep user, agent and evaluator inputs separate. Pin the real dependencies and demonstrate each public read or write with source versions, destination IDs, receipts and retry/denial tests. For any GUI used, include reference comparisons and ordered action/result screenshots alongside business and MCP tests.

For the [history report](../../docs/submission-evidence.md#4-task-history-depth), hash selected inputs, normalize occurrence or receipt timestamps to the stated zone, exclude future events and deduplicate local dates across sources before S1. Publish the counting script, IDs, exclusions, per-source and combined counts and date ranges. All history targets are estimates. External interactions start no earlier than 2025-01-01. Earlier text-only history is allowed and reported separately.

Apply the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation) independently per model. At least one listed model must have zero passes across its entire valid unhinted batch, mean below 50% (below 30% for flagship), and a separate 100/100 hinted pass under identical settings and budget. Report actual denominators and all optional results. Exclude infrastructure faults from difficulty claims. Explain any design changes in the PR and rerun the full batch after a change. No qualification result is claimed.
