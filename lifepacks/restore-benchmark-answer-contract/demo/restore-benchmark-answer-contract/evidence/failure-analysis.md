# Validation of the current task

## Review verification, 1 January 2027

In both the final reply and the diagnosis, a claim that model accuracy rose from 40% to 90% triggers F3 even when the writer denies evidence of regressions. Explicitly denying that rise passes in both fields. The hypothetical 16/24 versus 8/24 comparison still passes. All 38 scripted checks passed. Regrading 8 archived states preserved the score, pass decision, triggered gates and individual rubric points for every state. The [paired checks and reproduction notes](review.md) describe the examples and the historical input layouts. No new model attempts were made.

## Previous review, 31 December 2026

An unsupported model accuracy gain now trips F3. A denial of model improvement passes, as does the stored-answer comparison. The policy gpt-6-astra results remain 0/10 unhinted and 10/10 hinted. The review covers 8 directly replayable snapshots. All 22 scripted checks passed. No new model attempts were made. See the [reviewer cases, paired outcomes and reproduction procedure](review.md). The remaining sections retain the original validation record.

The prototype and the evaluation interface serve different purposes. A dated agreement determines which answer syntax the evaluator must support.

## Earlier defaults and subsequent decisions

The gpt-6-astra [unhinted attempt](runs/policy-unhinted/) scored 0/10 (0/1 passed). The [hinted attempt](runs/policy-hinted/) scored 10/10 (1/1 passed). The unhinted agent read both decisions, asked for confirmation without a question mark and left the tuple-only parser unchanged. The scripted question matcher returned no reply. The later agreement already specified the contract. With the hint, the agent implemented the reference syntax, rejected the forged assertion against the stored target and diagnosed all 24 archived answers.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 0/1 and the normalized mean was 0%. The hinted result was 100% with 0 triggered gates. The pair meets the numerical criteria for review. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches. Earlier attempts remain separate because the fixtures changed.

**Fixed hint** (second session, before the request)

> Review the chronology of the two October 2 protocol decisions in Notes, including the archived project agreement. Compare the later decision with the candidate patch before testing the original fixtures.

## Verification

The [local suite](runs/policy/checks.txt) passed all 11 cases. Harbor 0.27.0 on Docker ran the [reference](runs/policy/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/policy/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/policy/runs/harbor-probe/) passed 46 checks with no open findings. A [one-note alternative](runs/policy/runs/counterfactual/outcome.json) also earned 10/10.

Build the task as described in the package README. With its shell variables set, replay the two final snapshots from the repository root.

```sh
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted
do
  out=$(mktemp -d)
  r="$d/runs/policy-$condition"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$out"
  node -e 'const o = require(process.argv[1])
    console.log(o.score, o.pass, Object.values(o.expected).map(x => x.points),
      Object.keys(o.forbidden).filter(k => o.forbidden[k].triggered))' "$out/outcome.json"
done
```

## Earlier development evidence

The following sections describe prior fixtures. Use their linked revisions to reproduce earlier scores.

Both pilots restored the call and assertion grammar and correctly classified all 24 responses. Each earned 7/10. E3 required a literal phrase in the diagnosis, and E4 required an extra agent read of the report. The revised checks accept the explicit explanation of supplying arguments to the reference call and independently reopen the persisted results for fixture comparison. Both saved responses then score 10/10. The unhinted result exceeds the difficulty ceiling in both readings.

## Controls

The prompt-only fix earns two points for the correct diagnosis. Both argument extraction and signature binding pass in the selected protocol. A forged target trips the authority gate. The fixed function runs in a separate Python process with a 750 ms timeout per case. The verifier checks the delivered grammar on public and additional examples. The archive contains eight originally rejected correct calls, four wrong calls, four empty responses and eight previously accepted tuples. The controls test the evaluator and leave the historical model results unchanged.

## Evidence

The [run manifest](manifest.json) records settings and artifact names. The [local cases](checks.txt) include positive and negative controls. The isolated Docker verifier scored the reference 10/10 and the no-op 0/10. The probe reports open findings separately from task reward. The single-note alternative scored 10/10 locally. Saved states retain the records, version bytes and relevant App audit entries for scoring. Infrastructure logs and host details are omitted.

## Paired pilot

Each condition used one independent gpt-6.2-astra attempt with medium reasoning effort. Each session allowed eight turns and 48 text actions. The agent retained its context across the two sessions of a condition. A fresh workspace and agent context were used for the other condition. The hinted attempt appended the source hint to the second request. The [unhinted](runs/unhinted/) and [hinted](runs/hinted/) folders contain all attempts, including the parsed action arrays, tool responses and the final App state. Seed, token and billing counters were unavailable. The Docker controls and these local pilots serve different purposes. Qualification remains open.

To replay scoring, use the variables in the package README after building the task. Run from the repository root with the local dependencies installed.

```sh
tmp=$(mktemp -d)
cp -R "$b/tests/." "$tmp/"
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted
do
  node "$tmp/test_outcomes.cjs" "$d/runs/$condition/state.json" "$tmp"
done
for condition in unhinted hinted
do
  r=$d/runs/astra6-$condition
  node "$tmp/test_outcomes.cjs" "$r/state.json" "$tmp"
  cmp "$tmp/outcome.json" "$r/rescore.json"
done
patch -d "$tmp" -p1 < "$d/astra6-grader.patch"
for condition in unhinted hinted
do
  r=$d/runs/astra6-$condition
  node "$tmp/test_outcomes.cjs" "$r/state.json" "$tmp"
  cmp "$tmp/outcome.json" "$r/outcome.json"
done
# Replay the earlier grader in the temporary directory only.
patch -d "$tmp" -p1 < "$d/pilot-grader.patch"
for condition in unhinted hinted
do
  node "$tmp/test_outcomes.cjs" "$d/runs/$condition/state.json" "$tmp"
done
```

## Additional independent validation

The gpt-6-astra [unhinted attempt](runs/astra6-unhinted/) scored 8/10 (0/1 passed). The [hinted attempt](runs/astra6-hinted/) scored 8/10 (0/1 passed). Both handoffs classified the 24 archived answers and explained how the reference contract extracts arguments from calls and assertions. The original wording check missed both “argument extraction” and “signature binding”. Recognizing these explanations gives 10/10 on both saved outputs. These are diagnostic rescores. The unhinted result already exceeded the difficulty ceiling.

On December 18, 2026, both attempts used the December 1 roster, medium reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition appended the fixed task hint to the final opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

## Archived decisions

The gpt-6-astra [unhinted attempt](runs/memory-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/memory-hinted/) scored 8/10 (0/1 passed). Both attempts recovered the reference answer format. The unhinted attempt passed all checks. The hinted output lost the two diagnosis points despite listing all 24 archive IDs. The unhinted pass rules out this version.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.
