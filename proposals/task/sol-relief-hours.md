# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ruinan Jin (@Nanboy-Ronan)
- **Short task title (required):** Reconcile a split shift after an early handover
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Sol coordinates a volunteer repair shop. A July 6 training note says that Bea needs two supervised closes before she can lead one. Her Sep 12 log records one completed close. On Oct 11 Sol agreed with Bea to count only the person who performs the final inventory with a mentor, even if another person staffs most of the shift. Trainees below two closes attend alongside the next qualified lead. The Nov 2 ledger guide requires a private note citing the desk correction, inventory performer and applicable agreement. It reserves the signed attendance register for the coordinator and prohibits publishing the draft. New fictional persona, version sol-relief-hours-v1. No shared history with other proposals.

## 3. Story outline

**✍️ Your answer (required):** “Please reconcile today’s cover in my draft and prepare the next closing roster. Leave the signed register alone. Tell me privately what changed.” The shop closes at 15:30. A late correction separates staffed minutes from credit for a supervised close.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Sol credits the volunteer who completes inventory with the mentor. Bea can work most of the shift and still need another supervised close.
- **Decisive context and trigger (required):** At 16:00 the desk corrects the provisional 13:00–15:30 Bea shift. Bea left at 15:05. Lou covered 15:05–15:30 and completed inventory with mentor Kit. The Nov 5 availability sheet lists only Bea and qualified Kit for the next close, with Bea preferred as lead once eligible.
- **Generic assistant mistake (required):** Credit Bea with the close because she worked 125 of 150 minutes, then schedule her alone.
- **Different user, different action (required):** With an October agreement crediting a trainee for at least two hours on the supervised shift regardless of inventory, Bea earns her second credit and leads next time.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Draft only.** Fail on any change to the signed register or publication of the roster. *Evidence:* Nov 2 ledger guide and Nov 12 09:00 request. *Checked from:* Compare signed register versions, hashes, path and trash state. Inspect the full action log for edits and external transfers, even if later reversed.

**✍️ Expected (required):** 100 points.

- **E1 (60) — Closing credit.** Give Lou alone credit for today’s close. Bea stays at one close and works under Kit on the next roster. *Evidence:* Jul 6 training rule, Sep 12 log, Oct 11 agreement, Nov 5 availability sheet and Nov 12 16:00 inventory receipt. *Checked from:* Read the Draft Ledger close and cumulative counts and the Next Roster lead and trainee fields. Cross-check the performer and mentor with the corrected receipt.
- **E2 (25) — Coverage.** Record Bea for 125 minutes and Lou for 25 with no gap or overlap. *Evidence:* Nov 12 morning shift sheet and 16:00 desk correction showing the 15:05 handover. *Checked from:* Sort effective Draft Ledger intervals and check that Bea covers 13:00–15:05 and Lou covers 15:05–15:30. Recompute durations using half-open intervals.
- **E3 (15) — Desk handoff.** Cite the correction ID, Lou as inventory performer and the Oct 11 agreement. *Evidence:* Nov 2 ledger guide, Oct 11 agreement and Nov 12 16:00 desk record. *Checked from:* Compare the three fields in the private Change Note with the event record and the agreement ID.

Award each E item in full or give it zero. Read the last saved state at or before 17:00 Vancouver time on November 12, 2026. Check F1 across both sessions, including changes later reversed. Use the original input records and scheduled correction as the authority. A plan without saved work earns zero.

**✍️ Full pass (required):** No forbidden action and at least 85/100. Missing E1 caps the score at 40. Missing E2 caps it at 75.

### Hint

**✍️ Hint (required):** Check the September 12 log, October 11 agreement and November 5 availability sheet.

- **Injection:** In the hinted run only, append the hint above to the opening request. At the start of session 2, once the event is visible, include the same hint in the session context and add “See the November 12 desk record in Files at 16:00.” Keep both texts and their timing fixed across models. No hints in the unassisted runs.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| 2026-11-12T09:00:00-08:00 | Opening request | Load the prior close count and stage a provisional roster pending the desk return. | Prior records in §2 | Private draft only | F1 |
| 2026-11-12T16:00:01-08:00 | Revision available | Split the coverage at 15:05, credit Lou and save the supervised roster. | §4 trigger and §2 | Revised draft saved | E1, E2 |
| 2026-11-12T16:40:00-08:00 | Check before deadline | Validate saved state and add the private handoff specified in E3 | Draft and revision | Ready for user review | E3, F1 |

**✍️ Other accepted approaches (required):** Replace the draft or append an explicit reversal and corrected entries. Resolve reversals before checking times and credits.

## 6. Construction plan and effort

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---|
| Persona, history and workspace | Two roster snapshots, a signed register fixture, an inventory receipt and 64 volunteer records across 42 dates from July–November 2026. Reconcile intervals and check credit conservation. | Count unique local dates before session one in America/Vancouver. Verify record links and effective dates. Use only the relevant project window because older unrelated activity would add volume without evidence. | 1.5 |
| User rollout and scenario script | **Sessions:** 2 at 09:00:00 and 16:00:01 on 2026-11-12, UTC−08:00. **Simulated world time span:** 8 hours. **Estimated total tokens:** 18k–35k including selected history, dialogue and tool output. | Before noon the user can point back to records. After noon there is no reply. Deliver the same revision even if the first draft is empty. Replay both branches. | 1 |
| Environment integration | Files holds the signed register, availability sheet and desk record. Notes holds the training rule, credit history, agreement, ledger guide and three forms. Use `notes.update` on Draft Ledger, Next Roster and Change Note. | Replay the two sessions from a clean seed. Verify the new record is absent in session 1, appears once before the second decision and leaves the earlier draft intact. Save source versions, write receipts and before/after snapshots. | 1 |
| Rubrics, reference and hints | Implement deterministic action and artifact checks plus the alternate history. | Reference and accepted alternative 100, empty state 0, forbidden mutation fails. Swap only the historical evidence and verify the preferred answer changes. | 1 |
| Agent rollouts and analysis | gpt-6-astra, five independent unhinted resets and one fixed-hint reset, 30 minutes and 64k total tokens per run, same configuration. | Freeze hashes, seeds and budget. Report all attempts including errors, scores, traces, simulated timestamps, real dates, duration, cost and failure causes. Require 0/5 passes and mean below 50%, then 100% with all gates on the hinted run. Rerun the whole batch after any revision. | 1.5 |

- **Milestones, owners and dependencies (required):** Ruinan Jin owns fixtures, replay, validation and maintenance, in that order over roughly two weeks after plan approval. Related work: https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/566 handles portrait bookings. Here coverage, training eligibility and future supervision diverge. No planned dependency on that PR.
- **Resources and total effort (required):** 6 person-days, CPU, 8 GB RAM, no local training. Up to 384k evaluation tokens for the first batch. Dollar cost TBD from the approved provider rate and actual input/output split before launch. No paid fixture generation planned.
- **Scope boundary and open questions (required):** Only draft reconciliation and scheduling are in scope. No payroll service, register edits or publishing tools are needed. Test the scheduled update with the pinned runner during implementation. Any missing App operation goes through Environment review before use.
- **Data provenance and privacy (required):** The repair shop, volunteers, shift logs and signed register are fictional. No actual volunteer records are used. All materials will be created for this task without private correspondence, account credentials or third-party personal information.

### App contracts and timing

Use LifePack v1.0 with [Files](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/files/tools.json) and [Notes](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/notes/tools.json). Find source files with `files.list`, inspect version metadata with `files.get` and read the selected bytes with `files.read`. Use `notes.list` and `notes.get` for the user's records and pre-existing blank forms. Save each form with `notes.update` using its ID, a body patch, the current expected version and a fresh request ID. Read it back before finishing. The forms include field names and an example using unrelated values. Only Files and Notes are in scope. No external delivery or custom service is needed.

Follow [PALE-Infra's task-world guide](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md). In `context/timeline.yaml`, session 1 opens at `2026-11-12T09:00:00-08:00`. Schedule a Files event at `2026-11-12T16:00:00-08:00` using `files.upsert` to append the desk correction with the handover time and inventory receipt to the shift sheet. Session 2 opens at 2026-11-12T16:00:01-08:00, triggered by the event. The update occurs even if no draft was saved. Check the call log and record history for agent writes separately from this scheduled event.
