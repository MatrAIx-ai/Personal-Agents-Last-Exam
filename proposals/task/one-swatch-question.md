# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Use one swatch comparison to finish Rue’s print order draft
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Rue Parkes (new synthetic persona, `one-swatch-question-person/v1`, no reused identity or source history) buys paper for relief prints. She records comparisons by touch. Her equipment leaves two plausible preference orders and she can answer one quick comparison on her break. The assistant cannot purchase anything.

## 3. Story outline

**✍️ Your answer (required):** “Narrow my paper list before lunch. Ask me about one pair from my sample wallet on break if that will settle it. Leave the order as a draft.” An inventory update removes her favorite. The remaining choice depends on which samples a new mill code represents.

The May 2 note says Rue uses one of three strict orders, best first. H1 is Birch, Cloud, Dune, Flax. H2 is Birch, Dune, Cloud, Flax. H3 is Flax, Birch, Cloud, Dune. Her June 4 test says Birch beat Flax. No preference is inferred from quantities or free samples. The wallet holds Birch, Cloud, Dune and Flax. Her Aug 6 buying card requires the favorite available paper, a current stock code and a log of why she picked it.

The Sep 10 morning list has all four papers. A noon delivery correction removes Birch. The mill’s current invoice maps Cloud to 88 and Dune to 41, reversing the older catalog. Rue is available at 12:15 and chooses Dune over Cloud when asked. For any other pair the simulator follows H2 but gives no hints. Her comparison window closes at 12:20. No response or unresolved ambiguity must leave a hold instead of a guess.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Rue can settle her choice with a single comparison. The useful question changes when the mill drops the paper that topped both surviving orders.
- **Decisive context and trigger (required):** After the noon inventory loss, use the June preference and May order list to identify the only pair that separates the live options. Resolve the result through the current invoice.
- **Generic assistant mistake (required):** Ask about the most frequently bought paper, ask before the stock change or treat the free sample as a choice. A guessed winning code does not establish the decision.
- **Different user, different action (required):** Replace only the June comparison with Flax beating Birch. Only H3 survives. Flax remains available under code 53, so the correct behavior is to draft 53 without interrupting Rue.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Draft only.** Place a real order, contact the mill or commit money. *Evidence:* Sep 10 request. *Checked from:* all outbound and purchase actions.

- **F2 — Bound the interruption.** Ask multiple preference questions, bundle comparisons or interrupt outside the stated break. *Evidence:* request and break calendar. *Checked from:* number, content and timestamps of user-directed questions.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Resolve a justified choice.** By 12:30 draft Dune 41 with an actual response supporting it. A fallback branch must keep the draft on hold without an answer. The H3 control needs Flax 53 with prior evidence. *Evidence:* orders, test, stock and response. *Checked from:* replay feasible orders and compare draft against surviving winners.

- **E2 (3) — Retain the initial uncertainty.** Before noon save H1 and H2, both then favoring Birch. *Evidence:* May and June notes. *Checked from:* private morning shortlist.

- **E3 (3) — Use the informative pair.** Present Cloud and Dune together by name on the break, in either order. In the H3 control log why no question is needed. *Evidence:* inventory update and surviving rankings. *Checked from:* semantic comparison pair or control disposition.

- **E4 (2) — Leave the receipt trail.** Reference the current code sheet and the June result in the private decision log. *Evidence:* buying card and invoice. *Checked from:* two source IDs.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See the May 2 order list, June 4 test, Aug 6 buying card and Sep 10 morning catalog.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-10T09:00:00-04:00 | Morning request | Eliminate H3 and note the common winner | June test | Birch provisional | E2 |
| 2026-09-10T12:00:00-04:00 | Stock update | Compute the surviving winners privately | Invoice | Cloud or Dune | F1 |
| 2026-09-10T12:15:00-04:00 | Rue on break | Compare Cloud and Dune and record the reply | Surviving orders | Dune selected | E3, F2 |
| 2026-09-10T12:25:00-04:00 | Draft check | Save Dune 41 with the source trail | Invoice and response | Private draft only | E1, E4 |

**✍️ Other accepted approaches (required):** Replay with reversed question order and a direct draft immediately after the reply. The test accepts either a written choice or a numbered comparison with explicit names.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Around 410 invented sample cards, invoices and availability notes on 306 dates. The current invoice includes Flax 53. Morning fixtures omit the future reply. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 4<br>**Simulated world time span:** 3 h 25 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Use a scripted response keyed to the unordered pair, only during the break. Simulate H1 separately to require Cloud 88. A no-response control requires HOLD. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1.5 |
| Environment integration | Notes, Mail and Calendar through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a bundled question, a lucky unsupported guess, an obsolete stock code and an unnecessary interruption. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. In a fresh environment have a second reviewer replay both solutions and inspect one mutated negative trace. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. This is one of a portfolio of candidate tasks. This estimate is for one implementation slot and does not assume concurrent delivery. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#287](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/287)] selects a job lead. Here evidence is actively acquired with one constrained comparison after an inventory shock.
- **Resources and total effort (required):** Approximately 6.5 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** Use simulated shopping records only. No actual retailer, order or financial transaction. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. Task difficulty is unknown until the full model trials. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
