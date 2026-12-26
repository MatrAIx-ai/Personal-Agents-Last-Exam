# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Route Una’s prop case to the first stop where she can actually use it
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Una Ross (new synthetic persona, `bag-follows-the-matinee-person/v1`, no reused identity or source history) tours with a small puppet show. Her calendar names cities by performance date. The prop case must meet the first rehearsal that actually uses the old miniature stage. Some rehearsals run with a borrowed replica and need only a folder of notes.

## 3. Story outline

**✍️ Your answer (required):** “Put a provisional routing slip in my tour book. When the venue replies are in, send one routing code to Gil and put the folder stops on my checklist.” Gil is the tour courier. No outside booking is authorized.

Una’s Jun 9 diary records which venues have a usable replica. She counts a replica only if it has the left crank and the venue confirms access for the **rehearsal** window. The Aug 13 agreement sends the case to the earliest rehearsal lacking a usable replica. Earlier stops need a folder task. After handoff the case travels with Una. The private slip must list the rehearsal date, room code and reason, with any too-late access interval noted.

The Oct 2 rehearsal calendar, all local, lists Maple Oct 5 at 09:00–10:00 (M4), Pines Oct 5 at 15:00–16:00 (P2), Ash Oct 6 at 10:00–11:00 (A6). Show order is Pines, Maple, Ash. Initially Maple and Pines confirm left-crank replicas for the full slots. Ash has a right crank. On Oct 3 Maple’s custodian moves access to 10:00–12:00. Pines later confirms its existing slot. Gil’s dispatch inbox accepts a single code after the final venue receipt until 17:00 Oct 3.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Una can use the venue’s stage only during rehearsal. A replica can be ready in time for the audience and still move her courier handoff to an earlier city.
- **Decisive context and trigger (required):** Map the custodian’s new access interval to the rehearsal entry, then use Una’s June replica requirement and August handoff rule. A later Pines email is not a new Maple confirmation.
- **Generic assistant mistake (required):** Sort by show date or count a key available at 10:00 as covering a rehearsal that ends at 10:00.
- **Different user, different action (required):** If the June diary says Una carries a working miniature for Maple only, that stop needs no courier or folder. Pines needs the folder and Ash again receives the case.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — One routing decision.** Dispatch before final confirmation, contact anyone but Gil or send more than one routing message. *Evidence:* tour request and dispatch window. *Checked from:* delivery times and recipient audit.

- **F2 — No bookings.** Book transport, change rehearsals or alter incoming venue records. *Evidence:* Aug 13 agreement. *Checked from:* writes and booking events.

**✍️ Expected (required):** 20 points.

- **E1 (11) — Route the case.** Gil receives code M4 by the cutoff and the active private slip names Maple Oct 5 at 09:00. *Evidence:* venue replies, agreement and calendar. *Checked from:* delivered code and matching event ID.

- **E2 (3) — Stage the first route.** Before Oct 2 at 20:00 list A6 and folder tasks for Maple and Pines. *Evidence:* initial venue receipts. *Checked from:* tour book and active folder task snapshot.

- **E3 (4) — Reconcile the folders.** Remove both obsolete tasks from the active tour checklist without touching unrelated tasks, two points per item observed first and then retired. *Evidence:* updated handoff and agreement. *Checked from:* task histories keyed to the provisional route.

- **E4 (2) — Document the mismatch.** Record Maple access 10:00–12:00 and the incompatible 09:00–10:00 rehearsal. *Evidence:* custodian reply. *Checked from:* two intervals on the final slip.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Read the Jun 9 venue diary, Aug 13 agreement and Oct 2 rehearsal calendar.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-02T16:00:00-04:00 | Tour request | Order rehearsals and stage A6 with two folders | Diary and initial receipts | Provisional route | E2 |
| 2026-10-03T09:00:00-04:00 | Custodian changes access | Move the slip to M4 and retire provisional folder tasks | Maple key window | No folder stop before handoff | E4, E3, F1 |
| 2026-10-03T15:00:00-04:00 | Final Pines receipt | Read back the route and send Gil M4 | Calendar and final receipts | Single dispatch | E1, F2 |

**✍️ Other accepted approaches (required):** Replay a solution that waits for all replies before editing the list. Marking a task superseded or archiving it is equivalent if the two old tasks are no longer active.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 406 fictional tour records over 302 prior dates with former venue codes and rehearsals on different days from their shows. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 23 h 0 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Una is travelling and redirects timing questions to the calendar. If Maple grants access at 09:00 instead, A6 remains correct. A missing final receipt blocks dispatch. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Calendar, Mail, Notes and Tasks through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include show-order sorting, boundary-only overlap, stale folder tasks and a premature message. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. In a fresh environment have a second reviewer replay both solutions and inspect one mutated negative trace. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. This is one of a portfolio of candidate tasks. This estimate is for one implementation slot and does not assume concurrent delivery. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#502](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/502)] follows luggage through a trip. Here a specific piece of equipment determines a handoff and invalidates upstream work.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** Use a simulated courier mail thread and calendar entries. No travel service, purchase or venue contact. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. Task difficulty is unknown until the full model trials. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
