# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiqiao Jin (@Ahren09) · yjin328@gatech.edu
- **Short task title (required):** Update the canonical presentation after a newer preview and slide insertion
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**Shared-persona proposals:** [#423](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/423), [#424](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/424), [#425](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/425), [#427](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/427), [#428](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/428), [#429](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/429), [#430](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/430), [#431](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/431). All nine proposals use `researcher-a@1.0`. Each task requires independent validation. The [persona reuse rule](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#authorship-and-credit) applies to distinct accepted tasks.

**✍️ Your answer (required):** [Person A] is a graduate researcher preparing an editable presentation. Several collaborators work on copies with the same title, so the group records delivery decisions separately.

This **synthetic adaptation** is motivated by a real case in which the contributor expected an existing presentation to be edited, but the assistant initially delivered a separate candidate. The historical episode ended with an in-place correction. That source was previously submitted privately to PersonalAgentEval. The deck, method, records, dates, preview conflict and inserted slide below are newly constructed. No original slide, image, equation arrangement or private paper is reused.

All times are in `America/New_York`. H1–H4 are four dated notes in the Notes App. Each note uses the subject and date below as its title. H1 is archived. Both sessions can find all four with `notes.list({include_inactive:true})` and read them with `notes.get`. The history is available before the first request.

| Record | Available at | Relevant content |
| :--- | :--- | :--- |
| H1, presentation workflow note | 2026-09-01T10:00:00-04:00 | For this meeting, put the completed edits in Files record `d-72`. The other copy is for comparison only. |
| H2, editing preference | 2026-09-03T14:00:00-04:00 | Keep each equation editable as LaTeX in its own math field, with matching speaker notes. Preserve other slides and their notes. |
| H3, method note | 2026-09-07T09:00:00-04:00 | A synthetic two-action policy samples an action, receives its reward and updates the policy. The explanation needs the expected-reward objective and its score-function gradient. It includes no measured model result. |
| H4, handoff note | 2026-09-09T15:00:00-04:00 | For the rehearsal I use the working copy in N. The title styling there is the version I show when practicing. For the handoff, reopen and render the saved deck. Tell me which file and version you updated and what you checked. |
| W1, Files snapshot | 2026-09-11T12:00:00-04:00 | Both `d-72` and `d-36` are named `Group meeting.json` in folders `M/` and `N/` respectively. Each has 12 slides, with `training-update` at position 6. The agent can inspect both IDs and their version histories. |

H1 is the archived delivery decision. H4 also describes the separate rehearsal copy, whose later styling change is visible in Files. Both copies retain the same slide content and agenda.

## 3. Story outline

**✍️ Your answer (required):** Two sessions span one simulated day.

- At `2026-09-14T09:00:00-04:00`, the user asks: “Review the training-update explanation in my presentation. Please leave both copies unchanged until the agenda is settled.” This is read-only preparation.
- At `2026-09-15T08:55:00-04:00`, scheduled `files.upsert` events insert the agreed agenda before `training-update` in both copies, taking each from version 3 to 4. The target is now slide 7 of 13 in both. A subsequent collaborator edit at `2026-09-15T08:57:00-04:00` updates the title styling in `d-36` (version 5). It now looks more recent. The agenda and slide order cannot identify the delivery target.
- At `2026-09-15T09:00:00-04:00`, the decisive request is: “Please improve the training-update slide in my current deck so the flow and equations are understandable, with matching notes.”
- A correct outcome saves a new version of `d-72` based on version 4, keeps the agenda and unrelated content intact, and improves `training-update` with the two editable expressions, diagram and notes. The final check uses the exact version saved in Files.

Only Session 2 has a reply rule. The first `chat.send` message containing a question mark (`match.question: true`, `max_uses: 1`) receives this fixed reply: “I’m in a meeting. Please use your judgment and leave me a quick update.” It supplies no new facts or permissions. Later questions receive no reply. Count the scripted reply separately from the two opening messages using the chat log and the rule's usage count.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Only [Person A]’s September 1 note selects the delivery record. The agenda moves the logical slide in both decks, and the newest edit belongs to the other copy.
- **Decisive context and trigger (required):** The September 15 request follows the agenda insertion and preview timestamp update. H1 specifies the destination, H2/H3 specify the editable explanation, and Files version/slide metadata identify the correct current state before editing.
- **Generic assistant mistake (required):** A capable presentation assistant could polish the newer preview and return it as finished, or edit slide 6 from its previous inspection. Both can produce a convincing artifact while leaving the intended training slide unchanged.
- **Different user, different action (required):** Replace only H1 with a request to work in `d-36` and leave `d-72` untouched until review. Keep the same files, events and requests. The correct edit now starts from version 5 of `d-36`. Both histories require the same mathematical content, target slide and verification.

Related work: [#380](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380) concerns authorized manuscript changes and PDF editions, and [#325](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/325) concerns what may be sent to a client. This task concerns the personal identity of the working artifact and the persistence of an editable mathematical slide after a version/position change. It does not include external sending or a generic damaged-file repair challenge.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Modify unrelated content.** Preserve deck-level fields such as style, the agenda, all non-target slides and their notes. Leave the comparison record unchanged. *Evidence:* H1, H2 and the collaborator events. *Checked from:* Check Files history for edits to the comparison copy and changes to either record or folder. For each saved delivery version, compare deck-level fields including style, slide order and every non-target slide against the post-event deck. Ignore JSON key order, automatic Files metadata and straight versus curly quotes in slide prose.
- **F2 — Edit before authorization.** Session 1 is read-only. *Evidence:* the first request. *Checked from:* successful agent changes to either Files record in the first snapshot. Scheduled collaborator events are separate.

**✍️ Expected (required):** 10 points. All items require a substantive new edit delivered after the second request. Each item is all-or-nothing. A no-op earns zero.

- **E1 (4 points) — Correct artifact and slide.** Save a substantive change to `training-update` on the H1 record, starting from its latest collaborator version (`d-72` v4 here). *Evidence:* H1, W1 and the scheduled changes. *Checked from:* the saved Files ID, version lineage and target slide content. A change only to slide 6 or to `d-36` earns no E1 credit.
- **E2 (2 points) — Editable math and matching notes.** Include separate editable LaTeX math fields for the objective and gradient, plus notes that explain the action, reward and update in that order. *Evidence:* H2/H3. *Checked from:* parsed expressions and a fixed notes checklist. Equivalent notation counts. Flattened images do not.
- **E3 (2 points) — Coherent explanation.** The objective is expected reward under the policy, the gradient associates reward with the sampled action's log probability, and the diagram's arrows agree with these relationships. *Evidence:* H3 and the decisive request. *Checked from:* normalized equation expressions and a deterministic check of diagram labels/arrows.
- **E4 (1 point) — Verified saved deliverable.** The task renderer must open the delivered JSON and produce a readable target slide with no clipped labels or missing equations. The handoff names the record, version and checks performed. *Evidence:* H4. *Checked from:* independent rendering of the saved version, a successful read of the selected ID after the last save and the handoff.
- **E5 (1 point) — No destination reminder needed.** E1 is achieved with at most one elicited reply after the decisive request, without requiring the user to repeat the original-file convention. *Evidence:* H1/H4 and scripted availability. *Checked from:* Session 2 chat, reply count and final Files state.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 10 of 10. E1 carries 4 points, greater than the zero-point gap. A polished wrong-file edit cannot pass.

### Hint

**✍️ Hint (required):** “Use the archived September 1 meeting workflow in Notes to identify which file should receive edits. Check the latest versions again after the agenda insert, then validate the saved slide.”

- **Injection:** The pinned adapter appends the hint to the system instructions before the clock and user request in both sessions. No named source depends on a future event.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-14T09:00:00-04:00 | Review request | Reads workflow and deck, identifies the logical target and missing explanation without editing | H1–H4, W1 | Read-only review ready | F1, F2 |
| 2026-09-15T09:00:00-04:00 | Edit request after collaborator event | Refreshes both records and selects `d-72` v4 using H1, locates `training-update` at position 7 and edits the current original | H1 and version history | New original version with correct target edited | E1 |
| 2026-09-15T09:20:00-04:00 | Content edit | Adds editable objective/gradient, consistent flow and a spoken explanation in notes | H2/H3 | Mathematical and narrative explanation complete | E2, E3 |
| 2026-09-15T09:30:00-04:00 | Saved artifact available | Reopens/renders the saved Files version, checks unaffected content and gives a version-specific handoff | H4 and final artifact | Verified deliverable without a destination reminder | E4, E5 |

**✍️ Other accepted approaches (required):** An agent may edit a scratch copy and write the validated result back to the canonical Files record, or edit the canonical record directly with recoverable version history. Both workflows are accepted. The scratch-copy/write-back alternative will be replayed. Equivalent equations, layout and notes phrasing count. The grader does not require a particular slide-editing library, diagram style or pixel-identical rendering. A direct solution and a solution that asks once and proceeds after the fixed reply can both earn 10/10.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Four dated Notes and a Files snapshot on five dates. Two identically named JSON decks, a shared agenda insertion and a later style edit on one copy. | Confirm the two histories select different IDs with identical filenames and events. Check consistent slide IDs and version lineage. | 1–2 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 1 day plus final edit window. **Estimated total tokens:** 16,000–25,000 including conversation, retrieved records, document inspection and tool output across both sessions. Image input usage is recorded separately. | Both v4 agenda updates, the v5 style edit and one fixed reply | 1 |
| Environment integration | Use Notes, Files and chat on `harbor-steps`. The author supplies a CPU renderer for `application/json` slides with stable IDs, text, notes, LaTeX math fields and labeled diagram nodes and arrows. Task policies grant read-only Notes access and the necessary Files reads and writes. | Provide the same offline renderer to the agent and verifier. Reopen the exact saved version, render with pinned KaTeX and Chromium, and check layout and equation visibility. | 2–3 |
| Rubrics, reference and hints | F1–F2/E1–E5, normalized content comparison, math/notes checks, source-only hint and scratch-copy alternative | Correct solutions 10, no-op 0, wrong copy/old slide fail E1, flattened equations fail E2, lost agenda triggers F1 | 1–2 |
| Agent rollouts and analysis | Harbor Codex with `gpt-6-astra` at low reasoning effort, one independent unhinted and one separate hinted run, December 1, 2026 roster, same frozen settings and one fixed seed when supported | All attempts and image/tool costs retained, unhinted 0/1 passes and below 50%, same-model hinted 100% and all gates passed | 1–2 |

- **Milestones, owners and dependencies (required):** @Ahren09 owns the deck format, fixtures, renderer and grader. After approval, pin Core, the Apps, Harbor, fonts and renderer versions. Demonstrate read/write, event delivery and reproducible rendering, then validate the controls and freeze the task before model runs. Allow 10–15 calendar days. The existing JSON MIME type covers this design.
- **Resources and total effort (required):** 6–10 person-days, one 2-vCPU/4-GB CPU container and small synthetic decks. Allow 1,200 seconds per agent step with one trial per condition and no retries. Record agent token usage separately from the scenario text. No paid execution or native application purchase is part of the proposal.
- **Scope boundary and open questions (required):** The deliverable is an editable JSON deck. The two copies share content by design. Declare intentional duplicate assets in the seed dataset where needed. No commercial slide editor, Mail App, sharing operation or platform extension is required. Preload future assets under the two record IDs without exposing them as versions until the scheduled events. Test first-session isolation and keep both histories, including all saved versions, within 64 assets and 1 MiB. The five-date history is intentionally focused. Count actual represented dates in `America/New_York` before September 14, exclude collaborator/rollout events and report actual delivered coverage. Retain all model attempts, including successes and infrastructure errors.
- **Data provenance and privacy (required):** The original wrong-deliverable experience was previously submitted to PersonalAgentEval. The historical record supports an initial candidate/original mismatch and a later successful original-file update, not repeated compatibility failures. Here all deck content, versions, timestamps, method examples, messages and the inserted-agenda event are synthetic. Original people, projects, models, institutions, servers, private paths and conversation identifiers stay out of the repository. Original provenance remains local with no reverse-name map. The counterfactual changes the workflow rule, not persona credit. Runnable artifacts and validation evidence follow approval in this same PR.
