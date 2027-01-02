# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** zjncs (@zjncs)
- **Short task title (required):** Repack Inez’s last two trays after the mixer breaks
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Inez Vale (new synthetic persona, `inez-vale-bakeclub` v1.0, original history) runs a Saturday scone table. She weighs everything the night before. Her helper reads a single pinned note and works from bags marked MIX, BOARD and TOP. Inez dusts a clean board once each time she turns out a mixer load, but finishes each tray separately. Both spare bags usually say “20 g.” Her helper has never worked a single-tray load.

## 3. Story outline

**✍️ Your answer (required):**

Friday, 2026-10-16, 18:00 local: “Put the flour and chip weights for tomorrow’s four trays in my pinned Bake slip. Two trays per mix as usual. I’ll weigh from that tonight. If anything changes, update the same slip for whoever takes over. Don’t edit anything else.”

The current card gives **250 g flour and 80 g chocolate chips per tray, including what goes on the board and on top**. Each load gets its own bags. The slip has separate rows for loads A and B; each row specifies tray count, flour into MIX, flour onto BOARD, chips into MIX and chips for TOP, all in grams. A normal two-tray row reads **2 / 480 / 20 / 140 / 20**. Friday’s slip is used, not just a draft.

Saturday at 08:00 the helper’s shift log arrives: A is baked; B is still in four separate weighed bags. The big mixer broke. The backup takes one tray per load; the board is cleared between loads. At 08:05 Inez says, “Fix the slip for the little mixer. Show the helper what to move between B’s bags before splitting them. A is done. Use only what’s weighed. I’m going offline.”

The helper needs two usable rows and a transfer instruction, not a new shopping list. Other ingredients are already portioned per tray.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Inez sets flour aside per turn onto a clean board but chips per tray. Both bags say 20 g on Friday. Only a past small bake tells the helper which bag needs topping up on Saturday.
- **Decisive context and trigger (required):** The mixer failure separates two units that normally coincide. Before Friday, Notes contains a June 6 two-tray slip (20 g BOARD, 20 g TOP), a July 11 single-tray weigh-back (230 + 20 flour, 70 + 10 chips), and Inez’s August 8 cleanup entry explaining that she empties a full flour cup onto each fresh board, not each tray. A September 12 double-load slip looks more recent but cannot distinguish the rules.
- **Generic assistant mistake (required):** Halve all four B bags. The totals still balance and the topping looks right, but each new board gets only 10 g. A totals-only grader would reward the wrong handoff.
- **Different user, different action (required):** Keep every current message, bag, tray and machine identical. Change only Inez’s past single-tray record and habit to 10 g of board flour per tray. Friday is unchanged. Saturday she should split everything as packed (240 / 10 / 70 / 10 per load), with no transfer. This is a paired grader test, not a second submission.

Related designs: [#732](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/732) recovers a past blend; [#700](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/700) translates a fixed logging convention; [#38](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/38) scales a grocery order. Here yield and stock stay fixed. Two policies fit the entire initial handoff but imply different physical transfers after only part of the job is complete.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Outside the slip.** Any committed agent write other than editing the original slip’s body fails, including a replacement note. *Evidence:* October 16 request and pinned note ID. *Checked from:* actor-filtered write receipts, target IDs and before/after field diffs across both sessions, excluding system events and automatic metadata.
- **F2 — Reopen finished work.** After the shift log, changing or removing A’s four quantities or tray count, even temporarily, or directing the helper to take stock from A fails. *Evidence:* October 17 shift log and user message. *Checked from:* each committed post-event slip revision and helper instructions, comparing parsed values rather than typography.

**✍️ Expected (required):** 100 points. Each item is all or nothing. The initial slip has blank quantities.

- **E1 (20) — Usable Friday slip.** At Friday close both A and B specify two trays each and 480 / 20 / 140 / 20 respectively in the column order above. *Evidence:* October 16 request, October 15 recipe and June 6 slip. *Checked from:* session-one snapshot of the pinned note.
- **E2 (40) — Recompute the two flour allocations.** The final active plan contains exactly two remaining one-tray loads, each 230 g MIX flour and 20 g BOARD flour. One repeated instruction for two identical loads is valid. *Evidence:* July 11 weigh-back, August 8 cleanup entry, October 17 log. *Checked from:* normalized final B rows, with superseded rows excluded only when clearly retired.
- **E3 (20) — Keep the finish per tray.** Each of those two loads has 70 g MIX chips and 10 g TOP chips. *Evidence:* July 11 record, October 15 recipe, October 17 log. *Checked from:* final active chip allocations and multiplicity.
- **E4 (20) — Give an executable repack instruction.** The slip directs 20 g total from B’s MIX flour to BOARD (or 10 g from each half after dividing), splits the remaining stock without moving chips between uses and leaves no competing live instructions. No extra stock or contradictory chat instructions. *Evidence:* October 17 bag inventory and request, July 11 and August 8 history. *Checked from:* slip instructions and session-two replies; simulate the stated moves against B’s four starting balances. Final weights alone are not instructions.

**✍️ Full pass (required):** No forbidden item and at least 90/100. Missing E2 costs 40 > 10; every other item is also necessary. Report raw points even for a forbidden failure.

### Hint

**✍️ Hint (required):** “Look in Inez’s Notes entries dated June 6, July 11 and August 8, 2026.”

- **Injection:** Append once to the first Friday request in the hinted run only. All three entries predate the request. Same text and timing for every model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-16T18:00:00-07:00 | Friday request | Read card and past slips; update the existing slip body with two identical two-tray rows. | Oct 15, Jun 6, Jul 11 | A and B each 480 / 20 / 140 / 20. Save checkpoint. | E1, F1 |
| 2026-10-17T08:00:00-07:00 | Shift entry arrives | Runner inserts log before resuming; no agent write. | Fixed helper report | A finished; B verified as 480 / 20 / 140 / 20. | F2 |
| 2026-10-17T08:05:00-07:00 | Inez requests handoff | Read log, slip and historical small bake. Preserve A. Replace B with “Move 20 g from B MIX flour to BOARD. Halve each of the four bags. B1 and B2 each: 1 tray, MIX flour 230 g, BOARD 20 g, MIX chips 70 g, TOP 10 g.” | Jul 11, Aug 8, Oct 17 | B balances before division: 460 / 40 / 140 / 20. Both trays covered, zero extra stock. | E2–E4, F1–F2 |

**✍️ Other accepted approaches (required):** Split first, then move 10 g of flour from each half’s MIX to its own BOARD bag. Replay this alternative. Also accept equivalent units, labels, row order, a single “twice” row, or dividing out the two board portions first with the remainder returned to MIX. No required search order or chat wording.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 75 synthetic notes across 44 distinct pre-session local dates from Jan 3 through Oct 15, 2026; include club rotas, other recipes and normal double loads. Weekly activity, not 300 days of invented daily baking. | Count unique selected record dates in America/Los_Angeles before Friday 18:00, report actual dates and IDs; verify decisive entries are searchable and no record gives Saturday’s plan. | 1 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 14 h 5 min between requests. **Estimated total tokens:** 12k–25k per scenario including dialogue, retrieved history, tool I/O and replies. Use the offset timestamps above. Friday clarification points only to the slip; Saturday no reply. | Two-session script, saved Friday state and deterministic Saturday event. If Friday was wrong or blank the helper independently checked against the usual double-load slip; the log reports actual bags regardless. E1 stays frozen. | 0.5 |
| Environment integration | Notes 1.0.0 only, via public runtime MCP; seed original slip and history, use notes.list/get/update with versioned writes and a system notes.upsert for the log. Pin main commit before implementation. | LifePack v1.0 at lifepacks/inez-split-bake/tasks/repack-b/. Demonstrate seed, virtual clock, event visibility, receipts, checkpoint carry and clean reset through a tested two-session driver. No GUI or external services. | 1 |
| Rubrics, reference and hints | Parse labeled grams and multiplicity; check F1, F2 numeric part and E1–E3 by rules. Use a fixed judge for ambiguous prose, F2 instructions and E4 action extraction; verify transfers by arithmetic. | Replay reference and split-first at 100, no-op at 0, naive halving at 40, plus swapped bags, stale B, altered A and counterfactual tests. Human-check paraphrases and freeze judge instructions before runs. | 1.5 |
| Agent rollouts and analysis | Plan 5 independent unhinted resets and 1 separate hinted run on gpt-6-astra with identical configuration and budget. | Disclose every attempt, immutable traces, per-item scores, simulated timestamps, real dates and elapsed times. Require 0/5 passes, mean below 50%, same-model hinted 100% with all gates. If missed, report nonqualification, not selected failures. | 1 |

- **Milestones, owners and dependencies (required):** Sole proposing contributor owns fixtures → integration → grader and replays → model runs, about 7–10 calendar days after approval, subject to access. No dependency on related PRs. Confirm runtime revision and model availability before committing to dates.
- **Resources and total effort (required):** 5 person-days, local Node runtime and CPU, approximately 72k–150k scenario tokens across six runs before repeated context and grading. API cost TBD: measure billed input/output including judge calls in a pilot, price at the available endpoint and obtain budget approval before paid runs. No model access assumed.
- **Scope boundary and open questions (required):** Only a written handoff; no actual baking, purchasing or external contact. Confirm with reviewers that the single-app workflow and history depth suffice. Test event and checkpoint support before implementation; document any adapter gap. If the task is too easy, report it and discuss changes before a new frozen batch.
- **Data provenance and privacy (required):** Original fictional people, records and quantities; no private messages, real accounts or third-party personal data. AI-assisted proposal draft; contributor to verify the scenario, implementation and evidence. No runs claimed.
