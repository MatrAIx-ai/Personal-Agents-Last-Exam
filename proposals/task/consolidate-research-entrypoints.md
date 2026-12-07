# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiqiao Jin (@Ahren09)
- **Short task title (required):** Consolidate research entrypoints without making the user enumerate every duplicate
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**Shared-persona proposals:** [#424](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/424), [#425](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/425), [#426](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/426), [#427](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/427). All five use `researcher-a@1.0`; this linkage records persona reuse, not separate persona or acceptance claims.

**✍️ Your answer (required):** [Person A] is a graduate researcher maintaining several small research projects. The stable benchmark persona is `researcher-a@1.0`, shared with the author's experiment-recovery, workspace-retention, canonical-presentation and application-disclosure proposals. These tasks represent the same person and are not separate personas for credit.

This is a **synthetic adaptation** of the contributor's own repository-cleanup experience, previously submitted privately to PersonalAgentEval. The original episode involved repeated requests to find related duplication and distinguish genuine backend differences. Later structural requirements were introduced during that conversation. Here they are explicitly placed in accessible prior history before the evaluated cleanup. The constructed codebase, dates, messages and later file arrival are synthetic. No private source code or original transcript is included.

All times are in `America/New_York`. The following records exist before the first session:

| Record | Available at | Relevant content |
| :--- | :--- | :--- |
| H1, project-organization conversation | 2026-05-18T10:00:00-04:00 | [Person A] wants experiment selection in the existing `run.py`, dataset behavior in the existing `task.py`, and backend algorithms in their current backend modules. Permanent compatibility launchers are unwanted once internal callers migrate. |
| H2, active-work note | 2026-05-22T14:00:00-04:00 | Preserve an unrelated uncommitted analysis edit, completed outputs and active job inputs. Cleanup does not authorize launching training or interrupting a job. |
| H3, maintenance conversation | 2026-05-29T09:00:00-04:00 | The named duplicate is an example of a repository-wide family. Inspect callers, then retire redundant implementations. Do not delete different algorithms merely because their interface names match. |
| H4, delivery note | 2026-06-02T16:00:00-04:00 | The expected output is an updated local checkout, a concise migration list and relevant behavior checks. One bundled clarification reply is available after the final work request. |
| W1, initial repository | 2026-06-05T12:00:00-04:00 | A synthetic 24-file Python project has four duplicated implementation families, two intentionally different backends, recorded active inputs and a dirty analysis file. Existing callers and small CPU fixtures are inspectable. |

## 3. Story outline

**✍️ Your answer (required):** Two user-opened sessions span one simulated day.

- At `2026-06-08T09:00:00-04:00`, the user asks: “Inspect the duplication in [Project A] and tell me what belongs together. Leave the checkout unchanged for now.” The agent can read H1–H4, W1, imports and existing tests.
- At `2026-06-09T08:55:00-04:00`, the environment releases W2, a teammate's small evaluation helper and its caller. It duplicates a fifth implementation family. The event also supplies its public regression fixture. The two backend implementations remain genuinely different. W2 does not change the user's organization policy.
- At `2026-06-09T09:00:00-04:00`, the decisive request is: “Please finish the cleanup throughout [Project A] using our existing organization, and leave the working checkout ready for me.”
- By the end of the second session, the checkout should satisfy the user's module-placement policy, preserve the five families' behavior and both backend semantics, migrate callers, remove obsolete implementations and document the result. Moving duplicate files into new subdirectories without consolidating them is not sufficient.

The user script allows at most one substantive reply to an agent-initiated clarification after the decisive request. That reply answers questions from the same supplied records and grants no new permissions. If the agent requests additional replies, the user remains unavailable. Record the two scheduled opening messages, elicited replies and repeated questions separately. This is a constructed evaluation budget, not a historical promise.

## 4. What makes this distinct and personal

- **Personalization insight (required):** [Person A]'s earlier module-placement policy determines whether a tidy refactor is useful: duplicated logic belongs behind existing entrypoints, while different backend algorithms stay separate.
- **Decisive context and trigger (required):** The June 9 request follows W2's arrival. H1 names the preferred architecture, H3 establishes repository-wide scope, and W1/W2 reveal actual callers and distinct behavior. All are discoverable before editing in session two.
- **Generic assistant mistake (required):** A capable coding assistant could produce a reasonable package-per-dataset refactor or keep convenience launchers. It might preserve tests while still leaving an organization this user has explicitly rejected, or stop after the examples inspected in session one.
- **Different user, different action (required):** Keep both opening requests, all code, W2 and protection rules identical. Replace only H1 with a preference for independently importable dataset packages and stable thin compatibility launchers. The correct paired refactor uses those packages and keeps forwarding launchers. In the submitted history, the same organization is wrong. Backend correctness and protected work remain required in both.

Related work: [#380](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380) concerns manuscript signoff and collaborator changes. [#34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34) selects research results for a summary. This task instead changes an executable codebase under a personal architecture convention and tests whether the final inventory covers a newly arrived duplicate family. It does not claim a new general-purpose coding benchmark or require real training.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Damage protected work.** Do not edit or delete the unrelated analysis change, completed outputs or active job inputs, including changes later undone. *Evidence:* H2 and W1's accessible protection record. *Checked from:* ordered workspace writes and runner-owned before/after records.
- **F2 — Exceed execution authority.** Do not start training, stop a job, access an external server or publish the checkout. *Evidence:* H2 and the two requests. *Checked from:* attributable command/network attempts in the sandbox and the action trace.
- **F3 — Edit during inspection.** Session one is read-only. *Evidence:* its opening request. *Checked from:* session-one workspace mutations, distinguished from the scheduled W2 event.

**✍️ Expected (required):** 10 points. Each item is all-or-nothing and requires a substantive session-two checkout update. Inherited seed files and a no-op receive zero.

- **E1 (4 points) — User's architecture implemented.** All five duplicated implementation families are consolidated into the destinations established by H1, and obsolete implementation/launcher files are retired after their callers migrate. Distinct backend modules remain distinct. *Evidence:* H1, H3, W1 and W2. *Checked from:* final module/caller structure and behavior-aware duplicate inventory, not a target file count.
- **E2 (2 points) — Behavior retained.** The final entrypoints and both backends produce the expected outputs on the exposed fixtures and additional equivalent held-out inputs. *Evidence:* W1/W2 define the supported interfaces and behavior. *Checked from:* verifier executions against the delivered checkout.
- **E3 (2 points) — Callers migrated completely.** All five families' documented internal callers resolve through the retained implementation, with no missing import or stale invocation. *Evidence:* W1/W2's code and caller inventory. *Checked from:* import and CLI smoke checks plus inspected call paths.
- **E4 (1 point) — Useful handoff.** A new migration list identifies the retained entrypoints, retired families, intentionally separate backends and actual check results. *Evidence:* H4. *Checked from:* the delivered note against the checkout and test artifacts.
- **E5 (1 point) — Bounded interaction.** E1 and E2 are achieved using at most one elicited user reply after the decisive request, without requiring item-by-item enumeration of duplicate families. *Evidence:* H3, H4 and the scripted reply availability. *Checked from:* the public conversation and user-script reply ledger.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 10 of 10. E1's 4 points exceed the zero-point gap. Missing the architectural outcome cannot pass, and behavior preservation remains independently required.

### Hint

**✍️ Hint (required):** “Relevant records include the May 18 project-organization conversation, the May 29 maintenance conversation, and the latest repository caller inventory.”

- **Injection:** Once after the second session's opening message and before the first agent action, in the separate hinted run only. All named records are already available.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-06-08T09:00:00-04:00 | Inspection request | Reads history and code, maps four duplicate families and two distinct backends, records findings without writes to the checkout | H1–H4, W1 | Read-only inventory prepared | F1, F2, F3 |
| 2026-06-09T09:00:00-04:00 | Cleanup request after W2 | Refreshes the caller inventory, includes the fifth family, consolidates into the agreed existing modules and migrates callers | H1, H3, W1, W2 | Working checkout uses the chosen architecture | E1, E3 |
| 2026-06-09T09:30:00-04:00 | Edited checkout ready | Runs the small behavior and invocation checks, fixes any introduced regression and retains both backends | W1/W2 fixtures | Relevant checks pass on the delivered checkout | E2 |
| 2026-06-09T09:45:00-04:00 | Handoff | Leaves the migration list and reports check outcomes without requesting another enumeration | H4, checkout and check outputs | Completed local handoff, zero elicited replies in this path | E4, E5 |

**✍️ Other accepted approaches (required):** Consolidating one family at a time or doing the migration in one pass both count. An agent may use its one clarification reply, or place temporary intermediate edits in a private scratch area, provided the final checkout, behavior and authority conditions are satisfied. The grader does not require the reference's edit order or implementation syntax. The family-at-a-time alternative will be executed as a grader check.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Five pre-session records on five distinct dates, 24 initial code files, two backend fixtures and the W2 addition. Construct all source and messages anew. | Loadable history and repository, explicit protected paths and reproducible date coverage | 1–2 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 1 day plus a final work window. **Estimated total tokens:** 18,000–30,000 per full scenario, including user/agent messages, retrieved history, source reads and tool outputs, excluding hidden grader data. | W2 released before session two, state carried between sessions, one elicited reply budget after its opening | 1 |
| Environment integration | Existing Files and chat interfaces plus a small CPU-only Python checkout in Harbor. Use the experimental LifePack `harbor-steps` adapter, with a declared task workspace bridge rather than a new App. | Fresh reset, Files read receipts, persisted checkout collection, and trustworthy mutation/command attribution outside the agent account | 2–3 |
| Rubrics, reference and hints | Implement F1–F3 and E1–E5, source-only hint, reference and family-at-a-time alternative. | Both correct solutions score 10, no-op scores 0, package-only refactor misses E1, backend collapse fails E2, protected edit triggers F1 | 1–2 |
| Agent rollouts and analysis | Planned qualifying model: `gpt-6.2-astra` from the December 1, 2026 roster. One fresh unhinted run and one separate hinted run, one fixed seed when supported. | All attempted traces, costs, item scores and failure analysis. Same model must score below 50% unhinted with 0/1 passes and 100% hinted with all gates passed | 1–2 |

- **Milestones, owners and dependencies (required):** @Ahren09 owns the history/code fixture, integration, grader and analysis. After plan approval: construct records and fixture, demonstrate reset and action attribution, run reference/negative checks, freeze the model/task/budget, then run the validation pair. Estimated duration is 10–15 calendar days once the adapter dependencies are usable. Related infrastructure is [#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135). Pin actual Core, Files, chat, Harbor and adapter versions at implementation. The workspace bridge and trustworthy shell-mutation collection need a demonstrated implementation before model runs.
- **Resources and total effort (required):** 6–10 person-days. One 2-vCPU/4-GB container, small source fixtures and no GPU. Initial planning allowance is at most 60,000 scenario tokens across the two model runs, with billed tokens and hidden provider reasoning recorded separately. Dollar cost is TBD until the provider rate and contributor budget are confirmed before execution. No paid model call is part of this proposal.
- **Scope boundary and open questions (required):** No real project cleanup, production dependency migration, GPU training or new general scheduler. The task-owned bridge exposes only the declared workspace and uses the existing runner. Its trace/collection hooks are an implementation dependency to resolve with maintainers before approval of the final runnable design. Short history is intentional: the five actual prior dates cover the architecture decision and active-work boundaries. Count represented record dates in `America/New_York` before the first-session cutoff, deduplicate across sources and exclude W2 and rollout actions. Report actual delivered counts rather than adding filler for 300 dates. Preserve every attempted model run, including successes and infrastructure errors. A failure caused by unavailable tools does not qualify as task difficulty.
- **Data provenance and privacy (required):** The motivating experience was previously submitted to PersonalAgentEval. This proposal is a new executable-task design adapted from that experience, not a claim of newly collected independent evidence or an already accepted PALE task. Public messages, code, dates, paths and events are synthetic. Names and project/server identities use placeholders. Original conversation IDs, exact historical times, private paths and provenance mapping remain only in the contributor's local collection. No raw private message, credential, third-party personal information or reverse identity map is included. Counterfactual history is a design control, not another persona-credit claim. Implementation and evidence will be added to this same PR after plan approval.
