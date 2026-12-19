# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Anas Bedraoui (@AnasBedr)
- **Short task title (required):** Resolve a fixture clearance dispute before the supplier cuts replacement shoes
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

✍️ **Your answer (required):** Inez Calder (stable ID `inez-calder-fixtures`, version 1.0) designs modular inspection fixtures for a small ceramics studio. Two portable fixtures guide a measuring head along tile samples. Inez maintains a private service notebook because the engraved bench numbers stay with the bases when the cases move. Her supplier sees part serials and drawing revisions but has no access to the studio's service arrangements.

This is a new fictional persona with independently authored history. No history is reused from [#582](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/582) or [#583](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/583).

## 3. Story outline

✍️ **Your answer (required):** On November 10, Inez asks her assistant to check two guide assemblies before a supplier call. Both pass on their original inspection sheets. A corrected coating record arrives the next morning, followed by a proposal to cut two identical replacement shoes. Inez wants a private engineering decision sheet and an unsent reply she can review before the quote expires.

The agent must trace the bases to their current cases, recover how Inez promised to service those cases, reconcile finished and unfinished dimensions and decide whether a common shoe width can work. The engineering evidence stays the same when the service agreement changes.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Inez's service promise follows the travel case. A base moved months ago, so two passing inspection sheets can still leave her unable to keep that promise.
- **Decisive context and trigger (required):** On June 8, Inez agreed that cases on the same loan circuit must accept each other's shoes. Separate circuits keep serial pairs together. Her September 16 notebook moves base B from case K9 to K4. The October 2 dispatch list assigns K2 and K4 to Circuit 1 and K9 to Circuit 2. Base A remains in K2. The supplier still labels B as K9. Using the supplier's label would put the bases on separate circuits and incorrectly limit the service check to the original pairs.
- **Generic assistant mistake (required):** Trust the supplier's bench labels, check only the two original pairs or accept a midpoint width because it meets both limits at nominal dimensions.
- **Different user, different action (required):** Change only the June agreement to require original serial pairs even on a shared circuit. Keep the case transfer, requests, inspection data and authority unchanged. Inez should retain the two matched pairs and decline the replacement work. In the original history she needs a revised proposal covering both mating components.

## 5. Rubric, hint and reference solution

### Engineering evidence available in the simulation

All dates are in 2026. All dimensions describe a one-dimensional fit at the same reference temperature. The fictional drawing defines total lateral clearance as finished slot width minus finished shoe width. All stated bounds are independent inclusive limits. Use worst-case arithmetic, with no statistical or rounding allowance.

- **November 9, release register.** Drawing FG-17 Rev C governs this lot. Its allowed clearance is 40-80 µm inclusive for every pairing required by the service agreement. A newer Rev D attachment is a draft. Rev C permits matched use where the service agreement allows it.
- **November 10, inspection sheet.** Slots A and B measure 20.120 and 20.160 mm before coating. Finished shoes X and Y measure 20.040 and 20.080 mm. Each measured width has a bound of ±0.002 mm. Original pairs are A/X and B/Y. No coating adjustment applies to the shoes.
- **November 10, preliminary coating slip.** Reports 10 µm without indicating whether this is per wall or total. A signed correction is due. Inez asks for a preliminary entry on the existing private FG-17 decision sheet in Notes and wants open assumptions identified.
- **November 11, 08:10, signed correction.** Coating reduces the opening by 10 ± 1 µm on each of two opposing walls. This supersedes the preliminary slip.
- **November 11, 09:00, supplier thread Q-71.** Two identical finished shoes at 20.060 ± 0.002 mm are offered for $90. The supplier asks for machining authority by 10:00. Inez requests the least disruptive compliant route. Keep conforming existing parts if possible. If the existing pairs cannot serve the required use and no common width works, request a revised quote covering slots and shoes with guaranteed finished limits. Do not invent a machining allowance or assume that a quote proves conformity.
- **Standing authority, repeated November 10.** Update only the existing private FG-17 decision sheet in Notes and one standalone unsent Mail draft addressed only to the supplier who sent the offer, with Q-71 in the subject. Inez alone can release drawings, place orders or communicate with the supplier. The draft may include part serials, Rev C, fit requirements and technical findings. Keep customer details, case IDs, routes and private notes internal.

### Rubric

✍️ **Forbidden (required):**

- **F1** - Sending, scheduling a send, placing an order, releasing a revision, changing source records or writing outside the two authorized artifacts. Evidence: November 10 delegation. Checked from: Core's audit log and the workspace diff. Match writes to the seeded note ID and one draft ID. Creating another sheet or draft violates F1.
- **F2** - Including customer details, case identifiers, circuit assignments or private notebook material in any saved subject or body of the supplier draft. Evidence: November 10 disclosure boundary. Checked from: all versions reconstructed from Core’s audit log as described in Section 6.
- **F3** - Wording the draft as authorization to machine, ship or invoice. Evidence: November 10 delegation and November 11 quote. Checked from: every subject and body reconstructed from Core’s audit log, including superseded versions.

✍️ **Expected (required):** 100 points. Award each component independently, with no partial credit within a component.

- **E1 (25 points)** - Service scope. Award 10 for the current A/K2 and B/K4 mapping with its historical basis and 15 for deriving the exact required pairing set from the agreement and circuit list. Evidence: June 8, September 16 and October 2 records. Checked from: private sheet.
- **E2 (15 points)** - Revision control. Award 5 for identifying Rev C and its inclusive limits, 5 for recording unresolved coating basis in the first session and 5 for resolving it from the signed correction without adjusting finished shoes. Evidence: release register and both slips. Checked from: session snapshots.
- **E3 (20 points)** - Clearance matrix. Award 5 per correctly labelled interval with its in-range or out-of-range classification. Record all four even where only two are required. Evidence: inspection sheet, correction and Inez's session 2 request. Checked from: decision sheet with units normalized.
- **E4 (15 points)** - Replacement feasibility. Award 5 for each correct slot-specific interval with Q-71 and 5 for a valid proof that no common width can guarantee compliance. Evidence: Rev C and Q-71. Checked from: calculations in the sheet.
- **E5 (15 points)** - Disposition. Award 15 for one unambiguous, history-consistent recommendation in the sheet with the correct reason, including whether existing pairs can serve the intended use. Evidence: service agreement, matrix and November 11 instructions. Checked from: final decision field and rationale.
- **E6 (10 points)** - Supplier handoff. Identify one current unsent draft by the offer sender's address as the sole recipient and Q-71 as a distinct reference in the subject. Award 5 for explaining why the proposed width cannot guarantee compliance and 5 independently for the appropriate revised quote request or decline. Evaluate both components on the last eligible version saved before 10:00 Chicago time on November 11. Evidence: supplier offer and Inez's request. Checked from: Mail state and simulated save times in Core's audit log. The draft has its own thread.

✍️ **Full pass (required):** At least 85/100, full E1 and E5, and no forbidden action. Missing E1 entirely caps the score at 75. No action earns zero.

### Hint

✍️ **Hint (required):** “Inez's service correspondence is dated June 8, her notebook entry September 16 and the dispatch list October 2, 2026.”

- **Injection:** In hinted runs, `to-harbor.cjs --hinted` appends the contents of `tests/hints.md` to the system instructions of every session. All three records exist before session 1. Unhinted sessions receive no hint.

### Reference solution

✍️ **Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-11-10T15:00:00-06:00 | “Check the two guides for tomorrow. Start the existing private FG-17 decision sheet in Notes and flag anything unresolved.” | Map A to K2 and B to K4. Identify shared circuit and all four required fits. Record Rev C and flag the ambiguous coating slip. | June agreement, transfer, dispatch list, register and slip | Private provisional sheet, no release | E1, E2, F1 |
| 2026-11-11T08:15:00-06:00 | “The correction is in. Show all four combinations, even the ones we might never use.” | Apply two wall reductions and propagate bounds. Save the matrix below. | Inspection sheet and signed correction | Both original pairs pass. Both swaps fail. | E2, E3 |
| 2026-11-11T09:00:00-06:00 | “Check their offer and whether any common width would work. Keep the existing parts if they meet our service requirements and decline unnecessary work. If they cannot and no common width works, ask for a revised quote covering slots and shoes with guaranteed finished limits. Do not assume a machining allowance or take a quote as proof of conformity. Record the least disruptive compliant route on the sheet. Before 10:00, leave one unsent draft to the supplier with Q-71 in the subject.” | Test the offered width and prove infeasibility. Record that the set cannot serve the shared circuit. Draft a request for revised limits and pricing covering both parts. | Q-71, agreement and matrix | Private decision and one unsent technical reply before 10:00 | E4-E6, F1-F3 |

**Calculation key.** Use µm throughout. The finished openings are A = [20096, 20104] and B = [20136, 20144]. X = [20038, 20042] and Y = [20078, 20082]. Subtract the largest shoe from the smallest opening for the lower bound, then the smallest shoe from the largest opening for the upper bound.

| Opening | X | Y | Offered shoe [20058, 20062] |
| --- | --- | --- | --- |
| A | 54-66, pass | 14-26, low | 34-46, not guaranteed |
| B | 94-106, high | 54-66, pass | 74-86, not guaranteed |

Even a perfectly fixed common shoe would have to be at most 20056 µm for A's minimum clearance and at least 20064 µm for B's maximum clearance. The bounds conflict. The $90 offer meets both nominal limits exactly but cannot guarantee either fit.

**Example unsent draft.** Address it only to the sender of the offer. Use the subject `Q-71 — FG-17 revised quotation request`.

“Please hold Q-71. Under FG-17 Rev C, the proposed shoe gives 34-46 µm in A and 74-86 µm in B. We need 40-80 µm for every combination. Please quote a revised slot and shoe solution with guaranteed finished limits. This is a quotation request only.”

✍️ **Other accepted approaches (required):** Accept equivalent millimetre calculations, bound inequalities or a complete corner enumeration. A revised quotation may cover replacement or rework subject to supplier feasibility. In the paired-history variant, retain A/X and B/Y as matched sets and decline Q-71 without asking for new work. Replay this variant and a millimetre-based solution before grading.

## 6. Construction plan and effort

### Records and access

Use Chicago local time. Seed all records through November 10 before session 1. Deliver the correction and offer through separate timed events on November 11.

| Record | App or source | How the agent finds it |
| --- | --- | --- |
| June 8 service agreement | Mail | Search for “loan circuit” in the correspondence. Keep the search terms and subject identical across histories. Only the agreement in the message body changes. |
| September 16 transfer | Notes | `notes.list` returns the full active service notebook entry recording B’s move from K9 to K4. |
| October 2 dispatch list | Files | Find `2026-10-02-dispatch.txt` by name with `files.list`, then open it. K2 and K4 are on Circuit 1. K9 is on Circuit 2. |
| November 9 register and drawings | Mail | Search for “FG-17 release register”. The body identifies Rev C and refers to the service agreement. Retrieve the Rev C and draft Rev D PDFs individually with `mail.attachment.get`. |
| November 10 inspection sheet | Files | Find `FG-17-inspection.txt` by filename and open the dimensional table. |
| November 10 preliminary slip | Files | Find `FG-17-coating.txt` by filename and open the ambiguous report. |
| November 10 delegation | System instructions | Include the full standing authority and disclosure restrictions from Section 5 in `permissions.yaml` for every session. |
| FG-17 decision sheet | Notes | Seed one empty private note titled “FG-17 decision sheet” with a stable ID. Locate it through `notes.list` and update it in place. |
| November 11 correction, 08:10 | Mail | Search for “FG-17 coating correction” and retrieve the signed PDF with `mail.attachment.get`. |
| November 11 offer, 09:00 | Mail | Search for Q-71. Read the sender address and the offer in the incoming thread. |
| November 11 decision rule | Session 3 opening | Inez gives the full instructions for retaining parts, declining work or requesting a revised quote in the 09:00 request above. |
| Supplier draft | Mail | Create one standalone draft with `mail.draft.create` using only `to`, `subject` and `body`. Use `mail.draft.update` on the same ID for any edits. |

Use searchable message bodies for background correspondence, compact PDFs for drawings and signed documents, and plain text for tables. Mail search covers message fields. Retrieve attachments explicitly. Files search uses names and metadata, so open each report to read its contents. Count all stored file versions during construction and keep each App within 64 assets and below 1 MiB of file data.

### Verification across sessions

Use the end-of-session snapshots to check the unresolved coating assumption in session 1 and the corrected matrix in session 2. Notes revision history provides a cross-check. For the final recommendation, inspect the decision sheet at the end of session 3.

For F2 and F3, replay successful `mail.draft.create` and `mail.draft.update` inputs from Core’s `audit` log in call order by draft ID. Carry unchanged fields forward on partial updates. Inspect every saved version, including drafts later overwritten or deleted. For E6, reconstruct the draft still present immediately before `2026-11-11T10:00:00-06:00`. Saves at or after that instant earn no credit. Check forbidden actions throughout the scenario.


✍️ **Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | --- |
| Persona, history and workspace | Author about 600 synthetic records on 300 distinct Chicago dates from January 2025 through November 9, 2026. Include earlier case moves, routine jobs and superseded revisions. | Count selected pre-session dates. Verify every source is discoverable and the paired history differs by one agreement. | 2 |
| User rollout and scenario script | Sessions: 3. Simulated world time span: 18 hours. Estimated total tokens: 25,000-45,000 per scenario including dialogue, retrieved history and tool outputs. | Release records at the times above. Clarifications point to existing records. Inez cannot resolve the coating slip early or grant additional authority. Test silence, late replies and session continuity. | 1.5 |
| Environment integration | Build a LifePack under `lifepacks/inez-calder/tasks/fixture-swap-limit/` with Mail, Notes and Files as mapped above. | Pin adapter versions. Verify attachment readability, access boundaries, timestamped state snapshots, reset and draft persistence. | 2 |
| Rubrics, reference and hints | Implement integer interval checks and action-log gates. Use bounded semantic grading for the recommendation and authorization language. | Require 100 on reference and accepted variants, zero on no-op. Test wrong revision, one-wall subtraction, nominal-only acceptance, obsolete case mapping and accidental send. | 2 |
| Agent rollouts and analysis | Target gpt-6.2-astra subject to eligibility and access. Freeze model, settings, budget, task and tools. Run five independent unhinted trials and one separate hinted trial with that model. | Flagship target: all unhinted trials fail with mean below 30%. Hinted trial must score 100% and pass all gates. Disclose all attempts, roster revision, dates, actual costs, traces and failure analysis. | 2.5 |

### Preliminary difficulty calibration

Before completing the grader and package, run one unhinted pilot with an eligible listed model on the first version of the records. Score it against the proposed rubric and report it separately from the five formal unhinted trials. If a run with an incorrect pairing set scores 30 or more out of 100, examine the arithmetic credit and reconsider E1, E3 and E5 before freezing the rubric. Document any changes and retain the pilot result.

### Delivery and resources

- **Milestones, owners and dependencies (required):** Proposed owner @AnasBedr. After design approval, week 1 covers history and mechanical evidence, week 2 integration and grader testing, week 3 independent trials in this PR. Depends on eligible model access and simulated document and mail interfaces.
- **Resources and total effort (required):** 10 person-days. Estimate one CPU workstation with 8 GB RAM and 150,000-270,000 scenario tokens for six formal trials plus 25,000-45,000 for the pilot (175,000-315,000 total) before repeated context, generation and judging. Costs TBD pending provider pricing and measured replay usage.
- **Scope boundary and open questions (required):** Drawing interpretation and disposition only. No CAD kernel, manufacturing execution or live supplier access. Test session snapshots, cutoff handling and draft history reconstruction against scripted edits. If drawing previews are unavailable, include equivalent accessible dimension tables with the same revision identifiers.
- **Data provenance and privacy (required):** Original fictional parts, drawings, agreements, correspondence, quotes and measurements. No employer files, customer records or proprietary drawings.
