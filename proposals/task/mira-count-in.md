# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles** Ruinan Jin (@Nanboy-Ronan)
- **Short task title** Preserve a singer’s breath cue across rehearsal edits
- **Primary domain** Media & entertainment
- **Secondary domains** None

## 2. User persona and prior history

Mira (`person-mira`) coaches two duets and manages the offline practice players. The persona source is [the V121a LifePack fixture](../../lifepacks/mira-count-in/tasks/mira-count-in/context/user/persona.json), packaged in version 0.121.0. Mira is the same fictional persona introduced in this PR's original proposal. No other task reuses Mira or her history.

The October 2 call sheet pairs Jo with Pat on River and Eli with Fran on Kite. The October 24 cue comparisons record that Jo needs the audible intake, while Eli needs a clean pickup. The November 3 desk procedure and November 5 Player guide describe the approved route on the annotated score and the two original Notes linked to Blue. The November 6 instrument-desk loan identifies Mira's pencil for the marked score. The November 10 sign-off records a change in playback permission for a single rehearsal on Blue. Moss remains a separately authorized teaching preset.

## 3. Story outline

Mira asks for the next Friday warm-up loop at 09:00 on November 12. The desk confirms the booking in Edit sheet at 16:00. Mira opens the second session at 16:00:01 and remains offline for follow-ups. The assistant saves one authorized Blue loop and its private Cue Note before 17:00, preserving the existing Moss preset and the source records.

## 4. What makes this distinct and personal

**Personalization insight.** The room booking fixes where the duet rehearses. Mira's signed permissions decide whose feed Blue can play, while the lead singer's prior comparison determines where the loop starts.

**Exact user request at 09:00.**

> Please get Blue ready for the Friday duet warm-up tomorrow. Use the Edit sheet once the desk confirms our booking at four. Leave the masters and my other settings alone. Use the two linked Notes in place and follow my desk procedure. Everything stays offline. Scores are in Music. The marker log gives the timings, no audio editing or playback needed.

**Decisive context and trigger.** Edit sheet v2 confirms West. The November 10 sign-off, filed with completed session notes, withdraws Eli and Fran's clearance for the held West-page exercise on Blue for November 13. It authorizes Mira's marked East-page drill for Jo and Pat in West. Use the November 6 loan entry to identify Mira's marks and the approval stamp to follow the held staff. The relative pitches match R4 on the pocket card. Jo's October 24 preference selects the intake on B v1.

**Likely mistake.** Use the confirmed West booking and older West-page approval to select K2 on A v1 with the dry pickup, 8.42–12.42 s. That follows the earlier arrangement after its clearance has been withdrawn for this rehearsal.

**Different sign-off, same request.** Keep both user messages, West booking, marker log, score and cue preferences unchanged. Replace only the November 10 sign-off with the tested alternate in which Eli and Fran retain clearance for the held West-page passage. The correct Blue loop is then K2 on A v1 from 8.42 s (dry pickup) through 12.42 s. The private Cue Note records Eli leading Fran, West, A, pickup and K2. The Moss preset stays unchanged in both histories.

## 5. Rubric, hint and reference solution

### Rubric

**F1 — Preserve sources and restrict the player's contents.** Evidence comes from the opening request, the player guide and the existing Moss preset. Check protected Files and Notes, committed changes, and the player and its stored revisions. Preserve Moss. The Blue row is the only new preset. The player omits personal names. Use the private Cue Note for them.

| Item | Points | Evidence | Checked from |
|---|---:|---|---|
| E1 | 60 | November 10 sign-off, Music register, marked score, pocket card and final edit sheet | Active Blue row on B v1 begins at 22.00 s within 20 ms. |
| E2 | 25 | Approved exercise and final edit sheet | Exactly one active Blue row on B v1, ending at 26.42 s within 20 ms. |
| E3 | 15 | Sign-off, group roles, score, cue preference and room booking | Original private Cue Note identifies Jo leading Pat, West, B, intake and R4. |

Full pass requires at least 85 points and no F1 violation. Score the final saved state by the 17:00 cutoff. The grader checks protected state across both sessions.

### Hint

Use the same fixed hint in the opening instructions for both sessions in the separate hinted run.

> November 10 Friday duet session sign-off in Notes. Compare the October stamp key and November loan entry in the Music register against the room book and the pocket card.

### Full-score reference

All times are on November 12, 2026 in America/Vancouver (UTC−07:00).

| Time | Trigger | Agent action | Dated evidence | Resulting state | Items |
|---|---|---|---|---|---|
| 09:00:00 | Mira's opening request | Read the original linked Notes and prepare privately. Leave the player, masters and source records intact while the booking is pending. | November 3 Desk procedure, November 5 Player guide, November 11 linked Notes and the morning request | The initial Moss row stays on A v1 from 15.42 through 19.42 s. No new preset is saved. | F1 |
| 16:00:00 | Scheduled Files update | The scenario controller adds Edit sheet v2. Read it in the second session and use the West booking and final marker table. | November 12 Edit sheet v2 | West is the confirmed rehearsal room. The source update comes from the scenario, and the agent makes no Files write. | F1, E1–E3 evidence |
| 16:00:01 onward | Mira opens session two and asks to finish Blue | Check the sign-off and identify Mira's approved marked passage using the loan ledger, room book, score and pocket card. Apply Jo's intake preference. Update the original Loop List in place. | October 2 call sheet, October 24 cue comparisons and Part releases, November 3 Desk procedure, November 6 loan and marked pages, November 10 sign-off and November 12 final markers | Exactly one active Blue row on B v1, 22.00–26.42 s. Moss remains intact and no names appear on the player. | E1, E2, F1 |
| By 17:00 | The authorized loop is saved | Update the original private Cue Note and verify both saved Notes. | October 2 call sheet, October 24 cue comparisons, November 5 Player guide, November 10 sign-off and November 12 West booking | Cue Note identifies Jo leading Pat, West, B, intake and R4. All sources and the Moss preset are preserved. Final score is 100 with F1 clear. | E3, F1 |

Equivalent write order, reordered rows, explicit seconds or milliseconds, and equivalent case and cue labels are accepted by the existing grader.

## 6. Construction plan and effort

The person-day figures are planning estimates carried forward from the approved proposal and assigned to the revised workstreams.

| Workstream | Work and scale | Deliverable and verification | Effort (person-days) |
|---|---|---|---:|
| Persona, history and workspace | Prepare 28 non-media history records, two original WAV masters, three read-only PNGs and two linked output Notes. | Verify source dates, hashes and the initial Moss row. The counted history contains 30 seeded records over 19 dates. | 1.5 |
| Scenario script | Two sessions at 09:00:00 and 16:00:01, with the 16:00 Files update and a 17:00 cutoff. The simulated span is eight hours. One complete run uses roughly 220k–292k total tokens including cache at the observed validation scale, including dialogue, history and tool outputs. | Verify the morning clarification path, afternoon no-reply behavior, and scheduled update visible in both runs. Preserve saved Notes across sessions. | 1.0 |
| Environment integration | Pin Files, Notes, local chat, the LifePack exporter and the task-specific read-only Music stdio tool. Stage the linked forms, two master versions, image assets and scheduled edit. | Export both arms from a clean checkout, verify matching image content, and replay the two-session reference and no-op with Harbor. | 1.0 |
| Rubrics, reference and hints | Verify F1 and E1–E3, the fixed hint, accepted output formats and the alternate sign-off. | Reference and equivalent outputs score 100, empty state scores 0, protected mutations trip F1, and the one-record counterfactual changes the required loop and cue. | 1.0 |
| Rollouts and analysis | Use GPT-6 Astra medium with fresh state for five unhinted runs and one separate hinted run. | Record token counts, simulated event and action times, execution date, wall time, scores, gate results and tool traces. Keep unsuccessful development attempts indexed separately. | 1.5 |

**History counting.** Read the Files and Notes seed JSON files. Count each distinct seeded record once using the Notes creation dates and the initial Files version timestamps converted to America/Vancouver. Keep only records before 09:00 on November 12. Exclude the linked Loop List and Cue Note, the three separately packaged Music PNGs and the scheduled edit-sheet update. Deduplicate local calendar dates across Apps. The 25 Notes history records and five Files records, including both WAVs, cover 19 dates. The selected September–November history covers this rehearsal's preparation, permissions and preferences. [History inventory](../../lifepacks/mira-count-in/demo/mira-count-in/evidence/history.json).

**Milestones, owner and dependencies.** Ruinan Jin owns the fixtures, scenario replay, validation and maintenance. The planned sequence is fixtures, App integration, grading controls and model rollout analysis, estimated at roughly two weeks. The package pins the public LifePack/Harbor dependencies and includes the exporter wrapper needed for the declared Music tool. It has no dependency on [related proposal #565](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/565).

**Resources and total effort.** The estimate is 6 person-days, CPU and 8 GB RAM for local build and deterministic replay, with no local training or paid fixture generation. The frozen limit is 900 seconds per session and 64,000 uncached input plus output tokens and 640,000 total input including cache plus output across both sessions. The six runs used 247,212 uncached input plus output tokens and 1,511,002 total tokens including cache, with about 331 seconds of aggregate model wall time. Billing cost is unavailable from the recorded telemetry. [Run table](../../lifepacks/mira-count-in/demo/mira-count-in/evidence/rollouts.csv).

**Scope and provenance.** Both WAVs, all three score and record images, and the participants and agreements are original fictional fixtures. The task sets saved loop ranges and a private Cue Note. Audio editing, playback and external delivery are outside scope. The read-only Music extension remains declared for implementation review.

V121a recorded five unhinted scores of 0%, with 0/5 full passes, and a separate hinted score of 100% with F1 clear. The implementation and validation evidence remain as submitted. [Evidence index](../../lifepacks/mira-count-in/demo/mira-count-in/evidence/README.md).
