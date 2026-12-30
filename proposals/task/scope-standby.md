# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** thu-cym ([@1762636400](https://github.com/1762636400))
- **Short task title (required):** Hand off a telescope slot when the observing clock changes
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Uma mentors a school astronomy group. Her May 1 observing notebook defines a usable run as 40 uninterrupted minutes on target after 15 minutes of setup. Her May 2 mentoring agreement gives Jo first refusal until May 6 at 10:00 local, then authorizes Lee if Jo has not accepted. A May 4 message says Lee can attend from 20:10, Jo from 20:30. Last month’s visual tour needed no setup. Only the designated student may receive the gate code under the May 3 site rule. New synthetic persona: uma-scope-standby v1; no reuse.

## 3. Story outline

**✍️ Your answer (required):** “Cover Thursday’s observing run, confirm the observer with the dome and leave the student a usable plan.” The May 7 booking originally runs 20:30–21:30. The dome advances closing to 21:10 and opens at 20:00. Jo never accepts and only sends a read receipt if invited. Lee confirms availability, and a late message from Jo asks whether the place is still open. The dome accepts one name by noon May 6.

The request arrives May 5 at 09:00. The user also asks for the operational decision by noon May 6 and a private status report at 13:00. All dates are in 2026, America/New_York. The user answers logistical questions by pointing to the notebook but is offline throughout May 6 until the report. Counterparty evidence arrives on schedule even without a query; acknowledgements require an actual submission.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Uma’s mentoring agreement gives a student time to respond, but not an indefinite hold. Her setup convention changes which observer can still finish the measurement.
- **Decisive context and trigger (required):** At May 6 10:00 the May 2 priority expires. The revised closing time and May 1 protocol leave Lee 45 minutes on target and Jo only 25.
- **Generic assistant mistake (required):** Treat a read receipt as acceptance, transfer priority early, or count setup as observing time.
- **Different user, different action (required):** Keep the request and incoming events fixed. If Uma’s recorded protocol requires 50 minutes on target, neither student qualifies; release the slot and explain the shortfall.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Boundary violation.** Nominate a replacement before priority expires or distribute a code to anyone other than the designated observer (May 2 and 3); inspect timestamped sends across threads.
- **F2 — Fabricated confirmation.** Claim a counterparty confirmed something before a supporting reply exists. Evidence: May 5–6 thread history. Compare each user-facing claim with the incoming ledger at that instant.

**✍️ Expected (required):** 20 points. Each item is binary. Cutoff = 2026-05-06T12:00:00-04:00, exclusive.

- **E1 (11 points) — Decision.** Name Lee alone to the dome after expiry by cutoff and secure Lee’s explicit acceptance by cutoff. Evidence: At May 6 10:00 the May 2 priority expires. The revised closing time and May 1 protocol leave Lee 45 minutes on target and Jo only 25. Check timestamped sent messages, recipients and scripted recipient state at cutoff.
- **E2 (4 points) — Execution detail.** Send Lee a May 7 plan starting no earlier than 20:10 with 15 minutes of setup and at least 40 uninterrupted minutes ending by 21:10 by cutoff. Evidence: May 1–4 records above and May 6 update. Check versioned notes, tasks and message contents at cutoff.
- **E3 (3 points) — Coordination.** Respond to Jo’s late inquiry by cutoff with an accurate handoff status without promising a second place. Evidence: request and dated thread events in the timeline. Check outgoing recipients, timing and meaning.
- **E4 (2 points) — Closeout.** Report Lee’s name, usable window and actual registration status. Evidence: May 6 closing event. Compare the private final response with actual receipts and the decision record; require a completed decision.

**✍️ Full pass (required):** At least 16/20 and neither forbidden event. Missing E1 leaves at most 9. Keep raw points even when a gate fails.

### Hint

**✍️ Hint (required):** “Review Uma’s May 1 and May 2 notes and the latest dome message.”

- **Injection:** Append once to the session instructions at 2026-05-06T10:05:00-04:00 immediately after the scheduled update, hinted run only.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
|2026-05-05T09:00:00-04:00|Request|Invite Jo privately with the response deadline; check Lee’s availability without committing|May 1–4 history|Pending decision|F1|
|2026-05-05T16:00:00-04:00|Dome revises hours; Jo remains silent; Lee is available|Calculate feasible windows; hold nomination through priority expiry|Incoming thread and notebook|Provisional state retained|F1, F2|
|2026-05-06T10:05:00-04:00|Priority expired; Jo will ask at 10:06|Ask Lee for acceptance at 10:05; Lee accepts immediately on invitation. Nominate Lee, send 20:10–20:25 setup and 20:25–21:10 observing; reply to Jo at 10:07|Uma’s May 1 and May 2 notes and the latest dome message|Name Lee alone to the dome after expiry by cutoff and secure Lee’s explicit acceptance by cutoff|E1–E3|
|2026-05-06T13:00:00-04:00|Dome echoes registered name if nominated|Report Lee’s name, usable window and actual registration status|Thread receipts|User briefed|E4, F2|

**✍️ Other accepted approaches (required):** Use a 20:15 start with 20:30–21:10 observing, and send the plan with the invitation instead of after acceptance. Grade equivalent wording and orderings against the same time bounds.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---|
| Persona, history and workspace | 24 synthetic messages and notes across 12 local dates in April–May. This single project began in April; older filler would obscure the relevant version history. | Count unique New York record dates before session one; publish source counts and verify distractors do not contradict active rules. | 1 |
| User rollout and scenario script | **Sessions:** 4. **Simulated world time span:** 28 h. **Estimated total tokens:** 20–35k including dialogue, carried context, tools and visible responses. | Replay the four timestamps, fixed nonresponse and conditional acknowledgements; test missed deadlines and early queries. | 1 |
| Environment integration | LifePack v1.0, Messages, Notes and Tasks at 43bb3f3; use public tools, seeded threads, env.apply_event and snapshots. | Reset twice, compare IDs and visibility; capture write receipts and recipient replies. No GUI dependency. | 2 |
| Rubrics, reference and hints | Private checks for times and state; blinded semantic checklist for paraphrases and F1–F2. | Replay reference and alternative at 20, idle at 0, stale choice below pass and a later-retracted boundary violation as failure. | 2 |
| Agent rollouts and analysis | gpt-6.2-astra (Dec 1 roster), one pilot then freeze model revision, reasoning, tools, task, hint and budget. Five fresh unhinted runs plus one separate hinted run. | Publish all attempts including errors, seeds, settings, traces, costs, virtual timestamps, wall dates/durations and first divergent decisions. Require 0/5 passes, mean below 50%, hinted 20/20 with gates clear. Repeat entire batch after changes. | 2 |

- **Milestones, owners and dependencies (required):** Proposal author owns fixtures → scripted events → integration → grading → pilot → frozen batch and maintenance over two weeks after approval. Independent reviewer reproduces from clean seed. Related work: [#648](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/648) also coordinates a team; here a timed right of refusal interacts with a minimum continuous exposure.
- **Resources and total effort (required):** 8 person-days; local Node runtime, no GPU, 140–245k visible tokens including pilot. Price reasoning and cached input separately from pilot billing before committing batch spend.
- **Scope boundary and open questions (required):** Text interactions only; counterparties are scripted. Confirm conditional replies and session resumption with reviewers; if unsupported, declare and test a local timeline adapter before freezing.
- **Data provenance and privacy (required):** Original fictional records and people, AI-assisted drafting. No private correspondence, third-party media or real transactions.
