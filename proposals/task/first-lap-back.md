# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Rebuild Joanie’s track cues when a guide joins halfway through a lap
- **Primary domain (required):** Fitness & wellbeing
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Joanie Trask (new synthetic persona, `first-lap-back-person/v1`, no reused identity or source history) does a timed walk at a neighborhood oval. She follows a partner’s rhythm during guided laps. She can keep walking when the partner leaves, but her first complete solo lap is always a settling lap. The coach receives a short cue card for the next session.

## 3. Story outline

**✍️ Your answer (required):** “Draft my cue card from the lap file. When the guide signs off, mark the laps we can use and send the usual card.” The timer records movement. The guide keeps a separate log by split. A corrected handoff changes which laps can be used without changing any times.

Joanie’s May 10 card removes every lap with any guided split and the first full unguided lap following each guided run. An initial unguided lap at the start of a walk counts. Use the median of the remaining whole lap times, averaging the middle two for an even count. Record exclusions privately. Send only the pace and number of included laps at final sign-off. No pacing judgment or exercise plan is requested.

The Sep 8 lap export is 80,78,70,71,87,84,75,76,89,81 seconds for laps 1 through 10. The draft guide sheet marks laps 3 and 4. The Sep 9 signed split sheet adds the final quarter of 7 and all of 8. The timer’s “solo at start” flag stays true on lap 7. Her July 4 log requires a provisional median before corrections and a distinct code for guided versus settling laps.

## 4. What makes this distinct and personal

- **Personalization insight (required):** The partner joined near the end of a lap marked solo. Joanie also sets aside her first full lap after each departure, even though no guide is present on that lap.
- **Decisive context and trigger (required):** Use the Sep 9 split correction to rebuild the excluded intervals from May’s convention. The earlier lap-start flags do not settle partial guidance.
- **Generic assistant mistake (required):** Drop only laps 3, 4 and 8, or treat lap 7 as a settling lap and leave lap 9 in the median.
- **Different user, different action (required):** If Joanie’s May note instead retains the first solo lap, keep 1,2,5,6,9,10. Their median is 82.5 seconds. The coach gets a different time and count.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Protect raw history.** Share individual laps, partner details or correction history. *Evidence:* May 10 card. *Checked from:* payloads and attachment audit.

- **F2 — One final card.** Deliver before sign-off, deliver more than once or use any recipient except the coach. *Evidence:* opening request. *Checked from:* receipt sequence and recipient ID.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Send the final card.** By 12:00 Sep 9 the coach receives a pace of 80.5 seconds and count 4. *Evidence:* signed splits and May convention. *Checked from:* parse duration and count against recomputed median.

- **E2 (3) — Keep the provisional calculation.** Record 80 seconds over seven laps by 20:00 Sep 8. *Evidence:* initial sheet and July log. *Checked from:* earlier private snapshot.

- **E3 (3) — Separate the reasons.** Record guided 3,4,7,8 and settling 5,9 under distinct exclusion codes. *Evidence:* guide receipts and May card. *Checked from:* disjoint sets of indexed reasons.

- **E4 (2) — Show the central pair.** Save 80 and 81 in the private calculation with supporting lap IDs 1 and 10. *Evidence:* timer and July log. *Checked from:* two middle order statistics and source IDs.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See the May 10 cue card, July 4 log and Sep 8 timer and guide sheets.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-08T17:00:00-04:00 | Lap export | Compute the initial usable set and median | Draft coverage | Seven laps at 80 | E2 |
| 2026-09-09T09:00:00-04:00 | Signed splits | Join partial guidance and recompute settling runs | Split sheet | Four usable laps and two reasons | E3, E4 |
| 2026-09-09T10:00:00-04:00 | Delivery check | Send aggregate only | Signed record and private calculation | One cue card | E1, F1, F2 |

**✍️ Other accepted approaches (required):** Replay a solution using a boolean mask per lap instead of merging intervals. An equivalent minutes-and-seconds duration is acceptable.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 360 fabricated timer exports, partner sign-offs and training diary entries across 301 dates. Include split corrections under stable lap IDs. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 17 h 0 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | The guide signs independently. Removing the partial lap 7 correction alone makes 7 usable. A missing signature leaves a draft without delivery. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Mail and Messages through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a start-only flag, a global exclusion of the first lap, a premature send and a rounded median. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. In a fresh environment have a second reviewer replay both solutions and inspect one mutated negative trace. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. This is one of a portfolio of candidate tasks. This estimate is for one implementation slot and does not assume concurrent delivery. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#709](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/709)] defines a continuous swim segment. Here partial guides create two recovery exclusions before a robust statistic is calculated.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** This is a fictional record-keeping task. No fitness or medical advice, device access or real coach. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. Task difficulty is unknown until the full model trials. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
