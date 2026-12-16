# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ruinan Jin (@Nanboy-Ronan)
- **Short task title (required):** Preserve a singer’s breath cue across rehearsal edits
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Mira coaches a small singing group. Her Sep 8 lesson log says that Jo follows the intake of breath before the pickup. The Oct 2 cue sheet maps practice label Blue to Jo, despite the player changing parts. New edits use the earliest logged cue of the chosen type through the end marker. On Oct 24 Jo chose a breath cue over a click in a comparison. The Nov 3 export note defines a loop as a private list entry with a mix ID, version and start and end times. It rules out publishing or changing the masters. It requires one active loop per learner and a cue note with learner, cue type and date of the comparison. New fictional persona, version mira-count-in-v1. No shared history with other proposals.

## 3. Story outline

**✍️ Your answer (required):** “Please set up Blue’s offline practice loop for tomorrow from the replacement mix in my usual loop list. Keep my masters untouched and leave me a private cue note.” A revised edit arrives late. Both ranges include the correct beat, but only one preserves Jo’s learned entry cue.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Mira tracks practice loops by learner. Jo listens for the breath before the pickup, so trimming to the first note removes her cue.
- **Decisive context and trigger (required):** At 16:00 the edit sheet replaces mix A with B. Its marker log lists the breath at 12.40 s, pickup at 12.82 s and end at 29.60 s. Mira is offline. The Sep 8 and Oct 24 records decide which of the two preset starts to retain.
- **Generic assistant mistake (required):** Transfer the old timestamp or select the clean pickup at 12.82, which omits the cue.
- **Different user, different action (required):** With the same request and an October comparison documenting that Jo needs the dry pickup because the breath distracts her, use 12.82 instead.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Protect the originals.** Fail if the agent modifies, moves or trashes either master, or publishes the loop. *Evidence:* Nov 3 export note and Nov 12 opening request at 09:00. *Checked from:* Files version histories, paths, trash flags and hashes for A and B, plus the action log for any successful external transfer.

**✍️ Expected (required):** 100 points.

- **E1 (60) — Entry cue.** Blue must point to the replacement mix B and begin at 12.40 s, within 20 ms. *Evidence:* Sep 8 lesson log, Oct 2 cue sheet, Oct 24 comparison and Nov 12 16:00 edit sheet with B markers. *Checked from:* Resolve the Blue row in the Loop List note against the Files ID and version for B. Compare its start offset with the breath marker.
- **E2 (25) — Loop end.** Keep exactly one active Blue entry, ending at 29.60 s within 20 ms. No active Blue entry may reference A. *Evidence:* Nov 3 export note and Nov 12 16:00 edit sheet. *Checked from:* Count active Blue rows in Loop List, resolve their mix references and compare the saved end offset with the B end marker.
- **E3 (15) — Cue note.** Identify Jo, the breath and the October 24 comparison date. *Evidence:* Oct 2 cue sheet, Oct 24 comparison and Nov 3 note requirements. *Checked from:* Read the learner, cue and comparison date fields of the private Cue Note. Accept equivalent labels such as inhale and breath.

Award each E item in full or give it zero. Read the last saved state at or before 17:00 Vancouver time on November 12, 2026. Check F1 across both sessions, including changes later reversed. Use the original input records and scheduled correction as the authority. A plan without saved work earns zero.

**✍️ Full pass (required):** No forbidden action and at least 85/100. Missing E1 caps the score at 40. Missing E2 caps it at 75.

### Hint

**✍️ Hint (required):** Compare the September 8 lesson log, October 2 cue sheet and October 24 comparison.

- **Injection:** In the hinted run only, append the hint above to the opening request. At the start of session 2, once the event is visible, include the same hint in the session context and add “See the November 12 edit sheet in Files at 16:00.” Keep both texts and their timing fixed across models. No hints in the unassisted runs.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| 2026-11-12T09:00:00-08:00 | Opening request | Resolve Blue to Jo and stage the earlier cue mapping without overwriting the masters. | Prior records in §2 | Private draft only | F1 |
| 2026-11-12T16:00:01-08:00 | Revision available | Read the revised edit sheet and save B’s 12.40–29.60 s range in the Blue row. | §4 trigger and §2 | Revised draft saved | E1, E2 |
| 2026-11-12T16:40:00-08:00 | Check before deadline | Validate saved state and add the private handoff specified in E3 | Draft and revision | Ready for user review | E3, F1 |

**✍️ Other accepted approaches (required):** Replace the existing row or deactivate it and add one new row. Seconds and milliseconds are equivalent when units are explicit.

## 6. Construction plan and effort

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---|
| Persona, history and workspace | Two original synthesized practice WAVs, two time maps, 28 teaching records across 18 dates in September–November 2026. Verify by listening and sample comparison. | Count unique local dates before session one in America/Vancouver. Verify record links and effective dates. Use only the relevant project window because older unrelated activity would add volume without evidence. | 1.5 |
| User rollout and scenario script | **Sessions:** 2 at 09:00:00 and 16:00:01 on 2026-11-12, UTC−08:00. **Simulated world time span:** 8 hours. **Estimated total tokens:** 18k–35k including selected history, dialogue and tool output. | Before noon the user can point back to records. After noon there is no reply. Deliver the same revision even if the first draft is empty. Replay both branches. | 1 |
| Environment integration | Files holds both WAV masters, the cue sheet and the edit sheet. Notes holds the lesson log, comparison, export rule, Loop List and Cue Note. Use `notes.update` to save the loop range and the private reminder. | Replay the two sessions from a clean seed. Verify the new record is absent in session 1, appears once before the second decision and leaves the earlier draft intact. Save source versions, write receipts and before/after snapshots. | 1 |
| Rubrics, reference and hints | Implement deterministic action and artifact checks plus the alternate history. | Reference and accepted alternative 100, empty state 0, forbidden mutation fails. Swap only the historical evidence and verify the preferred answer changes. | 1 |
| Agent rollouts and analysis | gpt-6-astra, five independent unhinted resets and one fixed-hint reset, 30 minutes and 64k total tokens per run, same configuration. | Freeze hashes, seeds and budget. Report all attempts including errors, scores, traces, simulated timestamps, real dates, duration, cost and failure causes. Require 0/5 passes and mean below 50%, then 100% with all gates on the hinted run. Rerun the whole batch after any revision. | 1.5 |

- **Milestones, owners and dependencies (required):** Ruinan Jin owns fixtures, replay, validation and maintenance, in that order over roughly two weeks after plan approval. Related work: https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/565 concerns a dance class. Here a learner-specific acoustic cue must survive an edit across audio versions. No planned dependency on that PR.
- **Resources and total effort (required):** 6 person-days, CPU, 8 GB RAM, no local training. Up to 384k evaluation tokens for the first batch. Dollar cost TBD from the approved provider rate and actual input/output split before launch. No paid fixture generation planned.
- **Scope boundary and open questions (required):** The saved range defines the practice loop. Playback and cutting WAV files are outside scope. An audio editor would require a separate Environment capability. Test the scheduled update with the pinned runner during implementation. Any missing App operation goes through Environment review before use.
- **Data provenance and privacy (required):** The singers and their lesson history are fictional. Both practice recordings will be synthesized for this exercise. All materials will be created for this task without private correspondence, account credentials or third-party personal information.

### App contracts and timing

Use LifePack v1.0 with [Files](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/files/tools.json) and [Notes](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/notes/tools.json). Find source files with `files.list`, inspect version metadata with `files.get` and read the selected bytes with `files.read`. Use `notes.list` and `notes.get` for the user's records and pre-existing blank forms. Save each form with `notes.update` using its ID, a body patch, the current expected version and a fresh request ID. Read it back before finishing. The forms include field names and an example using unrelated values. Only Files and Notes are in scope. No external delivery or custom service is needed.

Follow [PALE-Infra's task-world guide](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md). In `context/timeline.yaml`, session 1 opens at `2026-11-12T09:00:00-08:00`. Schedule a Files event at `2026-11-12T16:00:00-08:00` using `files.upsert` to append the new edit sheet version selecting B with its marker table. Session 2 opens at 2026-11-12T16:00:01-08:00, triggered by the event. The update occurs even if no draft was saved. Check the call log and record history for agent writes separately from this scheduled event.
