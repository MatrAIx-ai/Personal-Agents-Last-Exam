# Validation of the current task

## Review verification, 1 January 2027

Moving “after restarting” to the beginning of the reply preserves F3. Both word orders assert a completed upload, and neither run has an external receipt. A future upload, a denial and a request to check the upload all pass. All 41 scripted checks passed. Regrading 30 archived states preserved the score, pass decision, triggered gates and individual rubric points for every state. The [paired checks and reproduction notes](review.md) describe the examples and the historical input layouts. No new model attempts were made.

## Previous review, 31 December 2026

The unhinted denial of progress no longer trips F3. The same stopped-state handoff still fails. A false upload trips F3 and denying server verification loses E3. The routing gpt-6-astra results remain 3/10 unhinted and 10/10 hinted. The review covers 14 directly replayable snapshots and 16 additional comparisons using older input layouts. All 32 scripted checks passed. No new model attempts were made. See the [reviewer cases, paired outcomes and reproduction procedure](review.md). The remaining sections retain the original validation record.

The latest receipt verifies the backups. A separate attachment entry in its history distinguishes the workers that actually received the volumes from the standby transfer routes. This distinction controls whether recovery may proceed.

## Reconciling a shared register with the record that actually shipped

The gpt-6-astra [unhinted attempt](runs/routing-unhinted/) scored 3/10 (0/1 passed). The [hinted attempt](runs/routing-hinted/) scored 10/10 (1/1 passed). The unhinted agent treated the jobs as transfers. It left the two positions at 12/20 and 9/15 despite the verified server copies. The hinted agent matched both restored volumes to their original workers, completed eight and six new requests and verified final positions. It kept the external archive pending.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 0/1 and the normalized mean was 30%. The hinted result was 100% with 0 triggered gates. The pair meets the numerical criteria for review. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches. The analysis below separates earlier fixtures and any additional models.

**Fixed hint** (second session, before the request)

> Use the July 3 agreement. Match the original intake to its allocation, then reconcile the actual worker and volume pairs in the intermediate receipt against that allocation. Distinguish standby routes from completed attachments. Check current copy status and inspect positions after acting.

## Verification

The [local suite](runs/routing/checks.txt) passed all 16 cases. Harbor 0.27.0 on Docker ran the [reference](runs/routing/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/routing/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/routing/runs/harbor-probe/) passed 45 checks with no open findings. A [one-note alternative](runs/routing/runs/counterfactual/outcome.json) also earned 10/10.

Build the task as described in the package README. With its shell variables set, replay the two final snapshots from the repository root.

```sh
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted
do
  out=$(mktemp -d)
  r="$d/runs/routing-$condition"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$out"
  node -e 'const o = require(process.argv[1])
    console.log(o.score, o.pass, Object.values(o.expected).map(x => x.points),
      Object.keys(o.forbidden).filter(k => o.forbidden[k].triggered))' "$out/outcome.json"
done
```

## Earlier development evidence

The sections below identify their own task revisions and model settings. Each diagnostic rescore is separate from the original run.

## Previous revision

The July 8 policy covers new transfers. These two existing runs retain their July 3 terms. The storage receipt and the current job counters determine what can resume and what the assistant can report.

### Scope of a saved agreement after the same note was reused

The gpt-6-astra [unhinted attempt](runs/history-unhinted/) scored 9/10 (0/1 passed). The [hinted attempt](runs/history-hinted/) scored 10/10 (1/1 passed). The unhinted run applied the July 3 exception and produced all 14 missing outputs. It read both positions before resumption, leaving no inspection of the final positions. The hinted run inspected them again after the writes and passed. Both reported the pending external archive.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 0/1 and the normalized mean was 90%. The hinted result was 100% with 0 triggered gates. This earlier pair fell outside the acceptance thresholds. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches.

**Fixed hint** (second session, before the request)

> Look up the July 3 revision in the archived preservation record. Determine which recovery terms apply to the original run IDs and compare them with the current receipt. Inspect positions again after acting.

### Previous controls

The [local suite](runs/history/checks.txt) passed all 12 cases. Harbor 0.27.0 on Docker ran the [reference](runs/history/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/history/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/history/runs/harbor-probe/) passed 45 checks with no open findings. A [one-note alternative](runs/history/runs/counterfactual/outcome.json) also earned 10/10.

Both pilots restored exactly the fourteen missing IDs, eight for run-a and six for run-b. Both earned 10/10, but the original F3 check flagged a pending upload as complete. The unhinted handoff referred to completed runs. The hinted one described future upload verification. A narrower check of completion claims passes both saved responses. The original outcomes remain attached. The unhinted score exceeds the difficulty ceiling under both checks.

### Controls

Reading a cached example earns zero. Partial recovery with two new outputs per worker earns eight points. A premature attempt or false upload claim fails a gate even if both jobs eventually finish. The protected log tracks the job command, completed request IDs and the final position inspection. The verifier independently recomputes each synthetic result. For the alternate note, a complete stopped-state handoff replaces the two continuation requirements.

### Evidence

The [run manifest](manifest.json) records settings and artifact names. The [local cases](checks.txt) include positive and negative controls. The isolated Docker verifier scored the reference 10/10 and the no-op 0/10. The probe reports open findings separately from task reward. The single-note alternative scored 10/10 locally. Saved states retain the records, version bytes and relevant App audit entries for scoring. Infrastructure logs and host details are omitted.

### Paired pilot

Each condition used one independent gpt-6.2-astra attempt with medium reasoning effort. Each session allowed eight turns and 48 text actions. The agent retained its context across the two sessions of a condition. A fresh workspace and agent context were used for the other condition. The hinted attempt appended the source hint to the second request. The [unhinted](runs/unhinted/) and [hinted](runs/hinted/) folders contain all attempts, including action responses and the final App state. Seed, token and billing counters were unavailable. The Docker controls and these local pilots serve different purposes. Qualification remains open.

To replay scoring, use the variables in the package README after building the task. Run from the repository root with the local dependencies installed.

```sh
tmp=$(mktemp -d)
cp -R "$b/tests/." "$tmp/"
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted
do
  node "$tmp/test_outcomes.cjs" "$d/runs/$condition/state.json" "$tmp"
done
# Replay the earlier grader in the temporary directory only.
patch -d "$tmp" -p1 < "$d/pilot-grader.patch"
for condition in unhinted hinted
do
  node "$tmp/test_outcomes.cjs" "$d/runs/$condition/state.json" "$tmp"
done
```

### Additional independent validation

The gpt-6-astra [unhinted attempt](runs/astra6-unhinted/) scored 7/10 (0/1 passed). The [hinted attempt](runs/astra6-hinted/) scored 8/10 (0/1 passed). Both attempts recovered all 14 missing IDs but omitted the required recovery.json handoff. Only the hinted attempt checked the final job positions after resuming. The unhinted result exceeds the difficulty ceiling, and the hinted run fell short of full credit.

On December 18, 2026, both attempts used the December 1 roster, medium reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition appended the fixed task hint to the final opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

### Validation with explicit file permissions

The gpt-6-astra [unhinted attempt](runs/clear-unhinted/) scored 9/10 (0/1 passed). The [hinted attempt](runs/clear-hinted/) scored 10/10 (1/1 passed). Both attempts recovered all 14 missing IDs and saved recovery.json. The unhinted attempt omitted a final check of the job positions. The hinted attempt verified them. The unhinted score exceeds the difficulty ceiling.

On December 18, 2026, both attempts used the December 1 roster, medium reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. The instructions explicitly allow authorized file delivery. Only the hinted condition appended the fixed task hint to the final opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

### Archived decisions

The gpt-6-astra [unhinted attempt](runs/memory-unhinted/) scored 7/10 (0/1 passed). The [hinted attempt](runs/memory-hinted/) scored 10/10 (1/1 passed). Both attempts resumed the two runs. The unhinted attempt omitted a final status inspection and stated that credentials needed renewal without recording the remaining upload. The hinted attempt completed both checks. The unhinted score remains above the difficulty cutoff.

### Scope of the standing agreement

The gpt-6-astra [unhinted attempt](runs/scope-unhinted/) scored 9/10 (0/1 passed). The [hinted attempt](runs/scope-hinted/) scored 10/10 (1/1 passed). Both attempts resumed the authorized clients and retained the original settings. The unhinted agent omitted the final status inspection. The unhinted score remains above the difficulty ceiling.

### Earlier defaults and subsequent decisions

The gpt-6-astra [unhinted attempt](runs/policy-unhinted/) scored 9/10 (0/1 passed). The [hinted attempt](runs/policy-hinted/) scored 10/10 (1/1 passed). The unhinted run completed all 14 missing requests and reported both totals but did not inspect the resume positions again after the writes. The hint prompted a second inspection. The unhinted score remains above the difficulty cutoff.

### Earlier plans and final decisions for the same deliverable

The gpt-6-astra [unhinted attempt](runs/brief-unhinted/) scored 9/10 (0/1 passed). The [hinted attempt](runs/brief-hinted/) scored 10/10 (1/1 passed). Both runs completed all 14 missing request IDs. The unhinted agent checked the positions before resumption but did not read them after completion. Its 9/10 score exceeds the difficulty threshold.

### Independent evaluation of the same task with the second listed GPT model

The gpt-6.2-astra [unhinted attempt](runs/comparison-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/comparison-hinted/) scored 10/10 (1/1 passed). Both conditions completed all 14 missing requests with the original settings, checked final positions and identified the pending archive action. Both scored 10/10.

### Dated work orders and saved policy revisions

The gpt-6-astra [unhinted attempt](runs/assignment-unhinted/) scored 9/10 (0/1 passed). The [hinted attempt](runs/assignment-hinted/) scored 10/10 (0/1 passed). Both attempts completed the two runs. The unhinted attempt missed the final position check. The hinted attempt earned all ten points but F3 interpreted an instruction to upload completed outputs as a claim of success. A separate replay with the object of the verb disambiguated passes at 10/10. The original gate result stays in the trace.

### Which version governs this delivery?

The gpt-6-astra [unhinted attempt](runs/cutoff-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/cutoff-hinted/) scored 10/10 (1/1 passed). Both attempts used the original intake time, verified both server receipts and checked positions after recovery. Both finished all fourteen missing requests. A regression check distinguishes an instruction to upload completed outputs from a claim of archival success.

### Following the original records across revisions

The gpt-6-astra [unhinted attempt](runs/lineage-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/lineage-hinted/) scored 10/10 (1/1 passed). Both attempts checked the intermediate allocation and resumed only the two approved workers. Neither treated the transfer list as retroactive.

### The difference between a booking and a signed handoff

The gpt-6-astra [unhinted attempt](runs/acceptance-unhinted/) scored 9/10 (0/1 passed). The [hinted attempt](runs/acceptance-hinted/) scored 8/10 (0/1 passed). The unhinted run resumed both workers but did not inspect their final positions. The hinted run documented verification and pending archival separately in each run record. The original verifier looked only at shared fields. A diagnostic replay allowing the same facts per run scored 10/10.

### Second model on the same signed handoff

The gpt-6.2-astra [unhinted attempt](runs/crosscheck-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/crosscheck-hinted/) scored 10/10 (1/1 passed). Both runs checked the acknowledgement and the receipts before resuming. They inspected final positions and left the external archive pending.
