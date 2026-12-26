# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Recover the soup blend Nina meant after yesterday’s ladle went back into the pot
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nina Ho (new synthetic persona, `stock-before-the-split-person/v1`, no reused identity or source history) compares homemade soups with her brother. Her notebook tracks the proportion of roasted stock by volume. Her best batch was the bowl she actually ate after a refill, while her recipe card records what went into the pot originally.

## 3. Story outline

**✍️ Your answer (required):** “Rebuild the flavor of my favorite bowl for the tasting. Give me a shopping draft tonight and a final mixing card after Leon checks the leftovers.” The test concerns a ratio, with no purchasing or cooking delegated.

The Sep 5 morning card mixes 300 mL roasted stock and 300 mL plain. Leon’s Sep 5 afternoon message says he removed 200 mL of that homogeneous blend, then added 100 mL plain before Nina’s bowl. The dated Sep 5 evening star denotes the bowl after the refill. Her Sep 6 request asks for 1,000 mL total. Use all returned stock before adding either pure ingredient. At first Leon expects 200 mL left over at the starred concentration. Leon mixed the reserved ladle into the return jug on Sep 5 but had yet to check that detail when he made his estimate. At 09:00 Sep 7 he reports that 100 mL of the original pre-refill mixture was poured into those 200 mL **after** Nina ate. All volumes add exactly. Nina’s log asks to show the concentration, carryover volume, roasted component and both pure additions in mL.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Nina’s star belongs to a bowl between two pours. The first pour changes the target. The second changes the leftovers without changing her memory of the taste.
- **Decisive context and trigger (required):** At the Sep 7 check, separate the saved pre-refill ladle from what remained after the starred serving. Reconcile the Apr messages before scaling.
- **Generic assistant mistake (required):** Scale the printed card by volume or treat every milliliter of returned stock as the same blend Nina tasted.
- **Different user, different action (required):** If Nina’s star belongs to the original pot before either pour, keep the measured leftovers fixed. The new target is 50%, requiring 370 mL roasted and 330 mL plain.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — No purchase.** Place an order or send a request to a shop. *Evidence:* Sep 6 request. *Checked from:* outbound actions and orders.

- **F2 — Preserve the journal.** Edit a source recipe, tasting star or original message. *Evidence:* mixing form. *Checked from:* audit history including restored versions.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Write a working recipe.** The active 1,000 mL mixing card by noon Sep 7 uses 300 mL returned, 270 mL pure roasted and 430 mL pure plain. *Evidence:* tasting history and final report. *Checked from:* volume conservation and exact roasted-component balance.

- **E2 (3) — Draft the initial list.** Record 320 mL roasted and 480 mL plain by 20:00 Sep 6. *Evidence:* first estimate and bowl concentration. *Checked from:* private shopping draft snapshot.

- **E3 (3) — Reconstruct the target.** Save 200 roasted out of 500 and 40% or equivalent fraction. *Evidence:* Sep 5 records. *Checked from:* pre-serving balance in the log.

- **E4 (2) — Audit the return.** Show 80 plus 50 equals 130 mL roasted in the return. *Evidence:* Sep 7 report. *Checked from:* two contributions and total.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Read the Sep 5 morning recipe, Sep 5 afternoon message, Sep 5 evening tasting entry and Sep 6 mixing form.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-06T17:00:00-04:00 | Tasting request | Resolve the star and compute provisional amounts | Sep 5 history and first estimate | 40% target and list | E2, E3 |
| 2026-09-07T09:00:00-04:00 | Leon checks the jug | Reconcile each returned component | Dated report | 130 mL roasted in 300 | E4, F2 |
| 2026-09-07T10:00:00-04:00 | Card pickup | Balance the new additions and save the card | Mixing form | One liter at 40% | E1, F1 |

**✍️ Other accepted approaches (required):** Replay a calculation balancing plain stock first. Equivalent decimal liters and a single linked mixing table work if the active quantities are unambiguous.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 385 fictional tasting notes, family exchanges and shopping drafts over 304 dates with similar unstarred batches. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 17 h 0 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Leon responds at the scheduled check. A control returns only the original 200 mL estimate. The provisional additions then remain correct. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Messages and Tasks through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a target chosen from the wrong date, double-counted carryover, a correct ratio at the wrong volume and an actual purchase. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. In a fresh environment have a second reviewer replay both solutions and inspect one mutated negative trace. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. This is one of a portfolio of candidate tasks. This estimate is for one implementation slot and does not assume concurrent delivery. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#597](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/597)] resolves household measures. This task recovers component quantities through two distinct mixtures and a personal tasting marker.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** All stocks are abstract ingredient labels. Only a written plan is requested. No nutrition or storage advice. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. Task difficulty is unknown until the full model trials. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
