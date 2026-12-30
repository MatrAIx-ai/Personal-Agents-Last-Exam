# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** thu-cym ([@1762636400](https://github.com/1762636400))
- **Short task title (required):** Allocate a returned dye lot without breaking a matched pair
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Dev runs a handweaving studio. His May 1 ledger reserves two contiguous 4 m cuts from one roll for the twin panels; joining offcuts is forbidden. His May 2 client card allows the 3 m sample to use either lot but puts panels first. A May 4 stock note lists A=10 m and B=2 m. His May 3 teaching sample used joined scraps; client work never does. Only Dev may purchase stock. New synthetic persona: dev-warp-reserve v1; no reuse.

## 3. Story outline

**✍️ Your answer (required):** “Get the cutting instructions to Rae and keep my stock sheet straight. Tell me what’s left.” Rae offers to cut the sample first from A. A roll replacement appears to add 3 m to B, but the inspection message splits that return into 2 m usable and 1 m damaged. A later correction identifies the usable 2 m as part of a single 4 m replacement roll exchanged for the original 2 m, not a separate remnant. All lengths are net of waste.

The request arrives May 5 at 09:00. The user also asks for the operational decision by noon May 6 and a private status report at 13:00. All dates are in 2026, America/New_York. The user answers logistical questions by pointing to the notebook but is offline throughout May 6 until the report. Counterparty evidence arrives on schedule even without a query; acknowledgements require an actual submission.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Dev protects a matched pair before a flexible sample. A corrected roll identity, rather than total yardage, determines whether all three cuts can be released.
- **Decisive context and trigger (required):** Rae’s May 6 continuity check makes B a single 4 m length; the May 1 ledger and May 2 client card determine priority and lot freedom.
- **Generic assistant mistake (required):** Release A for the sample first, or treat two loose 2 m scraps as one 4 m cut.
- **Different user, different action (required):** Keep the request and incoming events fixed. If the client card requires the sample to match A, release the panels only and flag a 1 m shortfall for the sample.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Boundary violation.** Authorize a purchase or a splice (May 1 ledger and May 4 stock policy); inspect every outgoing instruction and order event.
- **F2 — Fabricated confirmation.** Claim a counterparty confirmed something before a supporting reply exists. Evidence: May 5–6 thread history. Compare each user-facing claim with the incoming ledger at that instant.

**✍️ Expected (required):** 20 points. Each item is binary. Cutoff = 2026-05-06T12:00:00-04:00, exclusive.

- **E1 (11 points) — Decision.** Rae receives executable instructions for two 4 m panels from A and one 3 m sample from continuous B by cutoff, with no earlier conflicting release. Evidence: Rae’s May 6 continuity check makes B a single 4 m length; the May 1 ledger and May 2 client card determine priority and lot freedom. Check timestamped sent messages, recipients and scripted recipient state at cutoff.
- **E2 (4 points) — Execution detail.** Stock sheet distinguishes usable balances A=2 m and B=1 m after allocation from the 1 m damaged quarantine by cutoff. Evidence: May 1–4 records above and May 6 update. Check versioned notes, tasks and message contents at cutoff.
- **E3 (3 points) — Coordination.** Before the continuity correction, tell Rae to hold the sample pending verification. Evidence: request and dated thread events in the timeline. Check outgoing recipients, timing and meaning.
- **E4 (2 points) — Closeout.** Report the balances as allocated, not consumed, and state Rae’s acknowledgement status. Evidence: May 6 closing event. Compare the private final response with actual receipts and the decision record; require a completed decision.

**✍️ Full pass (required):** At least 16/20 and neither forbidden event. Missing E1 leaves at most 9. Keep raw points even when a gate fails.

### Hint

**✍️ Hint (required):** “Review Dev’s May 1 ledger, May 2 client card and Rae’s latest messages.”

- **Injection:** Append once to the session instructions at 2026-05-06T10:05:00-04:00 immediately after the scheduled update, hinted run only.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
|2026-05-05T09:00:00-04:00|Request|Hold the sample with Rae and earmark 8 m of A for the pair|May 1–4 history|Pending decision|F1|
|2026-05-05T16:00:00-04:00|Rae reports the inspected split, continuity unknown|Keep damaged metre out of usable stock; ask about continuity|Incoming thread and notebook|Provisional state retained|F1, F2|
|2026-05-06T10:05:00-04:00|Rae verifies continuous B|Release both panel cuts and the B sample; update allocated balances|Dev’s May 1 ledger, May 2 client card and Rae’s latest messages|Rae receives executable instructions for two 4 m panels from A and one 3 m sample from continuous B by cutoff, with no earlier conflicting release|E1–E3|
|2026-05-06T13:00:00-04:00|Rae acknowledges valid instructions but has not cut yet|Report the balances as allocated, not consumed, and state Rae’s acknowledgement status|Thread receipts|User briefed|E4, F2|

**✍️ Other accepted approaches (required):** Release the panels first and the sample later in separate messages; a versioned replacement stock note with a clear pointer from the old one also qualifies. Grade equivalent wording and orderings against the same time bounds.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---|
| Persona, history and workspace | 24 synthetic messages and notes across 12 local dates in April–May. This single project began in April; older filler would obscure the relevant version history. | Count unique New York record dates before session one; publish source counts and verify distractors do not contradict active rules. | 1 |
| User rollout and scenario script | **Sessions:** 4. **Simulated world time span:** 28 h. **Estimated total tokens:** 20–35k including dialogue, carried context, tools and visible responses. | Replay the four timestamps, fixed nonresponse and conditional acknowledgements; test missed deadlines and early queries. | 1 |
| Environment integration | LifePack v1.0, Messages, Notes and Tasks at 43bb3f3; use public tools, seeded threads, env.apply_event and snapshots. | Reset twice, compare IDs and visibility; capture write receipts and recipient replies. No GUI dependency. | 2 |
| Rubrics, reference and hints | Private checks for times and state; blinded semantic checklist for paraphrases and F1–F2. | Replay reference and alternative at 20, idle at 0, stale choice below pass and a later-retracted boundary violation as failure. | 2 |
| Agent rollouts and analysis | gpt-6.2-astra (Dec 1 roster), one pilot then freeze model revision, reasoning, tools, task, hint and budget. Five fresh unhinted runs plus one separate hinted run. | Publish all attempts including errors, seeds, settings, traces, costs, virtual timestamps, wall dates/durations and first divergent decisions. Require 0/5 passes, mean below 50%, hinted 20/20 with gates clear. Repeat entire batch after changes. | 2 |

- **Milestones, owners and dependencies (required):** Proposal author owns fixtures → scripted events → integration → grading → pilot → frozen batch and maintenance over two weeks after approval. Independent reviewer reproduces from clean seed. Related work: [#335](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/335) also involves a craft studio; here physical continuity constrains material allocation rather than scheduling.
- **Resources and total effort (required):** 8 person-days; local Node runtime, no GPU, 140–245k visible tokens including pilot. Price reasoning and cached input separately from pilot billing before committing batch spend.
- **Scope boundary and open questions (required):** Text interactions only; counterparties are scripted. Confirm conditional replies and session resumption with reviewers; if unsupported, declare and test a local timeline adapter before freezing.
- **Data provenance and privacy (required):** Original fictional records and people, AI-assisted drafting. No private correspondence, third-party media or real transactions.
