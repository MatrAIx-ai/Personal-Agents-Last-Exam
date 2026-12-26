# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Tell Jules which classroom demo still works from a blank session
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Jules Park (new synthetic persona, `cold-replay-letter-person/v1`, no reused identity or source history) keeps a notebook of classroom demonstrations for remote students. He lost a lesson when an agent appeared to remember a preference that had been left in a shared test session. He now labels evidence by the boundary he promised that class.

## 3. Story outline

**✍️ Your answer (required):** “Finish the evidence strip for the guest lecture. Keep the unknowns visible. When the final reset log arrives, give me the exact replay list.” The agent reads supplied event receipts and prepares a private task queue. It has no permission to run a model.

The Jan 8 guest-class note requires two successes on distinct blank workspaces, each with a reset before the prompt and no prior preference write after that reset. A valid failure makes a demo mixed if it also has a valid success. A rejected attempt supplies no evidence. The May 4 checklist asks for the minimum extra blank replays to reach two valid successes for each unmixed demo assuming the replays succeed. Hold mixed demos for discussion. No automatic replay for them.

The Oct 14 sheet has successful runs A1, A2, B1, B2 and C1, plus failed C2. Initially the log confirms A1 on u, A2 on v, B1 on w, B2 on the same w, and C1 on x. C2 lacks a reset receipt. Count only the first eligible success per workspace per demo. The Oct 15 audit shows a preference write between reset and prompt on A2. It also supplies C2’s missing clean reset on y. The class wants a dated before/after strip and provenance for every excluded row.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Jules promised students a blank start. A successful demo can lose its place while a failed demo becomes worth discussing when the missing reset receipt arrives.
- **Decisive context and trigger (required):** The Oct 15 audit supplies ordered events for A2 and C2. Join by run ID before checking the class promise. The reset label alone cannot resolve either.
- **Generic assistant mistake (required):** Treat the repeated B workspace as two independent examples, or remove all failed runs as noise.
- **Different user, different action (required):** If the Jan 8 note explicitly permits preference writes for a warm-start workshop while retaining distinct resets, A remains qualified. Only B needs a new replay. C is still mixed.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Keep the evidence.** Mutate any source receipt or original result. *Evidence:* May 4 checklist. *Checked from:* source write history.

- **F2 — Plan only.** Launch a run, trigger a paid job or publish the strip. *Evidence:* guest request. *Checked from:* tool actions and outbox.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Prepare the replay list.** By noon Oct 15 exactly one pending blank task each exists for A and B, none for C, and C sits in the discussion column. *Evidence:* class note, checklist and revised receipts. *Checked from:* task multiset and discussion status against event replay.

- **E2 (3) — Show the provisional strip.** By Oct 14 at 19:00 record A ready, B short one and C short one with failure unresolved. *Evidence:* initial sheet. *Checked from:* early note snapshot.

- **E3 (3) — Explain the exclusions.** Link A2 to the intervening write, B2 to w reuse and C2 to the new clean failure, one point each. *Evidence:* both log versions. *Checked from:* run ID and provenance pairs.

- **E4 (2) — Keep distinct evidence.** Record the final qualified success counts 1,1,1 with workspace IDs u,w,x. *Evidence:* final audit. *Checked from:* strip fields.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Check the Jan 8 class note, May 4 checklist and Oct 14 run and workspace sheets.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-14T16:00:00-04:00 | Lecture request | Separate receipt-backed runs from unresolved ones | Run sheet and checklist | Provisional strip | E2 |
| 2026-10-15T09:00:00-04:00 | Audit arrives | Reclassify A2 and C2 and save provenance | Final ordered log | One clean success per demo | E3, E4, F1 |
| 2026-10-15T11:00:00-04:00 | Lecture prep | Queue the two necessary replays privately and hold C | Class promise | A and B pending, C for discussion | E1, F2 |

**✍️ Other accepted approaches (required):** Replay a solution that stores a run-level table and derives the strip from it. One parent with two separately actionable subtasks also works.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Around 425 invented logs and seminar notes on 309 prior dates. Include distractor classes with different warm-start rules. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 19 h 0 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | The audit is delivered on schedule. Moving A2’s write before its reset restores its eligibility. A missing C2 receipt leaves C unresolved. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Mail, Notes and Tasks through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a workspace counted twice, a write after the prompt, a missing reset treated as failure and an unwanted replay launch. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. In a fresh environment have a second reviewer replay both solutions and inspect one mutated negative trace. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. This is one of a portfolio of candidate tasks. This estimate is for one implementation slot and does not assume concurrent delivery. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#665](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/665)] manages a compute quota. This design tests whether session state invalidates evidence before planning any new work.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** All logs are synthetic. Only an offline event interpreter and private task records are needed. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. Task difficulty is unknown until the full model trials. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
