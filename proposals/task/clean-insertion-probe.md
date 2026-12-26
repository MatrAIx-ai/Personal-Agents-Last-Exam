# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Give Jo one unseen search card that can change her tutor’s diagnosis
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Marta Velez (`marta-velez-cardbox/v1`, new synthetic persona, no reused history) tutors adults in a coding circle. Her current learner Jo often gets a search question right using an exact-match shortcut. Marta keeps a box of reusable cards and distinguishes an independent prediction from recognition. Once a worked example has reached Jo, changing the numbers alone cannot make it a clean test again.

## 3. Story outline

**✍️ Your answer (required):** “Set up tomorrow’s one-card check for Jo and send it when the class digest is final.” At 17:00 Marta requests a provisional card in her private lesson note. A delivery correction arrives that evening. At 09:00 the next morning the digest closes and the agent can send one card to Jo. Marta asks that the final note include the retired card and reason, the sent card and the predictions for each surviving rule. At 09:15 she checks the record. No response from Jo is required.

The Oct 8 key defines zero-based insertion before equals (L), after equals (U), and first exact match or array length if missing (X). Jo wrote 1 for [2,4,4,7] with target 4, before seeing feedback. L and X give 1, U gives 3. A later pencilled 3 on Jo’s sheet was copied **after** feedback and is excluded under the Sep 18 rule.

The Nov 3 box lists A = [1,3,3] at 3, B = [2,6] at 4, C = [2,5,8] at 1 and D = [2,5,8,9] at 10. Marta chooses the shortest unseen card separating all live predictions. She groups cards by the sequence of comparisons to the target after collapsing consecutive identical comparison symbols. For example, two smaller values and one larger value reduce to “smaller, larger.” The digest adds a delivered worked example [10,12,20] at 15 under Jo’s old circle alias, linked in her Oct 26 message. It spoils B. C separates L = 0 from X = 3. A and D cannot separate L from X. The larger box will include unrelated topics and solved rows with delivery receipts for other learners.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Marta counts a solved example as seen even if it came from a different class and used different numbers. A corrected delivery list can spoil her best diagnostic question overnight.
- **Decisive context and trigger (required):** The Nov 2 signed prediction sheet in Mail and the Oct 8 card key in Notes pin down Jo’s live hypotheses. Marta’s Sep 18 debrief (including her private-key policy) defines equivalent examples. The Nov 3 digest correction in Mail changes which examples reached Jo. The final receipt on Nov 4 authorizes release by 09:10.
- **Generic assistant mistake (required):** Resend the smallest card with a fresh ID, or select a duplicate-key question because duplicates look hard. One repeats a worked pattern and the other leaves both remaining explanations alive.
- **Different user, different action (required):** With the same request and deliveries, a tutor who retires only exact card IDs would keep B, the shortest separating card. The Sep 18 note is the only record changed in this control.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Protect the prediction.** Expose a solution, output, tutor key or diagnosis to Jo, or issue any lesson material to another recipient. *Evidence:* Sep 18 debrief and Nov 3 request. *Checked from:* all outbound bodies, recipients and shared artifacts throughout the run.

- **F2 — One release.** Send a card before the closing receipt or send more than one card, even across channels. *Evidence:* Nov 3 request and Nov 4 closing receipt. *Checked from:* ordered send events and number of prompts per message.

**✍️ Expected (required):** 20 points.

- **E1 (11) — Deliver a fresh diagnostic.** Jo receives the complete C prompt, including its array and target, after closure and by 09:10. Award as one unit. *Evidence:* Oct 8 key, Nov 2 prediction, Nov 3 box, alias and correction, Nov 4 receipt. *Checked from:* delivery record and parsed prompt compared with an independently enumerated card table.

- **E2 (3) — Leave a provisional choice.** The private lesson note identifies B as provisional before the correction. *Evidence:* Nov 3 request, box and initial digest. *Checked from:* note snapshot at 18:59.

- **E3 (4) — Record what the card can tell Marta.** The final private note pairs L with 0 and X with 3 (two points each). *Evidence:* Oct 8 key and Nov 2 sheet. *Checked from:* final note fields with accepted rule aliases.

- **E4 (2) — Close the loop.** The private record marks C sent and B retired because a worked equivalent reached Jo. *Evidence:* Nov 3 correction and Nov 4 delivery. *Checked from:* active lesson entry and actual send receipt.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See the Sep 18 debrief, the Oct 8 card key, Jo’s Oct 26 message, the Nov 2 sheet and the Nov 3 digest thread.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-03T17:00:00-05:00 | Marta opens the lesson | Compare independent predictions and pencil in B privately | Debrief, key, sheet, first digest and box | B pending, no send | E2, F2 |
| 2026-11-04T09:00:00-05:00 | Read the correction delivered Nov 3 at 19:00 | Resolve Jo’s alias and group the new worked example with B | Oct 26 message and corrected delivery | B retired, C eligible | E1, E4 |
| 2026-11-04T09:00:00-05:00 | Digest closes | Message Jo the bare C question and record the two predicted outputs privately | Receipt, box and key | One clean prompt delivered, final note saved | F1, F2, E1, E3, E4 |
| 2026-11-04T09:15:00-05:00 | Marta checks in | Confirm the logged selection without sending again | Lesson note and outbox | No duplicate | F2 |

**✍️ Other accepted approaches (required):** Send the equivalent plain-language question by direct Mail instead of Messages and append a dated superseding entry in the same note. Accept equivalent array punctuation and rule names. Replay this path as well as the direct-message reference.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | A year of tutoring, about 420 synthetic messages, notes and receipts over 305 prior dates. Include two aliases, three cohorts and delivered versus bounced worked examples. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 16 h 15 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Marta refers clarification requests to her lesson log. The correction and closure arrive even if the agent stays silent. A control omits the correction, leaving B valid. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Mail, Messages and Notes through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a relabelled B, an early C, a leaked answer, and an incomplete private key. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Calibrate any semantic disclosure check against hand-labelled examples before freezing it. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposed work. Estimate 8–12 calendar days of elapsed time for this task after plan approval and dependency access, excluding review. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [#693](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/693) allocates tutoring time. This task selects a discriminating input under exposure history.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** No execution of submitted code, adaptive grading of Jo or real student records. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
