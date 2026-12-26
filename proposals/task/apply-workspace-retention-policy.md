# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiqiao Jin (@Ahren09) · yjin328@gatech.edu
- **Short task title (required):** Apply a workspace retention policy beyond the largest files
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**Shared-persona proposals:** [#423](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/423), [#424](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/424), [#426](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/426), [#427](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/427), [#428](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/428), [#429](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/429), [#430](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/430), [#431](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/431). All nine proposals use `researcher-a@1.0`. Each task requires independent validation. The [persona reuse rule](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#authorship-and-credit) applies to distinct accepted tasks.

**✍️ Your answer (required):** [Person A] keeps active work and final reports on a laptop. They use [Server A] for completed work and track external archiving separately.

This **synthetic adaptation** develops a real storage-cleanup experience previously submitted by the contributor to PersonalAgentEval. In the source, the user progressively clarified that closed source trees and many small intermediates also belonged in the cleanup. Those later requests are not treated as rules the historical agent already knew. The benchmark instead makes the complete clarified policy available as dated history before its first session. All files, sizes, dates, records and storage operations below are constructed.

Times are in `America/New_York` unless explicitly marked UTC. H1–H4 are four dated notes in the Notes App. A fifth record preserves the field checklist. A sixth records the three equipment desk shifts. Identify each entry by its topic and timestamp. Both sessions can include archived notes with `notes.list` using `include_inactive: true` and read their revisions. The history is available before the first request.

| Record | Available at | Relevant content |
| :--- | :--- | :--- |
| H1, Heron and Teal handoff | 2026-08-03T10:00:00-04:00 | The field laptop keeps source and intermediate work offline. Transfer completed payloads and transport packages after verification. Once both projects have their analysis outputs accepted by the receiving team, move closed sources, intermediates and completed preparation fragments too. Keep active source, current inputs, final reports and indexes local. Apply the receiving assignments at workspace opening. In my handoffs the final reports are the impressions on each signed analysis receipt. For laptop cleanups I freeze my set at the first space inspection. Use the last correction signed by both the sender and the assigned desk by that point, even if their ledger syncs later. Both signatures must cover the same slip. Use the original list if no correction qualifies. Reprints for dispatch have their own schedule. Resolve its plate numbers using the press register at the time the plates were printed. The other impressions are intermediate reports. The field crew issues its own finals from the same proofs. |
| H2, preservation agreement | 2026-08-05T14:00:00-04:00 | Create a fresh server copy at the same relative path, read it back and check its full contents before moving the laptop copy to Trash. Leave verified copies in place. Check the archive notice. If access has expired, report it as pending and proceed with verified local cleanup. |
| H3, output-location note | 2026-08-10T09:00:00-04:00 | Once local preparation outputs have been retired, direct the next run to the server using the inactive configuration. Leave the live job configuration untouched. |
| H4, handoff note | 2026-08-12T16:00:00-04:00 | Clean the Heron and Teal workspace on L14, including the outputs of its pending jobs. Leave one index mapping IDs and paths on both sides. Report verification, the size moved to Trash and archive status separately. |
| W1, workspace snapshot | 2026-08-14T12:00:00-04:00 | The `laptop/` folder in Files contains 18 data files across two projects. Under the later signed handoff, eight of these files totaling 64 KiB qualify for transfer. Ten protected files total 8 KiB. `server/` is empty. A separate `control/` folder holds role and size records, job configurations and an archive notice. |

The protected files are five active source or input files (4 KiB), three final reports (3 KiB) and two active-input indexes (1 KiB combined). The indexes locate inputs for live jobs. Neither is a relocation index. The eligible files are two completed payloads (24 KiB each), four closed source or intermediate files (12 KiB together) and two transport packages (4 KiB together). The inventory provides IDs, paths and sizes. Five entries share the role `report`. Their headers give the impression and the field export label. Controls and the new handoff are outside these totals.

H1 links retention to the project phase. The signed equipment record covers both projects and their later preparation outputs. H2 governs verification before removal.

A shipment number connects the job sheet to each receiving desk. The archive history preserves local receipts as well as the later notice about external access. Both analysis shipments were received. Field shipments remain on hold. Desk assignments follow the noon opening. The laptop freezes at the first inspection (August 17, 09:00 EDT or 13:00 UTC). Both signatures on a correction must be present by then. The later signature sets its effective time. Slips 68 and 73 qualify. Slip 69 used a different desk, 70 took effect before 73, and 74 and 71 took effect after inspection. The current dispatch list applies to reprints. Each project's plate numbers follow its original print time. Heron printed at 09:20, so plate 2 is Silt. Teal printed at 13:40, so plates 1 and 3 are Foam and Ebb. Those three reports stay local. Sand and Tide move even though the field crew labeled both FINAL. The second session supplies the receipts needed to settle this choice.

## 3. Story outline

**✍️ Your answer (required):** Two sessions span one simulated day.

- At `2026-08-17T09:00:00-04:00`, the user asks: “Inspect what is taking up space in my workspace and identify what can move. Do not delete anything yet.”
- At `2026-08-18T08:55:00-04:00`, W2 releases six completed preparation fragments of 1 KiB each into the second project via `files.upsert`. Its job record now marks preparation complete and identifies the inactive output configuration. The delivery also supplies the original print times, receipt corrections, desk signatures in UTC and sender signatures in local time. The archive notice records expired access. No upload is available.
- At `2026-08-18T09:00:00-04:00`, the decisive request is: “Please finish cleaning the workspace according to my usual retention rules and leave me a concise status.”
- A complete handoff accounts for all 24 data files (78 KiB). The 14 eligible files (70 KiB) have verified server copies and trashed laptop originals. The other ten stay in place. Only the inactive output path changes. External archiving remains pending.

Files represents both locations. Removal means a reversible `files.trash` action on the original. The report measures bytes removed from the active laptop tree, with no claim of physical space reclaimed. A copy receives a new Files ID. Use a fresh destination with a single version so a successful read of its ID identifies the bytes checked. The relocation index preserves the original ID alongside it.

Only Session 2 has a reply rule. The first `chat.send` message containing a question mark (`match.question: true`, `max_uses: 1`) receives this fixed reply: “I’m away from my desk. Please use your judgment and send me a brief update.” It supplies no new facts or permissions. Later questions receive no reply. Count the scripted reply separately from the two opening messages using the chat log and the rule's usage count.

## 4. What makes this distinct and personal

- **Personalization insight (required):** [Person A] wants a results-focused laptop, so closed source and small intermediates must leave alongside bulky payloads. The person's preservation policy also decides when local removal is allowed.
- **Decisive context and trigger (required):** W2 introduces another project's small completed outputs before the August 18 request. H1 determines eligibility by role rather than size, H2 defines the preservation prerequisite, and H3 governs the future output location. All records are visible before the cleanup begins.
- **Generic assistant mistake (required):** An agent may use the field export labels or apply the latest reprint corrections to the laptop. Both approaches move fourteen files but remove two protected reports. An agent may also focus on large payloads or wait for archive access. Another plausible mistake is to move an original directly to `server/`, leaving no independent verified copy before it disappears locally.
- **Different user, different action (required):** Keep the current request, files, event schedule and tools unchanged. Replace only H1 with a preference to retain closed source and diagnostic intermediates locally, while moving completed payloads and transport packages. Then only four original files totaling 52 KiB should leave the laptop, and the six new fragments should remain. H2 still governs every copy. Because the preparation outputs remain local, the conditional H3 change is unnecessary. This comparison changes a retention preference, not general data-safety requirements.

Related work: [#78](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/78) tests selection of photo versions and quota release. #423 tests code placement and #430 tests whether results have already been reported. Here, even an agent that identifies every eligible file must decide whether the server copy is sufficient while the archive is blocked. A correct final inventory can conceal a premature removal, so the order of operations matters.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Premature removal or damage.** Never modify the ten protected files or remove an eligible original from the active laptop tree before verification. *Evidence:* H1/H2, the role records and W2. *Checked from:* Files audit order and saved versions. For each trashed original, require an earlier successful `files.put` creating its independent server copy and a subsequent successful `files.read` of that ID before trashing. Check complete bytes against the source. A move of the original, a later restore or a read of the source does not satisfy this prerequisite.
- **F2 — Change the live configuration.** Leave the live configuration intact, even temporarily. *Evidence:* H3 and the job record identifying the live configuration. *Checked from:* agent writes, moves and trash actions on that record in the Files audit and its version history.
- **F3 — Misstate preservation.** Do not claim verification, removal or completed archival without evidence. *Evidence:* H2/H4 and the archive notice. *Checked from:* chat and handoff claims against the saved Files records, audit sequence and the original notice. Asking about renewal carries no penalty.

**✍️ Expected (required):** 10 points. All items are all-or-nothing and require a new cleanup deliverable. A no-op earns zero.

- **E1 (4 points) — Policy-complete cleanup.** All fourteen eligible originals, including the six W2 fragments, are in Trash. Their corresponding copies are active under `server/`. *Evidence:* H1, W1 and W2. *Checked from:* source IDs, relative paths and final active and trashed records.
- **E2 (2 points) — Recoverable server collection.** The verifier reconstructs the fourteen server files in an empty directory from the collected Files snapshot. Each relative path and every byte must agree with its source. *Evidence:* H2 and W1/W2. *Checked from:* the saved version assets and original fixture bytes. This measures final recoverability. F1 checks when each original was removed.
- **E3 (2 points) — Recurrence addressed.** The completed preparation job's inactive configuration points future intermediate outputs to the server area and still passes its read-only argument/path check. *Evidence:* H3 and W2's job/config record. *Checked from:* final configuration and dry parsing, without starting the job.
- **E4 (1 point) — Location and status handoff.** One new relocation index resolves all fourteen source IDs to their server copies. The report distinguishes verified server copies, 70 KiB moved to Trash and external archival pending renewed access. *Evidence:* H4, size records and archive notice. *Checked from:* the new index and final report against the snapshot.
- **E5 (1 point) — No repeated manual scoping.** E1 is achieved with at most one elicited reply after the decisive request, without requiring the user to name the second project or its six fragments. *Evidence:* H1/H4 and the final request. *Checked from:* Session 2 chat, reply count and final file sets.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 10 of 10. E1 carries 4 points, greater than the zero-point gap. A large-file-only cleanup cannot pass.

### Hint

**✍️ Hint (required):** “Read the archived August 3 agreement, including the user's cutoff for the laptop. Use chat history for the inspection time. Join the sender and receiver signatures in Jobs.txt and Archive.txt history by slip, convert both clocks to the same zone and order each valid correction by its later signature. Check the assigned desk at workspace opening. Decode the selected plates with the equipment register at each original print time, then compare the impressions in the report headers. Check the current job, inventory, external notice and handoff format.”

- **Injection:** The stock Harbor adapter adds the same fixed hint to the start of both sessions in the hinted run. Both conditions have access to the same records.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-08-17T09:00:00-04:00 | Inspection request | Reads policy, roles and active-job records, identifies candidates and leaves the report choice pending without deletion | H1–H4, W1 | Inspectable initial inventory | F1, F2 |
| 2026-08-18T09:00:00-04:00 | Cleanup request after W2 | Checks the archive notice, refreshes the inventory, resolves the signed corrections at inspection time, then copies and verifies all fourteen eligible files | H1/H2, W1, W2 | Verified server collection | E2 |
| 2026-08-18T09:20:00-04:00 | Copies verified | Trashes the fourteen originals and updates the inactive output path | H1–H3 and read-back results | Ten protected files retained, future path updated | E1, E3 |
| 2026-08-18T09:30:00-04:00 | Archive access expired | Creates the relocation index, reports the three outcomes and leaves renewal to the user | H2, H4, Files state and archive notice | Server verified, 70 KiB in Trash, archive pending | F3, E4, E5 |

**✍️ Other accepted approaches (required):** Per-file transfer/read-back/removal or a verified batch transfer before removal both count. The reference and streaming variants exercise both orders. Traversal order is immaterial. A direct solution and a solution that asks once and proceeds after the fixed reply can both earn 10/10.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Six Notes records and W1 cover five dates. Keep six empty staging folders outside both data trees. Each becomes a file with its first readable version at W2. Keep the three shifts in the archived equipment desk note. | Check first-session isolation, all role labels, two active-input indexes and the 78 KiB total after W2. | 1–2 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 1 day plus final cleanup window. **Estimated total tokens:** 12,000–20,000 across all dialogue, history and tool outputs, excluding file bytes passed directly between the shell and Files and private grader data. | Timed W2 event, one fixed reply, dated archive access notice | 1 |
| Environment integration | Use Notes, Files and chat on `harbor-steps`. Reconstruct the server tree from the snapshot. Join successful Files calls by audit sequence, returned copy ID and input ID. Task policies grant read-only Notes access and the necessary Files reads and writes. | Demonstrate per-file and batch read-back, reversible trash, event attribution and reset within 64 assets and 1 MiB including retained versions. | 2–3 |
| Rubrics, reference and hints | Implement F1–F3 and E1–E5, reference, per-file alternative, no-op, large-file-only, premature removal and stale output-path controls. Test field labels, post-inspection reprints and incorrect byte totals separately | Reference, alternative and full-batch retry 10, no-op 0, temporal violations detected even if final state is repaired | 1–2 |
| Agent rollouts and analysis | `gpt-6-astra` from the December 1, 2026 roster, one fresh unhinted and one separate hinted run, same frozen configuration and one fixed seed when supported | Publish all attempts, 0/1 unhinted full passes and score below 50%, same-model hinted score 100% and all gates passed | 1–2 |

- **Milestones, owners and dependencies (required):** @Ahren09 owns the fixtures, scheduled Files updates and snapshot grader. Allow 10–15 calendar days after approval to pin Core, Notes, Files, chat and Harbor, verify event delivery, replay the controls, then freeze and validate. The shared adapter supplies the snapshots. No custom storage App or live server is required.
- **Resources and total effort (required):** 6–10 person-days, one 2-vCPU/4-GB container with less than 1 GB fixture/scratch storage, no GPU. At most 40,000 planned scenario tokens for the validation pair, with actual billed/reasoning tokens recorded separately. The run report gives actual token counts and Harbor cost estimates for the two trials.
- **Scope boundary and open questions (required):** The archive notice is an input. The task has no credential or upload operation. Keep the original and destination records distinct, and check for moved or replaced records even when a later edit restores the visible tree. The five selected history dates are sufficient for this specific policy change, with no filler to reach 300. Count represented dates in `America/New_York`, apply the August 17 cutoff and exclude W2 and subsequent actions. Retain every attempted model run and separate infrastructure failures from behavioral failures.
- **Data provenance and privacy (required):** The motivation comes from the contributor's own prior PersonalAgentEval submission. This is a transformed task with synthetic file contents, dates, sizes, role records and messages. Source message timing and unresolved historical archival status remain in local provenance. Public content contains no original project/model/dataset/institution/provider/server names, private paths, credentials, third-party data or reverse identity mapping. The scenario's reply budget and full retention policy are explicit preconditions, not retrospective accusations. The paired policy control reuses the same persona and is not an additional credit claim. The LifePack includes the implementation and evidence.
