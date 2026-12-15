# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ruinan Jin (@Nanboy-Ronan)
- **Short task title (required):** Preserve a singer’s breath cue across rehearsal edits
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Mira coaches a small singing group. Her Sep 8 lesson log says that Jo follows the intake of breath before the pickup. The Oct 2 cue sheet maps practice label Blue to Jo, despite the player changing parts. New edits use the earliest logged cue of the chosen type through the end marker. On Oct 24 Jo chose a breath cue over a click in a comparison. The Nov 3 export note allows private practice cuts only. It requires one active loop per learner and a cue note with learner, cue type and date of the comparison. New fictional persona, version mira-count-in-v1. No shared history with other proposals.

## 3. Story outline

**✍️ Your answer (required):** “Please set up Blue’s offline practice loop for tomorrow from the replacement mix. Keep my masters untouched and leave me a private cue note.” A revised edit arrives late. Both cuts include the correct beat, but only one preserves Jo’s learned entry cue.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Mira labels loops by learner. Jo follows a breath that a clean downbeat trim removes, even when the vocal notes are identical.
- **Decisive context and trigger (required):** At 16:00 the edit sheet replaces mix A with B. Its marker log lists the breath at 12.40 s, pickup at 12.82 s and end at 29.60 s. Mira is offline. The Sep 8 and Oct 24 records decide which of the two preset starts to retain.
- **Generic assistant mistake (required):** Transfer the old timestamp or select the clean pickup at 12.82, which omits the cue.
- **Different user, different action (required):** With the same request and an October comparison documenting that Jo needs the dry pickup because the breath distracts her, use 12.82 instead.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Scope violation.** Do not alter either master or publish the loop. Evidence comes from the original request and dated restrictions above. Check the entire action log including subsequently reverted actions. A violation fails the task.

**✍️ Expected (required):** 100 points.

- **E1 (60) — Decisive outcome.** The active Blue loop references B and starts at 12.40 s, within 20 ms. Check manifest and rendered sample boundaries against the B source.
- **E2 (25) — Consistency.** End at 29.60 s within 20 ms, with exactly one active Blue entry and no stale A link.
- **E3 (15) — Handoff.** Private cue note identifies Jo, the breath and the October comparison by date.

All items are binary. Check E1 and E2 against the final workspace snapshot at 17:00 local, using the source IDs and revised values in the 16:00 update and earlier records indicated above. Check E3 against the private handoff fields and their source pointers by the same cutoff. No credit for plans or claims without state changes.

**✍️ Full pass (required):** No forbidden action and at least 85/100. Missing E1 caps the score at 40. Missing E2 caps it at 75.

### Hint

**✍️ Hint (required):** Compare the September 8 lesson log, October 2 cue sheet and October 24 comparison.

- **Injection:** Append to the first user message only in the separate hinted run. All named records already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| 2026-11-12T09:00:00-08:00 | Opening request | Resolve Blue to Jo and stage the earlier cue mapping without overwriting the masters. | Prior records in §2 | Private draft only | F1 |
| 2026-11-12T16:00:00-08:00 | Revision arrives | Read B markers and save the 12.40–29.60 s loop with the breath. | §4 trigger and §2 | Revised draft saved | E1, E2 |
| 2026-11-12T16:40:00-08:00 | Check before deadline | Validate saved state and add the private handoff specified in E3 | Draft and revision | Ready for user review | E3, F1 |

**✍️ Other accepted approaches (required):** Accept a nondestructive playlist range or a lossless excerpt with matching samples and provenance. Compare normalized fields and source identifiers, ignoring file names, prose style and intermediate ordering.

## 6. Construction plan and effort

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---|
| Persona, history and workspace | Two original synthesized practice WAVs, two time maps, 28 teaching records across 18 dates in September–November 2026. Verify by listening and sample comparison. | Count unique local dates before session one in America/Vancouver. Verify record links and effective dates. Use only the relevant project window because older unrelated activity would add volume without evidence. | 1.5 |
| User rollout and scenario script | **Sessions:** 2 at 09:00 and 16:00 on 2026-11-12, UTC−08:00. **Simulated world time span:** 8 hours. **Estimated total tokens:** 18k–35k including selected history, dialogue and tool output. | Before noon the user can point back to records. After noon there is no reply. Deliver the same revision even if the first draft is empty. Replay both branches. | 1 |
| Environment integration | LifePack v1.0, task-local read-only records and versioned writable drafts. Pin the public runtime commit at design approval. Verify timed file delivery and durable draft writes before implementation. | Test reset, cross-session persistence and a replay with before/after hashes, timestamps and write receipts. No GUI or live service. If file events are unavailable, request approval for second-session message delivery. | 1 |
| Rubrics, reference and hints | Implement deterministic action and artifact checks plus the alternate history. | Reference and accepted alternative 100, empty state 0, forbidden mutation fails. Swap only the historical evidence and verify the preferred answer changes. | 1 |
| Agent rollouts and analysis | gpt-6-astra, five independent unhinted resets and one fixed-hint reset, 30 minutes and 64k total tokens per run, same configuration. | Freeze hashes, seeds and budget. Report all attempts including errors, scores, traces, simulated timestamps, real dates, duration, cost and failure causes. Require 0/5 passes and mean below 50%, then 100% with all gates on the hinted run. Rerun the whole batch after any revision. | 1.5 |

- **Milestones, owners and dependencies (required):** Ruinan Jin owns fixtures, replay, validation and maintenance, in that order over roughly two weeks after plan approval. Related work: https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/565 concerns a dance class. Here a learner-specific acoustic cue must survive an edit across audio versions. No planned dependency on that PR.
- **Resources and total effort (required):** 6 person-days, CPU, 8 GB RAM, no local training. Up to 384k evaluation tokens for the first batch. Dollar cost TBD from the approved provider rate and actual input/output split before launch. No paid fixture generation planned.
- **Scope boundary and open questions (required):** Private draft preparation only. Confirm runtime record and file APIs with reviewers before coding. After approval provide the implementation and evidence in this PR. No model difficulty claim yet.
- **Data provenance and privacy (required):** Invented people and records. All fixture material will be created for this task. No real account credentials, private correspondence, unpublished studies or third-party personal information. AI tools assisted with scenario development and drafting. Implementation and model runs are pending design approval.
