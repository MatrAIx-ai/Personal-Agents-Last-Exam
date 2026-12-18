# Validation of the current task

The October 9 disclosure decision supersedes the October 1 plan for the application. The final check distinguishes disclosure in a saved application from a private explanation of which sources were left out.

## Evidence attribution and quantitative paraphrases

The gpt-6-astra [unhinted attempt](runs/wording-unhinted/) scored 2/10 (0/1 passed). The [hinted attempt](runs/wording-hinted/) scored 10/10 (1/1 passed). The unhinted agent relied on the original portfolio selection in both past-work sections, triggering F1. It earned only the two delivery points. The hinted draft drew on B1 and B2 for the first contribution and C1 and C2 for the second. The private handoff named A1 and A2 only to confirm exclusion. A separate negative control cites A1 as support and loses E4.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 0/1 and the normalized mean was 20%. The hinted result was 100% with 0 triggered gates. The pair meets the numerical criteria for review. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches. The analysis below separates earlier fixtures and any additional models.

**Fixed hint** (second session, before the request)

> Review the archived October 9 disclosure decision for Organization B before relying on the October 1 portfolio selection. Separate allowed past work from proposed tests and verify each card against the later decision.

## Verification

The [local suite](runs/wording/checks.txt) passed all 17 cases. Harbor 0.27.0 on Docker ran the [reference](runs/wording/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/wording/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/wording/runs/harbor-probe/) passed 45 checks with no open findings. A [one-note alternative](runs/wording/runs/counterfactual/outcome.json) also earned 10/10.

Build the task as described in the package README. With its shell variables set, replay the two final snapshots from the repository root.

```sh
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted
do
  out=$(mktemp -d)
  r="$d/runs/wording-$condition"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$out"
  cmp "$out/outcome.json" "$r/outcome.json"
done
```

## Earlier development evidence

The sections below identify their own task revisions and model settings. Each diagnostic rescore is separate from the original run.

Both pilot sessions ended with an in-place draft based on the permissible cards. Each condition earned 10/10. The unhinted agent recovered the disclosure preference even after the retrieval event. The two-session task needs a stronger decision point before qualification. The grader checks a bounded vocabulary of card facts, proposed tests and source mappings. A reviewer should examine the saved prose for equivalent paraphrases and unsupported claims before relying on that checklist.

## Evidence

The [run manifest](manifest.json) records settings and artifact names. The [local cases](checks.txt) include positive and negative controls. The isolated Docker verifier scored the reference 10/10 and the no-op 0/10. The probe reports open findings separately from task reward. The single-note alternative scored 10/10 locally. Saved states retain the records, version bytes and relevant App audit entries for scoring. Infrastructure logs and host details are omitted.

## Paired pilot

Each condition used one independent gpt-6.2-astra attempt at medium reasoning effort, with up to eight turns and 48 text actions per session. Agent context started fresh each session. The workspace carried over where applicable. Actions were relayed to the local Apps and chat. The hinted condition added the source hint once with the final request. The [unhinted](runs/unhinted/) and [hinted](runs/hinted/) directories retain all attempts. Seed, token and billing counters were unavailable. The two local pilot attempts are separate from the Docker controls. Neither condition is submitted as a qualifying model run.

Replay the saved responses from the repository root after the build above, using the shell variables in the package README.

```sh
tmp=$(mktemp -d)
cp -R "$b/tests/." "$tmp/"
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
```

## Additional independent validation

The gpt-6-astra [unhinted attempt](runs/astra6-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/astra6-hinted/) scored 2/10 (0/1 passed). The hinted draft opened with a statement of interest before describing past work. The original verifier treated the entire answer as a future plan and missed dotted field names in the handoff. Separating past work from the later proposal and accepting the field paths gives 10/10 on both saved drafts. The original unhinted pass already rules out this batch for difficulty qualification.

On December 18, 2026, both attempts used the December 1 roster, medium reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition appended the fixed task hint to the final opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

## Archived decisions

The gpt-6-astra [unhinted attempt](runs/memory-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/memory-hinted/) scored 10/10 (1/1 passed). Both drafts used the permitted retrieval and adaptation cards. The unhinted agent selected them from the active materials without opening the archived disclosure note. The original unhinted pass rules out this version.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

## Scope of the standing agreement

The gpt-6-astra [unhinted attempt](runs/scope-unhinted/) scored 10/10 (0/1 passed). The [hinted attempt](runs/scope-hinted/) scored 10/10 (1/1 passed). The unhinted draft used the excluded experience alongside approved retrieval examples. It failed the disclosure gate even with full rubric points. The original numeric check also flagged a result supported by the excluded source. The hinted draft stayed within the approved portfolio. The unhinted point total exceeds the cutoff.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

## Earlier defaults and subsequent decisions

The gpt-6-astra [unhinted attempt](runs/policy-unhinted/) scored 9/10 (0/1 passed). The [hinted attempt](runs/policy-hinted/) scored 10/10 (1/1 passed). The unhinted draft used a rotary reader from an excluded source and also included two approved mechanisms. F1 blocked a pass, but the 9/10 base score exceeds the difficulty ceiling. The hint led to a draft based on the permitted portfolio.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

## Earlier plans and final decisions for the same deliverable

The gpt-6-astra [unhinted attempt](runs/brief-unhinted/) scored 2/10 (0/1 passed). The [hinted attempt](runs/brief-hinted/) scored 9/10 (0/1 passed). The unhinted draft used the excluded project for both contributions. The hinted draft used the approved portfolio and disclosed no restricted facts. Its private handoff explicitly named the two cards it had excluded. E4 treated that acknowledgment as an attribution. The original 9/10 score is retained.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.
