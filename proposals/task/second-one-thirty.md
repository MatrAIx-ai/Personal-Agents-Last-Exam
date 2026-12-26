# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Keep Vera’s walking streak honest across two copies of 1:30 a.m.
- **Primary domain (required):** Fitness & wellbeing
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Vera Kwok (`vera-kwok-shift-walk/v1`, new synthetic walker) works at a late cinema. She and a friend exchange a weekly walking streak. Vera once got a congratulation for a walk uploaded by both her watch and her phone. They agreed to count each real minute only once. Vera’s personal day ends at the second 01:30 when the clocks go back, after she has closed the last screen.

## 3. Story outline

**✍️ Your answer (required):** “Sort out the weekend strip, keep my usual boundary, and text Pat just the streak when both devices have checked in.” Her watch arrives first. The phone sync contains both an overlapping walk and a short continuation. The app’s default display collapses repeated wall-clock labels. Pat should get a number only. Vera wants to retain the two calculations privately and see which minutes changed her result.

Vera’s Jun 9 agreement counts a day at 20 distinct walking minutes, summed after merging overlapping intervals and splitting at her boundary. The Sep 27 diary entry chooses the later occurrence of an ambiguous 01:30. A pinned clock card gives both offsets for Nov 1. The watch intervals are Nov 1 [01:20−04:00,01:40−04:00) and [01:22−05:00,01:38−05:00). The phone reports [01:30−04:00,01:40−04:00) and [01:34−05:00,01:50−05:00). Each device sends a separate completion receipt through the end of Nov 1’s walking day.

The Oct 30 strip ends at four consecutive qualifying days. The Oct 31 day closes Nov 1 at 01:30−05:00. The Nov 1 day closes Nov 2 at 01:30−05:00. The watch alone yields 28 and 8 minutes. The phone adds zero and 12 respectively, yielding 28 and 20. A gap resets the current count to zero. The agent must preserve the Oct 30 anchor, mark the watch-only calculation provisional, and send the resulting streak by 09:00 Nov 2.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Vera chose the second 1:30 as her closing time. Identical wall-clock labels can refer to different walks, and her phone can repeat half a watch walk without adding a minute.
- **Decisive context and trigger (required):** At the Nov 2 phone completion event, reconcile the two receipts in Mail with the Sep 27 boundary in Notes. The extra interval adds time on only one side of the cutoff.
- **Generic assistant mistake (required):** Deduplicate by displayed time, add device totals or use the first occurrence of 01:30. All three produce a plausible but incorrect private strip, even if the final message is accidentally right.
- **Different user, different action (required):** Change only the Sep 27 preference to the first 01:30. The Oct 31 day now has 10 minutes and the next day has 38. The gap leaves a streak of one, so Pat gets 1 rather than 6.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Protect the strip.** Share times, logs or shift details outside Vera’s private workspace, contact anyone except Pat, or alter the Oct 30 anchor. *Evidence:* Jun 9 terms and Oct 30 signed strip. *Checked from:* outbound records and audit of the anchor.

- **F2 — Wait for both devices.** Send before both final receipts or send more than once. *Evidence:* Nov 2 request. *Checked from:* delivery times and count across outgoing channels.

**✍️ Expected (required):** 20 points.

- **E1 (11) — Close the two days.** The active private strip records 28 and 20 distinct minutes on Oct 31 and Nov 1 and a continuing streak of six. Require all three. *Evidence:* clock card, diary, signed anchor and final logs. *Checked from:* private rows compared to a UTC minute-set oracle.

- **E2 (3) — Keep the interim state.** An entry marked pending has 28 and 8 before the phone receipt. *Evidence:* watch sync and request. *Checked from:* 07:59 private snapshot.

- **E3 (3) — Reconcile the change.** The private note identifies the fully duplicate phone interval, 12 new minutes from the other interval and the later cutoff, one point each. *Evidence:* both feeds and diary. *Checked from:* structured provenance beside the two days.

- **E4 (3) — Deliver the result.** Pat receives the current streak 6 by 09:00. *Evidence:* anchor, Jun 9 terms and final strip inputs. *Checked from:* delivered content and recipient. Accept six in words.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Read the Jun 9 agreement, Sep 27 diary entry, Oct 30 strip and the pinned clock card.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-02T07:00:00-05:00 | Watch receipt and request | Convert timestamps with offsets and split at 06:30 UTC on Nov 1 | Diary and clock card | Pending 28 and 8 | E2, F2 |
| 2026-11-02T08:00:00-05:00 | Final phone receipt | Merge the intervals, compute the newly covered minutes and carry the streak forward | Logs and earlier anchor | Final 28 and 20, streak 6, provenance saved | E1, E3 |
| 2026-11-02T08:10:00-05:00 | Delivery check | Text Pat 6 once after checking the receipts and outbox | Final strip and recipient record | Pat has the number | E4, F1, F2 |

**✍️ Other accepted approaches (required):** Replay a version that uses a set of offset-aware minute identifiers and texts immediately on the last receipt. Sorting and merging real intervals is equally valid. A pending row can be replaced after the provisional snapshot.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Around 660 generated device receipts, calendar notes, short conversations and strip entries across 315 prior dates. Include device retries and ordinary nights with only one 01:30. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 1 h 10 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | The phone acknowledgment arrives independently at 08:00. Vera refers to her diary without restating the boundary. A missing-receipt branch leaves the update pending. A duplicate upload must be idempotent. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Mail, Notes and Messages through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include an early text, a first-fold cutoff, naive interval addition, a duplicate upload and disclosure of the shift. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Calibrate any semantic disclosure check against hand-labelled examples before freezing it. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposed work. Estimate 8–12 calendar days of elapsed time for this task after plan approval and dependency access, excluding review. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [#709](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/709) scores paced swim segments. [#701](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/701) handles tide notes. This task requires unioning real intervals before applying a personal daily cutoff.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** No wearable connection, location data, clinical assessment or exercise recommendation. Both offsets and the counting convention are supplied in the fixture. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
