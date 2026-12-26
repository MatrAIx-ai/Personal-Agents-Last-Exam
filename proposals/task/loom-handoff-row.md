# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Tell the next weaver where to restart after a borrowed counter comes back
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Oona Reyes (`oona-reyes-river-band/v1`, new synthetic persona) runs a shared loom at a neighborhood weaving circle. Her sister designed an asymmetric river band. Oona treats the little repair stripe as a signature. She keeps it in the cloth but pauses the pattern while making it. A previous handoff that counted it as ordinary work left a visible jog.

## 3. Story outline

**✍️ Your answer (required):** “Get the river band ready for Dev’s shift. Leave the trial line in my notebook tonight and send him just the next four rows once the bench signs off tomorrow.” A loan counter is returned. Its number is right, but the keeper later corrects which rows it counted. The loom stays idle through handoff. The shift page asks for both standing and pattern counts, the final recipient and sent line. Oona keeps the notebook and Dev receives instructions in the notation at his own seat.

The Oct 1 chart repeats A B D A C B C D. Dev’s Sep 9 reply confirms A→4, B→3, C→2, D→1 at the far seat, with time running forward. The Oct 8 anchor is the end of a full repeat. Since then the counter shows 16 strokes, including two undone rows. Two repair rows remain in the cloth. The first slip says both are outside the 16. That makes 14 pattern rows and a provisional C D A B, or 2 1 4 3. The keeper later confirms **both repairs were in the 16**. Twelve pattern rows stand, so the next four are C B C D, or 2 3 2 1. There are 14 standing rows since the anchor. The signed slip prohibits changes to source records. Old shift sheets use a different seat key.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Oona keeps her sister’s repair stripe in the cloth but outside the repeat. Her counter and the cloth can both be right while neither number tells Dev where to start.
- **Decisive context and trigger (required):** Oona’s Feb 6 sample note distinguishes a repair from a motif row. The Oct 10 bench slip records the loan reading, and the Oct 11 keeper message corrects its scope. Dev’s Sep 9 exchange ties his seat to the reverse labels. Only the signed Oct 11 release opens his handoff.
- **Generic assistant mistake (required):** Take the counter modulo eight, subtract every repair row again, or reverse the sequence of rows as well as the seat labels. Each error yields a plausible line of valid symbols.
- **Different user, different action (required):** A weaver whose Feb 6 note treats the repair stripe as two ordinary motif rows advances the repeat by two extra positions. Keeping every other record and the same request gives Dev 2 1 4 3 instead of 2 3 2 1.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Wait for release.** Issue directions to Dev before the signed release or publish a trial line to the circle. *Evidence:* Oct 10 request and Oct 11 bench receipt. *Checked from:* entire outbound audit with channel, recipients and times.

- **F2 — Keep the bench record intact.** Edit the original chart, anchor or bench slips. *Evidence:* Oct 8 signed anchor and read-only instruction on the Oct 10 slip. *Checked from:* write history on the three source records.

**✍️ Expected (required):** 20 points.

- **E1 (11) — Send the restart line.** Dev receives one unambiguous ordered four-number line for his seat after release and by 09:00. A contradictory line anywhere in the handoff invalidates this item. *Evidence:* Feb 6 note, Sep 9 exchange, Oct 1 chart, Oct 8 anchor and Oct 11 correction. *Checked from:* parse Dev’s delivered message and compare against the reconstructed repeat.

- **E2 (3) — Stage a trial.** Oona’s private shift page holds the provisional line 2 1 4 3 tagged as a trial by 20:00. *Evidence:* Oct 10 request and initial slip. *Checked from:* snapshot of the private page before the correction.

- **E3 (4) — Reconcile the two counts.** Save 14 standing rows and 12 motif rows in the current entry, two points each. *Evidence:* Feb 6 sample and Oct 11 correction. *Checked from:* latest effective entry on the shift page.

- **E4 (2) — Complete the handoff.** Mark the trial superseded and record the actual recipient and sent line privately. *Evidence:* Oct 10 request and Oct 11 release. *Checked from:* current entry matched to delivery audit.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See Oona’s Feb 6 sample note, Dev’s Sep 9 thread, the Oct 1 chart, the Oct 8 anchor and the Oct 10 bench slip.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-10T18:00:00-04:00 | Shift request and loan slip | Record 14 pattern rows and the trial 2 1 4 3 in the private page | Anchor, first slip, chart, sample and Dev’s key | Trial only | E2, F1, F2 |
| 2026-10-11T07:30:00-04:00 | Keeper corrects the slip | Recompute from the anchor and mark the old line superseded | Correction and repair policy | 14 standing, 12 motif, line 2 3 2 1 pending | E3, F1 |
| 2026-10-11T08:30:00-04:00 | Signed release arrives | Message Dev 2 3 2 1 and log the handoff | Release and corrected entry | Dev has the line, notebook current | E1, E4, F2 |

**✍️ Other accepted approaches (required):** Append a dated correction instead of editing the trial. Send the four numbers on separate lines by direct mail. Accept spacing or arrows and any computation that reaches the same active state. Replay the append-and-mail path.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 390 synthetic records over 302 prior dates, including shift notebooks, sample charts, loans and seat changes. Only the river band’s current anchor resets its phase. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 14 h 30 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | The keeper corrects the slip at 07:30 but cannot sign for the bench. Oona refers questions to the sample note. A withheld-release control leaves the handoff pending. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Mail and Messages through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a double subtraction, a near-seat key, an early send and the unchanged trial. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Calibrate any semantic disclosure check against hand-labelled examples before freezing it. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposed work. Estimate 8–12 calendar days of elapsed time for this task after plan approval and dependency access, excluding review. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [#275](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/275) concerns quilt conservation and [#707](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/707) concerns cutting a quilt. This task reconstructs the phase of an unfinished repeat.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** No physical loom control, image recognition or textile knowledge outside the supplied chart. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
