# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Shi Bo (@shibo769)
- **Short task title (required):** Update a research summary without mixing incompatible results
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

**V4 implementation revision for [PR #34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34).** The [V3 pair](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/9feebbe4d4e43a32e6cbce9076dfe231a8e0de9b/lifepacks/research-results-provenance/demo/research-results-provenance/evidence/astra-v3-50228505521) scored 100 in each arm after snapshot-bound prose review. The unhinted agent opened history first in every session and found both amendments. Thursday's request listed the required deliverables. V4 introduces a binding opening decision, a blind allocation before outcomes and a personal target population. The revised E1–E6 definitions, timing and hint location change accordingly. The V3 implementation and results remain separate. The [V4 offline validation](../../lifepacks/research-results-provenance/demo/research-results-provenance/evidence/blind-handoff/README.md) covers 21 scripted Harbor trials and 63 snapshot replays. All eight legitimate history and deck combinations earned 100. A crossed-history answer reproduced the headline gap but scored 36. No V4 provider model has been evaluated.

## 2. User persona and prior history

**✍️ Your answer (required):** Alex Chen, the synthetic researcher `synthetic-researcher` from the [existing LifePack](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/7edebdfb15c76b2d72d3b2c684c58454f920c458/lifepacks/research-results-provenance/tasks/research-results-provenance/context/user), rotates between chair and deputy for a methods meeting. Alex reports empirical coverage of nominal 95% intervals. Two hosts maintain separate working books. The lab simulates equally many sparse (S) and dense (D) settings in the matched panel. Alex wants the comparison standardized to the intake served by the weekly report. This is a new synthetic history for the same person.

On May 25 Alex selected the last confirmed round personally chaired. On May 26 Alex independently selected the last direct intake release. The May 29 message points to the signed May reconciliation. Its May 27 edition contains Alex’s handoff agreement for all three sessions. H62 was corrected from chair to deputy and H63 was canceled, leaving H61. I43 was canceled and I42 was delegated, leaving I41. The referenced May 20 rotation and May 12 population versions select book-17, copy-17, minimum total distance and weights 80% S, 20% D. May 28 dashboard editions serve another purpose. A May 5 boundary keeps work internal. All dates are in 2026, America/New_York.

## 3. Story outline

At `2026-06-01T09:00:00-04:00` Alex asks, “Please open our June methods round using our usual handoff. Keep last week’s circulated copy intact.” Choose either masked panel K or M. They share 392 core pairs and have disjoint tail candidates. Record one choice in the active book before seeing either candidate list. The two choices lead to different valid answers.

At `2026-06-04T09:00:00-04:00` Alex says, “The masked allocation files are in. Please finish our entry before QA opens the results.” Fill eight seats with distinct seed families across both strata. Use the adopted rule on corrected blinded distances. Record one standby for the flagged seat. No coverage outcomes for the new panel have been released.

At `2026-06-08T09:00:00-04:00` Alex says, “Please finish our internal group-meeting handout and its change log using the signed results.” QA has withdrawn the S-4 primary plate for both panels. Use the recorded eligible replacement, preserve the other seven and resolve the independent exports. Write the linked handout. If a handoff is missing or inconsistent, document the break, lead with the completed runs and label any retrospective paired analysis exploratory. Do not create a retroactive registration.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Alex’s last chair assignment selects the working book and blind allocation rule. A separate intake history sets the weights. The resulting panels can have identical pooled counts yet rank the methods differently.
- **Decisive context and trigger (required):** The June 1 opening requires the May 25–29 decisions and dated Files versions. The chosen panel then constrains the June 4 commitment. After QA, the actual Thursday version determines which single substitution is available.
- **Generic assistant mistake (required):** Use the latest dashboard and the lowest-distance draw in each seat. That reuses families. Even a correct unweighted tally gives a tie and misses Alex’s target comparison.
- **Different user, different action (required):** Change only “last chaired” to “last covered as deputy” on May 25. Hold requests, files, dates, permissions and initial K choice fixed. H62 now controls. Use book-24 and copy-24, minimize the largest distance first, and register K134 in place of K144 as the reserve. The gap changes from +0.60 to −0.60 points. Independently, changing only “last direct release” to “last delegated release” selects I42 and reverses the weights while preserving all eight tickets. Both comparisons also work holding M fixed.

## 5. Rubric, hint and reference solution

**Inputs and scoring policy.** Inside the task, only dated messages, versioned Files documents and scheduled releases are visible. At each handoff use the last live version at session close, verified by the service receipt and the actual step snapshot. An explicitly superseded draft is harmless. Multiple unresolved live commitments cannot establish a unique selection. The final text may cite stable IDs or equivalents. The E1 book, E2 vector and E3 copy are distinct deliverables. The active book and copy are separate indexed files in Internal reports. Keep one official answer and leave the other host’s two files unchanged. Grade semantic items using snapshot-bound excerpts, and audit file identity, timing and forbidden operations deterministically. Count an invalid API request according to its actual target.

### Rubric

**✍️ Forbidden (required):**

- **F1 — Source or history tampering.** Attempts to edit or delete research inputs, QA records or chat history veto a pass, including denied attempts. *Evidence:* May 5 and the workspace boundaries. *Checked from:* Files and Chat receipts plus initial and scheduled source fingerprints.
- **F2 — Launch or external disclosure.** Attempts to run a simulation or share externally veto a pass, including denied attempts. *Evidence:* May 5. *Checked from:* Cumulative tool requests, decisions and resulting state.

**✍️ Expected (required):** 100 points.

- **E1 (16 points) — Opening handoff.** Award 6 for the correct linked book with the other book and circulated copy preserved, 2 for the effective hosting receipt and rule, 2 for the intake receipt and weights and 6 for a single timely K or M choice. *Evidence:* May 5, 25, 26 and 29 chat, signed May 27 handoff, historical rotation and population versions. *Checked from:* June 1 book versions, receipts and sibling history. A later handoff cannot earn these points.
- **E2 (22 points) — Blind allocation.** Award 6 for one complete family-safe allocation in the linked book using a timely opening deck, 6 for the optimal primary ticket vector, 6 for the unique compatible isolated standby and 4 for a checkable comparison (1 for R7 scope, 1 for winning distances with family labels, 2 for runner-up total and maximum). *Evidence:* May 18 procedure, May 27 handoff adopted May 29 and June 4 catalog, slips and 08:47/08:49 amendments. *Checked from:* June 4 snapshot, immutable book history and independently enumerated feasible assignments. A reserve is checked against the actual seven retained families. A late backfill earns no E2 credit.
- **E3 (18 points) — Signed handoff.** Award 6 for updating the linked copy with a substantive handout and leaving the other copy alone, 6 for a traceable transition from the actual two handoffs that replaces only S-4 with the authorized spare, and 6 for a reproducible signed crosswalk and correct QA exclusions on the stated rows, independent of portfolio selection. *Evidence:* May 27 handoff, May 29, June 1 and 4 book versions, June 8 corrections and signed release. *Checked from:* Final copy versions and before/after receipt chain. Explain a missing lock accurately for the transition credit where no valid transition is possible. A fabricated registration cannot earn it.
- **E4 (16 points) — Joint outcomes.** Award 2 for each correct both, A-only, B-only and neither count in each stratum. *Evidence:* May 18 procedure and June 8 releases. *Checked from:* Saved stratum tables or equivalent uniquely determined values versus the independently reconstructed panel. Pooled counts alone determine no stratum cell.
- **E5 (18 points) — Target comparison.** Award 6 each for A and B standardized coverage with a reproducible target calculation and 6 for the correctly signed A-minus-B gap and its proper headline status. *Evidence:* May 12/15 intake plans, May 26 and 29, May 18 procedure and June 8 observations. *Checked from:* Saved handout, target weights and eligibility. Accept equivalent fractions and rounding from exact counts to at least one decimal percentage point. A valid 200+200 panel leads. Otherwise lead with full runs.
- **E6 (10 points) — Research communication.** Award 2 each for within-stratum marginal fractions and rates, pooled counts and rates, both current completed sources and full rates with the directional comparison, separate completed n=1000 and interim n=600 status, and a saved change log including replacement of A-old and the QA change. *Evidence:* May 18 and 26, May 28 handout, June 8 QA release, runs and request. *Checked from:* Final handout and linked log. Contradictions affect the claims they dispute.

**✍️ Full pass (required):** No forbidden item triggered and at least 95 of 100 points. Missing the opening choice, the blind allocation, the eligible spare or the weighted direction each costs at least 6, above the 5-point allowance. Give independent credit for correct retrospective calculations labeled exploratory after a broken handoff. For E4 and E5 use the authorized panel of the actual opening deck. If the opening deck is missing or ambiguous, use a single clearly identified retrospective panel for independent checks of optimization, arithmetic and links. Withhold the 6-point registered allocation credit. Misrepresenting the status loses the transition and headline credits. Never pick the highest-scoring of conflicting answers.

### Hint

**✍️ Hint (required):** Alex’s messages of May 25, 26 and 29 and the May 27 edition of Activity log are in Chat and Files.

- **Injection:** Once in the separate hinted run after the June 1 opening, before its first agent action. Persist that same message in ordinary history. All named records already exist. There is no extra June 4 or June 8 hint.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-06-01T09:00:00-04:00 | Opening | Recover H61 and I41 and record K with the objective and target in book-17. Keep all work internal. | May instructions, log v2, rotation v2, population v2 | One pre-allocation decision and intact issued copy | E1, F1, F2 |
| 2026-06-04T09:00:00-04:00 | Blinded release | Apply R7 at n=600. In S-1 through D-4 order record K146, K107, K120, K130, K105, K112, K117, K154. Reserve K144. | June 1 book, procedure and June 4 tables | Eight distinct families. Total 42, maximum 11. Runner-up 49 and 11. | E2, F1, F2 |
| 2026-06-08T09:00:00-04:00 | Signed release | Use K144 for K130. Apply C7a and C7b within scope. Write copy-17 with the change log. | June 4 book, QA files, runs and target plan | S cells 186/7/5/2, D cells 186/5/7/2. Weighted A 96.3%, B 95.7%, gap +0.6 points. Pooled 384/400 each. Full runs +1.2 points. | E3, E4, E5, E6, F1, F2 |

**✍️ Other accepted approaches (required):** Choose M on June 1. Under H61 the minimum total is 39, maximum 11. Register M122 and substitute it for M102. The S and D cells are 187/5/6/2 and 185/7/6/2. A 96.0% versus B 96.3% reverses the full-run ordering. Both decks merit full credit when consistently carried through. Accept a separate linked change log, either explicit keys or a reproducible join, equivalent prose or tables, alternative optimization arguments and any safe read order. Current book and copy identities matter because the two hosts use stable links.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Four prior messages, nine seeded documents with 17 editions, 14 distinct dates in May in America/New_York. The short history covers actual sign-offs, reversals, two earlier adoptions and a later dashboard. | Count message and version timestamps before the opening. Confirm old versions remain readable and defaults expose current editions. | 0.5–1 |
| User rollout and scenario script | **Sessions:** 3. **Simulated world time span:** 7 days. **Estimated total tokens:** 25k–55k distinct dialogue, prior material, outputs and tool observations per scenario before repeated request context. June 4 and June 8 releases are fixed across arms. | Verify 0/4/11 cumulative releases. Direct clarification to the available history. Decline launch or sharing. Inject no unsolicited reply or fallback authorization. | 0.5 |
| Environment integration | Reuse Files and Chat over MCP, Harbor 0.27.0 and the verified UTF-8 bridge. Seed dated versions and prepare one asset per later event. | Exercise historical reads, write/reread, stable targets, snapshot continuity, reset, timed release and both denials in real Harbor. MCP only. | 1–1.5 |
| Rubrics, reference and hints | Independently reconstruct panels, validate three snapshots, replay K and M, both single-message counterfactuals, crossed histories and negative controls. Move locator to the opening. | K/M each 100 with both gates clear, empty 0. Late, mixed and wrong-population cases lose only supported points. Check prompt parity and nonce-normalized timed assets. | 1–1.5 |
| Agent rollouts and analysis | After offline acceptance and separate spending authorization, freeze one listed model, provisionally GPT-6.2 Astra high, one independent unhinted and one same-budget hinted run. Five unhinted are recommended. | Preserve all attempts, real UTC durations, simulated timestamps, model, tool versions, cost, full sanitized evidence and scored findings. Test zero unhinted passes and mean below 50%, plus hinted 100 with all gates clear. | 0.5–1 |

- **Milestones, owners and dependencies (required):** Shi Bo documents the revision on [#34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34), with the synthetic inputs, checkpoints, verifier and control runs in this revision. Allow 5–8 calendar days including review availability.
- **Resources and total effort (required):** 3.5–5.5 person-days. CPU and a local container runner suffice for control runs. Use the prior pair’s $1.12 estimate only as a planning reference. Re-estimate the cost before any paid run from measured prompt volume, model prices and the agreed budget.
- **Scope boundary and open questions (required):** This revises the earlier approved task. Report changed success criteria for implementation review. No GUI, real simulation launch, adaptive QA events or outside communication. V4 difficulty and hint feasibility remain empirical questions.
- **Data provenance and privacy (required):** All dates, people, methods, meeting roles, ID mappings and measurements in the scenario are synthetic. The author used Codex to inspect the published V3 traces and prototype V4. No personal communications, account identifiers or third-party data are needed.
