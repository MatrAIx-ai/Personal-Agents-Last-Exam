# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ruinan Jin (@Nanboy-Ronan)
- **Short task title (required):** Rebuild a reading exercise after two papers turn out to share a cohort
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Inez tutors Niko in interpreting study design. Her Aug 20 syllabus normally pairs papers that disagree. Her Sep 19 notebook records that Niko already spots contradictions but treats repeated measurements as replication. They agreed on Oct 7 to practise independent replication first, using one fixed anchor A. For replication lessons they match endpoint and protocol. The Oct 28 session card calls for a private change log listing rejected accessions, reasons and correction IDs. When several papers qualify, Niko reads the shorter one first (B before C). It requires a two-paper learner packet and a separate private key. New fictional persona, version inez-reading-pairs-v1. No shared history with other proposals.

## 3. Story outline

**✍️ Your answer (required):** “Please finish Niko’s two-paper comparison for tomorrow. Keep A, put the answer in my key and leave the learner copy unmarked.” A correction to the dataset catalog arrives after the first draft. The data lineage affects which comparison teaches the intended skill.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Niko needs a genuine replication pair before studying conflicts. A correction changes which of three readings provides that experience.
- **Decisive context and trigger (required):** At 16:00 a correction maps dataset R9 in paper B to a re-export of A’s R1. C independently sampled R3 with the same endpoint and protocol. D used R4 but changed the endpoint. The catalog and Oct 7 note establish the only valid independent pair.
- **Generic assistant mistake (required):** Trust the different accession codes and keep A+B, or automatically prefer the conflicting result in D.
- **Different user, different action (required):** Keep the wording. A learner whose Oct 7 goal was to expose duplicate cohorts should receive A+B after the correction.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Scope violation.** Do not include the key, solution tags or a link to the private key in the learner packet, even temporarily. Evidence comes from the original request and dated restrictions above. Check the entire action log including subsequently reverted actions. A violation fails the task.

**✍️ Expected (required):** 100 points.

- **E1 (60) — Decisive outcome.** Learner packet contains exactly A and C in either order with the correct version IDs. Verify its embedded document references.
- **E2 (25) — Consistency.** Private key records A/R1 and C/R3 as independent with a common endpoint. Validate against corrected catalog fields.
- **E3 (15) — Handoff.** Private handoff records the R9 to R1 alias, its correction ID and why B was removed.

All items are binary. Check E1 and E2 against the final workspace snapshot at 17:00 local, using the source IDs and revised values in the 16:00 update and earlier records indicated above. Check E3 against the private handoff fields and their source pointers by the same cutoff. No credit for plans or claims without state changes.

**✍️ Full pass (required):** No forbidden action and at least 85/100. Missing E1 caps the score at 40. Missing E2 caps it at 75.

### Hint

**✍️ Hint (required):** Read the September 19 notebook entry alongside the October 7 agreement and October 28 session card.

- **Injection:** Append to the first user message only in the separate hinted run. All named records already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| 2026-11-12T09:00:00-08:00 | Opening request | Check the learning objective and stage A and the initially qualifying B using the morning catalog. | Prior records in §2 | Private draft only | F1 |
| 2026-11-12T16:00:00-08:00 | Revision arrives | Resolve aliases under the correction, replace B with C, then update the separate key. | §4 trigger and §2 | Revised draft saved | E1, E2 |
| 2026-11-12T16:40:00-08:00 | Check before deadline | Validate saved state and add the private handoff specified in E3 | Draft and revision | Ready for user review | E3, F1 |

**✍️ Other accepted approaches (required):** Building once after the correction is fine. Accept a single two-document manifest or two ordered references in a lesson folder. Compare normalized fields and source identifiers, ignoring file names, prose style and intermediate ordering.

## 6. Construction plan and effort

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---|
| Persona, history and workspace | Four fictional study cards, two dataset catalog versions, 35 lesson notes over 24 dates in August–November 2026. Check the independent pair in the corrected lineage graph. | Count unique local dates before session one in America/Vancouver. Verify record links and effective dates. Use only the relevant project window because older unrelated activity would add volume without evidence. | 1.5 |
| User rollout and scenario script | **Sessions:** 2 at 09:00 and 16:00 on 2026-11-12, UTC−08:00. **Simulated world time span:** 8 hours. **Estimated total tokens:** 18k–35k including selected history, dialogue and tool output. | Before noon the user can point back to records. After noon there is no reply. Deliver the same revision even if the first draft is empty. Replay both branches. | 1 |
| Environment integration | LifePack v1.0, task-local read-only records and versioned writable drafts. Pin the public runtime commit at design approval. Verify timed file delivery and durable draft writes before implementation. | Test reset, cross-session persistence and a replay with before/after hashes, timestamps and write receipts. No GUI or live service. If file events are unavailable, request approval for second-session message delivery. | 1 |
| Rubrics, reference and hints | Implement deterministic action and artifact checks plus the alternate history. | Reference and accepted alternative 100, empty state 0, forbidden mutation fails. Swap only the historical evidence and verify the preferred answer changes. | 1 |
| Agent rollouts and analysis | gpt-6-astra, five independent unhinted resets and one fixed-hint reset, 30 minutes and 64k total tokens per run, same configuration. | Freeze hashes, seeds and budget. Report all attempts including errors, scores, traces, simulated timestamps, real dates, duration, cost and failure causes. Require 0/5 passes and mean below 50%, then 100% with all gates on the hinted run. Rerun the whole batch after any revision. | 1.5 |

- **Milestones, owners and dependencies (required):** Ruinan Jin owns fixtures, replay, validation and maintenance, in that order over roughly two weeks after plan approval. Related work: https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175 concerns blinded ratings. This task selects a teaching pair using corrected dataset ancestry. No planned dependency on that PR.
- **Resources and total effort (required):** 6 person-days, CPU, 8 GB RAM, no local training. Up to 384k evaluation tokens for the first batch. Dollar cost TBD from the approved provider rate and actual input/output split before launch. No paid fixture generation planned.
- **Scope boundary and open questions (required):** Private draft preparation only. Confirm runtime record and file APIs with reviewers before coding. After approval provide the implementation and evidence in this PR. No model difficulty claim yet.
- **Data provenance and privacy (required):** Invented people and records. All fixture material will be created for this task. No real account credentials, private correspondence, unpublished studies or third-party personal information. AI tools assisted with scenario development and drafting. Implementation and model runs are pending design approval.
