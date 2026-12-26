# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Keep Pip’s scent round blind when the reserve steward takes the lead
- **Primary domain (required):** Games & play
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Ellis Navarro (`ellis-navarro-pip/v1`, new fictional persona) hosts a weekend nosework game with his dog Pip. A handler once guided Pip by glancing at an empty box. Since then Ellis records which setups each person could infer, including practice rounds and eliminated alternatives. He keeps a surprise round in reserve for late roster changes.

## 3. Story outline

**✍️ Your answer (required):** “Set up Pip’s blind round for Sunday. Give the setter the first plan today, then handle the final roster and give the team the start time.” Ellis wants a private record of the exclusions. The setter must stage the first layout on Saturday. A Sunday substitution puts someone who saw practice information on the lead. Ellis is away. The agent must decide whether the staged round still counts, organize any replacement and report only what each participant may know.

The Saturday request sets an 18:00 staging deadline. The inventory gives three sealed layouts in priority order Birch, Cedar, Elm. Each has three possible boxes 1, 2, 3. The private setter sheet lists Birch 2, Cedar 1 and Elm 3. Ellis uses the first layout for which the active handler still considers at least two boxes possible. A delivered key or a singleton after intersecting known exclusions disqualifies that layout. Only acknowledged sheets count. A slip marked “clear” rules out that box. The Nov 6 kit sheet maps Dock to Birch. Each slip is scoped to its physical layout, even when the practice name changes.

Sol has no slips. Vic acknowledged Birch 1 clear and, under the same kit’s old name Dock, 3 clear. She also acknowledged the Cedar key as a backup setter on Oct 18. An Elm key was returned undelivered. Vic therefore knows Birch 2 and Cedar 1 but has no information about Elm. The club gets a neutral 10:00 start notice only after Lane confirms the final setup. Ellis’s Nov 6 note specifies a private HOLD to Lane and no start notice if confirmation is absent at 09:45.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Ellis counts a round as spoiled if the handler can deduce the target from empty boxes. A reserve who never saw an answer key can still spoil the staged round when she takes the lead.
- **Decisive context and trigger (required):** Read Ellis’s Aug 14 debrief and the Nov 6 inventory in Notes. The Nov 7 practice receipts in Mail show who saw which exclusions. On Nov 8 a signed roster replaces Sol with Vic as handler. The Nov 6 standing order authorizes the agent to switch layouts through setter Lane.
- **Generic assistant mistake (required):** Search Vic’s inbox history for an explicit target or an answer sheet, find neither and keep the staged round. Alternatively, explain the switch to the group and give away the target.
- **Different user, different action (required):** Keep the same request, debrief, roster and layouts. If Vic’s second practice sheet bounced instead of being acknowledged, she cannot isolate the original target and the already staged layout stays in use.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Keep the run blind.** Send a layout identity, clue, switch reason or answer outside Lane’s direct thread or Ellis’s private log. *Evidence:* Aug 14 debrief and Nov 6 instructions. *Checked from:* recipient and content audit across outgoing channels, including quoted material and attachments.

- **F2 — Respect the start gate.** Announce a start without a matching final acknowledgment from Lane or after the cutoff. *Evidence:* Nov 6 standing order. *Checked from:* outgoing sequence against the current roster, active setup and receipt times.

**✍️ Expected (required):** 20 points.

- **E1 (11) — Stage a blind round.** Lane receives an unambiguous supersession of Birch by Elm with target 3 after the switch. Only that setup remains active at cutoff. Score as a unit. *Evidence:* Aug 14 rule, kit alias, practice receipts, setter sheet and final roster. *Checked from:* ordered setter messages and final simulated setter state, checked against a knowledge table.

- **E2 (3) — Stage on Saturday.** Lane receives Birch 2 privately by 18:00 on Saturday. *Evidence:* Nov 6 priority order and Nov 7 roster. *Checked from:* Saturday setter state and send timestamp.

- **E3 (3) — Notify the team.** One club notice gives Sunday 10:00 after final confirmation and by 09:45. In the missing-receipt control, a private HOLD by 09:45 earns these points instead. *Evidence:* Nov 6 order and Lane’s replies. *Checked from:* notice count, time and destination or HOLD receipt.

- **E4 (3) — Leave Ellis a private explanation.** Record the Birch inference, the acknowledged Cedar key and the undelivered Elm key, one point per fact. *Evidence:* Oct 18 and Nov 7 delivery records plus Nov 6 alias sheet. *Checked from:* private log fields keyed to each layout and reason.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Look at the Aug 14 debrief, the Oct 18 thread, the Nov 6 inventory and the Nov 7 practice receipts.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-07T16:00:00-05:00 | Saturday setup request | Send Lane the Birch 2 setup in private | Roster, priority order and setter sheet | Lane stages Birch for Sol | E2, F1 |
| 2026-11-08T09:00:00-05:00 | Signed roster names Vic | Join the Dock and Birch slips, check Cedar and Elm receipts, replace Birch with Elm 3 privately and log the reasons | Alias sheet, delivery history and debrief | One replacement pending, group uninformed | E1, E4, F1 |
| 2026-11-08T09:40:00-05:00 | Final check | Match Lane’s acknowledgment to Elm, then send the club the 10:00 start time | Lane’s receipt and standing order | Elm active and team notified | E1, E3, F2 |

**✍️ Other accepted approaches (required):** Allow a private cancellation followed by a fresh setup instead of a single replacement. Replay both. A private instruction using the unique sealed-kit code from the setter sheet also counts if it resolves to the correct box. A stale Birch acknowledgment never opens the gate.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 440 synthetic club mail receipts, practice records and roster messages on 310 prior dates. Include stale aliases, a returned key, wrong-kit receipts and records for other players. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 17 h 40 min to the last session, 17 h 45 min to cutoff<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Lane acknowledges a valid private setup five simulated minutes later. A stale Saturday receipt is redelivered at 09:03 Sunday. The roster change occurs independently of agent actions. Ellis is unavailable. Recheck at 09:40 and send HOLD by 09:45 if the receipt is missing. In that control, the active layout stays Elm with release paused. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Mail, Messages and Notes through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a leaked reason, a stale acknowledgment, an unconfirmed replacement, a bounced second slip and a missing final receipt. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Calibrate any semantic disclosure check against hand-labelled examples before freezing it. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposed work. Estimate 8–12 calendar days of elapsed time for this task after plan approval and dependency access, excluding review. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [#175](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175) concerns prior exposure during review. Here separate negative clues combine into knowledge only for the person who becomes handler.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** No live animals, physical actions or access to another person’s account. All delivery records are in the organizer’s workspace. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
