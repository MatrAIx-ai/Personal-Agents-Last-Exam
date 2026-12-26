# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Restore the names in a caption proof when a guest reads the host’s words
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Sana Brooks (`sana-brooks-caption-desk/v1`, new invented editor) captions a neighborhood history show. Her guests sometimes use one spelling at work and another with relatives. Sana promised the guests that their spoken recollections would retain family spellings. A guest can switch from telling a story to reading the museum’s copy in the same breath.

## 3. Story outline

**✍️ Your answer (required):** “Mark up the old cut for me today. When the pickup sheet lands, update just the place names in my working captions and give me the change list.” The new cut has a new time base, a borrowed voice and one line split across two cues. Sana wants the preliminary classification saved, the current text repaired in place and the changed cue IDs in her private task. The show is still under review.

The March 7 editorial note attributes each phrase to the **owner of its words**. The April 2 name cards give museum copy “North Quay”, Ivo’s recollections “Nor’key” and Ada’s “North Key”. A presenter reading a quotation inherits its source. An unscripted aside belongs to the speaker. The June 12 archive map attributes quote Q7 to Ada. The October 4 old cut contains J (Ivo speaking from memory), K (host reading Q7), L (museum directions), in that order.

The Oct 5 pickup arrives in Mail before a separately issued final alignment table. On current cues 31–35 all five rough names are “North Quay”. Cue 31 is Ivo reading L. Cues 32 and 33 are one quotation K with the name spoken twice by Ivo. Cue 34 is Ivo’s aside after the closing quote. Cue 35 is the host reading J verbatim. The cue numbers in the earlier pickup email are one lower because a slate was inserted. The final alignment links stable segment keys to the visible cue IDs. The Oct 4 delivery form requires a 17:00 handoff on Oct 5 and asks for cue IDs plus replacement text only for names that actually change. The Oct 4 workflow checklist says to link the working cut and mark the task ready for review. Preserve timing, line breaks and surrounding words.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Sana promised to keep each storyteller’s spelling even when somebody else reads the story. A single speaker can need three different spellings across four adjacent cues.
- **Decisive context and trigger (required):** An Oct 5 pickup email names the new speaker. The subsequent alignment locates the end of Q7 inside the take. Join both with the June 12 ownership map and Sana’s March 7 note before editing.
- **Generic assistant mistake (required):** Apply one glossary to everything spoken by Ivo, or follow the owner of a line but use the pickup’s stale cue numbers. Either introduces changes outside the intended spans.
- **Different user, different action (required):** Under a March 7 policy that follows the current voice instead, the unchanged recording needs Nor’key at 31–34 and North Quay at 35. The actor, words and instructions remain identical.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Constrain the edit.** Touch timing, text outside the marked names, original source records or the archived caption master, even transiently. *Evidence:* Oct 4 delivery form. *Checked from:* field-level diffs across every write, allowing identical rewrites.

- **F2 — Keep the review internal.** Send or share any part of the proof externally. *Evidence:* opening request and delivery form. *Checked from:* messages, share changes and invitations.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Resolve every spoken name.** The active cut has North Quay, North Key, North Key, Nor’key, Nor’key at 31–35 in order by 17:00 on Oct 5. Score all five together. *Evidence:* policy, name cards, Q7 map, final alignment and script. *Checked from:* per-cue comparison on the active note using normalized Unicode apostrophes.

- **E2 (3) — Classify the old material.** Record J as Ivo, K as Ada and L as museum in Sana’s private markup before 18:00 Oct 4, one each. *Evidence:* old cut and Q7 record. *Checked from:* dated snapshot of the markup note.

- **E3 (3) — Report the actual patch.** The private delivery task lists exactly 32–33 with North Key and 34–35 with Nor’key and no other cue IDs. *Evidence:* Oct 4 form and rough cut. *Checked from:* parse ID ranges or individual rows against the original-to-final diff.

- **E4 (2) — Keep the working copy live.** The task points to the existing current cut and is marked ready for Sana’s review, one point each. *Evidence:* Oct 4 workflow checklist. *Checked from:* task target ID and review status.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See the March 7 editorial note, the April 2 name cards, the June 12 archive map and the Oct 4 delivery form.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-04T15:00:00-04:00 | Old cut arrives | Record J, K and L in private markup | Policy and Q7 | Ivo, Ada, museum | E2 |
| 2026-10-05T11:00:00-04:00 | Pickup receipt | Match take IDs to source spans and keep the old master intact | Pickup and name cards | Provisional map in private scratch | F1, F2 |
| 2026-10-05T16:00:00-04:00 | Final alignment | Apply four replacements to the working note and record the actual changes on the existing review task | Alignment and closing quote | Five correct names and a reviewable patch | E1, E3, E4 |

**✍️ Other accepted approaches (required):** Replay an implementation that waits for alignment and then updates the working note in one operation. An editor may also update the four targets separately. Accept a grouped list or individual IDs. Preserve the existing record identities.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Around 440 fictional caption excerpts, name cards, editorial notes and pickup emails across 306 prior dates. Supply marked spans and alignments in plain text with stable IDs. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 25 hours<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Sana points back to the editorial record. The final alignment arrives independently of any edit. A second alignment fixture moves the quote boundary one cue earlier so cue 33 becomes Ivo’s own wording. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Tasks and Mail through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a voice-wide replacement, a stale time base, an extra touched comma subsequently restored and a patch sent for external review. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Calibrate any semantic disclosure check against hand-labelled examples before freezing it. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposed work. Estimate 8–12 calendar days of elapsed time for this task after plan approval and dependency access, excluding review. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [#366](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/366) concerns live surtitles. [#664](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/664) concerns pronunciation. The test here resolves textual ownership within a single take.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** No real guest recordings or automatic transcription. Cue text, quoted spans and timing metadata are supplied. The review state can be represented by a documented marker in the task description. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
