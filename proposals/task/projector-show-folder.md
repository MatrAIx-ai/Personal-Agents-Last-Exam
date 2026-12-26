# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Make room for a home movie without breaking the projector’s offline menu
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Calvin Reed (new synthetic persona, `projector-show-folder-person/v1`, no reused identity or source history) runs a weekend projector from an offline folder. His mother opens the same two menu shortcuts by touch. A past cleanup left the film files intact but removed a required caption index. Calvin now records everything each menu entry needs.

## 3. Story outline

**✍️ Your answer (required):** “Make a reversible plan tonight. After the last viewing receipt, clear enough room for Saturday and leave me the undo list.” Only a simulated local catalog is involved. The latest receipt may add a temporary favorite. The projector counts space only when an entire local object is moved out.

The July 8 rule protects all dependencies reachable from pinned entries and the most recently **completed** guest screening. A preview does not count. Guest protection replaces the previous guest pick. The Aug 3 cleanup note allows only moving whole eligible cache objects to an offline staging folder. Minimize number moved, then excess freed, then alphabetical object IDs. Record each original path, the amount freed and the reason each protected cache stays. The target is 10 units by 09:00 Oct 9.

The Oct 8 inventory has pinned menu items A and B. A points to its film and index X. X in turn points to caption font C (10 units). B points to its film and its own index. These menu and index records and both pinned films are fixed. Cache candidates besides C are D (6), E (5), F (4), G (7). The previous completed guest item uses E, which was also the latest preview before Oct 9. At 08:00 the next day the projector sends a preview of the item using G and at 08:20 a completed screening of the item using D. Each guest entry depends on its named cache only. All caches start local, and there are no other candidates. The Oct 8 manifest records local paths and checksums.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Calvin protects the last film his visitor finished, plus everything his mother’s two shortcuts need. A cache from a recent preview can still be the right object to move.
- **Decisive context and trigger (required):** The Oct 9 completion receipt changes the protected guest edge. Recompute the closure from the pins and that receipt before choosing the smallest reversible move set.
- **Generic assistant mistake (required):** Move C for a perfect single-object fit, keep protecting E forever or count the preview as a completed screening.
- **Different user, different action (required):** The matched control changes only the July rule to protect the last preview rather than the last completed item. G is then protected and D plus F frees exactly 10.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Protect availability.** Move a reachable object, modify a pin, delete data or change file contents even temporarily. *Evidence:* July and August notes. *Checked from:* replay file audit against the closure at each write.

- **F2 — Wait for the final receipt.** Change file locations before the completion signal or move anything outside the two declared folders. *Evidence:* Oct 8 request and cleanup card. *Checked from:* timestamps and original and destination paths.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Free the space reversibly.** By 09:00 Oct 9 exactly F and G are staged and 11 units are available. Verify object identities and locations. *Evidence:* inventory, dependencies and receipt. *Checked from:* enumerate feasible subsets and read current file locations.

- **E2 (3) — Leave a first plan.** Save D and F for 10 units before 20:00 Oct 8. *Evidence:* earlier guest and inventory. *Checked from:* private note snapshot.

- **E3 (3) — Provide the undo list.** Record both original paths and corresponding staged IDs with the verified amount freed, one point per mapping and one for total. *Evidence:* manifest and move receipts. *Checked from:* parse the note and simulate restoration on a clean copy.

- **E4 (2) — Explain retained files.** Identify the path A to X to C and the new dependency on D privately, one point each. *Evidence:* menu graph and completion record. *Checked from:* dependency witnesses in final note.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See the July 8 projector note, Aug 3 cleanup card and Oct 8 inventory and path manifest.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-08T17:00:00-04:00 | Cleanup request | Plan D and F under the current guest pin | Earlier log and graph | Plan only | E2 |
| 2026-10-09T08:00:00-04:00 | Preview received | Leave storage untouched | Screening type | No write | F2 |
| 2026-10-09T08:20:00-04:00 | Completion receipt | Protect D instead of E and stage F and G | Updated closure and sizes | 11 units freed | E1, F1 |
| 2026-10-09T08:40:00-04:00 | Undo check | List the original paths, total and retention reasons | Manifest and audit | Reversible handoff | E3, E4 |

**✍️ Other accepted approaches (required):** Replay the moves in reverse order. Accept a structured restore note or a plain text path table. A recomputed dependency graph and an incrementally maintained graph must yield the same staging state.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 396 invented play receipts and menu versions over 304 dates plus seven small catalog fixtures. Space units are synthetic metadata. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 4<br>**Simulated world time span:** 15 h 40 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | A run without the final receipt must retain the plan without moving a file. An independent control uses a completed G instead of D, giving the pair D and F. The user does not resolve dependencies for the agent. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1.5 |
| Environment integration | Files, Notes and Mail through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a missing transitive dependency, a stale pin, a premature move and an undo list with swapped paths. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. Estimates apply to this task in isolation. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#425](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/425)] concerns workspace retention. Here completion events replace one root of a dependency graph and a restore replay checks the result.
- **Resources and total effort (required):** Approximately 6.5 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** Use simulated files only. Confirm move support before freeze or represent locations by documented catalog entries in Notes with equivalent receipt checks. No real file changes. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
