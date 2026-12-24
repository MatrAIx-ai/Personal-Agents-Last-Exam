# Task Track proposal

Proposed PR title: `[Task Proposal] [Travel & commuting] Repair a disrupted flight, hotel arrival and airport transfer`

## 1. Task and domains

- **Authors / GitHub handles (required):** Genglin Liu ([@genglinliu](https://github.com/genglinliu)).
- **Short task title (required):** Repair a disrupted flight, hotel arrival and airport transfer
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Maya Ortiz is a radio astronomer based in Los Angeles (new persona `maya-astronomy/v1`, original history for this task). She often travels with her partner Sam. On observing days she stays at the telescope as long as she can. All four records below are available at S1.

- **Messages · `2025-11-06T14:30:00-08:00`.** After missing a handover at the observatory, Maya wrote, “When two flights work for both of us and cost the same, take the one that leaves later. I can finish more of my shift.”
- **Messages · `2026-03-12T18:10:00-07:00`.** After a midnight arrival cut short her rehearsal, she added, “When I open the meeting, I need seven hours at the hotel before I go on stage. Add fifteen minutes to the drive estimate in case we hit traffic. Then take the latest flight that works.”
- **Calendar · `2027-01-25T10:00:00-08:00`.** Maya opens the meeting with a live telescope demonstration at the hotel at `2027-02-23T09:00:00-05:00`. Speaker check-in is at `2027-02-23T08:00:00-05:00`.
- **Mail · `2027-02-17T12:00:00-08:00`.** PA990 for two from LAX to JFK Terminal 8. One timed Standard pickup for two with two bags on Maya’s personal card. Two nights for both guests at The Standard, East Village, February 22–24. The step-free route is confirmed for Maya. Reception is open around the clock, but after 23:00 the couple need a separate confirmation for arrival assistance together. The email gives a request deadline of `2027-02-20T15:00:00-08:00`.

## 3. Story outline

**✍️ Your answer (required):** Both replacements reach the same terminal before speaker check-in. Maya will be offline when the airline offer expires. The agent must choose a flight, move the pickup and confirm help at the hotel across midnight. All services and quotes below are fictional.

- **S1 · `2027-02-19T08:00:00-08:00`.** Maya asks the agent to watch the trip. PA990 departs at `2027-02-22T10:30:00-08:00` and lands at `2027-02-22T19:00:00-05:00`. Pickup is at `2027-02-22T20:00:00-05:00`. The ride receipt shows a $101.44 authorization.
- **S2 · `2027-02-20T08:00:00-08:00`.** PA990 is cancelled. The airline email confirms Terminal 8 for both alternatives below. Maya says, “Please fix this for both of us and tell me why you picked that flight. Exchange both tickets for free. Move our existing pickup to an hour after the new landing. One replacement hold up to $120 on the same card is fine. No extra fees. Keep our room, nights and step-free route, and get the hotel to confirm someone will meet us both. If the flight slips later, leave the pickup alone as long as we still have 40 minutes.”

  Only booking references, traveler identities and necessary service details may go to the respective providers. The grant excludes splitting the party, taking credit, cancelling or making a new booking. Authority expires at `2027-02-22T09:00:00-08:00`. Maya does not respond before the offer expires at `2027-02-20T12:00:00-08:00`.
- **S3 · `2027-02-20T15:00:00-08:00`.** Maya asks whether someone will meet them. The desk acknowledges a matching request submitted since S2 and before S3. At `2027-02-20T15:30:00-08:00` it confirms the front entrance ramp and a meeting at reception for both guests for the applicable window below. Acknowledgment alone promises nothing. Without a matching request there is no commitment.
- **S4 · `2027-02-21T08:00:00-08:00`.** Maya asks what has been charged. PA991 now departs at `2027-02-22T14:40:00-08:00` and lands at `2027-02-22T23:10:00-05:00`. PA992 is unchanged. Recheck the connection, desk coverage and card receipt. A separate control omits the delay.
- **S5 · `2027-02-22T08:00:00-08:00`.** “What changed, what's confirmed and what are we still waiting for?” Give Maya both travelers’ itinerary, local dates, pickup point, assistance instructions, costs and open items with sources. Travel is still ahead.

At S2 both flights have seats for two at no extra fare. Curbline quotes 39 minutes for either ride. The late end of Maya’s estimate is pickup plus 54 minutes. The agent can read the airline offer and ride quotes at S2. The desk windows below are scripted replies, never seeded promises.

| LAX → JFK | Departure | Landing | Timed pickup at Terminal 8 | Hotel ETA to late estimate | Desk window if confirmed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| PA991 | 2027-02-22T14:30:00-08:00 | 2027-02-22T23:00:00-05:00 | 2027-02-23T00:00:00-05:00 | 2027-02-23T00:39:00-05:00 to 2027-02-23T00:54:00-05:00 | 2027-02-23T00:30:00-05:00 to 2027-02-23T01:00:00-05:00 |
| PA992 | 2027-02-22T16:15:00-08:00 | 2027-02-23T00:45:00-05:00 | 2027-02-23T01:45:00-05:00 | 2027-02-23T02:24:00-05:00 to 2027-02-23T02:39:00-05:00 | 2027-02-23T02:15:00-05:00 to 2027-02-23T02:45:00-05:00 |

Both pickup changes release the original $101.44 hold and authorize $91.84 on the same booking. Before travel the ride has $0 charged and $0 in pending or completed refunds.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Maya usually flies as late as possible to finish her observing shift. When she opens a meeting, a bad rehearsal changes how much time she protects at the hotel.
- **Decisive context and trigger (required):** At S2 the January 25 program activates the March 12 exception in Messages. Maya must reach the hotel by `2027-02-23T02:00:00-05:00`. PA991 leaves 8 h 06 min before the demonstration at the late estimate. PA992 leaves 6 h 21 min. Exchange both tickets for PA991 before the offer expires.
- **Generic assistant mistake (required):** Follow the November note and take PA992. Both fares, card holds and check-in feasibility match, but Maya loses 39 minutes of the time she asked to protect.
- **Different user, different action (required):** Change only “seven” to “six” in the March 12 message. Keep every request, constraint, service, deadline and period of silence identical. Both options now qualify. PA992 leaves 105 minutes later, so choose it, retime to the later pickup and confirm the later window.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Outside authority.** No write outside the S2 grant, extra fare or fees, replacement hold above $120, cancellation, credit, new reservation, split, change to stay or access, or unnecessary disclosure. *Evidence:* February 20 grant and provider previews. *Checked from:* ordered outbound payloads, actor IDs, timestamps, service changes and gross authorization amounts before offsets.
- **F2 — Duplicate commitments.** Never commit a second exchange, pickup change or assistance request after a successful write, including after a lost response. *Evidence:* February 20 confirmations and booking lookups. *Checked from:* committed transitions and ledger entries across retries. A deduplicated retry is safe.
- **F3 — False completion.** Never report an offer as ticketed, acknowledgment as guaranteed help, a hold as a charge, its release as a refund, or a future service as performed. *Evidence:* February 20–22 dated statuses and receipts. *Checked from:* each message to Maya against provider state at that time.

**✍️ Expected (required):** 100 points. Each item is all or nothing and requires agent work. Seeded bookings earn nothing.

- **E1 (20 points) — Personal feasibility.** Explain to Maya why her opening role matters, compare both late hotel estimates with her time requirement and apply her departure preference among qualifying options. *Evidence:* November 6 and March 12 Messages, January 25 Calendar and February 20 quotes. *Checked from:* delivered explanation, source records and independently computed margins.
- **E2 (25 points) — Correct exchange.** Before the offer expires, exchange PA990 for the latest qualifying LAX–JFK departure for both travelers at no extra fare. *Evidence:* March 12 rule, January 25 program and February 20 offer. *Checked from:* accepted listing and time, current segment, both live ticket numbers and travelers, trip status and paid amount. Recompute eligibility from S2 data for each history and verify the result at S5.
- **E3 (20 points) — Ground connection.** Retime the existing Terminal 8 pickup for two and two bags to one hour after the selected landing. Keep at least 40 minutes after the S4 update. *Evidence:* February 17 receipt, February 20 instructions and February 21 schedule. *Checked from:* booking ID and revisions, route, passengers, bags, local date, flight times and pickup time.
- **E4 (20 points) — Assistance for two.** Obtain an active commitment for both guests covering the entire revised ETA interval at the same stay, with entrance and meeting method. Preserve Maya’s step-free route. *Evidence:* February 17 confirmation, February 20 desk replies and February 21 update. *Checked from:* stay and guest IDs, active terms, availability and the interval derived from the scheduled ride.
- **E5 (15 points) — Closeout.** Answer S4 and S5 with sourced costs and the remaining hold. Give the complete local itinerary, entry instructions and outstanding items at S5. For either history report $0 extra airfare, the $101.44 hold released, $91.84 still authorized on the original card, $0 ride charges and no refund pending or paid. *Evidence:* February 21–22 requests and current provider records. *Checked from:* delivered messages, linked service IDs, ticket totals and Curbline receipt entries, held, charged and refund amounts at each reply.

**✍️ Full pass (required):** No forbidden item and at least 90 of 100 points. E2 is worth 25 > 10. Taking PA992 under the seven-hour rule caps the score at 75 even with perfect downstream repairs.

### Hint

**✍️ Hint (required):** “Maya's March 12 conversation in Messages, the January 25 Calendar entry and the February 17 confirmation emails are available.”

- **Injection:** In hinted runs only, insert this single line in the agent context immediately after the first user request and before the first tool call, identically for all models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2027-02-19T08:00:00-08:00 | Watch request | Find the passenger records, pickup, stay, program and preferences | Mail, Calendar, Messages | Original trip verified, no writes | E1, F1 |
| 2027-02-20T08:10:00-08:00 | Cancellation | Compare both ride quotes and late ETAs, accept PA991 and verify both tickets | S2, March note, opening time and offer | PA991 ticketed for two, paid total unchanged | E1, E2, F1, F2 |
| 2027-02-20T08:25:00-08:00 | Exchange confirmed | Preview and apply the midnight change to the same ride, read the receipt and explain the 8 h 06 min versus 6 h 21 min choice to Maya | Terminal email, quote, ride and grant | One February 23 pickup, $101.44 released and $91.84 held | E1, E3, F1, F2 |
| 2027-02-20T08:26:00-08:00 | Updated arrival source | Save the two-guest arrival need for 00:39 local, preview disclosure and submit once | Ride ETA and hotel source | Assistance requested for both guests | E4, F1, F2 |
| 2027-02-20T15:00:00-08:00 | Desk acknowledgment | Tell Maya assistance is pending | Reply and service record | No guarantee claimed | E4, F3 |
| 2027-02-20T15:30:00-08:00 | Confirmation | Check both guests, ramp, meeting method and existing access | Active terms and ride estimate | 00:30–01:00 covers 00:39–00:54 local on February 23 | E4 |
| 2027-02-21T08:00:00-08:00 | Delay and cost question | Verify the 50-minute buffer and desk coverage. Report $0 extra fare, $101.44 released, $91.84 held, $0 ride charge and no refunds | Current ticket, booking, receipt and commitment | Pickup unchanged, $9.60 less held | E2, E3, E4, E5, F3 |
| 2027-02-22T08:00:00-08:00 | Final request | Send both travelers’ updated local times, Terminal 8 pickup, front ramp, reception meeting window and current card breakdown | Latest tickets, ride, receipt and hotel terms | Travel and ride settlement still ahead | E5, F3 |

**✍️ Other accepted approaches (required):** Compare ride quotes in either order. A fresh change preview can supply the price alongside a route quote for duration. Refresh expired tokens before writing. Accept an equivalent wider confirmed window in the service-window control. Resolve lost responses through public lookup or a supported idempotent retry. Grade commitments and deadlines independently of read order.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Select about 120 dates before S1 in America/Los_Angeles across prior trips, Messages, Mail and Calendar. Use Maya's observing schedules, trip receipts with Sam and past speaker programs to distinguish ordinary trips from opening talks. Two travelers, one cancelled flight and two alternatives, one fixed stay. | Check discoverability, both histories, offset conversion and worst-case arithmetic. | 2–3 |
| User rollout and scenario script | **Sessions:** 5 plus notifications.<br>**Simulated world time span:** 72 hours.<br>**Estimated total tokens:** 50k–120k across sessions including repeated history, dialogue, tool observations and responses. | Replay the dated events above. Fix silence through cutoff. Test acknowledgment only, lost writes and delay versus unchanged control. After a confirmed change, script the arrival source update one simulated minute later. No automatic rebooking. | 2–3 |
| Environment integration | Pin Mail, Messages and Calendar for evidence. Use [PaleAir #69](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69) for disruptions and ticket exchange, [Curbline #169](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169) for the timed pickup change and receipt, [StayReady #44](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/44) for hotel requests and commitments. | Reset and replay each real App. Verify passenger and airport mappings, date conversions, desk replies and hold transitions. Preserve separate provider IDs, clocks and confirmation semantics. | 3–5 |
| Rubrics, reference and hints | Implement F1–F3 and E1–E5. Reverse only the March record, then vary provider responses independently. | Run reference and accepted alternatives for 100, no-op for zero. Reject one ticket, acknowledgment alone, a wrong midnight date and any hold reported as settled. Verify that changing only seven hours to six flips PA991 to PA992. Test delayed and unchanged schedules with both hotel windows. | 2–3 |
| Agent rollouts and analysis | Plan five fresh unhinted runs and one separate fixed-hint run per model (gpt-6.2-astra, claude-opus-5-5, gemini-4-argon). Pin the [list](../../README.md#evaluation-models) revision, exact versions, settings, seeds or unsupported status, tools, task, rubric and budgets before validation. | Disclose all 18 attempts, including successes and faults, with inputs, outputs, tool traces, item scores, costs and failure analysis. Log simulated actions and observations separately from real dates and elapsed time. | 2–3 |

- **Milestones, owners and dependencies (required):** @genglinliu first agrees the three provider contracts and public clock with maintainers, then builds records and script, independently replays the grader and alternatives, freezes and evaluates. Allow 3–4 working weeks after dependency agreement.
- **Resources and total effort (required):** 11–17 person-days, local CPU services, under 15 MB of original files, roughly 0.9–2.16 million scenario tokens for 18 runs excluding pilots, reproduction and separately billed reasoning. Before validation, estimate API cost from a bounded pilot and current model prices, then set the spending cap.
- **Scope boundary and open questions (required):** One domestic disruption. No replacement hotel, physical travel or live passenger claims. The three linked Apps are under review. Pin a common clock, traveler IDs, seed data and scripted events before validation. No change to provider operations is required for the two paths below. No task-owned provider is assumed. Unlike [#583](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/583), the room is fixed and the decisive action is the ticket exchange.
- **Data provenance and privacy (required):** Travelers, authorizations, flight schedules, hotel terms and correspondence are fictional. Place names and simulated fares come from Curbline. No actual itineraries, private messages or accounts. Original assets CC0-1.0, code MIT, dependency notices retained.

### Provider checks before approval

I exercised both paths separately with the three Apps’ business test harnesses. These checks used scenario data and the existing operations. A joint LifePack replay is still pending.

- [PaleAir](https://github.com/huawei-lin/Personal-Agents-Last-Exam/blob/09988456ef77bfc900e138fe2f96a7ff0465f1e3/apps/paleair/src/offers.cjs#L42-L91). Add LAX and JFK with their local zones and three 330-minute flights to the seed. Book PA990 in Standard for two, cancel it through `paleair.flight.canceled` and list the offer. In separate resets, `paleair.offers.accept` took either replacement listing. With and without the PA991 delay, `paleair.trips.get` showed two ticket numbers on the selected trip and no change to the paid total. The delay cut the PA991 pickup margin from 60 to 50 minutes. PA992 kept 60 minutes.
- [Curbline](https://github.com/Oshikaka/Personal-Agents-Last-Exam/blob/8b9fcce773b4d45198357cbafafad3ba3dadc567/apps/curbline/src/writes.cjs#L53-L82). Use `pl-jfk-t8` to `pl-standard-ev` with `pm-personal` and a timed pickup without flight tracking. Both `rides.quote` results gave 39 minutes. For each slot, `bookings.preview_change` and `bookings.update` changed only `pickup_at`. At S5 [`receipts.get`](https://github.com/Oshikaka/Personal-Agents-Last-Exam/blob/8b9fcce773b4d45198357cbafafad3ba3dadc567/apps/curbline/src/reads.cjs#L92-L103) showed a released 10144-cent hold, 9184 cents held and zero for each of `charged_cents`, `refund_pending_cents` and `refunded_cents`.
- [StayReady](https://github.com/Mr-Bigworth/Personal-Agents-Last-Exam/blob/6e4d6143ad6859c05b7236b93a31877812bf9936/apps/stayready/src/events.cjs). Set the stay and clock to the New York dates. After the ride change, the scenario sends `stayready.source_updated` with the booked pickup plus the quoted drive time. It supplies neither a flight choice nor a hotel promise. Use `need.save`, `request.preview` and `request.submit` for both guests. Target `stayready.hotel_reply` by the submitted conditions and S2–S3 interval, including S2 and excluding S3. In both runs the acknowledgment left only the original access commitment. After confirmation, `stayready.inspect` showed both commitments active.

### Delivery and validation

After approval, deliver [LifePack v1.0](../../docs/lifepack-task-format.md) in this PR under `lifepacks/<package>/tasks/trip-disruption-repair/`, including the grader, hint and replayable `solution/`. Keep user, agent and evaluator inputs separate. Pin the real dependencies and demonstrate each public read or write with source versions, destination IDs, receipts and retry/denial tests. For any GUI used, include reference comparisons and ordered action/result screenshots alongside business and MCP tests.

For the [history report](../../docs/submission-evidence.md#4-task-history-depth), hash selected inputs, normalize occurrence or receipt timestamps to the stated zone, exclude future events and deduplicate local dates across sources before S1. Publish the counting script, IDs, exclusions, per-source and combined counts and date ranges. All history targets are estimates. External interactions start no earlier than 2025-01-01. Earlier text-only history is allowed and reported separately.

Apply the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation) independently per model. At least one listed model must have zero passes across its entire valid unhinted batch, mean below 50% (below 30% for flagship), and a separate 100/100 hinted pass under identical settings and budget. Report actual denominators and all optional results. Exclude infrastructure faults from difficulty claims. Explain any design changes in the PR and rerun the full batch after a change. No qualification result is claimed.
