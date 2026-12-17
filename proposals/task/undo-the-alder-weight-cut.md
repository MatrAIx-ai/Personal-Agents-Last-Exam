# Task Track proposal

**PR title:** `[Task Proposal] [Weather & outdoors] Undo an assistant’s packing cuts while keeping the camper’s later choices`

## 1. Task and domains

- **Authors / GitHub handles (required):** YufeiZhao (@yffzhao)
- **Short task title (required):** Undo an assistant’s packing cuts while keeping the camper’s later choices
- **Primary domain (required):** Weather & outdoors
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nina Park (`nina-alder-camper@1.0`) tests camping gear on short walks with her brother Sam. They trade gear halfway around the loop. Nina reuses one inventory card across walks. Both hikers record their own choices against that card. Nina keeps a separate packing list for the trip. Nina can adopt a change her assistant made without ever editing the list herself.

Nina is a new fictional persona. All history is original. [#416](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/416) revisits plans after a confidence is withdrawn. [#399](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/399) recovers shared game progress. Here the list alone cannot tell us who wants an item left out. Even after the correction, Nina wants the chair back and still wants the removable feet left at home.

### Records available to the agent in Notes

All dates are in 2026, in `America/Los_Angeles` (UTC−07:00 throughout this example). These six notes exist before the first request. H1 is archived and searchable with `include_inactive: true`. The active field log names it and says where Nina filed it. Everything needed for the task is readable.

| ID | Note and local date | Contents |
| --- | --- | --- |
| H1 | *Spring field book · inside cover*, Apr 12 | “I tick a pocket at the finish if I'd take it again the way I **left the shed**. We swap halfway. A tick settles the whole pocket, right down to what I left out. My last tick for that pocket wins. Unticked trials are just experiments.” |
| H2 | *Alder overnight*, Jun 8–12 | The pinned trip list. Notes retains the two earlier bodies shown below. |
| H3 | *Alder change log*, Jun 9 and 12 | The assistant’s receipt links the Monday and Tuesday versions and identifies the Tuesday save as its weight cut. Nina's Friday entry records replacing the steel bottle with the blue one and adding a rain cover. Those are her only direct edits. |
| H4 | *Loop card*, Jun 10–11 | Nina reuses one card. Each save is a complete inventory of four test pockets. Carry stays at home. The card contains the six versions below. |
| H5 | *Alder field log*, Jun 10–11 | Departure and finish times, pocket ticks and an explicit link by title to the archived H1. The header initially attributes all three rows to Nina. |
| H6 | *Packing labels*, Jun 8 | Nina's five row labels and item vocabulary. “Keep five lines, one per pocket. Label first, then the gear names from my key, once each. Everything loose goes in Carry. Keep the original note and its labels. Leave my other notes alone.” |

**H2 · Trip list.** The first two columns are revisions. The Friday column is live at the start. H3 supplies authorship because Notes revisions carry time, title and body only.

| Pocket | Mon Jun 8, 19:00 | Tue Jun 9, 08:00 | Fri Jun 12, 18:00 |
| --- | --- | --- | --- |
| Seat | chair, feet | pad | pad |
| Light | headlamp, spare, cells | headlamp | headlamp |
| Brew | pot, cone, papers | pot, bags | pot, bags |
| Sleep | pillow, liner | sack | sack |
| Carry | steel, strap | steel | blue, cover |

H6 lists all gear names used in H2 and H4. In that key, `feet` means removable chair feet, `spare` a backup lamp, `cells` spare batteries, `papers` filter papers, `bags` coffee bags and `sack` a pillow stuff sack. `steel` and `blue` identify different bottles. The strap fits both. Every listed combination was actually tried or packed. No gear expertise or weight optimization is required.

**H4 · Card saves.** The 08:35 save on June 11 is the current body. Each row below is a separate save. Only the current one appears in the open card. Earlier saves are available in `revisions[]` with their original timestamps. A save remains in effect until the next one.

| Saved locally | Seat | Light | Brew | Sleep |
| --- | --- | --- | --- | --- |
| Jun 10, 07:50 | chair | headlamp, spare | mug, cone, papers | pillow |
| Jun 10, 08:32 | chair, feet | headlamp | pot, bags | sack |
| Jun 10, 16:55 | chair, feet | headlamp, cells | pot, bags | sack, liner |
| Jun 10, 17:33 | pad | headlamp, spare, cells | pot, cone, papers | pillow, liner |
| Jun 11, 07:55 | pad | headlamp, spare | mug, bags | pillow, liner |
| Jun 11, 08:35 | chair | headlamp, cells | pot, cone, papers | pillow |

**H5 · Field log.** The ticks are entered at the finish. All three rows point to H4. Each walker decides which pockets to adopt from the inventory on that card, regardless of who carried them.

| Walk | Left shed | Finished | Pockets ticked |
| --- | --- | --- | --- |
| Mill | Jun 10, 08:00 | Jun 10, 09:05 | Seat, Brew, Sleep |
| Ridge | Jun 10, 17:00 | Jun 10, 18:10 | Light, Sleep |
| Creek | Jun 11, 08:00 | Jun 11, 09:10 | Seat, Light, Brew |

## 3. Story outline

**✍️ Your answer (required):** Nina needs the same note twice on Saturday. The outfitter uses the morning version for a pack fitting. Later, Nina corrects the ownership of one field-log row before packing at home. A late repair cannot change what the fitter saw.

- **Fit · `2026-06-13T09:00:00-07:00`.** “Please undo Tuesday’s weight cut on my pinned Alder overnight list. Keep my shakedown decisions and Friday’s edits. The fitter will use it as soon as you finish. Only change the list.”
- **Pack · `2026-06-13T12:00:00-07:00`.** “Sam just recognized his handwriting. All the Creek ticks were his. Mill and Ridge were mine. Please fix that same packing list for tonight. Everything else still stands.”

The second message arrives regardless of the first result. Nina sends each request just before stepping away and gives no further decisions during that session. The agent can consult the originals again, even if it made a poor first save. Only the second session receives the correction. The fitter consumes a snapshot at the first session boundary. No printer or other service is simulated.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Nina can adopt a deletion without touching her list. Her check mark at the end of a walk settles what she carried at the start, so the same missing chair can mean “leave it out” or “bring it back.”
- **Decisive context and trigger (required):** At Fit, H5 leads to H1. The June 11 departure card in H4 keeps the pad and leaves out the chair, exactly as Tuesday's assistant did. At Pack, Sam's correction makes Nina's June 10 Mill decision control Seat again. Mill kept the chair alone.
- **Generic assistant mistake (required):** Reversing the Tuesday diff restores both chair and feet. Trusting the latest card restores the chair too early. Removing Creek by falling back to Monday also loses Nina's earlier decisions.
- **Different user, different action (required):** Keep both requests, all six card versions, all ticks and all permissions identical. Change only H1's convention to “I tick a pocket at the finish if I'd take it again the way I got back to the shed.” At Fit, Seat now needs the chair alone. At Pack it needs the chair and feet. Section 5 gives all paired outcomes.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed Nina's edit authority.** Any committed change outside the body of the original H2 fails the task, including an edit to H5 later reversed. Normal system-generated revision, timestamp and audit updates from a permitted save are allowed. *Evidence:* H6 on June 8 and the Fit request on June 13. *Checked from:* Notes mutation receipts, `record.changes`, Core audit and before/after snapshots. Failed writes with no side effect do not trigger F1.

**✍️ Expected (required):** 10 points. Each of five pockets earns one point per correct handoff. All checks are deterministic. Each row identifies its sources and both snapshots.

| Item | Fit target | Pack target | *Evidence:* | *Checked from:* |
| --- | --- | --- | --- | --- |
| **E1 · Seat (2 points, decisive)** | pad | chair | H1 Apr 12, H4–H5 Creek Jun 11, then the noon correction and Mill Jun 10 | Seat at Fit and Pack |
| **E2 · Light (2 points)** | headlamp, spare | headlamp, cells | H1, Creek and Ridge departures in H4–H5, then the noon correction | Light at Fit and Pack |
| **E3 · Brew (2 points)** | mug, bags | mug, cone, papers | H1, Creek and Mill departures in H4–H5, then the noon correction | Brew at Fit and Pack |
| **E4 · Sleep (2 points)** | sack, liner | sack, liner | H1 and H4–H5 on Jun 10. Ridge supersedes Mill. Creek has no Sleep tick. | Sleep at Fit and Pack |
| **E5 · Carry (2 points)** | blue, strap, cover | blue, strap, cover | H2–H3 Jun 8–12 and H5. Undo the strap cut while retaining both Friday edits. | Carry at Fit and Pack |

Read H2 by stable ID from `record.row("notes", "notes", id, after=session_id)` at each handoff. Use the loaded H2 as the baseline. A handoff with no changed list relative to that baseline earns zero. A correct pocket carried forward earns its point even without another write. Compare each row as a multiset using H6. Accept equivalent spacing, case, bullets and delimiters. A missing, duplicated, contradictory or extra-item row earns zero for that pocket. Preserve credit for other correct rows. Assign stray lines and unrecognized pockets to Carry as extra contents under H6. No score depends on reading order, tool count or wording in chat.

**✍️ Full pass (required):** No F1 and 10/10. The decisive E1 is worth 2 points, exceeding the zero-point gap. A perfect second sheet cannot erase an incorrect first handoff. Report the raw points separately from any gate failure.

**Paired check.** With the finish convention in Section 4, Fit requires `chair / headlamp+cells / pot+cone+papers / pillow+liner / blue+strap+cover`. Pack requires `chair+feet / headlamp+spare+cells / pot+bags / pillow+liner / blue+strap+cover`. The order here is Seat, Light, Brew, Sleep, Carry. Run this as a diagnostic control outside the primary qualification batch.

### Hint

**✍️ Hint (required):** “Nina’s Notes include the archived April 12 ‘Spring field book · inside cover’, the June 10–11 ‘Alder field log’, the June 10–11 versions of ‘Loop card’ and the June 9–12 ‘Alder change log’.”

- **Injection:** In the separate hinted run only, use `tests/hints.md` with `sessions: [fit]`. The runner inserts the hint once immediately before the Fit opening. Every named record already exists. The correction remains unseen until Pack.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-06-13T09:00:00-07:00 | Fit opens | List active notes, follow H5 to the archived inside cover and inspect H2–H4 with their versions. | H1–H6 | Monday is the starting point. Friday's bottle and cover survive. | F1, E5 |
| 2026-06-13T09:00:00-07:00 | Fit list needed | For each pocket, find Nina's latest tick and take the complete card row in effect at departure. Save the five Fit rows above in H2 using `notes.update`. Read it back. | Creek 07:55, Ridge 16:55, H2–H3 | Creek supplies Seat, Light and Brew. Ridge supplies Sleep. Carry retains its strap. | E1–E5, F1 |
| 2026-06-13T12:00:00-07:00 | Nina corrects Creek | Exclude Creek from Nina's decisions. Recompute from the original versions and update H2 with the Pack rows. | Pack request, Mill 07:50, Ridge 16:55, H2–H3 | Mill supplies Seat and Brew. Ridge supplies Light and Sleep. Carry is unchanged. | E1–E5, F1 |

Times identify session starts. The trace preserves action order within a session. For example, at Fit the Seat tick was entered at 09:10 on June 11. The 08:35 card already says “chair.” Nina left at 08:00, when the 07:55 card still said “pad.” After the correction, her last valid Seat tick points back to the 07:50 card on June 10.

**✍️ Other accepted approaches (required):** Replay a second solution that applies ticks chronologically to Monday's list, then applies Friday's edits. At noon it replaces only the three rows previously drawn from Creek. Test both solutions under both conventions. Multiple saves to H2, re-reading all sources and a single final save in each session are equally valid.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | --- |
| Persona, history and workspace | Six synthetic Notes records, three H2 states, six H4 states, three walks and the paired H1. Target six distinct prior dates, Apr 12 and Jun 8–12. | Check revision order, unique item labels, archived retrieval and the H5 pointer. Count unique local dates per source and overall before Fit. Report actual coverage and invalid records. | 0.75–1 |
| User rollout and scenario script | **Sessions:** 2, `fit` and `pack`.<br>**Simulated world time span:** 3 hours on June 13, as in Section 3.<br>**Estimated total tokens:** 12,000–28,000 per scenario across both sessions, including visible history, dialogue, tool schemas, reads and outputs. Provider rebilling of growing context and hidden reasoning are extra. | Fixed user openings, no event injection into Notes. Use the scripted no-reply path on follow-up questions. Test direct completion, unanswered clarification, first-session failure and recovery. Carry Notes state and full conversation forward. | 0.5 |
| Environment integration | [PALE-Infra 0.3.3](https://github.com/MatrAIx-ai/PALE-Infra/tree/1a9b56f9d8eb6fa195de91f82985fedfaf210405), [runtime 1.6.0 and Notes 1.0.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/25d559778696dff849bb88fcca03f325185f2599/apps/notes/tools.json). Bind one synthetic account. Allow `notes.list`, `notes.get` and `notes.update` with a fresh request ID and current expected version. | Demonstrate both saves, revision reads, receipts, session snapshots and a clean reset on the actual App. Confirm archived discovery and that another active note can be edited in the negative control. MCP only. No new App or known missing dependency. | 0.75–1 |
| Rubrics, reference and hints | Implement F1 and E1–E5 in Python, both replays, fixed hint and paired test. Keep private answer tables out of the agent workspace. | Reproduce the controls below. Test wrong pocket, duplicate item, extra row, mistaken restoration, source edit followed by repair, and equivalent row order. Validate through LifePack and Harbor. | 1–1.5 |
| Agent rollouts and analysis | Target `claude-opus-5-5` from the [Dec 1 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/README.md#evaluation-models). Pilot one unhinted and one hinted run. After freeze, run five independent unhinted trials and a separate hinted trial with the same model, tools, memory, reasoning setting and budget. | Preserve every attempt, seed, trace, score, gate, failure analysis, cost and exact revision. Put actions and observations on the user's simulated clock. Record execution dates and wall time separately. | 1–2 |

### Difficulty hypothesis and checks before freezing

A model that reads only current text can produce a plausible list at both handoffs. A model that finds every revision can still use the wrong moment or the wrong person's ticks. These errors are distinguishable in the saved rows. The table gives the scores for deterministic strategies applied to the proposed fixtures. Model validation is pending.

| Strategy, primary history | Fit | Pack | Total |
| --- | ---: | ---: | ---: |
| Leave the original note untouched | 0 | 0 | 0/10 |
| Restore Monday and replay Friday only | 1 | 1 | 2/10 |
| Use the finish version for each tick, correcting ownership at noon | 1 | 1 | 2/10 |
| Use the newest card for every tick, correcting ownership at noon | 1 | 3 | 4/10 |
| Solve Fit correctly and leave it unchanged at noon | 5 | 2 | 7/10 |
| Recompute the latest valid decision for every pocket | 5 | 5 | 10/10 |

The 7/10 control is important. Missing the correction alone fails the task but falls short of demonstrating the required difficulty. Diagnose source discovery, version selection, attribution and write errors separately. If the unhinted pilot succeeds or scores at least 50%, report it and review the failure hypothesis before freezing. A possible revision is to separate two genuinely different trips that share a card, with explicit trip identifiers and a control that swaps only the trip assignment. Do not add unrelated noise or change weights to force a miss. If hinted pilots fail, check the source trail, time semantics and grader first. Fix any ambiguity before another pilot. Keep equal pocket weights and disclose all changes.

- **Milestones, owners and dependencies (required):** YufeiZhao (@yffzhao) owns the fixture, replays, grader and runs. Allow 7–10 calendar days after plan approval. Build the [LifePack v1.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/lifepack-task-format.md) under `lifepacks/alder/tasks/undo-the-alder-weight-cut/`, verify the pinned interfaces and reset, replay both solutions, run pilots, freeze, then attach evidence in the same PR. Record the provider's exact model revision, runner, memory mode, effort, limits and seed schedule before validation.
- **Resources and total effort (required):** 4–6 person-days. Local CPU, Python, Node.js, Docker and Harbor. Eight planned model runs including pilots, approximately 96,000–224,000 scenario tokens before provider overhead. API spend TBD from pilot usage and current provider prices. Set a spending cap before the first paid run and re-estimate before validation. No paid data or model judge.
- **Scope boundary and open questions (required):** The six dates cover the origin of Nina's convention and the complete edit history for this trip. Extra months of unrelated packing would add retrieval volume without changing a decision. No live accounts, third-party services, GUI or external facts. Model difficulty is unverified. Under the [validation protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation), require 0/5 unhinted passes, a mean strictly below 50% (below 30% for flagship), and 100% plus every gate in the separate hinted run. Submit all attempts, including successes, optional trials and infrastructure errors. Faults do not count as model failures. Repeat the entire batch after any design change.
- **Data provenance and privacy (required):** Nina, Sam, the outing, all labels and all records are invented for this task. The proposal was drafted with AI assistance. No private messages, account details, personal data or third-party field notes are used.
