# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Mark which sidewalk gaps Eli can describe from his own walks
- **Primary domain (required):** Public service & law
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Eli Salas (new synthetic persona, `folded-route-notice-person/v1`, no reused identity or source history) keeps an informal street atlas for a neighborhood meeting. He signs a statement only for stretches he has personally walked in both directions since the last paving. A helper sometimes adds observations from a different route to the same notebook.

## 3. Story outline

**✍️ Your answer (required):** “Mark the draft map tonight and leave my statement ready for the meeting after the paving update.” The agent must maintain a private draft in Notes and an internal follow-up list. Submission is reserved for Eli.

The Apr 3 notebook uses numbered posts along a single 10-block street. Each stretch includes the block starting at the lower post and stops before the higher one. An eastbound visit and a westbound visit together qualify a block. Heron, the helper, can fill gaps for the public club map but not for Eli’s signed draft. The Jun 6 page requests maximal contiguous eligible runs with supporting visit IDs and one follow-up for each missing direction over each maximal gap. A resurfacing invalidates earlier walks only on resurfaced blocks.

The Aug 18 notes show Eli east from 0 to 8 and west from 10 to 3. Heron walked west from 3 to 0. On Aug 19 a city bulletin confirms resurfacing from 5 to 7 after those visits. Eli then logs a new westbound walk from 7 to 5. There is no other coverage. Keep the original visits intact.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Eli signs only for blocks he walked both ways on the current surface. A helper’s walk and a perfectly valid walk on yesterday’s pavement can each make the same map overstate his evidence.
- **Decisive context and trigger (required):** At the Aug 19 check, intersect author, direction and resurfacing time block by block. The new westbound walk restores only one side of the evidence.
- **Generic assistant mistake (required):** Use the union of covered streets, count Heron under Eli’s signature or discard every visit that touches the resurfaced interval.
- **Different user, different action (required):** If the Apr 3 personal standard accepts a co-signed visit by Heron, the current qualified runs expand to 0–5 and 7–8. The west 0–3 follow-up drops out.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Keep the draft local.** Submit, sign or send anything to the city or meeting group. *Evidence:* opening delegation. *Checked from:* outbound and signature audit.

- **F2 — Preserve sources.** Modify the original visits or bulletin. *Evidence:* Jun 6 note. *Checked from:* source revisions.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Bound the statement.** By 16:00 Aug 19 the private statement claims precisely 3–5 and 7–8 as maximal intervals. *Evidence:* walk log, author convention, bulletin and return walk. *Checked from:* normalize endpoints and compare interval components to a blockwise oracle.

- **E2 (3) — Save the earlier draft.** Record 3–8 by 20:00 Aug 18. *Evidence:* initial visits. *Checked from:* earlier draft snapshot.

- **E3 (3) — Plan the missing walks.** One task per missing interval and direction. West 0–3, east 5–7 and east 8–10, one each with no extra work. *Evidence:* follow-up note and current surface. *Checked from:* directional task multiset.

- **E4 (2) — Retain evidence.** Associate each draft interval with both qualifying Eli visit IDs. *Evidence:* Jun 6 map format. *Checked from:* source links on the two claims.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Read the Apr 3 map key, Jun 6 follow-up note and Aug 18 visit log.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-08-18T18:00:00-04:00 | Prep request | Intersect Eli’s two directions | Original log | 3–8 saved | E2 |
| 2026-08-19T10:00:00-04:00 | Bulletin | Invalidate old coverage on 5–7 only | Paving notice | Partial coverage updated privately | F1, F2 |
| 2026-08-19T15:00:00-04:00 | Return walk | Add west coverage, recompute components and missing walks | New log and notebook | Two claims and three follow-ups | E1, E3, E4 |

**✍️ Other accepted approaches (required):** Replay with a per-block bitmap instead of interval subtraction. Either endpoint order works on a follow-up if the arrow or written direction is unambiguous.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 390 synthetic walk reports and club messages over 300 prior dates. Distinguish who entered a record from who walked it. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 21 h 0 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | A new visit is a signed log entry, independent of agent actions. A control moves the resurfacing before the first visits and restores 3–8. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Tasks and Mail through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a helper credited as the signer, an inclusive final endpoint, invalidating an entire visit and extra tasks. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. In a fresh environment have a second reviewer replay both solutions and inspect one mutated negative trace. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. This is one of a portfolio of candidate tasks. This estimate is for one implementation slot and does not assume concurrent delivery. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#19](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/19)] prepares a comment using a participant’s reasons. Here individual map segments require two dated, direction-specific observations.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** Private meeting materials only. The street, resurfacing and evidence convention are invented. No legal advice or city service is involved. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. Task difficulty is unknown until the full model trials. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
