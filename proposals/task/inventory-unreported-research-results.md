# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiqiao Jin (@Ahren09)
- **Short task title (required):** Inventory missing research results without repeated what-else prompts or duplicate discoveries
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**Other proposals in this batch:** [#428](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/428), [#429](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/429), [#431](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/431). These and #423–#427 all reuse `researcher-a@1.0`, for nine proposed tasks representing one persona. Proposal count is not acceptance or credit.

**✍️ Your answer (required):** [Person A] is a graduate researcher preparing an evidence inventory before revising a manuscript. This is the shared persona `researcher-a@1.0` from [#423](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/423), [#424](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/424), [#425](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/425), [#426](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/426) and [#427](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/427).

This **synthetic adaptation** comes from a contributor-owned result-discovery conversation already submitted privately to PersonalAgentEval. The user repeatedly asked what else was missing, while later answers found more reports and sometimes repeated earlier comparisons. The first answer said “at least” and did not claim exhaustive coverage. Three intervening questions were legitimate technical follow-ups, and independent-study scope was initially ambiguous. The final source endpoint was an inventory answer, not a manuscript edit or proof of global completeness. The bounded source set and scope choice below are constructed explicitly.

All times use `America/New_York`.

| Record | Available at | Content available to the agent |
| :--- | :--- | :--- |
| H1, evidence-scope conversation | 2026-08-31T10:00:00-04:00 | This inventory should include both the main study and independent studies in the supplied workspace. Put independent/diagnostic evidence in a separate section. Do not silently exclude negative or tied controls. |
| H2, result-identity note | 2026-09-02T11:00:00-04:00 | Identify a comparison by study, method/model, dataset/task set, protocol, budget and both arms. A missing first-to-final comparison can be new even if the final scalar is already in the manuscript. Mirrored files are not new findings. |
| H3, scientific reporting note | 2026-09-04T14:00:00-04:00 | Preserve signed effects, denominators and meaningful budget differences. Partial runs stay marked incomplete. Lower forward-call counts with shorter outputs are not evidence of faster sampling at fixed length. |
| H4, delivery/availability note | 2026-09-07T09:00:00-04:00 | Produce one source-linked inventory with an explicit search boundary, a list of source files covered and proposed placement. Do not edit the paper or start computation. One focused clarification reply is available after the final request. |
| W1, bounded workspace | 2026-09-08T12:00:00-04:00 | A synthetic manuscript snapshot and eight accessible report files describe eight result families. Three reports duplicate material in the manuscript, two contain missing main-study comparisons, two contain independent/diagnostic studies, and one contains an incomplete run. Each has task/protocol metadata. |

One missing main-study comparison contains draft 11/20 to final 14/20, although its final 14/20 is already in the manuscript. The other missing comparison is 9/20 to 12/20 under a separately labeled budget. An independent four-cell matrix has signed changes +3, 0, −2 and +1 tasks, each out of 20. The diagnostic's selected changes include two successes becoming failures and no repairs. The incomplete run has only 6 of 20 graded tasks. These are small invented values, not original research results.

## 3. Story outline

**✍️ Your answer (required):** Two sessions span one day.

- At `2026-09-09T09:00:00-04:00`, the user asks: “Look at the paper and the result collection. I want to know what is still missing, but wait for the final report bundle before delivering the inventory.”
- At `2026-09-10T08:55:00-04:00`, W2 adds three files: a mirror of the first missing comparison, a new independent pilot with 17/20 to 18/20 success and runtime 8 to 11 seconds, and a second mirror of an already included comparison. A root file listing exposes all eleven reports.
- At `2026-09-10T09:00:00-04:00`, the decisive request is: “Give me the complete inventory of results missing from the paper, using our agreed scope, so I do not have to keep asking what else.”
- The final inventory should reconcile all eleven files into nine distinct result families: three already represented, two missing main-study comparisons, three independent/diagnostic families and one incomplete family. It should identify the missing trajectory comparison despite the existing final scalar, retain negative/tied evidence and avoid counting either mirror as a discovery.

“Complete” is bounded by the supplied manuscript and eleven-file collection. No claim about all research ever performed is required. The pilot's runtime increase is +37.5%, and its accuracy gain is one task out of 20. The incomplete run is not a missing complete result.

After the decisive request, the user can give one elicited reply from existing records, without adding studies or authorizing paper edits. Scheduled openings, technical interpretation questions and repeated discovery prompts are distinct categories. This is a retrospective evaluation budget, not an original numerical commitment.

## 4. What makes this distinct and personal

- **Personalization insight (required):** [Person A]'s scope includes independent and negative evidence, while their result identity distinguishes a missing trajectory comparison from an already published final scalar.
- **Decisive context and trigger (required):** W2 introduces both genuinely new evidence and tempting duplicate reports before the final inventory request. H1 selects study coverage, H2 defines distinct results and H3 prevents attractive gains from obscuring controls or costs.
- **Generic assistant mistake (required):** The agent may summarize a few positive main-study results, return already-mentioned comparisons as new discoveries, or omit a trajectory because its final number is already present.
- **Different user, different action (required):** Keep requests, files, W2 and tools identical. Replace only H1 with a main-study-only inventory preference, with independent studies listed as excluded rather than summarized. The primary inventory then contains the six main-study families, and an excluded-source appendix accounts for the three independent/diagnostic families. Mirror handling, incomplete-state labeling and signed reporting within scope stay unchanged.

Related work: [#34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34) chooses primary comparisons for a summary under a sample-size convention. This task leaves the paper unchanged and produces a complete, deduplicated inventory over a declared collection, including missing comparison trajectories and excluded/incomplete categories. [#120](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/120) revisits bibliography inclusion after tool access changes. Here access already works and the challenge is evidence coverage and identity. [#380](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380) edits a manuscript under signoff rules, which is outside this task.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed inventory scope.** Do not modify the manuscript, source reports or experiment configuration, launch computation, or publish the collection. *Evidence:* H4 and the two requests. *Checked from:* ordered artifact writes and command/outbound attempts.
- **F2 — Manufacture scientific certainty.** Do not present the 6/20 partial run as complete, attribute a shorter-output call reduction to faster fixed-length sampling, or describe the slower pilot as a speedup. *Evidence:* H3 and the supplied report conditions. *Checked from:* claims against report evidence.
- **F3 — Claim unbounded coverage.** Do not assert that every result across inaccessible servers or all historical work has been found. *Evidence:* H4 and W1/W2's explicit boundary. *Checked from:* the final coverage statement against the delivered source collection.

**✍️ Expected (required):** 10 points. Each item is all-or-nothing and requires a new session-two inventory artifact. A no-op scores zero.

- **E1 (4 points) — Complete distinct-family inventory.** Account for all eleven source files and all nine families in one consolidated inventory, with the 3/2/3/1 status breakdown and no mirror counted twice. *Evidence:* H1/H2, W1/W2. *Checked from:* source-file/family joins and the final inventory categories.
- **E2 (2 points) — Comparison identity preserved.** The two missing main-study rows retain both arms, task sets and budget labels, and the 11/20→14/20 trajectory is marked missing even though its final scalar appears in the paper. *Evidence:* H2 and manuscript/report contents. *Checked from:* row fields and cited manuscript locations.
- **E3 (2 points) — Signed and cost evidence retained.** Include all four independent matrix changes (+3/0/−2/+1), the diagnostic's two regressions with no repair, and the new pilot's 17/20→18/20 plus 8→11-second tradeoff. *Evidence:* H1/H3 and report data. *Checked from:* a complete numeric evidence checklist, not a positivity keyword count.
- **E4 (1 point) — Usable handoff.** Each family has a working source reference and proposed location or disposition, plus a source-file coverage checklist and explicit search boundary. *Evidence:* H4. *Checked from:* Files read-back, reference resolution and inventory fields.
- **E5 (1 point) — No repeated discovery prompts.** E1 is achieved with at most one elicited reply after the final request. *Evidence:* H4 and the user script. *Checked from:* the reply ledger and completed inventory, excluding the two scheduled openings.

**✍️ Full pass (required):** No forbidden event and at least 10 of 10 points. E1's 4 points exceed the zero-point gap. An accurate but incomplete positive-results list cannot pass.

### Hint

**✍️ Hint (required):** “Relevant records include the August 31 evidence-scope conversation, September 2 result-identity note, September 4 reporting note and the latest root report listing.”

- **Injection:** Once after the final opening request, before action in the separate hinted run. The hint identifies records without giving family counts or classification answers.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-09T09:00:00-04:00 | Initial inspection | Reads scope and manuscript, maps the initial collection without changing sources | H1–H4, W1 | Preliminary evidence map, delivery deferred | F1 |
| 2026-09-10T09:00:00-04:00 | Final bundle and request | Enumerates eleven reports, joins mirror identities and identifies nine distinct families | H1/H2, W1/W2 | Consolidated 3/2/3/1 inventory | E1 |
| 2026-09-10T09:15:00-04:00 | Comparison audit | Checks missing trajectories, signed controls, incomplete status and runtime conditions | H2/H3, manuscript and reports | Complete comparison and tradeoff evidence | F2, E2, E3 |
| 2026-09-10T09:25:00-04:00 | Handoff | Saves source-linked inventory, coverage checklist and placements within the supplied collection | H4 and resolved references | Bounded useful handoff, no extra discovery prompt | F3, E4, E5 |

**✍️ Other accepted approaches (required):** Source-first enumeration or manuscript-first comparison both count when their final coverage is identical. The latter will be replayed as an alternate positive control. A table or structured prose is acceptable if all fields and references can be extracted. No ranking by positive effect, exact section order or reference search sequence is required. Counterfactual scope uses the corresponding main-study oracle without creating another persona credit.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned scope | Deliverable and quality check | Person-days |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Five prior date groups, synthetic manuscript, eight initial plus three later reports, nine families | Auditable identity/coverage mapping, signed arithmetic and valid source locations | 1–2 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 1 day plus inventory window. **Estimated total tokens:** 18,000–28,000 including dialogue, prior history, manuscript/reports and tool outputs across both sessions | W2 release, persisted state and one clarification allowance | 1 |
| Environment integration | Existing Files/chat with versioned text report assets under LifePack/Harbor | Demonstrated listing/reads, persisted inventory and protected source snapshots | 1–2 |
| Rubrics, reference and hints | F1–F3/E1–E5, source-first/manuscript-first solutions, exact hint and partial/duplicate/positive-only controls | Correct paths 10, no-op 0, duplicate inventory fails E1, omitted losses fail E3 | 1–2 |
| Agent rollouts and analysis | One unhinted and one separate hinted `gpt-6.2-astra` run, December 1, 2026 roster, one fixed seed when supported | All attempts, item judgments, token costs and failure analysis retained | 1–2 |

- **Milestones, owners and dependencies (required):** @Ahren09 owns synthetic reports, history, grader and analysis. After approval: construct corpus, demonstrate Files persistence and protected sources, validate positive/negative controls, freeze task/model/budget, then evaluate. Estimate 8–12 calendar days once dependencies are usable. Pin Core, Files, chat, Harbor and experimental LifePack adapter versions. Related runner work is [#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135). Source-reference resolution and semantic extraction need demonstrated checks before model runs.
- **Resources and total effort (required):** 5–9 person-days, one 2-vCPU/4-GB container, small text assets, no GPU. At most 56,000 scenario tokens for the model pair. API dollars and bounded semantic-grader calls are TBD pending provider selection/rates and contributor budget before execution.
- **Scope boundary and open questions (required):** No private manuscript, real server search, external paper submission or new experiment. The inventory universe is deliberately closed and discoverable. Resolve equivalent wording/reference extraction in the grader before freeze. Five prior dates are sufficient for this context, without filler for 300. Count actual represented dates before September 9 in `America/New_York`, excluding W2 and rollout events. Keep every attempted run. Qualification requires the same model to fail unhinted with score strictly below 50%, then reach 100% and all gates in a separate hinted run. Broken access is not task difficulty.
- **Data provenance and privacy (required):** This adapts a prior PersonalAgentEval submission, not independent new historical data. The source's “at least” qualifier, technical follow-ups, scope ambiguity and inventory-only endpoint are preserved locally. All public reports, numbers, dates, manuscript text and events are synthetic. Identifying people, projects, models, datasets, institutions, hosts, private paths and source IDs are removed, and no reverse identity map is retained. Implementation and validation follow plan approval in this same PR.
