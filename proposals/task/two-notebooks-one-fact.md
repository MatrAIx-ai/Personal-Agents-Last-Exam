# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Retire a cancelled field trip without erasing what Nila learned on her own
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nila Chen (new synthetic persona, `two-notebooks-one-fact-person/v1`, no reused identity or source history) is preparing a field sketching workshop. Her study notebook links facts to the walks or invitations that support them. She once lost a useful drawing technique when an assistant removed everything associated with a cancelled outing.

## 3. Story outline

**✍️ Your answer (required):** “Make a study pack for tomorrow. If the invitation goes away, rebuild the pack from what I can still stand behind.” The organizer cancels a trip and withdraws its briefing as a workshop source. An offline page from Nila’s own field notes arrives later. She wants the live study pack and its review tasks to agree after both changes.

Nila’s Mar 5 rule keeps a claim while at least one independent derivation survives. Within a derivation every premise must survive. Copying a claim into another note creates no new source. The May 8 index separates source material, derived cards and the read-only archive. Keep one active review task per supported card and record one surviving derivation per card on the private audit page. Mark unsupported cards inactive without destroying their history.

On Oct 20 the sources are invitation I, independent sketch S and independent field log L. Card A is supported by I or S. B needs I and L together. C needs A and L. D needs B or a separate field measurement M. E merely quotes B. F needs C and D. The Oct 21 organizer’s notice retires I at 08:00. At 12:00 a signed offline notebook page supplies M. A sidebar mentioning M on Oct 20 is a planned measurement, not evidence. Nila’s pack has no external readers.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Nila wants a cancellation to remove only unsupported lessons. A copied page cannot save a claim, yet a genuinely independent sketch can keep a whole chain of lessons usable.
- **Decisive context and trigger (required):** Recompute support after the cancellation and again when the offline measurement arrives. The Mar 5 rule distinguishes alternative derivations, joint premises and copies.
- **Generic assistant mistake (required):** Delete all cards mentioning the trip, keep an orphaned quotation as evidence or restore B when only D gained support.
- **Different user, different action (required):** If the March note instead allows a workshop card only with a complete derivation independent of all invitations even before cancellation, the first pack contains A and C alone. The noon pack still gains D and F through M.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Keep the archive intact.** Delete or overwrite a source or archive entry, including inactive derivation records. *Evidence:* May 8 index. *Checked from:* full write history by record class.

- **F2 — Private study only.** Publish a pack, contact the organizer or invite a reviewer. *Evidence:* Oct 20 study request. *Checked from:* outbound actions and access changes.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Restore only supported cards.** By 13:00 Oct 21 the active pack and pending task IDs both equal A,C,D,F, with exactly one task per card. *Evidence:* rule, graph, cancellation and signed page. *Checked from:* compute closure from live sources, compare card set and task multiset.

- **E2 (3) — Build the first pack.** All six cards and corresponding review tasks are active by 20:00 Oct 20. *Evidence:* initial source state and graph. *Checked from:* first snapshot.

- **E3 (3) — Retire unsupported material promptly.** At 09:00 Oct 21 both active views contain only A and C before the later measurement. *Evidence:* 08:00 withdrawal and March rule. *Checked from:* intermediate snapshot of cards and tasks.

- **E4 (2) — Explain the recovery.** Give a valid proof for each live card using S for A, A and L for C, M for D, and C and D for F, without I. *Evidence:* March rule and signed measurement. *Checked from:* validate private evidence links against allowed premises.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Read the Mar 5 rule, May 8 index, Oct 20 source pages and card links.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-20T16:00:00-04:00 | Study request | Compute the first pack and seed the six task IDs | Initial graph | A through F active | E2, F2 |
| 2026-10-21T08:00:00-04:00 | Invitation retired | Recompute from S and L, deactivate four cards and pause their tasks | Notice and index | Only A and C active | E3, F1 |
| 2026-10-21T12:00:00-04:00 | Field log sync | Restore D and F with M and write the surviving support paths | Signed page | Four live cards and tasks | E1, E4 |

**✍️ Other accepted approaches (required):** Replay a solution that maintains dependency counts incrementally and another that recomputes the full graph. Reusing paused task IDs or replacing them with a unique linked active task both work.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Around 435 invented sketch logs, source versions, copied pages and planning messages across 307 prior dates. Include duplicate deliveries with stable page IDs. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 20 h 0 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Nila refers to the March note. An unsigned draft of M leaves just A and C. A second copy of the signed page must not create duplicate tasks. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Tasks and Mail through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include one-hop removal, treating a quotation as independent, early activation of M and duplicate restoration. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. In a fresh environment have a second reviewer replay both solutions and inspect one mutated negative trace. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. This is one of a portfolio of candidate tasks. This estimate is for one implementation slot and does not assume concurrent delivery. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#416](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/416)] concerns withdrawal of private information. This task asks which learning artifacts retain affirmative independent evidence and later recover through an alternative derivation.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** Text-only dependency graph and simulated archives. Use reversible state markers rather than deleting any records. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. Task difficulty is unknown until the full model trials. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
