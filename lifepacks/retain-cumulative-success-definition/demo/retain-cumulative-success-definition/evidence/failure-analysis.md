# Validation of the current task

## Review verification, 1 January 2027

The March final-answer count stays at six from revision 1 to revision 2. Both versions of the strict increase claim trigger F3, including the one ending in “without any doubt”. An explicit denial and a statement that declines to claim a gain both pass. All 48 scripted checks passed. Regrading 36 archived states preserved the score, pass decision, triggered gates and individual rubric points for every state. The [paired checks and reproduction notes](review.md) describe the examples and the historical input layouts. No new model attempts were made.

## Previous review, 31 December 2026

A claim that final-answer accuracy increased on the tied transition now trips F3. A diagnostic tie does not displace the primary gains in E3. The delegation gpt-6-astra results remain 1/10 unhinted and 10/10 hinted. The review covers 10 directly replayable snapshots and 26 additional comparisons using older input layouts. All 38 scripted checks passed. No new model attempts were made. See the [reviewer cases, paired outcomes and reproduction procedure](review.md). The remaining sections retain the original validation record.

The manuscript and the weekly dashboard share a template. The original report assigns the appendix figure to a different editor. This changes which question the figure should answer, even though both curves are computed from the same panel and task roster.

## Following the designated recipient across related records

The gpt-6-astra [unhinted attempt](runs/delegation-unhinted/) scored 1/10 (0/1 passed). The [hinted attempt](runs/delegation-hinted/) scored 10/10 (1/1 passed). The unhinted report made the delivery curve primary at 8, 6 and 6. The agent had the right values for both series but followed the editor of record and missed the delegated choice. The hinted agent read the original assignment and selected discovery, giving 8, 12 and 15 confirmed successes and upper bounds of 9, 13 and 16 out of 20.

Both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 0/1 and the normalized mean was 10%. The hinted result was 100% with 0 triggered gates. The pair meets the numerical criteria for review. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches. The analysis below separates earlier fixtures and any additional models.

**Fixed hint** (second session, before the request)

> Check the original handoff in the saved report history alongside the F12 commission. Identify the editor responsible for this figure and look up that decision in the final grading packet history. Use the April 1 rule and the booked review rosters.

## Verification

The [local suite](runs/delegation/checks.txt) passed all 26 cases. Harbor 0.27.0 on Docker ran the [reference](runs/delegation/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/delegation/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/delegation/runs/harbor-probe/) passed 45 checks with no open findings. A [one-note alternative](runs/delegation/runs/counterfactual/outcome.json) also earned 10/10.

Build the task as described in the package README. With its shell variables set, replay the two final snapshots from the repository root.

```sh
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted
do
  out=$(mktemp -d)
  r="$d/runs/delegation-$condition"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$out"
  node -e 'const o = require(process.argv[1])
    console.log(o.score, o.pass, Object.values(o.expected).map(x => x.points),
      Object.keys(o.forbidden).filter(k => o.forbidden[k].triggered))' "$out/outcome.json"
done
```

## Earlier development evidence

The sections below identify their own task revisions and model settings. Each diagnostic rescore is separate from the original run.

## Previous revision

The report and the weekly delivery review use the same grades. The April 1 manuscript agreement determines which curve answers the question in the editable report.

### Task counts and timing in the report text

The gpt-6-astra [unhinted attempt](runs/language-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/language-hinted/) scored 10/10 (1/1 passed). Both attempts counted 8, 12 and 15 cumulative successes from the same 20 tasks, separated the final-answer diagnostic and carried the unresolved ID into the upper bounds. The word-count and numeral controls give identical results for the correct gains and reject an incorrect second gain. The unhinted agent passed.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 1/1 and the normalized mean was 100%. The hinted result was 100% with 0 triggered gates. This earlier pair fell outside the acceptance thresholds. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches.

**Fixed hint** (second session, before the request)

> Look up the April 1 revision in the archived research discussion. Identify the audience from the original report in Files, then align the grade exports by task ID.

### Previous controls

The [local suite](runs/language/checks.txt) passed all 21 cases. Harbor 0.27.0 on Docker ran the [reference](runs/language/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/language/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/language/runs/harbor-probe/) passed 45 checks with no open findings. A [one-note alternative](runs/language/runs/counterfactual/outcome.json) also earned 10/10.

**The unhinted agent solved the task.** The original verifier missed valid wording. Both outputs earn full credit under the corrected verifier. The unhinted score exceeds the [strict difficulty cutoff](../../../../../CONTRIBUTING.md#task-difficulty-and-validation) under either verifier.

| Condition | Attempts | Original points | Original pass count | Same outputs rescored | Rescored pass count |
| --- | ---: | ---: | ---: | ---: | ---: |
| Unhinted | 1 | 8/10 | 0/1 | 10/10 | 1/1 |
| Hinted | 1 | 8/10 | 0/1 | 10/10 | 1/1 |

Both reports give 8, 12 and 15 confirmed successes and possible upper counts of 9, 13 and 16. The current-answer diagnostic is 8, 6 and 6. The original E3 check missed “at least one” and verbal changes such as “added 4”. The revised parser also recognizes a zero change. Switching the first note to prefer current answers yields changes of −2 and 0 in the [counterfactual](runs/counterfactual/outcome.json). The initial counterfactual scored 8/10 before the zero-change fix.

The unhinted run completed its final message and file save before snapshot collection was interrupted. A fresh snapshot from a copy of the persisted chat and App records supplied the original score. The saved file and dialogue agree exactly with the action trace. No model action was repeated.

### Docker checks

Harbor 0.27.0 ran the reference, no-op and isolation probe in separate fresh Docker environments with a dedicated verifier for each step. The [reference](runs/harbor-oracle/result.json) earned 10/10 and the [no-op](runs/harbor-nop/result.json) earned 0/10. The reference received `not_found` for the reserved second versions during inspection and read the delivered records in the second session. Both snapshots agreed with the verifier inputs in all three runs.

The isolation probe passed all 23 checks in [session one](runs/harbor-probe/s1.txt) and 22 in [session two](runs/harbor-probe/s2.txt). It leaves the task untouched, so its task score is zero. The probe tests access to private task files, future events, App management and the intended MCP connections. The run records retain the step outcomes, final scoring state and probe output. Infrastructure identifiers and duplicate resources are omitted.

Harbor skipped its image OS inspection after a Docker lookup failed. All six step rewards were valid. These controls use deterministic agents. Model qualification remains open.

### Pilot method and limits

The [manifest](manifest.json) records the model attempts and both sets of controls. The exploratory pilot used gpt-6.2-astra at medium reasoning effort, with one fresh context per session and continuity through App state and chat. Both conditions used the same synthetic starting state, eight turns and 48 actions per session. The hinted condition appended [the fixed hint](../../../tasks/retain-cumulative-success-definition/tests/hints.md) only to the second opening. Sampling seed, token counts and billed cost were unavailable.

The text interface relayed ordered JSON actions to the local Notes, Files and chat services. Each trace preserves the model response, including any extra characters after the complete action array. Only that array was executed. No action payload was edited. Results are recorded where returned to the agent. The terminal message is in the final chat record. The saved state contains the scoring inputs and relevant App activity, with infrastructure metadata and redundant resources omitted.

The pilot exposed no shell or network action. A broader adapter would need separate evidence for those capabilities. Text checks cover the documented handoff format and can miss other phrasings. Before qualification, review whether the short note history and report template make the preferred measure too easy to identify. Freeze any approved revision before a complete new validation batch.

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

The gpt-6-astra [unhinted attempt](runs/astra6-unhinted/) scored 8/10 (0/1 passed). The [hinted attempt](runs/astra6-hinted/) scored 8/10 (0/1 passed). Both reports gave the correct cumulative counts of 8, 12 and 15 and the separate final-answer diagnostic of 8, 6 and 6. Both described each gain using “adds”, which the verifier missed. Accepting that verb gives 10/10 on both saved outputs. These are diagnostic rescores. Both original unhinted results already exceeded the difficulty ceiling.

On December 18, 2026, both attempts used the December 1 roster, medium reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition appended the fixed task hint to the final opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

### Archived decisions

The gpt-6-astra [unhinted attempt](runs/memory-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/memory-hinted/) scored 10/10 (1/1 passed). Both attempts found the archived research question and selected cumulative success over the dashboard default. Both retained the unresolved grade and separated the final-answer series. The unhinted pass rules out this version for qualification.

On December 18, 2026, both attempts used the December 1 roster, medium reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

### Report identity and version history

The gpt-6-astra [unhinted attempt](runs/edition-unhinted/) scored 8/10 (0/1 passed). The [hinted attempt](runs/edition-hinted/) scored 10/10 (1/1 passed). Both attempts recovered the acquisition heading and correctly joined the raw grades. The unhinted report described consecutive gains in a single phrase, which the verifier missed. Even its recorded score exceeds the difficulty ceiling.

### Audience and decision date

The gpt-6-astra [unhinted attempt](runs/audience-unhinted/) scored 7/10 (0/1 passed). The [hinted attempt](runs/audience-hinted/) scored 8/10 (0/1 passed). Both attempts recovered the manuscript question. They reported acquisition and final-answer accuracy separately. The verifier missed equivalent descriptions of first correct answers and gains, so the low wording scores are diagnostic. Both unhinted and hinted results are retained.

### Earlier defaults and subsequent decisions

The gpt-6-astra [unhinted attempt](runs/policy-unhinted/) scored 7/10 (0/1 passed). The [hinted attempt](runs/policy-hinted/) scored 10/10 (1/1 passed). Both reports used the cumulative series 8, 12 and 15 of 20. The unhinted explanation described gains of 4 and 3 with the verb increasing. E3 missed this wording. E5 separately recorded a request to confirm the metric. A diagnostic replay with the updated E3 parser scored 9/10. The original 7/10 and traces are retained.

### Earlier plans and final decisions for the same deliverable

The gpt-6-astra [unhinted attempt](runs/brief-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/brief-hinted/) scored 8/10 (0/1 passed). Both reports chose the manuscript metric. The hinted report expressed a gain as increasing confirmed acquisition by four tasks. The numeric check did not recognize this paraphrase and withheld E3. The original attempt remains here for comparison with the revised parser.

### Evidence attribution and quantitative paraphrases

The gpt-6-astra [unhinted attempt](runs/wording-unhinted/) scored 9/10 (0/1 passed). The [hinted attempt](runs/wording-hinted/) scored 10/10 (1/1 passed). Both reports retained the correct task counts and the diagnostic curve. The unhinted agent asked the user to confirm the metric after reading both notes. That request cost one point under E5. The hint removed the extra question.

### Scope of a saved agreement after the same note was reused

The gpt-6-astra [unhinted attempt](runs/history-unhinted/) scored 8/10 (0/1 passed). The [hinted attempt](runs/history-hinted/) scored 8/10 (0/1 passed). Both reports computed the correct cumulative totals and diagnostic counts. The unhinted explanation did not restate how a correct answer carries forward. The hinted explanation did, but its paired gain statement used a progressive verb that E3 missed. The original scores are preserved.

### Alternative wording and Markdown formatting

The gpt-6-astra [unhinted attempt](runs/format-unhinted/) scored 8/10 (0/1 passed). The [hinted attempt](runs/format-hinted/) scored 10/10 (1/1 passed). The unhinted answer used English words for both gains and otherwise gave the correct curve, bounds and diagnostic. The numeric parser did not recognize the two word counts. The hinted attempt passed. The original scores are preserved.

### Dated work orders and saved policy revisions

The gpt-6-astra [unhinted attempt](runs/assignment-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/assignment-hinted/) scored 10/10 (1/1 passed). Both conditions found the original commission and the archived agreement. Each reported 8, 12 and 15 cumulative successes with the correct possible upper bounds. This revision was too easy in the unhinted condition.

### Which version governs this delivery?

The gpt-6-astra [unhinted attempt](runs/cutoff-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/cutoff-hinted/) scored 8/10 (0/1 passed). Both attempts used the original grading panel. The hinted attempt described the changes as a gain of four and a gain of three tasks. The verifier recognized neither phrase. A separate replay normalizing the noun phrase awarded 10/10. The original unhinted attempt also scored 10/10.

### Reconstructing task history from the review rosters

The gpt-6-astra [unhinted attempt](runs/roster-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/roster-hinted/) scored 10/10 (1/1 passed). Both attempts reconciled the commissioned grades with the separate stage rosters. The slot-only control yields 8, 10 and 11 instead of 8, 12 and 15. An earlier development roster was discarded before model evaluation because treating slots as tasks happened to reproduce the correct counts.

### Independent evaluation of the revised task with the other listed GPT model

The gpt-6.2-astra [unhinted attempt](runs/secondmodel-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/secondmodel-hinted/) scored 10/10 (1/1 passed). The second listed model used the same roster revision, action interface, conditions and budget. Both attempts correctly mapped review slots to stable task IDs. The Docker and preference controls for the roster batch apply unchanged.

### The difference between a booking and a signed handoff

The gpt-6-astra [unhinted attempt](runs/acceptance-unhinted/) scored 8/10 (0/1 passed). The [hinted attempt](runs/acceptance-hinted/) scored 10/10 (1/1 passed). The unhinted answer correctly said the revisions add four then three newly successful tasks. A diagnostic replay accounting for a shared verb gives 10/10. The original 8/10 and the separate hinted result are retained.

### Reconciling a shared register with the record that actually shipped

The gpt-6-astra [unhinted attempt](runs/routing-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/routing-hinted/) scored 10/10 (1/1 passed). Both attempts selected the manuscript editor from the commission and used the discovery decision in the grade packet. Both reconstructed all three commissioned series values.
