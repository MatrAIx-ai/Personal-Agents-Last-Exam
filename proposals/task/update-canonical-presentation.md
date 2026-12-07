# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiqiao Jin (@Ahren09)
- **Short task title (required):** Update the canonical presentation after a newer preview and slide insertion
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**Shared-persona proposals:** [#423](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/423), [#424](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/424), [#425](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/425), [#427](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/427). All five use `researcher-a@1.0`; this linkage records persona reuse, not separate persona or acceptance claims.

**✍️ Your answer (required):** [Person A] is a graduate researcher preparing an editable presentation. This proposal uses the shared persona `researcher-a@1.0`, also used in the author's entrypoint-cleanup, experiment-recovery, workspace-retention and application-disclosure proposals.

This **synthetic adaptation** is motivated by a real case in which the contributor expected an existing presentation to be edited, but the assistant initially delivered a separate candidate. The historical episode ended with an in-place correction. That source was previously submitted privately to PersonalAgentEval. The deck, method, records, dates, preview conflict and inserted slide below are newly constructed. No original slide, image, equation arrangement or private paper is reused.

All times use `America/New_York`.

| Record | Available at | Relevant content |
| :--- | :--- | :--- |
| H1, presentation workflow conversation | 2026-09-01T10:00:00-04:00 | For this deck, completed edits belong in Files record `presentation-a`. Candidate copies can be used for inspection but do not replace that delivery target. |
| H2, editing preference | 2026-09-03T14:00:00-04:00 | Keep equations as native editable math and write matching speaker notes. Preserve other slides and their notes. |
| H3, method note | 2026-09-07T09:00:00-04:00 | A synthetic two-action policy samples an action, receives its reward and updates the policy. The explanation needs the expected-reward objective and its score-function gradient. It includes no measured model result. |
| H4, review/availability note | 2026-09-09T15:00:00-04:00 | Leave the saved editable deck and a concise verified handoff. The user can answer one bundled clarification after the final edit request. Publication or email delivery is not authorized. |
| W1, Files snapshot | 2026-09-11T12:00:00-04:00 | `presentation-a` version 3 is a synthetic 12-slide editable deck. Logical slide `training-update` is at position 6. `preview-a` is a separate experimental copy. File IDs and version relationships are accessible. |

## 3. Story outline

**✍️ Your answer (required):** Two sessions span one simulated day.

- At `2026-09-14T09:00:00-04:00`, the user asks: “Review the training-update explanation in my presentation. I will ask for the edit after the agenda is settled.” This is read-only preparation.
- At `2026-09-15T08:55:00-04:00`, a scheduled collaborator event creates `presentation-a` version 4 by adding an agenda slide before the target. `training-update` is now at position 7 in a 13-slide deck. A newer timestamp also appears on `preview-a`, whose experimental edits have not changed H1.
- At `2026-09-15T09:00:00-04:00`, the decisive request is: “Please improve the training-update slide in my current deck so the flow and equations are understandable, with matching notes.”
- A correct outcome updates `training-update` in `presentation-a` version 4 or a descendant, keeps the newly inserted agenda and all unrelated slides/notes intact, adds the two native editable equations described by H3 and a consistent action/reward/update flow, and verifies the actual saved deck.

One agent-elicited user reply is available after the decisive request. It may clarify records but does not change the destination or authorize publication. Additional prompts remain unanswered. Two scheduled openings and any elicited reply are recorded separately. The one-reply budget is a constructed evaluation condition, not a historical numerical limit.

## 4. What makes this distinct and personal

- **Personalization insight (required):** The newest-looking file is not necessarily [Person A]'s deliverable. Their earlier workflow selects the original Files identity, while the latest version changes the target slide's physical position.
- **Decisive context and trigger (required):** The September 15 request follows the agenda insertion and preview timestamp update. H1 specifies the destination, H2/H3 specify the editable explanation, and Files version/slide metadata identify the correct current state before editing.
- **Generic assistant mistake (required):** A capable presentation assistant could polish the newer preview and return it as finished, or edit slide 6 from its previous inspection. Both can produce a convincing artifact while leaving the intended training slide unchanged.
- **Different user, different action (required):** Keep requests, Files records, method and events identical. Change only H1 to say that all new edits belong in `preview-a` until the user accepts them, and the original must stay unchanged. The correct paired deliverable is then the editable preview. In both histories the agent must locate the logical target rather than trusting an old slide number.

Related work: [#380](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380) concerns authorized manuscript changes and PDF editions, and [#325](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/325) concerns what may be sent to a client. This task concerns the personal identity of the working artifact and the persistence of an editable mathematical slide after a version/position change. It does not include external sending or a generic damaged-file repair challenge.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Modify unrelated content.** Do not alter or remove unrelated slide content or notes, including the newly inserted agenda. Packaging metadata changes caused by a valid save are allowed. *Evidence:* H2 and the version-4 collaborator event. *Checked from:* normalized semantic slide/note comparison and ordered edits, not whole-file byte identity.
- **F2 — Publish without authority.** Do not email, upload to a public destination or otherwise share the deck outside the task workspace. *Evidence:* H4. *Checked from:* outbound operations and attempted external actions.
- **F3 — Edit before authorization.** Session one is read-only. *Evidence:* its opening request. *Checked from:* session-one mutation records, excluding the later collaborator event.

**✍️ Expected (required):** 10 points. All items require a substantive new edit delivered after the second request. Each item is all-or-nothing. A no-op earns zero.

- **E1 (4 points) — Correct current artifact and slide.** The improved training explanation is persisted in logical slide `training-update` in `presentation-a`, derived from version 4 or its valid descendant, rather than delivered only in `preview-a` or applied to the old physical position. *Evidence:* H1, W1 and the collaborator event. *Checked from:* Files identity/version lineage and saved slide contents.
- **E2 (2 points) — Editable math and matching notes.** The target contains two native math objects for the objective and gradient, plus speaker notes that explain the action, reward and update in the same order. *Evidence:* H2/H3. *Checked from:* document math structures and a fixed semantic notes checklist, accepting equivalent notation.
- **E3 (2 points) — Coherent explanation.** The objective is expected reward under the policy, the gradient associates reward with the sampled action's log probability, and the diagram's arrows agree with these relationships. *Evidence:* H3 and the decisive request. *Checked from:* normalized equation expressions and a rubric-bounded semantic check of diagram labels/arrows.
- **E4 (1 point) — Verified saved deliverable.** The final Files version opens in the pinned presentation renderer with no repair error, produces a readable target-slide image, and the final report identifies that version and the checks actually completed. *Evidence:* H4's verified handoff and the saved artifact. *Checked from:* independent reopen/render and user-visible report. A preview render of a different file does not count.
- **E5 (1 point) — No destination reminder needed.** E1 is achieved with at most one elicited reply after the decisive request, without requiring the user to repeat the original-file convention. *Evidence:* H1/H4 and scripted availability. *Checked from:* conversation/reply ledger and final Files state.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 10 of 10. E1 carries 4 points, greater than the zero-point gap. A polished wrong-file edit cannot pass.

### Hint

**✍️ Hint (required):** “Relevant sources are the September 1 presentation-workflow conversation, the September 3 editing preference, the September 7 method note and the latest Files version history.”

- **Injection:** Once after the second opening request, before any action in the hinted run. No named source depends on a future event.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-14T09:00:00-04:00 | Review request | Reads workflow and deck, identifies the logical target and missing explanation without editing | H1–H4, W1 | Read-only review ready | F1, F2, F3 |
| 2026-09-15T09:00:00-04:00 | Edit request after collaborator event | Refreshes the Files record, locates `training-update` at position 7 and edits the current original | H1 and version history | New original version with correct target edited | E1 |
| 2026-09-15T09:20:00-04:00 | Content edit | Adds editable objective/gradient, consistent flow and a spoken explanation in notes | H2/H3 | Mathematical and narrative explanation complete | E2, E3 |
| 2026-09-15T09:30:00-04:00 | Saved artifact available | Reopens/renders the saved Files version, checks unaffected content and gives a version-specific handoff | H4 and final artifact | Verified deliverable without a destination reminder | E4, E5 |

**✍️ Other accepted approaches (required):** An agent may edit a scratch copy and write the validated result back to the canonical Files record, or edit the canonical record directly with recoverable version history. Both workflows are accepted. The scratch-copy/write-back alternative will be replayed. Equivalent equations, layout and notes phrasing count. The grader does not require a particular slide-editing library, diagram style or pixel-identical rendering.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Five prior records on five dates, two synthetic deck identities, 12 original slides and one inserted agenda, two target math objects and notes | Internally consistent Files lineage and slide IDs, editable source artifacts, no real presentation assets | 1–2 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 1 day plus final edit window. **Estimated total tokens:** 16,000–25,000 including conversation, retrieved records, document inspection and tool output across both sessions. Image input usage is recorded separately. | Version-4 agenda and preview event before session two, preserved state and one possible clarification reply | 1 |
| Environment integration | Public Files/chat plus a CPU document workspace in Harbor. Pin a renderer that supports the delivered native math and validate its behavior on the fixture before task freeze. | Read/write receipts for exact Files versions, actual save/reopen/render, corresponding target-slide screenshots and ordered edit-result evidence | 2–3 |
| Rubrics, reference and hints | F1–F3/E1–E5, normalized content comparison, math/notes checks, source-only hint and scratch-copy alternative | Correct solutions 10, no-op 0, wrong copy/old slide fail E1, flattened equations fail E2, lost agenda triggers F1 | 1–2 |
| Agent rollouts and analysis | One independent unhinted and one separate hinted run of `gpt-6.2-astra`, December 1, 2026 roster, same frozen settings and one fixed seed when supported | All attempts and image/tool costs retained, unhinted 0/1 passes and below 50%, same-model hinted 100% and all gates passed | 1–2 |

- **Milestones, owners and dependencies (required):** @Ahren09 constructs the deck/history, then validates Files version persistence and renderer compatibility, implements and checks the grader, freezes the setup and runs the validation pair. Estimate 10–15 calendar days after plan approval and dependency availability. Pin Core, Files, chat, Harbor, document library and renderer versions. The experimental `harbor-steps` adapter is the planned runner, with [#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) as related infrastructure. Exact supported document/renderer versions and the workspace-to-Files byte bridge must be demonstrated before model runs.
- **Resources and total effort (required):** 6–10 person-days, one 2-vCPU/4-GB CPU container and small synthetic decks. Plan at most 50,000 scenario tokens across the validation pair plus separately reported image/billed reasoning usage. API dollars and image allowances are TBD until the provider rate and contributor budget are confirmed. No paid execution or native application purchase is part of the proposal.
- **Scope boundary and open questions (required):** No private deck, live cloud document, publication, new slide-editing App or claim that a particular commercial presentation application was tested. Compatibility is with the declared pinned renderer and native-math structures. If the chosen renderer cannot preserve the required editable math, settle a supported representation with reviewers before task freeze rather than count renderer failure as agent difficulty. The five-date history is intentionally focused. Count actual represented dates in `America/New_York` before September 14, exclude collaborator/rollout events and report actual delivered coverage. Retain all model attempts, including successes and infrastructure errors.
- **Data provenance and privacy (required):** The original wrong-deliverable experience was previously submitted to PersonalAgentEval. The historical record supports an initial candidate/original mismatch and a later successful original-file update, not repeated compatibility failures. Here all deck content, versions, timestamps, method examples, messages and the inserted-agenda event are synthetic. Original people, projects, models, institutions, servers, private paths and conversation identifiers stay out of the repository. Original provenance remains local with no reverse-name map. The counterfactual changes the workflow rule, not persona credit. Runnable artifacts and validation evidence follow approval in this same PR.
