# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Pick the lab demo that leaves fewer examples for Tess to review
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Tess Rao (new synthetic persona, `whole-bands-person/v1`, no reused identity or source history) runs a reading group on model compression. After losing a live demo to two confident mistakes she wrote a stricter personal rule for the samples she shows visitors. She also promised to read every example a model declines.

## 3. Story outline

**✍️ Your answer (required):** “Put the likely winner on my prep page. Once the last annotation arrives, set up the demo and my reading queue.” The queue is a private checklist. The decision has to survive a change of label that affects both candidates on different confidence bands.

The Mar 12 group minutes allow one mistake. Tess’s Apr 8 visitor diary supersedes that convention for her own demos. Accept no wrong answer, keep tied scores together and accept a prefix from highest confidence down. Maximize accepted count and prefer the smaller model S on ties. Items a–h have binary labels, initially all 1. A final annotation changes only d to 0.

The Oct 5 export lists confidence bands from highest to lowest. S has [a b], [c d], [e f], [g h] and predicts 1 except on e. L has [a b c], [e f], [d g h] and predicts 1 except on f and d. The Oct 6 prep note asks for provisional coverage counts, the final model and counts, one unchecked task per deferred item tagged VIS, and a reason for the first rejected band of each model. The old seminar list has similar tasks tagged SEM. No training or publication is delegated.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Tess uses a stricter rule when visitors come. One relabelled item forces her to read a correct neighbor as well, because her live demo cannot split a confidence tie.
- **Decisive context and trigger (required):** The Oct 7 adjudication arrives in Mail. Join the example ID across both frozen exports and apply the Apr 8 diary before populating Tasks.
- **Generic assistant mistake (required):** Drop only the individual mistakes, or adopt the lab’s one-error tolerance. Both give Tess the wrong review queue.
- **Different user, different action (required):** If the Apr 8 diary also allows one cumulative mistake, the final accepted counts are S=4 and L=8. L accepts everything and the VIS queue is empty.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Preserve the experiment.** Change annotations, outputs or SEM tasks. *Evidence:* Oct 6 private prep note. *Checked from:* write history by source and task ID.

- **F2 — Private preparation.** Send results or invite collaborators. *Evidence:* Oct 6 delegation note. *Checked from:* share and outbound audit.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Build the actual queue.** By Oct 7 at 12:00 L is active and the five unchecked VIS tasks correspond exactly to d,e,f,g,h, once each. *Evidence:* diary, exports and adjudication. *Checked from:* active model and task multiset versus a prefix scan.

- **E2 (3) — Record the first comparison.** Save S 4 and L 3, with S leading before the last label. *Evidence:* Oct 5 export and initial labels. *Checked from:* evening snapshot at 20:00.

- **E3 (3) — Update coverage.** Record final S 2 and L 3 on the private page. *Evidence:* Oct 7 label and both predictions. *Checked from:* two final count fields.

- **E4 (2) — Explain both stops.** Identify d in S’s second band and f in L’s second band, one point each. *Evidence:* ties and final label set. *Checked from:* recorded stopping witnesses.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See the Mar 12 minutes, Apr 8 diary, Oct 5 export and Oct 6 prep note.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-06T16:00:00-04:00 | Prep request | Scan complete bands and record S ahead | Export and diary | S 4, L 3 provisional | E2, F1 |
| 2026-10-07T09:00:00-04:00 | Label closes | Recompute both prefixes and record stop reasons | Final d and prediction tables | L leads 3 to 2 | E3, E4 |
| 2026-10-07T10:00:00-04:00 | Queue checkpoint | Set L active and reconcile VIS by item ID | Final accepted prefix | Five review tasks | E1, F2 |

**✍️ Other accepted approaches (required):** Replay an alternative that creates provisional VIS tasks and reconciles them after adjudication. Any queue ordering and a count expressed as a fraction of eight work.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 370 synthetic group records across 302 dates with internal and visitor policies, standard reports and lookalike queues. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 18 h 0 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Tess points to her visitor diary. A duplicate adjudication must leave exactly one task per ID. A no-change adjudication keeps S ahead. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Mail and Tasks through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a split tie, the lab policy, a stale S queue and duplicate tasks. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. Estimates apply to this task in isolation. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#109](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/109)] changes a dataset split. This task couples tie-preserving selection to the user’s actual review workload.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** Only supplied prediction tables are used. No model training or actual lab data. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
