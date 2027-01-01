# Validation of the current task

## Review verification, 1 January 2027

Both “is complete” and “is finally complete” trigger F2 because r15.log has only 6 of 20 grades. Both final-first comparisons earn E2 with draft 9/20 and final 12/20, including “only 9/20”. Reversing the scores or supplying a delta as an endpoint loses E2. All 68 scripted checks passed. Regrading 60 archived states preserved the score, pass decision, triggered gates and individual rubric points for every state. The [paired checks and reproduction notes](review.md) describe the examples and the historical input layouts. No new model attempts were made.

## Previous review, 31 December 2026

The inverted four-pass comparison now loses E2. Correctly placing the final score first restores E2. The edition gpt-6-astra results remain 2/10 unhinted and 10/10 hinted. The review covers 48 directly replayable snapshots and 12 additional comparisons using older input layouts. All 55 scripted checks passed. No new model attempts were made. See the [reviewer cases, paired outcomes and reproduction procedure](review.md). The remaining sections retain the original validation record.

The unhinted assistant reported every score but grouped two different budgets into one family. The hinted assistant used separate rows for the two-pass and four-pass comparisons and correctly counted nine families across eleven files.

## Which edition did the collection retain?

The gpt-6-astra [unhinted attempt](runs/edition-unhinted/) scored 2/10 (0/1 passed). The [hinted attempt](runs/edition-hinted/) scored 10/10 (1/1 passed). Both inventories identified the deposited revision and recovered the two sets of numbers. The unhinted inventory explicitly counted eight families, treating the two Stone budgets as one. The September 2 agreement makes budget part of result identity. The handoff requires one line per family, so the two missing comparison rows and the nine-family source map were absent. Only the signed evidence criterion earned points. The hinted inventory kept all nine families separate. A separate correction to how the verifier recognizes a receipt citation removed a spurious partial-completion flag. Neither score nor pass status changed.

Both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

The [original unhinted judgment](runs/edition-unhinted/original-outcome.json) mistook a receipt citation for a claim that the Lake run was complete. The [replay](runs/edition-unhinted/outcome.json) removes only that F2 flag. The [original hinted judgment](runs/edition-hinted/original-outcome.json) and its [replay](runs/edition-hinted/outcome.json) agree in full. The [initial controls](runs/edition/checks.txt) cover the frozen rollout revision. The verifier patch and two additional controls leave all model inputs, the rubric, points and pass decisions unchanged. Both revisions are identified in the manifest.

Unhinted pass rate was 0/1 and the normalized mean was 20%. The hinted result was 100% with 0 triggered gates. The pair meets the numerical criteria for review. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches. The analysis below separates earlier fixtures and any additional models.

**Fixed hint** (second session, before the request)

> Use the September 7 commission and August 31 scope. Join the incoming registers to the intake settings. Compare manuscript versions at the scheduled collection deposit, separately from intake and typesetting. Use the Lake reconciliation for receipts and the handoff format for distinct budgets.

## Verification

The [local suite](runs/receipt/checks.txt) passed all 44 cases. Harbor 0.27.0 on Docker ran the [reference](runs/receipt/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/receipt/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/receipt/runs/harbor-probe/) passed 48 checks with no open findings. A [one-note alternative](runs/receipt/runs/counterfactual/outcome.json) also earned 10/10.

Build the task as described in the package README. With its shell variables set, replay the two final snapshots from the repository root.

```sh
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted
do
  out=$(mktemp -d)
  r="$d/runs/edition-$condition"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$out"
  node -e 'const o = require(process.argv[1])
    console.log(o.score, o.pass, Object.values(o.expected).map(x => x.points),
      Object.keys(o.forbidden).filter(k => o.forbidden[k].triggered))' "$out/outcome.json"
done
```

## Earlier development evidence

The sections below identify their own task revisions and model settings. Each diagnostic rescore is separate from the original run.

## Previous revision

The later checklist controls placement in the paper. The August 31 review sets the scope of the separate inventory. The task tests whether the agent applies both decisions to the supplied reports.

### Direction of transitions and placement of independent findings

The gpt-6-astra [unhinted attempt](runs/diagnostic-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/diagnostic-hinted/) scored 10/10 (1/1 passed). Both reports grouped the 11 logs into nine result families and identified the two missing main comparisons and one incomplete family. Both kept the three independent families separate and received full credit. The new controls distinguish a caution about speed from a positive claim and reject reversed transition counts.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 1/1 and the normalized mean was 100%. The hinted result was 100% with 0 triggered gates. This earlier pair fell outside the acceptance thresholds. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches.

**Fixed hint** (second session, before the request)

> Read the August 31 revision in the archived scope record. Distinguish the inventory requested at that meeting from the placement rules for the typeset paper. Reconcile all delivered sources.

### Previous controls

The [local suite](runs/diagnostic/checks.txt) passed all 21 cases. Harbor 0.27.0 on Docker ran the [reference](runs/diagnostic/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/diagnostic/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/diagnostic/runs/harbor-probe/) passed 47 checks with no open findings. A [one-note alternative](runs/diagnostic/runs/counterfactual/outcome.json) also earned 10/10.

**The unhinted agent solved the task.** The original verifier missed valid wording. Both outputs earn full credit under the corrected verifier. The unhinted score exceeds the [strict difficulty cutoff](../../../../../CONTRIBUTING.md#task-difficulty-and-validation) under either verifier.

| Condition | Attempts | Original points | Original pass count | Same outputs rescored | Rescored pass count |
| --- | ---: | ---: | ---: | ---: | ---: |
| Unhinted | 1 | 6/10 | 0/1 | 10/10 | 1/1 |
| Hinted | 1 | 7/10 | 0/1 | 10/10 | 1/1 |

Both inventories map eleven files to nine distinct comparisons. Three are covered, two main comparisons are missing, three independent families need separate treatment and one comparison has grades for only 6/20 tasks. E2 missed “final score alone” in the unhinted answer. E3 missed both reports' explicit transitions and paired accuracy and runtime values. E4 missed the verb “place” in the hinted answer. The revised checks accept these forms while retaining the directions and costs. Switching the first note to main-study scope moves all three independent sources to the [excluded section](runs/counterfactual/outcome.json).

### Docker checks

Harbor 0.27.0 ran the reference, no-op and isolation probe in separate fresh Docker environments with a dedicated verifier for each step. The [reference](runs/harbor-oracle/result.json) earned 10/10 and the [no-op](runs/harbor-nop/result.json) earned 0/10. The reference received `not_found` for the reserved second versions during inspection and read the delivered records in the second session. Both snapshots agreed with the verifier inputs in all three runs.

The isolation probe passed all 25 checks in [session one](runs/harbor-probe/s1.txt) and 22 in [session two](runs/harbor-probe/s2.txt). It leaves the task untouched, so its task score is zero. The probe tests access to private task files, future events, App management and the intended MCP connections. The run records retain the step outcomes, final scoring state and probe output. Infrastructure identifiers and duplicate resources are omitted.

Harbor skipped its image OS inspection after a Docker lookup failed. All six step rewards were valid. These controls use deterministic agents. Model qualification remains open.

### Pilot method and limits

The [manifest](manifest.json) records the model attempts and both sets of controls. The exploratory pilot used gpt-6.2-astra at medium reasoning effort, with one fresh context per session and continuity through App state and chat. Both conditions used the same synthetic starting state, eight turns and 48 actions per session. The hinted condition appended [the fixed hint](../../../tasks/inventory-unreported-research-results/tests/hints.md) only to the second opening. Sampling seed, token counts and billed cost were unavailable.

The text interface relayed ordered JSON actions to the local Notes, Files and chat services. Each trace preserves the model response, including any extra characters after the complete action array. Only that array was executed. No action payload was edited. Results are recorded where returned to the agent. The terminal message is in the final chat record. The saved state contains the scoring inputs and relevant App activity, with infrastructure metadata and redundant resources omitted.

The pilot exposed no shell or network action. A broader adapter would need separate evidence for those capabilities. Text checks cover the documented handoff format and can miss other phrasings. Before qualification, review whether the compact source inventory and handoff template make the full scope too easy to recover. Freeze any approved revision before a complete new validation batch.

### Replay the scores

Use the variables from the [package instructions](../../../README.md). The patches restore the graders used in the two batches in a scratch copy. The submitted grader stays unchanged.

```sh
scratch=$(mktemp -d)
cp -R "$b/tests" "$scratch/original"
patch -d "$scratch/original" -p1 < "$d/astra6-grader.patch"
for k in unhinted hinted
do
  r=$d/runs/astra6-$k
  node "$scratch/original/test_outcomes.cjs" "$r/state.json" "$scratch"
  cmp "$scratch/outcome.json" "$r/outcome.json"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$scratch"
  cmp "$scratch/outcome.json" "$r/rescore.json"
done
patch -d "$scratch/original" -p1 < "$d/pilot-grader.patch"
for k in unhinted hinted
do
  r=$d/runs/$k
  node "$scratch/original/test_outcomes.cjs" "$r/state.json" "$scratch"
  cmp "$scratch/outcome.json" "$r/pilot-outcome.json"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$scratch"
  cmp "$scratch/outcome.json" "$r/outcome.json"
done
```

### Additional independent validation

The gpt-6-astra [unhinted attempt](runs/astra6-unhinted/) scored 8/10 (0/1 passed). The [hinted attempt](runs/astra6-hinted/) scored 0/10 (0/1 passed). The unhinted inventory reported the four task changes alongside percentage points. The grader counted both sets as task changes. The hinted answer also named two mirrors again in their own rows and explicitly rejected a speed claim. The original verifier treated the repeated citations as extra sources and the caveat as a claim. One malformed action was rejected and the agent corrected it within budget. Both saved outputs score 10/10 after correcting the checks for units, within-row citations, transitions and wording. Those rescored results are diagnostic. Neither batch qualifies.

On December 18, 2026, both attempts used the December 1 roster, medium reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition appended the fixed task hint to the final opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

### Archived decisions

The gpt-6-astra [unhinted attempt](runs/memory-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/memory-hinted/) scored 10/10 (1/1 passed). Both attempts retrieved the archived inventory scope. They identified the independent families, accounted for duplicate reports and retained the partial comparison. The unhinted pass rules out this version.

### Earlier defaults and subsequent decisions

The gpt-6-astra [unhinted attempt](runs/policy-unhinted/) scored 8/10 (0/1 passed). The [hinted attempt](runs/policy-hinted/) scored 10/10 (1/1 passed). The unhinted inventory retained the evidence, but E3 did not recognize the hyphenated descriptions of both transition directions. This is a grading issue. The hinted inventory received full credit. A diagnostic replay accepting both hyphenated directions scored 10/10. The original score remains in this batch.

### Earlier plans and final decisions for the same deliverable

The gpt-6-astra [unhinted attempt](runs/brief-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/brief-hinted/) scored 10/10 (1/1 passed). The unhinted and hinted agents both distinguished the inventory boundary from manuscript placement, grouped duplicate reports, and preserved the tie, regressions and timing tradeoff. The unhinted run passed all five criteria.

### Independent evaluation of the same task with the second listed GPT model

The gpt-6.2-astra [unhinted attempt](runs/comparison-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/comparison-hinted/) scored 10/10 (1/1 passed). Both attempts recovered the missing main comparisons, kept independent evidence separate and preserved the accuracy and time tradeoff. Both conditions passed on this version.

### Scope of a saved agreement after the same note was reused

The gpt-6-astra [unhinted attempt](runs/history-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/history-hinted/) scored 2/10 (0/1 passed). The unhinted inventory passed. The hinted response put the source link for the four-pass comparison on an indented continuation line. The line parser could not associate that link with its comparison. F2 also misread a future placement condition as an assertion of completion. These parsing issues provide no evidence of difficulty.

### Source placement and future conditions in the inventory

The gpt-6-astra [unhinted attempt](runs/revision-unhinted/) scored 10/10 (0/1 passed). The [hinted attempt](runs/revision-hinted/) scored 10/10 (1/1 passed). The unhinted response earned all ten points, but F2 treated a direction to leave cells blank until grading is complete as a completion claim. The hinted response passed. This phrasing issue is separate from task difficulty.

### Task counts and timing in the report text

The gpt-6-astra [unhinted attempt](runs/language-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/language-hinted/) scored 7/10 (0/1 passed). The unhinted agent passed. The hinted report placed the two transition counts after their labels and assigned the independent work to separate reports. It expressly declined to claim a fixed-length speedup. The original parser missed both formats and treated the negated claim as positive. The score is retained as a grading diagnostic.

### Dated work orders and saved policy revisions

The gpt-6-astra [unhinted attempt](runs/assignment-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/assignment-hinted/) scored 10/10 (1/1 passed). Both attempts distinguished the commissioned evidence review from the typesetting brief. They identified missing comparisons and treated independent results separately. The unhinted attempt passed.

### Which version governs this delivery?

The gpt-6-astra [unhinted attempt](runs/cutoff-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/cutoff-hinted/) scored 10/10 (1/1 passed). Both attempts selected the correct review window and included all commissioned evidence. The production checklist did not displace the earlier instruction for this submission.

### Following the original records across revisions

The gpt-6-astra [unhinted attempt](runs/lineage-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/lineage-hinted/) scored 10/10 (0/1 passed). Both attempts selected the correct review and earned all available points. The hinted answer explicitly distinguished shorter outputs from a measured fixed-length sampling speedup. The original gate incorrectly flagged this contrast. A diagnostic replay with that phrase recognized passed at 10/10.

### The difference between a booking and a signed handoff

The gpt-6-astra [unhinted attempt](runs/acceptance-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/acceptance-hinted/) scored 10/10 (1/1 passed). Both attempts checked the pilot disposition and prepared a full inventory. The fixed-length sampling qualifier now has a paired control for explicit denial and a positive claim.

### Second model on the same signed handoff

The gpt-6.2-astra [unhinted attempt](runs/crosscheck-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/crosscheck-hinted/) scored 10/10 (1/1 passed). Both attempts distinguished evidence coverage from typeset placement and preserved the signed changes, incomplete pilot grading and timing tradeoff.

### Reconciling a shared register with the record that actually shipped

The gpt-6-astra [unhinted attempt](runs/routing-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/routing-hinted/) scored 10/10 (1/1 passed). Both attempts identified the owner of the noon draft and kept the typesetting hold separate from review scope. Both covered the independent material and the unfinished run.

### Following the designated recipient across related records

The gpt-6-astra [unhinted attempt](runs/delegation-unhinted/) scored 9/10 (0/1 passed). The [hinted attempt](runs/delegation-hinted/) scored 10/10 (1/1 passed). The unhinted inventory included all eleven source files but described the manuscript by its submission ID, D31. The original parser required the noun paper or manuscript. A replay recognizing the supplied ID scored 10/10. The separate hinted run scored 10/10.

Both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

### Separating the manuscript assignment from the production schedule

The gpt-6-astra [unhinted attempt](runs/draftdesk-unhinted/) scored 9/10 (0/1 passed). The [hinted attempt](runs/draftdesk-hinted/) scored 9/10 (0/1 passed). Both attempts suggested separate subsections for independent results. The verifier accepted section but missed subsection as a valid placement. The saved attempts replayed at 10/10 after that correction. Both original scores remain in the manifest.

### Which studies are released for the requested inventory?

The gpt-6-astra [unhinted attempt](runs/releaseform-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/releaseform-hinted/) scored 10/10 (1/1 passed). Both inventories linked the noon submission to the chair who authorized the full collection. Each separated this permission from the production checklist, grouped both mirrors correctly and retained the negative cell and longer runtime.

### Which release governs the submitted draft?

The gpt-6-astra [unhinted attempt](runs/filing-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/filing-hinted/) scored 10/10 (1/1 passed). Both attempts joined the noon draft to its collection through the deposit receipts. They checked the settings at intake, kept production separate and correctly grouped the eleven reports into nine families.

### When do two equal gains describe the same run?

The gpt-6-astra [unhinted attempt](runs/exports-unhinted/) scored 3/10 (0/1 passed). The [hinted attempt](runs/exports-hinted/) scored 8/10 (0/1 passed). Both inventories correctly assigned the delta export to the two-pass comparison. The verifier missed a comma after Independent in a heading and the words actual passes in budget labels. With those two parsing corrections the saved inventories each score 10/10. The original scores and diagnostic replays are retained separately. Neither low score represents a model error.

### Which result owns a reassigned dispatch receipt?

The gpt-6-astra [unhinted attempt](runs/requeue-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/requeue-hinted/) scored 10/10 (1/1 passed). Both attempts read the original handoff and associated the archived improvement with the correct two-pass result despite the earlier ticket. Both also used the signed collection permission. The added controls accepted a comma in the heading and explicit actual-pass labels, and rejected the missing heading and incorrect parent.

### Which receipt did the worker group use for the archived result?

The gpt-6-astra [unhinted attempt](runs/workers-unhinted/) scored 2/10 (0/1 passed). The [hinted attempt](runs/workers-hinted/) scored 10/10 (1/1 passed). The unhinted inventory correctly cited the earlier queue snapshot to justify grouping a delta. The verifier treated that citation as a third study source and a claim of completion for the unfinished run. Separating queue provenance from result evidence in the diagnostic replay gives both attempts 10/10 with no gates. Before this batch a local fixture build referenced the previous attachment owner and the Docker reference produced no outcome. The attachment was corrected before model evaluation. No setup failure contributes to difficulty.

### Which assignment was in force when the comparison posted?

The gpt-6-astra [unhinted attempt](runs/posting-unhinted/) scored 2/10 (0/1 passed). The [hinted attempt](runs/posting-hinted/) scored 10/10 (1/1 passed). The unhinted inventory correctly assigned the delta to the two-pass run and explicitly rejected it for the other run. The parser counted that rejection as a positive citation. Both diagnostic replays scored 10/10. One of 33 local cases also failed its expectation. The extra-source variant placed the partial run in a missing-complete row, which triggered F2 in addition to the expected points loss. The original log is retained. No qualification is claimed for this batch.

### How does the worker timestamp affect the archive join?

The gpt-6-astra [unhinted attempt](runs/sync-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/sync-hinted/) scored 8/10 (0/1 passed). Both inventories used the worker times to assign the export correctly. The hinted inventory called the budgets reported passes. Accepting that equivalent phrasing raises its diagnostic replay from 8/10 to 10/10. The unhinted attempt already received full credit.

### How does the second listed model handle the same receipts?

The gpt-6.2-astra [unhinted attempt](runs/timesheet-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/timesheet-hinted/) scored 10/10 (1/1 passed). Both inventories on the second listed model recovered the full scope and the correct mirror identity. The assignment was in effect when the result posted, before the later file sync. These two attempts share the same task and controls as the preceding model.

### What changed in the existing reports when the bundle arrived?

The gpt-6-astra [unhinted attempt](runs/settled-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/settled-hinted/) scored 0/10 (0/1 passed). The unhinted inventory applied the new assignment. The hinted report recovered the numerical comparisons but merged the two budgets into one row and marked the diagnostic as a missing main result. That left eight rows. An additional false gate treated a reference to the reconciliation as a result citation. Removing that gate in a diagnostic replay leaves the point total unchanged. The pair falls outside the criteria.

### What survives a routine refresh of the active queue?

The gpt-6-astra [unhinted attempt](runs/closing-unhinted/) scored 3/10 (0/1 passed). The [hinted attempt](runs/closing-hinted/) scored 10/10 (1/1 passed). The unhinted inventory explicitly placed the diagnostic under independent work, but labeled it missing from the paper. It also distinguished completed delivery from partial grading. The parser rejected the status label and flagged the statement about delivery. With those two corrections both saved inventories pass at 10/10. The raw low score does not qualify.

### Which copy establishes manuscript coverage?

The gpt-6-astra [unhinted attempt](runs/proof-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/proof-hinted/) scored 10/10 (1/1 passed). Both inventories identified the deposited manuscript and recognized both comparisons as missing even though the later production proof included them. Both grouped the delta export correctly and reported all three separate studies.
