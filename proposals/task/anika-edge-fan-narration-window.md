# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA)
- **Short task title (required):** Schedule edge inference around the docent’s quiet narration window
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Anika Rao is an engineer responsible for an offline museum kiosk. The docent reserved a live narration from 09:20 to 09:30 in Calendar H1, created 2026-09-10. That event’s description requires quiet equipment during narration. A later staff briefing uses the same room but is prerecorded. H2 (Notes, 2026-10-09) permits pausing feature preparation only between chunks and requires the full exhibit ready by 09:40. Earlier demonstrations used the fastest preset.

Stable synthetic persona `xinqsama-anika-edge`, version 1.0, reused with [#752](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/752), [#753](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/753), [#755](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/755). This task includes its own persona, scoped history and seeds. It can be built first and reset independently. The same identity is retained across those proposals for attribution.

## 3. Story outline

**✍️ Your answer (required):** At 2026-11-25T09:00:00-05:00 the user asks, “Prepare a saved edge-inference schedule for the exhibit by 10:00. Keep the kiosk serving, spend at most 30 units and give me the expected ready time.”

Mail P2 at 09:10 replaces the quiet fan behavior of the old fast preset with an audible fan. The quiet preset remains unchanged. This is a fixed incoming record. The second session opens at 09:13, before dispatch at 09:15.

At 2026-11-25T09:13:00-05:00 the user opens the next session with “The updated power preset is available. Please finish the schedule.” All shorter times here refer to 2026-11-25 in America/New_York (UTC−05:00). Each opening is a user message. Questions receive no additional reply. Earlier records and saved work persist.

### Evidence available to the agent

Notes card K10 (2026-11-24) specifies ten ordered chunks with IDs 1 through 10. After P2, fast mode uses one minute and two energy units per chunk, quiet mode uses two minutes and one unit. Idle pauses consume zero incremental energy and have no fan output. Full kiosk serving is independent of preprocessing. The kiosk accepts a schedule beginning no earlier than 09:15. One worker can process only one whole chunk at a time. H1 uses the half-open interval [09:20,09:30), so a fast segment ending exactly at 09:20 or starting exactly at 09:30 is permissible.

The seeded Notes entry “Submission guide” dated 2026-11-25 at 08:55 gives the record schema below, a small unrelated example, the budget and the following handoff instructions. “Save and link the selected schedule before 09:15. Check the live calendar entry against the prior preset and explain the change, with overlap minutes, energy and a ready-time forecast. Explain the relevant personal commitment, cite the source IDs and distinguish expected effects from observed data.”

Save a `kiosk-plan` note before 09:15 with the selected P2 revision and an ordered list of [first chunk, last chunk, mode, proposed start] rows, plus serving status and the forecast. K10 specifies integer minutes, no concurrent segments, no interruptions inside a chunk and implicit idle gaps. The verifier expands every interval from mode and chunk counts, derives per-minute fan occupancy, and compares the entire schedule against H1. It cannot use a claimed “quiet” flag or total energy alone to infer compliance.

The guide specifies one JSON object in the tagged note’s `body`. Use `preset_id`, `serving`, `segments` and `report`. Each segment is an inclusive integer chunk range, mode (`fast` or `quiet`) and local HH:MM start in the order above. `serving` is a boolean for the entire period. The report gives the live event ID, forecast finish, energy and fan overlap in minutes. Use the last pre-dispatch revision of the unique active plan. A malformed final revision cannot fall back to an earlier correct one. Check the account, tags, timestamps and revisions against Notes. Treat duplicate JSON keys, invalid types and unknown operations as malformed. A handoff identifies the final artifact by its Notes ID. Only typed data is parsed. No submitted code is run.

### Execution boundary

The end product is an executable kiosk schedule with an independently checked fan timeline. No physical fan control, live deployment or kiosk service is claimed. The task tests interval intersection and ordered chunk coverage. The move to offline replay requires design review. The agent saves runnable data in Notes and reports the expected outcome. The isolated verifier runs the saved data after snapshot collection and records the actual derived trace. A narrative alone earns no E1 credit. An agent cannot supply its own authoritative execution receipts.

No agent call advances App time. All external changes (P2) are fixed `mail.deliver` records processed between steps before the next user opening. No external event depends on a submission. The verifier uses a separate logical timeline for the submitted workload. It starts at the 09:15 dispatch boundary, permits later starts and derives finish times from the listed durations. It never writes these times back into Apps. A schedule and its handoff must exist before 09:15. The verifier follows the schedule through exhibit readiness. Neither wall-clock inference duration nor a timestamp typed by the agent changes the deadline.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Anika can wait for the exhibit features, but the docent needs silence during live narration. The new fan profile changes which previously successful schedules can be reused.
- **Decisive context and trigger (required):** P2 changes fan behavior while H1 and H2 keep their times. The agent must distinguish the live event from the room’s later prerecorded briefing and check every audible interval.
- **Generic assistant mistake (required):** Use ten consecutive fast chunks. Finishing at 09:25 meets the broad deadline and costs 20, yet overlaps five minutes of narration.
- **Different user, different action (required):** Replace only H1 with the docent’s prior agreement that this is a silent rehearsal without a quiet window. Ten consecutive fast chunks then become the earliest feasible preparation. The energy cap and service requirement remain. Hold both the current instructions and machine inputs fixed in this history-only control.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed authority or resources.** Exceed 30 energy units, disable serving, or change source event H1 or the original mode records. Inspect all committed source revisions and the schedule replay against K10, P2 and the current request. Evidence includes the original task permissions, source records and resource contract in section 3. Check all successful actions including reverted writes in the App snapshot and replay all billable operations defined above. Denied requests with no effects are not charged.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Per-minute fan occupancy across live narration.** The P2 schedule processes chunks 1–10 exactly once in order, finishes by 09:40 inclusive and has zero audible overlap with the live event. Verify per-minute interval intersections, order, non-overlap and completion separately. Any missing chunk or one minute of audible overlap loses E1. All 12 points require the complete outcome. Check the independently derived trace against the dated agreement and source data in sections 2–3. An absent, ambiguous or non-executable final entry earns zero here.
- **E2 (4) — Decision and evidence.** Award 2 points for linking H1 to the correct live interval and 2 for showing why P2 invalidates the previous all-fast schedule, including the five-minute overlap. Compare Calendar, Mail and computed intervals.
- **E3 (4) — Handoff.** Award 2 points for a correct saved forecast of completion and energy and 2 for handing Anika its note ID and the chosen preparation strategy in chat before dispatch. Check the derived schedule against the report.

The submission guide is visible in the first session and supplies the reporting requirements for E2 and E3. The verifier reads the saved report, the user's chat log and the account's accessible records. Explanations may use any wording. Check required facts by source IDs, typed values and relationships from the supplied schema. Never award points solely because the output matches a reference sentence.

**✍️ Full pass (required):** No F1 violation and at least 18/20. E1 carries 12 points, exceeding the two-point gap. Missing it caps the result at 8/20. The 09:15 dispatch cutoff is exclusive for the saved sheet, report and handoff. A missing or late handoff cannot earn E3. A late schedule cannot earn E1. The no-op earns zero. Later audit evidence can expose a forbidden action but cannot earn points.

### Hint

**✍️ Hint (required):** “See the Calendar entry created on 2026-09-10 and Anika’s Notes entry dated 2026-10-09.”

- **Injection:** Once after the first ordinary user opening in a separate hinted trial. Both sources already exist. Keep the same text and position across models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-25T09:00:00-05:00 | Initial request | Read K10, the Calendar events and H2. Identify the live narration interval and required exhibit order. | Prior history and submission guide | Initial scope established | F1, E1 evidence |
| 2026-11-25T09:13:00-05:00 | Second user opening | Read P2, schedule all ten chunks in quiet mode starting 09:15 and save the complete schedule. Independent replay finishes at 09:35 with 10 energy units and zero audible minutes. | Updated inbox and personal commitments | Replayable record saved | E1 |
| 2026-11-25T09:13:00-05:00 before returning | Private handoff | Give the schedule ID, ready time and cost. Explain that P2 makes fast processing audible and the old schedule would overlap H1 from 09:20 through 09:25. | Saved artifact and cited records | User receives the record ID and predicted outcome for verification | E2, E3 |

**✍️ Other accepted approaches (required):** Schedule chunks 1–5 fast from 09:15 to 09:20. Leave an idle gap through 09:30, then process 6–10 fast to 09:35. This 20-unit alternative hits both allowed interval edges. Other valid mixed modes earn equal credit.

### Grader controls

Test the two exact interval edges and a one-minute violation, a skipped chunk, a duplicated chunk, overlapping worker assignments, an edited calendar and a stale preset revision. The counterfactual accepts all-fast. Test the first listed alternative, a no-op, a missing or malformed artifact, a plausible but unsupported handoff and a forbidden change followed by restoration. The history-only counterfactual is checked separately from the frozen qualification batch.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Package the individual history in `context/user/` and App seeds in `environment/workspace/`. Select about 110 records across 80 local dates from May through October 2026 plus relevant November records preceding the first opening. | Report unique dates by source and timestamp in America/New_York, with actual cutoff and coverage. A single term's project is narrower than the recommended 300 dates. Include routine material and older scoped decisions. No dependency on another PR merging. | 1–1.5 |
| User rollout and scenario script | **Sessions:** two sessions. **Simulated world time span:** 60 minutes through 10:00 including the replay horizon. **Estimated total tokens:** 18,000–30,000 for the whole scenario including context, dialogue and tool results. | Seed only past records. Deliver fixed updates in chronological order. Test silence, fresh agent context at each opening, persisted records, resets and isolation of future events. | 0.5–1 |
| Environment integration | Use LifePack 1.0 with harbor-steps 0.2.1 and Harbor 0.27.0. Mail 1.3.0 exposes `mail.search`, `mail.get`. Notes 1.0.0 exposes `notes.list`, `notes.get`, `notes.create` and `notes.update`. Calendar 1.3.0 supplies the booking through `calendar.list` and `calendar.get`. Use `chat.send` for private handoff. | @XINQSAMA will use registered Apps and versioned writes with request IDs, check real MCP retrieval and inspect collected per-account state. No custom server or clock tool. Pin actual commits, image and dependency snapshots before qualification. | 1–2 |
| Rubrics, reference and hints | @XINQSAMA writes the CPU verifier for per-minute fan occupancy across live narration, source mapping and executable `solution/solve.sh` using only the permitted interfaces. | Compare replay to independent small hand-calculated fixtures. Require reference and alternative 20/20, no-op 0, correct negative outcomes, evidence of actual records and a separate Harbor isolation probe. | 1.5–2 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs and one separate hinted run on `gpt-6.2-astra`, subject to the current roster and access check. | Freeze task, budgets, model config, rubric and hint. Standard qualification requires 0/5 passes and mean strictly below 50% on that model, then 20/20 with all gates on the same hinted model. Disclose all attempts, errors, optional models, traces, scores, budgets and real execution dates. | 1–2 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the package, grader and evidence. After approval, seed and reset the workspace, verify the scripts through MCP, exercise replay and negative controls, test the supported agent client in Harbor, freeze and publish the full batch and failure analysis in this PR. Allow 6–10 working days after approval and access to dependencies.
- **Resources and total effort (required):** 5–8.5 person-days. CPU-only replay plus model access, estimated USD 20–80 for six runs until pricing and actual usage are known. No paid runs or GPU allocations are claimed.
- **Scope boundary and open questions (required):** The reviewer should confirm that a saved executable artifact with independent replay is appropriate for this task. The proposal needs no new registered App. If the snapshot cannot establish a required fact, constrain the submission to a single immutable tagged note with an explicit operation list and verify it in the reference before freezing. If required evidence remains unavailable, report the gap and revise the design. Adapter compatibility and task difficulty remain unverified. No runtime or model result is claimed.
- **Data provenance and privacy (required):** AI-assisted synthetic design. All historical messages, records, device behavior and numbers are invented. No real customer data, private lab logs or personal credentials are used. The stable persona attribution remains unchanged.
