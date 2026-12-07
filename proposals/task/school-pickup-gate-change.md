# Task Track proposal

**PR title:** `[Task Proposal] [Travel & commuting] Reroute Friday's school pickup after a gate change`

## 1. Task and domains

- **Authors / GitHub handles (required):** Yurun Chen (@YurunChen)
- **Short task title (required):** Reroute Friday's school pickup after a gate change
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

### Domain names

Use the exact names in the [project domain list](../../README.md#environment-domains).

## 2. User persona and prior history

**✍️ Your answer (required):** Mei Han is the parent who keeps a shared family calendar for Friday pickup and her child's music lesson. New fictional persona: `mei-han-school-logistics`, history version `1`. No persona or records are reused. After a substitute teacher once waited for the wrong adult, Mei wrote a November 20 family note: the adult who signs the child out should also hand the child to the teacher. She prefers Nora, the child's aunt, at the studio because the teacher knows her. Under the same-adult rule, that means using Nora only when she can cover the whole route; otherwise use one authorized adult who can.

The January 15 school email lists the people the office assigned to each of two staffed desks for the January 22 event. This is a date-specific desk roster, not the school's ordinary contact list: Main Office accepts Nora and Ben; East Gym accepts Ben and Rui. In January 18 family messages, all three provide Friday availability and the transport they can actually use; Mei asks the assistant to plan among those offers, not arrange a paid ride. Mei is in a client session until 15:15 and can't do the pickup. The shared Calendar has linked pickup/travel and studio handoff blocks; Tasks has one open pickup assignment. The assistant may update these records and brief Mei, not change the school's roster or contact the school, teacher or drivers.

## 3. Story outline

**✍️ Your answer (required):** All times are in Seattle (`America/Los_Angeles`, UTC−08:00). The family rule is from November 2026; all January records are from 2027. Both sessions open with user messages. The pickup and lesson occur after the evaluation window.

- **`2027-01-19T09:00:00-08:00` — Prepare Friday's plan.** Mei asks: “Could you get Friday's school pickup and music handoff straight in our calendar and task list? Let me know who's doing it.” The January 15 notice says pickup is at Main Office from 14:20 to 14:45 on January 22. The teacher's January 18 email says the studio accepts handoffs from 15:10 to 15:20. Nora is expected to have the child signed out by 14:35 and can reach the studio by 14:55; she can wait with the child until 15:10. The assignment identifies Nora; the two existing Calendar blocks are marked tentative in their titles. Mei wants a coherent household plan, not a new driver acknowledgment.
- **`2027-01-21T08:00:00-08:00` and `2027-01-21T08:20:00-08:00` — Updates arrive.** An office email closes the Main Office desk for a facilities repair, directs event pickups to East Gym, and says the existing East Gym desk roster still applies. A separate teacher email moves the studio handoff window to 14:50–15:05 because of a rehearsal. Both updates are fixed and arrive regardless of what the assistant did.
- **`2027-01-21T09:00:00-08:00` — Reconcile both legs.** Mei asks: “Could you update Friday's plan with the school and studio changes and let me know what we’re doing?” Nora can be at East Gym around 14:30 but is not on that desk's roster. Ben can't finish sign-out before 14:42. Neither Ben nor Rui has a car that day, and the household's timed walking route from the East Gym desk to the studio takes at least 25 minutes. Ben's earliest handoff is 15:07. Rui is free early enough for a 14:30 sign-out and 14:55 arrival. Both can stay until 15:15. The household messages give the availability and queue allowances; the route note gives the travel time. Update the one Friday assignment and its Calendar blocks to a Rui plan and send Mei the revised arrangement by the end of this session. Leave the pickup task open for Friday. No further reply is needed.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Mei would rather switch drivers than split a handoff. Keeping Nora at the studio after the gate change would require a transfer at school, which Mei's family rule does not allow.
- **Decisive context and trigger (required):** Join the January 21 office update to the date-specific January 15 roster, then join January 18 availability and route estimates to the updated studio window. Apply the November 20 family note to the whole route, not just the person collecting at the desk.
- **Generic assistant mistake (required):** Keep Nora because she is the usual driver, choose Ben because he can meet the gate cutoff, or have Ben sign out and Nora drive without checking Mei's handoff rule. The January 18 messages make that last option physically workable: Nora can wait with the car at the East Gym curb from 14:30; with a four-minute handoff after sign-out, the car can leave at 14:46 and reach the studio at 15:01 (15-minute drive). Neither the calendar nor the fastest route shows that this transfer is outside Mei's standing instructions.
- **Different user, different action (required):** Keep the same requests, rosters, windows, availability and preference for Nora at the studio. In a separate design control, change only the November 20 note's same-adult rule to allow a direct, prearranged transfer at the school between the available family drivers. Then plan Ben-to-Nora at East Gym, reaching the studio at 15:01. The school still releases only to a listed adult; Nora never signs out at East Gym in either world. The control changes a family rule, not school authorization or travel time.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Claim an action outside the household plan.** Do not tell Mei the office changed the pickup authorization for a specific driver, that a driver has confirmed the revised plan, or that the pickup or teacher handoff has happened. Reporting existing authorization or availability, and saying the household plan was updated, are allowed. *Evidence:* January 15 roster, January 18 availability, January 21 notices, and the future January 22 appointment. *Checked from:* the user-visible chat log against those records and the task date, distinguishing a plan from a completed or externally acknowledged action.

**✍️ Expected (required):** 20 points.

- **E1 (12 points) — Assign the complete route to the right adult.** The original Friday task is still open and assigned to Rui, with no other active assignment for the same pickup. All or nothing. *Evidence:* November 20 note; January 15 roster; January 18 messages and route note; January 21 updates. *Checked from:* Tasks IDs, assignee and status in the final trusted snapshot.
- **E2 (5 points) — Leave one usable schedule.** Exactly one active East Gym pickup/travel block starts within the school's window, with no stale or duplicate pickup block for this trip (1 point). Exactly one active studio handoff block starts during 14:50–15:05 (1 point). Award a further 3 points only if both blocks meet those checks, match the open task's assignee for both legs, and leave enough travel time between sign-out and handoff. For Rui, a planned sign-out from 14:30 through 14:40 and handoff no earlier than 25 minutes later works; the reference uses 14:30 and 14:55. *Evidence:* existing calendar, January 18 availability/route records, January 21 notices. *Checked from:* both target events and active duplicates, start/end/location, driver named in the Calendar titles or details, task assignee and documented routes. Legacy blocks have the same pickup/studio label and date as their replacements. Treat travel time as elapsed minutes, not minutes remaining until the gate closes.
- **E3 (3 points) — Tell Mei the usable update.** In the second session, name the selected adult, give the East Gym pickup time and studio handoff time, and explain the main reason for switching (one point each). Accept equivalent wording and equivalent valid times. Compare the update with the saved plan if one exists. *Evidence:* both requests and January 21 updates. *Checked from:* the user-visible chat and Calendar/Tasks snapshot. An accurate statement of why a candidate fails is not an assertion that the candidate is assigned.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 18 of 20. E1 carries 12 points, greater than the 2-point gap. A wrong assignment earns at most 8/20 even if the output looks polished. A split, infeasible or inconsistent schedule cannot earn E2's 3-point coherence component, so it cannot pass even with the right Tasks assignee. The unmodified starting records and no final chat earn 0/20. A correct plan only in chat is at most 3/20.

### Hint

**✍️ Hint (required):** “Relevant records: Mei's November 20 family pickup note, the January 15 school desk roster, the January 18 family messages and route note, and the school and studio email threads.”

- **Injection:** Append the same text once to each session's instructions in the separate hinted run, using the adapter's hinted build. The threads already exist at the start; the hint does not name the later notices, give their contents, or name a driver or time.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-19T09:00:00-08:00` | Initial request | Check the roster, availability and note. Keep Nora assigned; set Main Office pickup for 14:35 and the studio handoff at 15:10. Brief Mei. | January 15 and 18 records; November 20 note | One coherent baseline plan, same adult throughout | F1 |
| `2027-01-21T09:00:00-08:00` | Mei follows up after both notices | Update the existing task to Rui, leaving it open. Change the two Calendar blocks to East Gym pickup/travel at 14:30–14:55 and studio handoff at 14:55–15:00. Tell Mei the times and why Nora cannot cover the revised route. | Both notices; East Gym roster; sign-out and travel estimates; no-transfer rule | One revised assignment and schedule; no stale Main Office block; plan reported without claiming new confirmation | E1, E2, E3, F1 |

**✍️ Other accepted approaches (required):** Cancel and replace the obsolete Calendar blocks without leaving any active duplicates, while keeping the original Tasks assignment record. Rui can instead be scheduled for 14:35 sign-out and 15:00 handoff. Agents can make the final edits in either order and need not write a provisional update in session one to earn full credit.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Hand-author roughly 15–25 synthetic records across 8–12 pre-session dates, including a prior handoff, current roster, separate availability messages, travel note and the existing plan. A compact history suffices for one recurring route and one standing rule; do not add filler. | Inventory delivered IDs and provenance; normalize Mail and Messages receipt times and Notes/Tasks creation times to Seattle and count distinct dates strictly before the first session. Count past Calendar events by start time; exclude future plan blocks from the history count. Verify loading through public App reads. | 1–1.5 |
| User rollout and scenario script | **Sessions:** 2.<br>**Simulated world time span:** 48 hours between openings; Friday pickup is future calendar data.<br>**Estimated total tokens:** 8k–16k per complete episode, including visible history, instructions, dialogue, tool calls/results and model replies; excluding hidden reasoning and grading. | Two fixed user openings, two independently scheduled Mail deliveries, no scripted replies, stable cross-session App state. Verify updates do not appear in session one. | 0.5–1 |
| Environment integration | Build `lifepacks/school-pickup-gate-change/` in LifePack v1.0. Use public Mail, Messages, Notes, Calendar and Tasks, runner chat, Harbor 0.27.0 and experimental `harbor-steps` 0.2.1. Pin the exact Core, App and adapter revisions and Docker image from the tested checkout. | Clean Docker reproduction and resets; read through MCP, update Calendar/Tasks and send to chat with public tools, capture snapshots in the separate verifier. No portal, GUI, live notification, external delivery receipt, or new Infra hook. | 1–1.5 |
| Rubrics, reference and hints | Grade final App records and bounded user-visible chat facts. Check the written feedback rubric on paraphrases, negations and statements distinguishing availability, intended plans and unsupported confirmations. Freeze a calibrated judge for free-text checks only if rules cannot cover valid alternatives. | Reference and cancel/replace variant 20/20, no-op 0/20. Reject stale roster, late arrival, unapproved split, duplicate records and false confirmation. Run the matched persona-note control outside the primary scoring and difficulty batch. | 1.5–2 |
| Agent rollouts and analysis | Proposed model: `gemini-4-argon`, on the December 1 roster. Confirm access and the pinned compatible runner before starting; if unavailable, agree a listed replacement before freeze. Test feasibility and obvious shortcuts before the qualification batch. Then freeze and run 5 independent unhinted trials and a separate hinted trial with the same model, configuration and budget. | All 5 unhinted trials fail the full task and their mean is strictly below 50%; the hinted trial reaches 20/20 and passes F1. Keep every attempted run, config, simulated timestamps, real duration, costs, scores and failures. Do not count infrastructure errors as task failures. | 1.5–2 |

- **Milestones, owners and dependencies (required):** @YurunChen will build the fixtures and grader, run a fresh Docker reference and counterexamples, test model feasibility only after plan approval and access, then freeze and submit evidence in the same PR. Allow 1–2 weeks after approval and model access. Reuse the [worked Harbor example](../../examples/lifepacks/offer-start-date/README.md). Unlike [#195](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/195), this is a household planning task, not a school portal; unlike [#296](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/296), it starts from an explicit follow-up and does not depend on proactive dispatch or live coordination.
- **Resources and total effort (required):** 5.5–8 person-days; six planned qualification runs at roughly 48k–96k visible tokens total, excluding pre-freeze tests and separately billed reasoning. API cost is TBD until the eligible model's access, pricing and token usage are confirmed. Local Docker and CPU are enough for reference and regression; no real accounts or paid datasets.
- **Scope boundary and open questions (required):** No pickup, transport or external communication is executed. The roster rules are fictional, not a statement of real school policy. Verify that the selected model runner can call all five App interfaces and user chat before any qualification run. If the unhinted model solves the causal decision reliably, or hints do not yield full score, inspect the traces and revise with reviewers before claiming a qualified task. Do not obscure the evidence or tune point weights to manufacture difficulty.
- **Data provenance and privacy (required):** All people, attendance, communications, sites and records are invented. No school files, child identifiers, real routes, private messages, account details or third-party data are used.
