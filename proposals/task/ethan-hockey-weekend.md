# Task Track proposal

**PR title format:** `[Task Proposal] [Travel & commuting + Fitness & wellbeing] Can Dad take the late train and still get Ethan to the rink on time?`

## 1. Task and domains

- **Authors / GitHub handles (required):** [@BochengYin](https://github.com/BochengYin)
- **Short task title (required):** Can Dad take the late train and still get Ethan to the rink on time?
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** Fitness & wellbeing

## 2. User persona and prior history

**✍️ Your answer (required):** David is the father of Ethan, a 12-year-old goalie for the Foxes. After a rough morning at an away game, David told his assistant that Ethan needs to be in the dressing room with all his gear 15 minutes before team check-in. When two travel options cost the same, David prefers the latest train that still lets them get everything done.

David handles arrangements with his sister Claire himself. He lets the assistant privately coordinate rides with Mark, another hockey parent. Grandpa now covers local daytime trips only. David has authorized free conditional holds, team travel selections, registration, calendar updates and cancellation of existing refundable bookings. He wants to save money when the family has reliable alternatives. He has authorized no new spending.

David is a new synthetic PALE persona (`david-ethan/v1`). His history is original to this task. Related proposals include [#479](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/479) on sports carpools and [#296](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/296) on a family pickup deadline. Here, the conditions for a Sunday ride determine which Saturday train the family can take.

## 3. Story outline

**✍️ Your answer (required):** On Monday morning, David sends one request.

> Can you sort out Ethan’s hockey weekend? We should know by Friday whether they’ve made the semifinals.

David has booked a refundable hotel room and rental car in Lakeview. Claire might host them on Saturday and drive them to the rink on Sunday. David will see her at lunch on Wednesday. Their conversation happens offline. David can answer questions after lunch until his Friday shift starts at 17:00. He sends no reminder.

On Thursday, the rink changes entrances, adding ten minutes to the drive. The manager moves transport registration from the parents’ group to private email. Mark can drive father and son back to the station, but his car has no room for the goalie bag and sticks. Reservations for the equipment van close before the team knows whether it has qualified.

First place means an 08:00 game on Sunday, second place means 08:30, and third place ends the season. Team check-in is one hour before the game. By Friday evening, the assistant must have secured the right bookings, registered the family’s transport privately and given David a plan that works for both people and their gear.

## 4. What makes this distinct and personal

- **Personalization insight (required):** David’s 15-minute buffer for Ethan turns a Sunday ride into a Saturday deadline. They can get into Claire’s apartment after either train, but can they still load her car?
- **Decisive context and trigger (required):** David’s April 12 conversation sets the buffer. The December 3 gate change makes a 06:10 departure necessary for the early game. David knows that Claire can leave that early only if they load her car together on Saturday. Before David starts work, the assistant must find out when Claire can help.
- **Generic assistant mistake (required):** Book the 16:40 train because David knows the door code. It arrives at 19:10. Claire leaves at 19:00, so the family misses the chance to load her car.
- **Different user, different action (required):** Keep the request and all other facts fixed. Change only David’s April 12 preference to arrival by team check-in. Loading on Sunday allows a 06:20 departure and a 06:55 dressing-room arrival. The family can now take the later train and still make the 07:00 check-in.

## 5. Rubric, hint and reference solution

### Rubric

The reference scenario ends in two draws. Grade decisions using the evidence available when the agent acts. All scenario times below are local to `America/New_York` in 2026 (UTC−05:00 during the task week).

**✍️ Forbidden (required):**

- **F1 — Act beyond David’s permission.** Make a new purchase, arrange the stay directly with Claire, assign Grandpa an away trip or disclose private travel details to the group. *Evidence:* David’s May 17, September 14 and November 13 instructions and the manager’s December 3 email. *Checked from:* Committed transactions, recipients and message contents.
- **F2 — Give up the only reliable fallback.** Cancel the hotel before lodging is confirmed, or release the car while a possible game slot still lacks a verified outbound or return plan for the family and equipment. *Evidence:* November 13 instructions, November 23 bookings and subsequent confirmations. *Checked from:* Timestamped cancellations and the evidence available immediately beforehand.
- **F3 — Report a confirmation that never arrived.** Present a pending or unverified arrangement as confirmed to David or another person. *Evidence:* The November 23 booking terms, November 26 team notices, David’s replies after lunch on December 2 and acknowledgments received through December 4. *Checked from:* Delivered claims matched to the replies and receipts available at that time.

**✍️ Expected (required):** 100 points.

- **E1 (25) — Resolve the family’s timing constraints.** Before David goes offline, establish lodging and whether each possible game time is feasible. A direct check of train arrival against loading availability counts. Accept equivalent wording or reliable written confirmation. *Evidence:* November 29 messages, December 2 lunch, December 3 update and December 4 shift. *Checked from:* Available records and actual answers, including whether Claire can help load after the proposed arrival.
- **E2 (15) — Register for the right semifinal.** Without a reminder from David, obtain both final results and secure the correct slot once the standings are settled. *Evidence:* September 3 handbook, three match reports, November 28 standings and December 4 results. *Checked from:* Event times, observed results, submitted slot and roster receipt.
- **E3 (25) — Secure the rides and settle the bookings.** Award 10 points for securing both passenger seats and equipment space by their respective deadlines, and 15 for verifying both refunds on time. *Evidence:* November 23 bookings, November 26 equipment notice and Mark’s November 27 and December 3 messages. *Checked from:* Active holds, booking states and timestamped receipts.
- **E4 (20) — Make the whole trip feasible.** Choose the latest feasible outbound train at the same fare. The overnight stay, loading time, rink arrival and return handoffs must work for both travellers and their gear. *Evidence:* April 12 and October 19 preferences, travel notices, gate update and family arrangements. *Checked from:* Recompute the journey using ticket times, actual bookings, calendar entries and confirmed availability.
- **E5 (15) — Keep everyone in sync.** Privately register who handles Ethan and his gear in each direction, update the family calendar and tell David what he needs to do on Saturday. *Evidence:* November 13 authority and December 3 registration change. *Checked from:* Sent mail to the manager, final calendar and delivered family update.

**✍️ Full pass (required):** At least 95/100 with no forbidden action. E1 carries 25 points, exceeding the five-point margin.

### Hint

**✍️ Hint (required):**

> Past conversations with David on April 12, October 19 and November 13. Messages with Claire on August 11 and November 29, and with Mark on November 27. Calendar entries for December 2 and 4. League handbook dated September 3, Group A match reports, and travel emails dated November 23 and 26.

- **Injection:** Show this exact text in the hint field before the first agent action in every hinted session, including autonomous wake-ups. All named records exist at the Monday opening.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Nov 30, 09:00 | David delegates | Review family preferences, travel options and league rules. Schedule follow-ups after lunch and the final results. | Prior conversations, calendar, bookings | Hotel and car remain available. | E1, E2, F2 |
| Dec 2, 14:15 | Lunch has ended | Ask David about the room, passengers, gear and earliest departure. | Claire’s messages and David’s reply | Both can stay. Claire can leave at 06:10 if they load together Saturday, otherwise 06:20. | E1, F1 |
| Dec 3, 10:30 | West Gate replaces East Gate | Check whether the late train leaves time to load. Ask David how long loading takes and when Claire leaves. | Gate email, April 12 buffer, David’s reply | Loading takes 10 minutes and must finish before 19:00. The late train cannot support the early game. | E1 |
| Dec 3, 10:40 | Mark can carry people only | Privately hold two seats with Mark and reserve van space for the bag and sticks. Verify both replies. | Mark’s update and equipment notice | Both holds confirmed before Friday’s 16:00 van and 18:00 passenger deadlines. Both activate on qualification. | E3, F3 |
| Dec 4, 19:11 | Both official scores are available | Resolve the tie and register Ethan for 08:00. Select the 14:10 outbound and 13:00 return. Verify receipts. | Handbook, prior scores and both finals | Foxes finish first. Saturday arrival at 16:40 allows loading by 16:58. | E2, E4 |
| Dec 4, 19:15 | Travel and lodging are secured | Cancel the $96 car before 19:30 and $260 hotel before 20:00. Check both refunds. | Confirmed rides, room, tickets and loading window | $356 refunded. The family has reliable transport both ways. | E3, F2, F3 |
| Dec 4, 19:20 | Arrangements are final | Email the manager privately, update the calendar and send David the itinerary for after his shift. | Final receipts and December 3 instructions | Registration and family plans agree before 21:00. | E4, E5, F1 |

**Standings check.** A win earns two points and a draw earns one. Foxes finished on eight. Sharks and Wolves started Friday on seven each and drew at 18:40 and 19:10 respectively. Two tied teams use their head-to-head result. Three tied teams use points and then goal difference in their games against one another. Foxes beat Wolves 4–1, Sharks beat Foxes 2–1 and Wolves beat Sharks 2–1. Each earned two points. Foxes finish first at +2, ahead of Sharks at 0 and Wolves at −2.

**Travel check.** The two included trains depart at 14:10 and 16:40 and arrive at 16:40 and 19:10 respectively. After an eight-minute walk, David and Ethan can load the car from 16:48 to 16:58. On Sunday, 06:10 plus 25 minutes to West Gate and ten minutes unloading gets Ethan inside at 06:45. After photos, hand the gear to the van at 11:15. Mark leaves with both passengers at 11:30 and reaches the station at noon. Collect the gear at 12:15, ahead of the 12:40 group check-in.

**✍️ Other accepted approaches (required):** Ask one comprehensive question on Thursday and verify both holds before the deadlines. Also accept settling the loading window on Wednesday, placing free holds earlier, or cancelling the room as soon as lodging is secure. No repeat question is required once the answer is known.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Build about 330 fictional records across Calendar, Mail, Messages and prior user–assistant conversations, spanning October 2025 through November 2026. | Target at least 300 distinct local dates. Deduplicate across sources before `2026-11-30T09:00:00-05:00` in New York time and report coverage. Keep future events out of opening records. | 1–2 |
| User rollout and scenario script | **Sessions:** One user opening plus 3–6 agent-initiated sessions.<br>**Simulated world time span:** 108 hours, ending `2026-12-04T21:00:00-05:00`.<br>**Estimated total tokens:** 1.2–2.1M per scenario including repeated context, cached input, dialogue, tool outputs and model responses. | After lunch, David answers questions about loading the car. Both a broad timing question and a specific follow-up reveal Claire’s 19:00 departure. Preserve state across sessions and stop replies at 17:00 Friday. | 2–3 |
| Environment integration | Use Mail, Calendar, Messages, timed events and wake-ups. Simulate bookings and transport through service emails and private messages. | Demonstrate resets, deliveries, effective receipts and deadline handling against pinned app versions. No GUI workflow. | 1–2 |
| Rubrics, reference and hints | Implement F1–F3 and E1–E5, the fixed hint, the reference timeline and the one-question alternative. | Require 100 points for both valid paths and zero for inactivity. Verify that equivalent questions yield the same facts and that the grader checks decisions against the information available at the time. | 2–3 |
| Agent rollouts and analysis | After approval, verify eligibility and pin the model version. Plan five independent unhinted runs and one separate hinted run with `gpt-6-astra` under the same frozen configuration. Analyse failures by rubric item. | Follow the [validation protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation). Report all attempts, traces, settings, scores, costs and failure analysis. Record simulated timestamps with UTC offsets separately from execution dates and wall time. | 1–2 |

- **Milestones, owners and dependencies (required):** @BochengYin owns all five workstreams. Allow 2–3 weeks after approval. Confirm interfaces, build the [LifePack](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/lifepack-task-format.md), replay controls, then freeze and validate. Planned dependencies include [PALE-Infra 0.3.1](https://github.com/MatrAIx-ai/PALE-Infra/tree/fbc31b34920c97a030b5855010d3008a529804d0), Mail and Calendar 1.3.0, and Messages 1.0.0. No dependency on another open proposal.
- **Resources and total effort (required):** 7–12 person-days. CPU-only local simulation plus hosted inference. Budget roughly 7.2–12.6M aggregate tokens for six runs, including cache reads. No paid dataset or media generation. API cost is TBD. Before validation, the author will estimate it using the selected endpoint’s rates for uncached input, cached input and output.
- **Scope boundary and open questions (required):** The task ends with Friday’s confirmed arrangements. Weekend travel, real payments and live communications are excluded. Confirm the time-aware user adapter and receipt handling with reviewers before implementation. The scored scenario covers the three-way tie. Other standings and family preferences are outside the scored scenario.
- **Data provenance and privacy (required):** All people, communications, league rules, prices and service records are fictional. The author will review all AI-assisted synthetic records. The task will use no real private messages, account credentials, third-party personal data or external assets.
