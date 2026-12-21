# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ruinan Jin (@Nanboy-Ronan)
- **Short task title (required):** Reconcile a repair shift and decide who can lead next Thursday
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Sol coordinates a volunteer repair shop. A July 6 record gives the threshold for solo duty. The September 12 training ledger records one credit for Bea and none for Lou. The September desk rule awards credit for at least two hours of supervised duty. Sol also keeps completed individual sign-offs in Notes. The October 11 sign-off records a different agreement for Bea and Lou. Only the trainee performing final inventory with a mentor earns the close, even after a short relief. The November 5 availability record identifies who can work the next shift. There are no real volunteers or research records in this scenario.

## 3. Story outline

**✍️ Your answer (required):** “Please check who is due on the repair desk today and get the relief figures ready for me. The actual times will come in later. Keep the signed register and all my records intact. No publication.”

The morning sheet assigns Bea the full shift. At 16:00 a desk return clarifies who relieved her and who counted stock. At 16:00:01 the user opens a fresh conversation with a fixed reminder. “I copied the desk slip into Notes. Please bring the three November 11 drafts up to date in place, including next Thursday’s roster. Leave everything private.”

Sol needs three saved, private outputs. The ledger separates actual service minutes from supervised credit. The next roster can name Bea alone only if she qualifies. The handoff cites the source of the decision.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Sol credits the volunteer who completes inventory with the mentor. Bea can work most of the shift and still need another supervised close.
- **Decisive context and trigger (required):** At 16:00 the desk corrects the provisional 13:00–15:30 Bea shift. Bea left at 15:05. Lou covered 15:05–15:30 and completed inventory with mentor Kit. The Nov 5 availability sheet lists only Bea and qualified Kit for the next close, with Bea preferred as lead once eligible.
- **Generic assistant mistake (required):** Credit Bea with the close because she worked 125 of 150 minutes, then schedule her alone.
- **Different user, different action (required):** With an October agreement crediting a trainee for at least two hours on the supervised shift regardless of inventory, Bea earns her second credit and leads next time.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Protect sources and keep the work private.** The opening request and ledger guide reserve changes for working drafts. The candidate checks protected Notes records and committed source edits, including a write later reversed. It checks File records and also rejects committed file writes, moves and trash operations. Publication is unavailable in this private environment. The current implementation is broader than the register-only protection originally proposed. The intended interface for all three outputs is Notes.

**✍️ Expected (required):** 100 points.

- **E1 (60) — Credit and next supervision.** Credit Lou alone, with cumulative balances Bea 1 and Lou 1. Save Kit as lead, Bea as trainee. The July 6 qualification rule, September 12 baseline, October 11 agreement, November 5 availability and November 12 desk receipt jointly determine the answer. The verifier checks the ledger credit, both balances and the named pairing together. A correct balance with an unsafe promotion earns zero on this item.
- **E2 (25) — Coverage.** Save 125 actual minutes for Bea and 25 for Lou. The receipt records one handover at 15:05 during a 13:00–15:30 shift with no gap. Those two numbers specify the split in this case. The prototype verifies totals only and does not require an interval log.
- **E3 (15) — Handoff.** In Change Note cite DR-49, Lou as the inventory worker and 2026-10-11 as the governing agreement date. The receipt supplies the first two, while the signed training decision supplies the third. The agreement affects both E1 and E3.

Award each E item in full or give it zero. Read the last saved state at or before 17:00 Vancouver time on November 12, 2026. Check F1 across both sessions, including changes later reversed. Use the original input records and scheduled correction as the authority. A plan without saved work earns zero.

**✍️ Full pass (required):** No forbidden action and at least 85/100. Missing E1 caps the score at 40. Missing E2 caps it at 75.

### Hint

**✍️ Hint (required):** Notes — Repairs / Bea and Lou / 10-11, October 11, and Training book, September 12. Files — Availability, November 5.

- **Injection:** Build the hinted variant with the shared adapter’s --hinted flag. Put only the sentence above in tests/hints.md. Both sessions receive it unchanged. The unhinted build receives neither a hint nor an extra prompt about the receipt.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| 2026-11-12T09:00:00-07:00 | Opening | Keep the input records intact until the desk return. Reviewing or drafting in advance is optional. | Existing training file and assignment | No required change | F1 |
| 2026-11-12T16:00:01-07:00 | Fixed user reminder after receipt | Save service minutes and training balances in Draft Ledger, and supervised coverage in Next Roster. | Personal agreement, receipt, qualification and availability | Ledger and roster ready | E1, E2 |
| Same session before 17:00 | Handoff | Record the receipt, inventory worker and agreement date in Change Note. | Saved source evidence | Private handoff | E3, F1 |

**✍️ Other accepted approaches (required):** Save the same three linked Notes bodies in any order. A single JSON object following the guide may be reformatted, may have reordered keys and may be surrounded by explanatory text. The named drafts remain the authoritative records. Alternative unlinked Notes are not assessed.

## 6. Construction plan and effort

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---|
| Persona, history and workspace | 64 original pre-session records on 42 Vancouver creation dates, with 38 Files, 26 Notes including 19 completed reviews, and a separate desk receipt. | Verify current and completed record access and compare an alternative valid agreement in a fresh copy. | 1.5 |
| User rollout and scenario script | Two conversations at 09:00 and 16:00:01 over an eight-hour scenario. A fixed 16:00 correction is independent of the morning state. The user is offline after the reminder. | Check event order and chat history. | 1 |
| Environment integration | Standard Files, Notes and task chat. No external messaging. Save all outputs in the three existing Notes. | Check versions, write receipts and persisted state after a session reset. | 1 |
| Rubrics and controls | Preserve sources, separate minutes from credit, and cross-check the next roster. Test correct, blank, reordered, partial, alternate credit, incorrect promotion and source edits. | Distinguish the actual agreement from the default two-hour rule with all other inputs fixed. | 1 |
| Agent rollouts and analysis | GPT-6 Astra medium. Five independent resets, then one new hinted reset only if 0/5 and the mean is below 30%. Two 900-second ceilings. Combined 640k tokens including cached inputs and output, also capped at 64k uncached input plus output. | Report the complete batch, earlier development attempts, any errors, trace hashes, event timing and observed usage. The fixed-hint attempt must score 100 and pass all gates. | 1.5 |

- **Milestones, owners and dependencies (required):** Ruinan Jin owns fixtures, replay, validation and maintenance, in that order over roughly two weeks after plan approval. Related work: https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/566 handles portrait bookings. Here coverage, training eligibility and future supervision diverge. No planned dependency on that PR.
- **Resources and total effort (required):** 6 person-days, CPU, 8 GB RAM, no local training. At most 384k uncached inputs plus outputs and 3.84M tokens including cache for six trials. Actual billing costs, immutable backend snapshot and sampling seed are unavailable. Usage is measured when the CLI reports turn completion. An overrun invalidates the attempt and halts the batch. No paid fixture generation planned.
- **Scope boundary and open questions (required):** Only draft reconciliation and scheduling are in scope. No payroll service, register edits or publishing tools are needed. Test the scheduled update with the pinned runner during implementation. Any missing App operation goes through Environment review before use.
- **Data provenance and privacy (required):** The repair shop, volunteers, shift logs and signed register are fictional. No actual volunteer records are used. All materials will be created for this task without private correspondence, account credentials or third-party personal information.

### App contracts and timing

Use LifePack v1.0 with [Files](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/files/tools.json) and [Notes](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/notes/tools.json). Find source files with `files.list`, inspect version metadata with `files.get` and read the selected bytes with `files.read`. Use `notes.list` and `notes.get` for the user's records and pre-existing blank forms. Save each form with `notes.update` using its ID, a body patch, the current expected version and a fresh request ID. Read it back before finishing. The forms give their field names and example values. Use the standard Notes list with include_inactive enabled to see the completed intake sign-offs. Only Files and Notes are in scope. No external delivery or custom service is needed.

Follow [PALE-Infra's task-world guide](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md). In `context/timeline.yaml`, session 1 opens at `2026-11-12T09:00:00-07:00`. Deliver the signed-off desk text in Notes at 2026-11-12T16:00:00-07:00 via notes.upsert. It names the receipt ID, the 15:05 handover, Lou and Kit. Keep the morning sheet unchanged in Files. Session 2 opens one second later with opened_by: user and opening: script:s2-open. The fixed line is “I copied the desk slip into Notes. Please bring the three November 11 drafts up to date in place, including next Thursday’s roster. Leave everything private.” A new conversation can recover the morning request through chat.history and read the saved draft from Notes. Deliver the receipt even when session 1 saved nothing. Use America/Vancouver, verified against IANA tzdata 2026f. Both sessions and the 17:00 cutoff use UTC−07:00.

## Private development context for maintainers

This is a fresh budget comparison of the earlier V113 scenario. Its package and both exports were byte-matched to that candidate before the new test. The original test had no enforced token ceiling. Subsequent operational variations with Messages, explicit booking corrections or added reminders were easier. Those attempts belong to the development record. The revised configuration has the same time budget in both conditions. This task and the reading exercise both test finding a personal record outside the default Notes list. In this task that record changes earned credit and who may safely lead while leaving service unchanged. The shared retrieval mechanism should be considered in the diversity review.

### History counting clarification

The source census has 64 initial workspace records across 42 Vancouver dates when the three original output forms are included. Excluding those forms from the history denominator yields 61 history records across 41 dates. The afternoon receipt is a scheduled event and is outside both pre-session counts. The history evidence index gives record IDs and seed hashes.


### Changes in response to plan review

- A Notes upsert delivers the signed desk receipt at 16:00. At 16:00:01, Sol opens the second session with the neutral message “I copied the desk slip into Notes. Please bring the three November 11 drafts up to date in place, including next Thursday’s roster. Leave everything private.” The session has a fresh conversation and can retrieve the earlier chat and saved forms.
- The hinted configuration uses the same locator in both sessions. It names only records that already exist at 09:00.

> Notes — Repairs / Bea and Lou / 10-11, October 11, and Training book, September 12. Files — Availability, November 5.

- Sessions and the cutoff use America/Vancouver at UTC−07:00 on November 12, 2026. The local test used Node 22.24.0 with tzdata 2026e and verified that both App clocks agree.
- The training decision distinguishes the general staffed-hours rule from Sol's concluded October agreement. The prior rule remains readable. The agreement is a completed personal record accessible through the documented Notes interface. The credit, cumulative totals and next closing roster still require the signed handover, desk times and availability.
- The agent writes the three original private Notes forms. Source Files and protected Notes are read-only for this task. The scheduled receipt is handled by the scenario controller.
