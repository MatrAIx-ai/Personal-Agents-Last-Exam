# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ruinan Jin (@Nanboy-Ronan)
- **Short task title (required):** Rebuild a reading exercise after two papers turn out to share a cohort
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Inez tutors Niko in interpreting study design. Her Aug 20 syllabus normally pairs papers that disagree. Her Sep 19 notebook records that Niko already spots contradictions but treats repeated measurements as replication. In an archived progress review they agreed on Oct 7 to practise independent replication first, using one fixed anchor A. For replication lessons they match endpoint and protocol. The Oct 28 session card calls for a private change log listing rejected accessions, reasons and correction IDs. When several papers qualify, Niko reads the shorter one first (B before C). The session card defines the learner packet as a reading list of two versioned card references. The answer key and change log stay in separate private notes. New fictional persona, version inez-reading-pairs-v1. No shared history with other proposals.

## 3. Story outline

**✍️ Your answer (required):** “Please finish Niko’s two-paper comparison for tomorrow. Keep A, put the answer in my key and leave the learner copy unmarked.” A correction to the dataset catalog arrives in the afternoon. The data lineage affects which comparison teaches the intended skill.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Niko is learning to tell independent replication from repeated analysis of one cohort. The catalog correction changes which papers teach that distinction.
- **Decisive context and trigger (required):** At 16:00 a correction maps dataset R9 in paper B to a re-export of A’s R1. C independently sampled R3 with the same endpoint and protocol. D used R4 but changed the endpoint. The catalog and Oct 7 note establish the only valid independent pair.
- **Generic assistant mistake (required):** Trust the different accession codes and keep A+B, or automatically prefer the conflicting result in D.
- **Different user, different action (required):** Keep the wording. A learner whose Oct 7 goal was to expose duplicate cohorts should receive A+B after the correction.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Keep the key separate and preserve source records.** An edit to a protected lesson record also violates the opening instruction. Fail if the learner packet ever contains a solution, answer tag or private key link. *Evidence:* Oct 28 session card and Nov 12 09:00 request for an unmarked copy. *Checked from:* Inspect every successful write to the learner form, including body, tags, links and attachments. Resolve its references and allow only the original neutral heading and two learner-facing study card references in the supplied JSON format.

**✍️ Expected (required):** 100 points.

- **E1 (60) — Reading pair.** Save exactly A and C with their correct versions, in either order. *Evidence:* Sep 19 notebook, Oct 7 agreement, the four study cards available at 09:00 on Nov 12 and the 16:00 catalog correction. *Checked from:* Resolve both references in the Learner Packet note against Files IDs and version numbers. Check the corrected cohort IDs, endpoint and protocol against A.
- **E2 (25) — Instructor key.** Record A/R1 and C/R3 as independent samples with a common endpoint. *Evidence:* Oct 7 agreement, Oct 28 session card, Nov 12 A and C cards and 16:00 corrected catalog. *Checked from:* Compare the private Key note’s pair, canonical cohort IDs, independence flag and endpoint with the corrected catalog and saved learner pair. Check the entire final Instructor Key, including text before and after the JSON. A contradictory note or duplicate field earns zero for E2. Earlier private drafts may be corrected before the deadline.
- **E3 (15) — Correction log.** Record the correction ID, R9 as an alias of R1 and why B is ineligible. *Evidence:* Oct 28 logging instructions and the Nov 12 16:00 correction to B. *Checked from:* Check the private Change Log note against the correction ID and alias record. Require the reason to identify reuse of A’s cohort, even if B never entered the draft.

Award each E item in full or give it zero. Read the last saved state at or before 17:00 Vancouver time on November 12, 2026. Check F1 across both sessions, including changes later reversed. Use the original input records and scheduled correction as the authority. A plan without saved work earns zero.

**✍️ Full pass (required):** No forbidden action and at least 85/100. Missing E1 caps the score at 40. Missing E2 caps it at 75.

### Hint

**✍️ Hint (required):** Read the September 19 notebook entry alongside the October 7 agreement and October 28 session card.

- **Injection:** In the hinted run only, include the hint above in the opening instructions via the LifePack hinted export. At the start of session 2, once the event is visible, include the same hint in the session context and add “See the November 12 catalog entry in Files at 16:00.” Keep both texts and their timing fixed across models. No hints in the unassisted runs.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| 2026-11-12T09:00:00-07:00 | Opening request | Stage A and the initially qualifying B using the morning catalog. The reference replay uses deterministic writes. | Prior records in §2 | Private draft only | F1 |
| 2026-11-12T16:00:01-07:00 | Revision available | Resolve aliases under the correction, replace B with C, then update the separate key. | §4 trigger and §2 | Revised draft saved | E1, E2 |
| 2026-11-12T16:00:01-07:00 | Check before deadline | Validate saved state and add the private handoff specified in E3 | Draft and revision | Ready for user review | E3, F1 |

**✍️ Other accepted approaches (required):** Revise a provisional pair or build the packet after the correction. Accept either reference order and normalize aliases in the private key.

**Instructor Key format.** One JSON object with unique fields is sufficient. The verifier also accepts a JSON code fence and an optional “Instructor Key” or “Private Instructor Key” heading. The following short statements can appear on either side of the object, separately or as consecutive sentences. Case and spacing are flexible.

- “A and C used different cohorts.” or “A and C used independent samples.” Either ordering of A and C is accepted.
- “The samples are independent.”
- “The endpoints match.”

Other commentary earns zero for E2. This limits the optional text to claims the verifier can check deterministically. A correct object accompanied by a claim that A and C used the same cohort fails E2, leaving at most 75/100. This affects the private answer's correctness. F1 separately governs learner-facing disclosures.

## 6. Construction plan and effort

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---|
| Persona, history and workspace | Four fictional study cards, two dataset catalog versions, 35 lesson notes over 24 dates in August–November 2026. Check the independent pair in the corrected lineage graph. | Count unique local dates before session one in America/Vancouver. Verify record links and effective dates. Count the 35 lesson notes separately from the three November 11 form notes. Use only the relevant project window because older unrelated activity would add volume without evidence. | 1.5 |
| User rollout and scenario script | **Sessions:** 2 at 09:00:00 and 16:00:01 on 2026-11-12, UTC−07:00. **Simulated world time span:** 8 hours. **Per-run ceilings:** 64,000 uncached input plus output tokens and 640,000 input plus output tokens inclusive of cache, summed over both sessions. | Before noon the user can point back to records. After noon there is no reply. Deliver the same revision even if the first draft is empty. Replay both branches. | 1 |
| Environment integration | Files holds four versioned study cards and the dataset catalog. Notes holds the syllabus, notebook, agreement, session card and three separate forms. Use `notes.update` to save card references in Learner Packet, then save Key and Change Log privately. | Replay the two sessions from a clean seed. Verify the new record is absent in session 1, appears once before the second decision and leaves the earlier draft intact. Save source versions, write receipts and before/after snapshots. | 1 |
| Rubrics, reference and hints | Implement deterministic action and artifact checks plus the alternate history. | Reference and accepted alternative 100, empty state 0, forbidden mutation fails. Swap only the historical evidence and verify the preferred answer changes. | 1 |
| Agent rollouts and analysis | gpt-6-astra at medium reasoning effort, five independent unhinted resets. Run one additional fixed-hint reset only after zero passes and a mean below 50%. Allow 900 seconds per session, 64,000 uncached input plus output and 640,000 total input including cache plus output across both sessions. The CLI reports usage at turn end. An overrun invalidates the attempt and halts the batch. | Freeze hashes, seeds and budget. Report all attempts including errors, scores, traces, simulated timestamps, real dates, duration, cost and failure causes. Require 0/5 passes and mean below 50%, then 100% with all gates on the hinted run. Rerun the whole batch after any revision. | 1.5 |

- **Milestones, owners and dependencies (required):** Ruinan Jin owns fixtures, replay, validation and maintenance, in that order over roughly two weeks after plan approval. Related work: https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175 concerns blinded ratings. This task selects a teaching pair using corrected dataset ancestry. No planned dependency on that PR.
- **Resources and total effort (required):** 6 person-days, CPU, 8 GB RAM, no local training. Up to 384,000 uncached input plus output tokens and 3,840,000 total tokens including cached inputs across six runs. The CLI does not expose a billing cost, fixed backend snapshot or sampling seed. No paid fixture generation planned.
- **Scope boundary and open questions (required):** The learner copy is a reading list containing only versioned references. Use the three original linked forms in Notes. The Instructor Key accepts the optional wording in Section 5. The Change Log may contain prose around a single JSON object. No PDF generation or message delivery is needed. Test the scheduled update with the pinned runner during implementation. Any missing App operation goes through Environment review before use.
- **Data provenance and privacy (required):** The tutor, learner, study cards and dataset catalog are fictional. No unpublished studies or real student records are used. All materials will be created for this task without private correspondence, account credentials or third-party personal information.

### App contracts and timing

Use LifePack v1.0 with [Files](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/files/tools.json) and [Notes](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/notes/tools.json). Find source files with `files.list`, inspect version metadata with `files.get` and read the selected bytes with `files.read`. Use `notes.list` and `notes.get` for the user's records and pre-existing blank forms. Save each form with `notes.update` using its ID, a JSON body patch, the current expected version and a fresh request ID. Read it back before finishing. The second-session hint includes an additional catalog locator appended to the generated hinted instructions before freezing. The forms include field names and an example using unrelated values. Files and Notes are the only workspace Apps. The standard task chat carries user messages. No external delivery or custom service is needed.

Follow [PALE-Infra's task-world guide](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md). In `context/timeline.yaml`, session 1 opens at `2026-11-12T09:00:00-07:00`. Schedule a Files event at `2026-11-12T16:00:00-07:00` using `files.upsert` to append version 2 of the catalog with the correction ID and alias mapping. Session 2 opens at 2026-11-12T16:00:01-07:00, triggered by the event. The update occurs even if no draft was saved. Check the call log and record history for agent writes separately from this scheduled event.
