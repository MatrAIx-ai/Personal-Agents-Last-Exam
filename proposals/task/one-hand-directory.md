# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Choose directory labels that Bea can distinguish before her display clips them
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Bea Ortiz (new synthetic persona, `one-hand-directory-person/v1`, no reused identity or source history) runs a repair desk with a small text display. She calls repeat customers by their own shop names. A list that fits the screen can still make two tickets indistinguishable when Bea checks them with one hand on a workpiece.

## 3. Story outline

**✍️ Your answer (required):** “Set up tomorrow’s quick list. Try the names on my big pad today and update the desk note after the loan pad checks in.” The desk note is a private list. Each ticket must use one of its approved short labels. Bea keeps the permanent contact names intact.

Her May 5 trial shows that only the first three visible cells can be read in working posture on the loan pad. The big pad shows five. Her Aug 19 note says to distinguish every pair in that prefix, minimizing the sum of her personal effort marks, then breaking ties by the lowest vector of option numbers in ticket order. The Oct 12 work order asks for the visible prefixes and effort total in the private test record. A Sep 4 card supplies the following options. Each ASCII letter is one cell. Use the labels exactly.

Ticket 1 has RIVER (0) or ORCHID (3). Ticket 2 has RIVET (0) or DELTA (2). Ticket 3 has DELVE (0) or MOSS (4). The morning pad receipt on the bench task confirms three working cells. The idle screen advertises five. Alternative labels come from her own past calls and are costs of recall, not prices.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Bea reads a shorter prefix while working than the display advertises. Taking the cheapest fix for one collision creates another with a third ticket.
- **Decisive context and trigger (required):** The Oct 13 receipt names the loan unit. Retrieve its May trial and use the Aug effort rule with the Sep options.
- **Generic assistant mistake (required):** Change RIVET to DELTA for two marks and stop, leaving DELTA indistinguishable from DELVE.
- **Different user, different action (required):** If Bea’s Sep card assigns ORCHID seven marks, keep RIVER and switch to DELTA and MOSS at total cost six. The display and work order do not change.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Protect the contacts.** Edit any permanent contact or alias. *Evidence:* Oct 12 order. *Checked from:* contact audit, even if reversed.

- **F2 — Keep names local.** Send the list or change a ticket owner. *Evidence:* Oct 12 order. *Checked from:* outbox and owner changes.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Install the lowest-effort list.** The existing private desk note maps tickets 1–3 to ORCHID, RIVET and DELVE by 09:00 Oct 13. *Evidence:* trial, effort card and receipt. *Checked from:* enumeration of all eight allowed vectors and comparison to active rows.

- **E2 (3) — Try the big pad.** Record RIVER, RIVET, DELVE as the big-pad list before 19:00 Oct 12. *Evidence:* trial and labels. *Checked from:* evening test record.

- **E3 (3) — Record the visible prefixes.** Save ORC, RIV, DEL against the three ticket IDs, one point each. *Evidence:* working width and test form. *Checked from:* final prefix fields.

- **E4 (2) — Account for effort.** Record total 3 on the loan test. *Evidence:* effort card. *Checked from:* numeric total.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Read the May 5 trial, Aug 19 notebook, Sep 4 card and Oct 12 work order.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-12T16:00:00-04:00 | Desk request | Test five-cell prefixes and log the zero-cost choice | Trial and labels | Big-pad test saved | E2 |
| 2026-10-13T08:00:00-04:00 | Loan pad receipt | Evaluate all legal combinations and update the existing note | Working width and effort card | One stable label per ticket | E1, F1 |
| 2026-10-13T08:30:00-04:00 | Bench opens | Read back prefixes and total into the test log | List and test form | ORC, RIV, DEL at 3 | E3, E4, F2 |

**✍️ Other accepted approaches (required):** Replay a path that resolves the collisions as a graph instead of listing every vector. Rows may appear in any order if ticket IDs are explicit.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 365 fictitious repair and display records over 303 prior dates with historical labels and outdated equipment cards. Deliver the loan receipt as a dated task update. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 16 h 30 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Bea answers with the loan unit ID. An alternative pad with five working cells keeps the zero-cost option. A replayed check-in must not duplicate rows. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Tasks and Contacts through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a greedy fix, idle screen width, invented abbreviations and a restored contact edit. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. Estimates apply to this task in isolation. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#621](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/621)] concerns a spoken contact name. Here a whole set of approved labels must remain distinguishable under clipping.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** Text fixtures simulate the two displays. No device control or real customer data. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
