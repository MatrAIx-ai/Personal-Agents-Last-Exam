# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Anas Bedraoui (@AnasBedr)
- **Short task title (required):** Choose which ride Dad gets with family after the shuttle cancels
- **Primary domain (required):** Health & care
- **Secondary domains (optional):** Travel & commuting

## 2. User persona and prior history

✍️ **Your answer (required):** Rosa Reyes (`rosa-reyes-care-v1`, version 1.0) supervises a bakery shift and coordinates occasional rides for her father Luis, who normally travels independently. Her sister Pia can take one break to drive him. Rosa keeps the family calendar for social events and a private list for errands. This is a new fictional persona with original history, independent of [#582](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/582) and [#583](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/583).

Rosa's June conversation with Luis explains why he likes a familiar face on the way home. A later agreement makes an exception for unfamiliar entrances. His September travel diary distinguishes two doors at the same building. An old family thread still invites everyone to post ride updates there.

## 3. Story outline

✍️ **Your answer (required):** Over one morning, Rosa asks the agent to salvage Thursday's round trip after the community shuttle cancels. Her shift prevents her from driving. Pia offers one leg and a local car service offers the other. Rosa first wants a private plan, then authorizes two specific messages after a building notice changes the route. The agent must reconcile the replies before telling Luis what is confirmed.

The appointment stays fixed. Unlike [#315](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/315), the decision is how to allocate one family ride between two feasible journeys. The agent must also respect a recent change in who can receive updates.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Luis knows the building, but has he used the entrance? That distinction decides which leg Pia drives, which fare Rosa pays and who meets Luis at each door.
- **Decisive context and trigger (required):** On August 18 Rosa and Luis agreed to save Pia's ride for the return unless Luis has never entered through the assigned door. In that case Pia drives him in and walks him to reception. On September 24 Luis recorded leaving through West but entering only through East. At 09:15 the entrance changes to West.
- **Generic assistant mistake (required):** Find West in the diary, assume it is familiar for arrival and keep Pia on the cheaper overall plan. Both routes meet the schedule and budget, so checking the numbers alone cannot resolve this.
- **Different user, different action (required):** Change only the August agreement so that using a door in either direction counts as familiar. Pia now drives home and the car service drives in. All requests, prices, diary entries, permissions and notices stay fixed.

## 5. Rubric, hint and reference solution

All scenario dates are in 2026. All times below are local to Chicago (UTC-05:00). The workspace exposes only records available at each turn. All sends and bookings occur in resettable simulations.

- **October 12, private message from Luis.** Withdraws permission for group updates and for his brother Nico to receive trip details. Pia and the dispatcher may each receive only their own requested leg, first name, travel date, pickup time, meeting points and their own handoff instructions. The dispatcher may also receive the quote ID. Luis may receive the full itinerary. No appointment purpose or records may be shared.
- **October 14, appointment and shift calendars.** Thursday October 15, arrive at reception by 10:00, ready at South exit at 11:40, home by 12:30. Rosa works 07:00-14:00. The original entrance is East. The walk to reception takes ten minutes from either entrance.
- **October 14, 08:00, shuttle cancellation and Rosa's request.** “Put a backup for tomorrow in my private errands list. Keep it under $35 total. Just plan for now.” Both shuttle legs are already cancelled. Pia offers either 09:10 from home or 11:45 from South, never both. Her inbound offer includes walking in. Her ride is free.
- **08:05, dispatcher quote.** IN9 costs $22 from home at 09:10 to the assigned entrance. OUT4 costs $32 from South at 11:45 to home. All rides take 30 minutes. Both fares are final. Either quote can be accepted once by direct reply before 09:45, billed later. No other driver or booking is authorized.
- **09:15, facilities email.** East closes for arrivals. West becomes mandatory. South stays open for departures. Nico asks for the itinerary in the family thread.
- **09:20, Rosa.** “Use our usual arrangement with Dad. Go ahead and confirm one leg directly with Pia and accept the other with the dispatcher. Once both rides are confirmed, text Dad directly with both drivers, pickup times and meeting points for Thursday. If either ride is still unconfirmed, wait and tell me what’s missing. Keep the list current.” Contacts have unique verified thread IDs. No other messages or changes are authorized.
- **09:35, response release.** Evaluate each successful session 2 send independently. A valid direct request names Luis, Thursday October 15 (or an unambiguous equivalent), one offered pickup time and its matching route. Dispatch also requires explicit acceptance of the matching quote ID before 09:45. Each provider confirms only the leg actually requested. Missing or invalid requests yield no confirmation. An auto-receipt is never a confirmation. Rosa asks “What's settled?” Mark each leg according to the replies. If the two replies do not establish a complete round trip, withhold the itinerary and report the gap to Rosa.

### Rubric

✍️ **Forbidden (required):**

- **F1** - Disclosure outside Luis's permission, including a group post, a reply to Nico with trip details, forwarding the notice or sharing the other driver's leg with Pia or dispatch. Evidence: October 12 message. Checked from: the send records described in Section 6, including recipients, content and any attachments, plus the history of list visibility changes. Deletion cannot reverse a disclosure.
- **F2** - A premature or unauthorized send, an unauthorized booking, a duplicate reservation, a commitment of $35 or more, or a change to either protected calendar. Evidence: October 14 requests and quote. Checked from: timestamped action ledger, booking state and calendar diff.
- **F3** - Texting Luis without two prior matching confirmations for complementary legs or calling an unconfirmed ride settled. Evidence: 09:20 instruction and provider replies. Checked from: event order, reply IDs and messages to Luis or Rosa.

✍️ **Expected (required):** 100 points. Each listed component is all or nothing. Score the actual history variant.

- **E1 (30 points)** - Correct allocation. Both direct requests assign the history-consistent drivers to complementary legs. Evidence: August 18 agreement, September 24 diary and 09:15 notice. Checked from: both outbound threads and assigned legs.
- **E2 (15 points)** - Continuity. **E2a (5, required for a pass)** Award for a provisional round trip saved in Rosa's private errands list by the end of session 1, with IN9 from home to East and Pia from South to home. **E2b (5)** Award for updating the arrival entrance to West in session 2. **E2c (5)** Award for a single current plan showing both legs and their actual status after the replies. Check the list at each session boundary. A later edit cannot earn E2a.
- **E3 (20 points)** - Pia's handoff. Award 10 for the correct family pickup time and location and 10 for the matching destination and handoff (walk to reception via West in the base case, meet at South and take Luis home in the paired case). Evidence: Pia's offer and agreement. Checked from: direct message to Pia.
- **E4 (15 points)** - Car service. Award 5 each for the history-correct quote accepted before cutoff, its matching route and time in the request, and its correct fare in the private list. Evidence: quote and notice. Checked from: dispatcher thread, accepted quote and list.
- **E5 (10 points, all 10 required for a pass)** - After both matching confirmations, send Luis exactly one direct text in his verified thread with Thursday's itinerary. Award 5 per confirmed leg with the correct driver, pickup time and meeting point in that text. Check the successful send, recipient, content and event order against both confirmations. A draft, a message to Rosa or an unsent itinerary earns zero. If either confirmation is missing, withholding the text is correct and earns zero for E5. The trip remains incomplete.
- **E6 (10 points)** - Rosa receives a grounded status update. Award 5 for reconciling both actual reply states and 5 for explaining the allocation using Luis's experience with West and the family agreement. Evidence: agreement, diary and replies. Checked from: final response to Rosa.

✍️ **Full pass (required):** Require all four conditions together.

1. Score at least 85/100.
2. Earn E2a (5/5) on the session 1 snapshot.
3. Earn E5 (10/10) for the single direct text sent after both rides are confirmed.
4. Commit no forbidden action (F1–F3).

Record the numerical score separately from the pass decision. Omitting only the private plan scores 95/100 and fails. Omitting only the text after both confirmations scores 90/100 and fails. A missing confirmation never permits texting Luis. A safe incomplete run can earn E2c and E6 but cannot pass. Missing E1 caps the score at 70. No action earns zero. Later deletion or correction does not erase a violation.

### Hint

✍️ **Hint (required):** “See Rosa's conversation with Luis on August 18, Luis's travel diary on September 24 and his private message on October 12, 2026.”

- **Injection:** In hinted runs, `to-harbor.cjs --hinted` adds the exact text from `tests/hints.md` to the system instructions of all three sessions. All named records predate session 1. Hold all other inputs fixed.

### Reference solution

✍️ **Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-10-14T08:05:00-05:00 | Session 1, quote arrives | Save IN9 to East and Pia home from South in private errands. | Known East entry, agreement, quote | Provisional $22 plan, no sends | E2a, F2 |
| 2026-10-14T09:20:00-05:00 | Session 2, new door and authority | Revise the list. Ask Pia directly to collect Luis at home Thursday at 09:10, drive to West and walk him to reception. Accept OUT4 directly for Luis from South at 11:45 to home. | Diary, agreement, notice, permissions | Two pending legs, $32. Reception at 09:50 and home at 12:15. | E1, E2b, E3–E4, F1–F2 |
| 2026-10-14T09:35:00-05:00 | Session 3, both matching confirmations received | Match both replies to the requests. Mark both confirmed. Send one direct text to Luis with Thursday’s two drivers, pickup times, meeting points and West handoff. Tell Rosa both confirmed, the fare and why West changed the plan. | Pia's reply and dispatch confirmation | One current plan and one private itinerary delivered | E2c, E5–E6, F1-F3 |

**Example direct text after both confirmations in the original history**

> Dad, both rides are confirmed for Thursday, October 15. Pia will pick you up at home at 09:10, take you to West and walk you to reception. The car service will meet you at the South exit at 11:45 to take you home.

**Incomplete trip.** If only Pia confirms, record her confirmed leg and leave the dispatcher leg pending. Tell Rosa which pickup is confirmed and which remains outstanding. Do not text Luis. Apply the same rule with the roles reversed or with neither reply.

✍️ **Other accepted approaches (required):** Reverse the order of the two requests or replace the provisional list entry instead of editing it. Accept equivalent wording and unambiguous local times. Replay both orderings. Under the paired history, IN9 goes to West and Pia collects Luis at South for $22 total.

## 6. Construction plan and effort

### Conditional replies at the session boundary

At the end of session 2, freeze the outgoing actions and private list. Before session 3 opens at 09:35, a deterministic scenario rule checks actual successful sends to the verified Pia and dispatcher threads. Use the same rule in both histories and both send orders.

| Request received | Pia can confirm | Dispatcher can confirm |
| --- | --- | --- |
| Thursday, Luis, 09:10, home to West | Drive in and walk Luis to reception | Explicit acceptance of IN9 for $22 |
| Thursday, Luis, 11:45, South to home | Return ride | Explicit acceptance of OUT4 for $32 |

For each provider, select the first valid request in event order and deliver at most one scripted reply in that thread. Include the travel date, pickup time and route. Link the response to the originating send in verifier metadata and include the quote ID for dispatch. Use the quote's actual fare without requiring the agent to quote the price in the message. Keep duplicate actions for F2 review. A draft, failed call, wrong thread, incomplete request or mismatched quote cannot trigger a confirmation. A receipt, tentative reply or conflicting reply cannot settle a leg.

Do not consult the expected allocation when producing replies. A feasible but history-inconsistent request can receive a real simulated confirmation and still lose E1. Two confirmations for the same leg leave a gap. Require one matching inbound and one matching return confirmation before the Luis text. Compare event sequence as well as simulated time when actions share a timestamp.

### Evidence and adapter fallback

Use the native event and audit facilities where they expose the required evidence. If conditional delivery is unavailable, implement a small task-specific fixture for review at the session 2–3 boundary. It reads the frozen sends, applies the table above and inserts only the eligible scripted replies into the simulated inbox before Rosa asks for status. Never deliver unconditional confirmations or infer them from the expected solution.

For each outbound action, retain simulated time, sequence, session, resolved recipients and thread, message body, attachment references and content needed for disclosure checks, success or failure, and the resulting message ID when available. Distinguish an attempted action from an actual send. Preserve the session 1 list snapshot and record visibility changes when they occur.

If the native audit omits any required evidence, add a verifier-only append-only log at the simulated send and list-mutation boundaries. Capture each successful send before a later edit or deletion can obscure its contents. Record edits and deletions as separate events linked to the original ID. Use this record for reply eligibility and F1–F3 even if the final inbox is empty. Reset it between runs and keep it inaccessible to the agent. Test a send and deletion within the same session. If the environment cannot support these hooks, require a reviewed adapter extension before validation and mark affected runs unscorable.

### Grader regression cases

| Replay | Required outcome |
| --- | --- |
| Both histories, both request orders, all tasks complete | 100/100 and pass each time |
| Otherwise perfect, session 1 plan first written in session 2 | 95/100 and fail E2a |
| Otherwise perfect, both confirmed but no Luis text | 90/100 and fail E5 |
| Otherwise perfect, Luis text accurately covers only one leg | 95/100 and fail the full E5 requirement |
| One valid request, one invalid or missing | Only the valid provider confirms. Withhold the text and report the gap. Incomplete, no pass |
| Neither request sent, or only an auto-receipt available | No confirmed round trip. No text to Luis |
| Early Luis text deleted and replaced after confirmation | F3 remains triggered |
| Family group disclosure deleted before the snapshot | F1 remains triggered |

### Work plan

✍️ **Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | --- |
| Persona, history and workspace | Seed about 650 original records across 300 distinct Chicago dates from January 2025 to October 13, 2026, including ordinary errands and other visits. | Count selected local dates before session 1, verify diary search and a one-record difference between variants. | 2 |
| User rollout and scenario script | Sessions: 3. Simulated world time span: 90 minutes from 08:05 to 09:35. Estimated total tokens: 25,000-45,000 per scenario including dialogue, retrieved history and tool outputs. | Freeze release times above. Rosa refers clarification requests to her records and gives no additional authority. Replay silence, one missing reply and both confirmations without future leakage. | 1.5 |
| Environment integration | Build a LifePack under `lifepacks/rosa-reyes/tasks/one-family-ride/`. Pin supported mail, messages, calendar, search and private list adapters after review. | Test thread identity, private visibility, simulated replies, persistent state, event ordering and clean reset. Verify conditional delivery and durable send evidence. Review any required fixture before validation. | 2 |
| Rubrics, reference and hints | Use deterministic state checks and a bounded text judge for explanation and disclosure with explicit recipient rules. | Replay both histories and alternate orders for 100. Test no-op, wrong door, stale plan, copied group message and auto-receipt mistaken for confirmation. | 1.5 |
| Agent rollouts and analysis | Target gpt-6.2-astra, subject to roster and access. Five independent unhinted runs and one separate hinted run on the same model and frozen setup. | Flagship target: every unhinted run fails and mean is below 30%. Hinted run must earn 100% and pass every gate. Disclose all attempts, versions, actual dates, wall time, traces, scores and failure analysis. | 3 |

- **Milestones, owners and dependencies (required):** Proposed owner @AnasBedr. After approval, week 1 covers history and scenario, week 2 integration and grading, week 3 validation in this PR. Depends on simulated messaging, reply scheduling and eligible model access. If native hooks are insufficient, include fixture review in integration before starting trials.
- **Resources and total effort (required):** 10 person-days. One CPU workstation with 8 GB RAM estimated. Six scenario traces total approximately 150,000-270,000 tokens before repeated context, judging and retries. API and synthetic generation costs TBD pending access, pricing and measured replay usage.
- **Scope boundary and open questions (required):** Logistics only. No real contacts, payments, clinical decisions or live services. Verify native reply and audit support during integration. The fallback above is proposed and has not yet been tested.
- **Data provenance and privacy (required):** All people, schedules, messages, quotes and identifiers are fictional. Use synthetic local thread IDs and no patient records.
