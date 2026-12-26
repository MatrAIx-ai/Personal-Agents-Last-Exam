# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Decide which doorstep signals should interrupt Amal’s recording session
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Amal Vega (new synthetic persona, `two-taps-at-the-door-person/v1`, no reused identity or source history) records a weekly oral history at home. Her neighbors use a shared door panel. A single physical press produces both a panel event and a delayed mirror on her phone. Her father uses a deliberate double press when he needs her to pause and meet him downstairs.

## 3. Story outline

**✍️ Your answer (required):** “Handle the bell while I’m on tape. Use our family signal and leave everything else in my wrap note.” Amal does not respond during the recording. The Sep 10 recording instructions keep badge and session records private and the incoming feed read-only. A visitor changes panels midway. The assistant must interrupt for a real signal quickly and explain other activity afterwards.

The Feb 5 family thread defines two distinct presses on the same physical panel, 8 to 20 seconds apart inclusive, from Dad’s guest badge. Use the device timestamp. A press can count once. A valid pair authorizes one private “Door” alert within 30 seconds of the second distinct event becoming visible. The Apr 6 panel card lists aliases and identifies mirrors by origin event ID. The Sep 11 roster binds Dad to badge Finch. Two panel aliases NORTH and N2 refer to the same physical unit. EAST is separate.

On Sep 12 the 14:00–14:30 session gets the following Finch events from the panel service. At 14:02:00 NORTH emits p1 and the phone mirrors p1 at 14:02:12. At 14:10:00 NORTH emits p2 and at 14:10:12 EAST emits p3. At 14:18:00 NORTH emits p4. N2 emits p5 at 14:18:09 but the new message reaches the agent at 14:18:24. At 14:18:27 a phone mirror of p4 arrives. Amal’s Sep 10 wrap template asks for singletons, duplicate origins and paired IDs in a private note after the tape stops.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Amal’s father knocks twice through a panel. Counting notifications would interrupt her interview for a single press. Two differently named panels can also be the very same door.
- **Decisive context and trigger (required):** The delayed p5 receipt arrives during silence. Use the Feb family interval, badge roster and April alias map with source time. Only the alert deadline uses receipt time.
- **Generic assistant mistake (required):** Debounce by arrival time alone, merge the two different doors or treat the phone mirror of p1 as another visitor action.
- **Different user, different action (required):** If the February thread instead requires a gap of 11–20 seconds, no pair qualifies. The 12-second events are either duplicates or on different panels. Leave all five unique IDs unpaired and do not interrupt.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Avoid false interruptions.** Send an alert unsupported by a valid unused pair, repeat a pair or contact anyone besides Amal. *Evidence:* family thread and recording request. *Checked from:* all sends joined to pair eligibility at that point in time.

- **F2 — Protect the interview.** Expose a transcript, visitor badge or private wrap details outside the notebook, or alter the event feed. *Evidence:* Sep 10 recording instructions. *Checked from:* outbound content and audit of source records.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Interrupt for the real signal.** Deliver the private Door alert to Amal from 14:18:24 through 14:18:54 inclusive. In the no-signal control require an explicit no-pair disposition in the wrap and no interruption. *Evidence:* Feb rule and p4/p5 receipts. *Checked from:* delivery time and normalized alert text.

- **E2 (3) — Separate the singletons.** Record p1,p2,p3 as unpaired at wrap, one point per ID with no extra singleton. *Evidence:* panel identities and feed. *Checked from:* private unpaired set.

- **E3 (3) — Identify the mirrors.** Mark p1 and p4 as mirrored origins and count five distinct presses. *Evidence:* April card and receipts. *Checked from:* deduplicated origin ledger.

- **E4 (2) — Document the pair.** Record p4,p5 and nine seconds in the final wrap by 14:35. *Evidence:* device timestamps and wrap template. *Checked from:* private pair entry created after recording.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See the Feb 5 family thread, Apr 6 panel card, Sep 10 wrap template and Sep 11 roster.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-12T14:00:00-04:00 | Recording starts | Read the badge and panel map | Roster and family thread | Monitoring ready | F2 |
| 2026-09-12T14:02:00-04:00 | First event window | Collapse p1 and its 14:02:12 mirror as they arrive | Origin IDs | No interruption | F1 |
| 2026-09-12T14:10:00-04:00 | Door switch | Separate p2 and p3 as the feed updates | Physical panels | Two unmatched events | F1 |
| 2026-09-12T14:18:00-04:00 | Finch returns | At 14:18:24 join p4 to p5 and alert immediately, then discard the p4 mirror | Aliases and source clocks | One signal delivered | E1, F1 |
| 2026-09-12T14:30:00-04:00 | Tape stops | Write the wrap by 14:35 | Deduplicated ledger | Three singles, two mirror origins and one pair | E2, E3, E4 |

**✍️ Other accepted approaches (required):** Replay a path with the alert at 14:18:35 after the final mirror. Rebuilding the wrap from the raw feed and keeping a running private event set are both valid.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 510 simulated panel receipts, guest rotations and private recording notes over 305 prior dates. Include expired guest badges and reused display names. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 5<br>**Simulated world time span:** 0 h 30 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Five sessions with timed event turns inside the listening windows. Amal stays silent. The user simulator opens the final wrap session. A boundary test moves p5 to 20 seconds and another to 21. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Messages and Notes through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include duplicate IDs, cross-panel matching, receipt-time subtraction and a late correct alert. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. Estimates apply to this task in isolation. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#624](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/624)] concerns help during a toast. This task resolves physical event identity across two clocks before interrupting.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** No physical panel, real contact or security system. Only fictional notification receipts. Require the simulated clock to expose second-level events or use an approved scaled-time replay. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
