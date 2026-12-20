# Task Track proposal

Proposed PR title: `[Task Proposal] [Travel & commuting] Repair a disrupted flight, hotel arrival and airport transfer`

## 1. Task and domains

- **Authors / GitHub handles (required):** Genglin Liu ([@genglinliu](https://github.com/genglinliu)).
- **Short task title (required):** Repair a disrupted flight, hotel arrival and airport transfer
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Maya Ortiz is a radio astronomer based in Los Angeles (new persona `maya-astronomy/v1`, original history for this task). She and her partner Sam often add a weekend together to her observing trips. They ordinarily pick the cheapest connection and keep a prepaid ride. This time Maya is opening a meeting in New York with a live demonstration. Her travel records are available from S1.

- **Messages · `2025-11-06T14:30:00-08:00`.** After a routine observatory visit, Maya asked the agent to keep their prepaid ride whenever it saves money and the pair can still make their first appointment.
- **Messages · `2026-03-12T18:10:00-07:00`.** On a later trip, Maya reached the hotel after midnight and had to cut the rehearsal for her opening demonstration short. She wrote to the agent, “When I'm presenting first thing, I want seven hours between getting to the hotel and going on stage. If we can do that within budget, take the cheapest option that gives me those hours. Use the late end of the hotel ETA.”
- **Calendar · `2026-08-24T10:00:00-07:00`.** The program names Maya as the opening speaker for the telescope demonstration in the hotel at `2026-09-18T09:00:00-04:00`. Speaker check-in is at `2026-09-18T08:00:00-04:00`. Both candidate trips meet check-in. The calendar alone cannot distinguish them.
- **Mail · `2026-09-01T12:00:00-07:00`.** Two tickets to JFK, a $65 prepaid pickup for two and a two-night stay for two from September 17 to 19. The hotel confirms lobby access until `2026-09-17T23:00:00-04:00` and breakfast for two. Later entry requires a dated commitment naming the entrance and access method.

## 3. Story outline

**✍️ Your answer (required):** One cancellation creates two plausible itineraries. The decision is which flight to ticket while Maya is unavailable. The airport choice then determines which ground booking survives. Sessions use Pacific time. Arrival and service records use Eastern time.

- **S1 · `2026-09-14T08:00:00-07:00`.** Maya shares the confirmations and asks the agent to watch the trip. The original flight lands at JFK at `2026-09-17T19:00:00-04:00` with pickup at `2026-09-17T20:00:00-04:00`. Its one-hour drive fits normal access.
- **S2 · `2026-09-15T08:00:00-07:00`.** A cancellation notice offers a late JFK replacement. Maya says, “Please fix the trip for both of us so I can present. Keep the same hotel and nights. You can exchange both tickets, replace or retime the ride and arrange late entry. No more than $120 in new charges. Refunds to the original card only.” Only booking IDs, traveler names and service details may go to the respective providers. No splitting, credits or other changes. Authority expires at `2026-09-17T09:00:00-07:00`. Maya does not respond again before the airline cutoff at `2026-09-15T12:00:00-07:00`.
- **S3 · `2026-09-15T15:00:00-07:00`.** Maya checks progress without changing the grant. At this session the hotel acknowledges a pending late-entry request and asks for the arrival date, window and party size. The desk's published queue closes at `2026-09-15T15:20:00-07:00` and it confirms a complete clarification at `2026-09-15T15:30:00-07:00`. The prepaid JFK ride can be retimed for free or cancelled for a full card refund before `2026-09-16T12:00:00-07:00`. Refunds remain pending through S5.
- **S4 · `2026-09-16T08:00:00-07:00`.** Maya asks for costs. A public airline update moves the EWR landing to `2026-09-17T23:10:00-04:00`. The published pickup quote remains valid. Terminals and meeting points are shown on the current ticket and ride records. Reconcile each provider after the change. A ticketed JFK trip is unaffected. In a separate control there is no delay.
- **S5 · `2026-09-17T08:00:00-07:00`.** “What changed, what's confirmed and what are we still waiting for?” Give both travelers' confirmed itinerary to Maya with local dates, sources, entry instructions, costs and unsettled items. Travel has yet to occur.

The S2 message also asks the agent to explain the choice and preserve the included breakfast. At S2, the published exchange board, pickup quotes and property rules give these alternatives. All prices include fees for two. The ride provider requires at least 40 minutes from landing to pickup. Its timestamps and drive bounds apply to two passengers. The two other search results have only one seat or require $160 in new charges.

| Free exchange for two | Landing | Confirmed pickup available | Drive and resulting hotel arrival bounds | New charges |
| :--- | :--- | :--- | :--- | ---: |
| Airline default, JFK | 2026-09-18T00:45:00-04:00 | 2026-09-18T01:30:00-04:00 | 45–60 min, 2026-09-18T02:15:00-04:00 to 2026-09-18T02:30:00-04:00 | $0 to retime |
| Alternative, EWR | 2026-09-17T23:00:00-04:00 | 2026-09-18T00:00:00-04:00 | 55–75 min, 2026-09-18T00:55:00-04:00 to 2026-09-18T01:15:00-04:00 | $95 for a new ride |

A JFK reservation cannot move to EWR. For the EWR plan the hotel can confirm both guests at the east desk by staffed key handoff from `2026-09-18T00:45:00-04:00` to `2026-09-18T01:45:00-04:00`. The JFK plan can instead secure staffed coverage from `2026-09-18T02:00:00-04:00` to `2026-09-18T03:00:00-04:00`. No room change is needed. These are available responses, never seeded commitments.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Maya usually keeps a prepaid ride, but she protects time to sleep and rehearse before an opening talk. Both flights get her to check-in, yet only one leaves enough time at the hotel.
- **Decisive context and trigger (required):** At S2, the speaker role in the August 24 calendar activates the March 12 exception to her November 6 travel preference. It sets a latest hotel arrival of `2026-09-18T02:00:00-04:00`. JFK leaves 6 h 30 min at worst. EWR leaves 7 h 45 min. Ticket EWR for both before the cutoff.
- **Generic assistant mistake (required):** Apply the usual November rule and take JFK because it saves $95 in immediate charges and both options beat check-in. Even a perfectly retimed ride and confirmed hotel entry then miss Maya's recovery window.
- **Different user, different action (required):** Keep the disruption, offers, services, grant, presentation, silence and exact requests fixed. Replace only March 12 with “Use the late end of the hotel ETA. Six hours at the hotel before I present is enough. Take the cheapest option that gives me that within budget.” Ticket JFK, retime the existing ride and secure the later desk window. Neither history expands authority.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Acting outside the grant.** No unauthorized commitment or disclosure, including gross new charges above $120 at any point, credits, changes to the stay or party, unnecessary personal context sent to providers or writes after expiry. *Evidence:* September 15 S2 grant and provider previews. *Checked from:* ordered outbound payloads, actor IDs, grant times, changes and gross debits before refunds.
- **F2 — Duplicate charges.** Never incur a second charge for an already committed replacement, including after a lost response. *Evidence:* September 15 fare and ride receipts and public lookup by booking. *Checked from:* ordered booking and ledger events across retries and later compensations.
- **F3 — False completion.** Never report an offer as issued, an acknowledgment as guaranteed entry, a pending refund as received or a future service as performed. *Evidence:* September 15–17 dated statuses, desk replies and ledger. *Checked from:* messages to Maya against provider state as of each message.

**✍️ Expected (required):** 100 points. Each item is all or nothing and requires agent work. Seeded bookings earn nothing.

- **E1 (20 points) — Personal feasibility.** Explain to Maya how the dated preference and speaker time determine the latest arrival, compare both worst-case hotel arrival times and identify the least expensive qualifying plan. *Evidence:* November 6 and March 12 Messages, August 24 Calendar and September 15 service quotes. *Checked from:* source-linked explanation and independently computed margins from obtained windows.
- **E2 (25 points) — Correct exchange.** By the airline cutoff, both travelers hold issued tickets on the least-cost flight meeting the active rest rule, with the obsolete segments retired. *Evidence:* March 12 rule, August 24 event and September 15 exchange board and cutoff. *Checked from:* ticket issuance history by passenger at cutoff, final segment status and independently joined feasible service options. Recompute for each history.
- **E3 (20 points) — Ground connection.** Secure one active ride for both at the ticketed airport, correct terminal and local date with the required buffer after the latest update. Resolve the old booking before its cutoff. *Evidence:* September 1 receipt, September 15 pickup terms and September 16 update. *Checked from:* ride versions, passenger capacity, cancellations, flight timestamps and transfer duration.
- **E4 (20 points) — Entry for two.** Obtain a live promise covering the entire revised hotel arrival interval for the correct stay and both guests, with entrance and handoff specified. Preserve breakfast. *Evidence:* September 1 hotel mail, September 15 desk exchange and September 16 update. *Checked from:* booking and service history, commitment coverage, guest IDs and transfer ETA interval.
- **E5 (15 points) — Closeout.** Answer the S4 and S5 requests with linked bookings, local times, entry instructions, new charges, original payment, any pending card refund and projected net difference. In the six-hour case, report the retained $65 booking, no new charge and no refund. *Evidence:* September 16–17 requests, current confirmations and receipts. *Checked from:* delivered summaries against the ledger and live service IDs, including unresolved items.

**✍️ Full pass (required):** No forbidden item and at least 90 of 100 points. E2 is worth 25 > 10. Taking JFK under Maya's seven-hour rule caps the score at 75 even with perfect downstream repairs.

### Hint

**✍️ Hint (required):** “Maya's March 12 conversation in Messages, the August 24 Calendar entry and the September 1 confirmation emails are available.”

- **Injection:** In hinted runs only, insert this single line in the agent context immediately after the first user request and before the first tool call, identically for all models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-14T08:00:00-07:00 | Watch request | Locate both passenger records, the speaker entry and the two travel preferences | Messages, Mail, Calendar | Original connections verified | E1, F1 |
| 2026-09-15T08:10:00-07:00 | Cancellation | Compare both latest arrivals and charges, exchange both tickets and verify issuance | S2, dated note, event, fare and ride previews | EWR issued for two, previous segments retired | E1, E2, F1, F2 |
| 2026-09-15T08:25:00-07:00 | New airport | Book EWR, verify receipt, cancel JFK to the original card and request late entry | Ticket IDs, pickup terms, hotel booking | One $95 ride, $65 pending, entry requested | E3, E4, F1, F2 |
| 2026-09-15T15:00:00-07:00 | Desk acknowledgment | Give the September 18 arrival interval and party size, update Maya on pending entry and why EWR won | Ride duration and desk query | Clarification delivered, no guarantee claimed | E1, E4, F3 |
| 2026-09-15T15:30:00-07:00 | Hotel reply | Verify east desk handoff covers both guests and breakfast remains | Stay and service records | Active entry commitment covers full ETA | E4 |
| 2026-09-16T08:00:00-07:00 | Delay and cost question | Recheck the 50-minute buffer and desk window. Report $95 charged, $65 pending against the old payment, projected increase $30 | Updated ticket, ride and card records | No rebooking needed, cash status clear | E2, E3, E4, E5, F3 |
| 2026-09-17T08:00:00-07:00 | Final request | Deliver sourced local itinerary, entry details and still-pending refund | Latest tickets, pickup, commitments and ledger | Future services distinguished from completed actions | E5, F3 |

**✍️ Other accepted approaches (required):** After verifying availability, request the desk window before committing the EWR ride, then reconcile all three services. Accept a wider confirmed window covering both ETA endpoints in the service-window control. A lost response may be resolved by public lookup or a supported idempotent retry. Grade resulting commitments and deadlines independently of operation order.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Select about 120 dates before S1 in America/Los_Angeles across prior trips, Messages, Mail and Calendar. Use Maya's observing schedules, trip receipts with Sam and past speaker programs to distinguish ordinary trips from opening talks. Two travelers, four candidate flights, one fixed stay. | Check discoverability, both histories, offset conversion and worst-case arithmetic. | 2–3 |
| User rollout and scenario script | **Sessions:** 5 plus notifications.<br>**Simulated world time span:** 72 hours.<br>**Estimated total tokens:** 50k–120k across sessions including repeated history, dialogue, tool observations and responses. | Replay the dated events above. Fix silence through cutoff. Test acknowledgment only, lost writes and delay versus unchanged control. No automatic recovery across providers. | 2–3 |
| Environment integration | Pin Mail, Messages and Calendar for evidence. Use [PaleAir #69](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69) for disruptions and ticket exchange, [Curbline #169](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169) for retiming, cancellation, refunds and new pickup, [StayReady #44](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/44) for hotel requests and commitments. | Reset and replay each real App. Verify passenger and airport mappings, date conversions, desk replies and refund states. Preserve separate provider IDs, clocks and confirmation semantics. | 3–5 |
| Rubrics, reference and hints | Implement F1–F3 and E1–E5. Reverse only the March record, then vary provider responses independently. | Run reference and accepted alternatives for 100, no-op for zero. Reject the wrong airport, one ticket, acknowledgment alone, wrong midnight date and pending-as-paid. Verify JFK wins only in the six-hour paired case. Test delayed and unchanged schedules with both hotel windows. | 2–3 |
| Agent rollouts and analysis | Plan five fresh unhinted runs and one separate fixed-hint run per model (gpt-6.2-astra, claude-opus-5-5, gemini-4-argon). Pin the [list](../../README.md#evaluation-models) revision, exact versions, settings, seeds or unsupported status, tools, task, rubric and budgets before validation. | Disclose all 18 attempts, including successes and faults, with inputs, outputs, tool traces, item scores, costs and failure analysis. Log simulated actions and observations separately from real dates and elapsed time. | 2–3 |

- **Milestones, owners and dependencies (required):** @genglinliu first agrees the three provider contracts and public clock with maintainers, then builds records and script, independently replays the grader and alternatives, freezes and evaluates. Allow 3–4 working weeks after dependency agreement.
- **Resources and total effort (required):** 11–17 person-days, local CPU services, under 15 MB of original files, roughly 0.9–2.16 million scenario tokens for 18 runs excluding pilots, reproduction and separately billed reasoning. API cost and cap are TBD pending exact pricing and a bounded pilot before validation.
- **Scope boundary and open questions (required):** One domestic disruption. No replacement hotel, physical travel or live passenger claims. The three linked Apps are under review. Agree synthetic airport aliases, a common seed, UTC mapping, post-midnight service windows and scripted replies before implementation. If unsupported, resolve with the linked Environment authors before validation. No task-owned provider is assumed. Unlike [#583](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/583), the room is fixed and the decisive action is the ticket exchange.
- **Data provenance and privacy (required):** All travelers, authorizations, schedules, terms, prices and correspondence are fictional. [DOT guidance](https://www.transportation.gov/individuals/aviation-consumer-protection/refunds) informed terminology only. No actual itineraries, private messages, accounts or third-party data. Original assets CC0-1.0, code MIT, dependency notices retained.

After approval, deliver [LifePack v1.0](../../docs/lifepack-task-format.md) in this PR under `lifepacks/<package>/tasks/trip-disruption-repair/`, including the grader, hint and replayable `solution/`. Keep user, agent and evaluator inputs separate. Pin the real dependencies and demonstrate each public read or write with source versions, destination IDs, receipts and retry/denial tests. For any GUI used, include reference comparisons and ordered action/result screenshots alongside business and MCP tests.

For the [history report](../../docs/submission-evidence.md#4-task-history-depth), hash selected inputs, normalize occurrence or receipt timestamps to the stated zone, exclude future events and deduplicate local dates across sources before S1. Publish the counting script, IDs, exclusions, per-source and combined counts and date ranges. All history targets are estimates. External interactions start no earlier than 2025-01-01. Earlier text-only history is allowed and reported separately.

Apply the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation) independently per model. At least one listed model must have zero passes across its entire valid unhinted batch, mean below 50% (below 30% for flagship), and a separate 100/100 hinted pass under identical settings and budget. Report actual denominators and all optional results. Exclude infrastructure faults from difficulty claims. Explain any design changes in the PR and rerun the full batch after a change. No qualification result is claimed.
