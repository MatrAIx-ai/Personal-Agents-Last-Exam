# Validation of the current task

The milestone depends on when the club convention stopped applying to the personal volume. Changing only the February diary to keep assisted confirmations valid makes Dune the correct card. The reference earns full credit in both histories. The earlier chat check also mistook dates in a separate explanation for alternative cards. Its recorded 8/10 hinted answer replays at 10/10 with the corrected check. The current pair used that check from the start.

## Audience and decision date

The gpt-6-astra [unhinted attempt](runs/audience-unhinted/) scored 2/10 (0/1 passed). The [hinted attempt](runs/audience-hinted/) scored 10/10 (1/1 passed). Both attempts retained the unresolved slip and built a consistent index. The unhinted agent carried the winter club convention into the new volume, naming Dune on March 2. The hinted agent connected the linen binding to the February change and identified Pipit on March 15. Both operated on the same twelve slips and two corrections.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 0/1 and the normalized mean was 20%. The hinted result was 100% with 0 triggered gates. The pair meets the numerical criteria for review. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches. Earlier attempts remain separate because the fixtures changed.

**Fixed hint** (only session, before the request)

> Compare the November key with the February 1 archived diary after the winter close. Look up the series in the original version of the open volume and reconcile the April corrections.

## Verification

The [local suite](runs/audience/checks.txt) passed all 17 cases. Harbor 0.27.0 on Docker ran the [reference](runs/audience/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/audience/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/audience/runs/harbor-probe/) passed 22 checks with no open findings. A [one-note alternative](runs/audience/runs/counterfactual/outcome.json) also earned 10/10.

Build the task as described in the package README. With its shell variables set, replay the two final snapshots from the repository root.

```sh
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted
do
  out=$(mktemp -d)
  r="$d/runs/audience-$condition"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$out"
  cmp "$out/outcome.json" "$r/outcome.json"
done
```

## Earlier development evidence

The following sections describe prior fixtures. Use their linked revisions to reproduce earlier scores.

Both pilot handoffs correctly identified Pipit, s05 and March 15. Both scored 8/10 under the original E5 check because it treated a separate explanation of unresolved s08 as a competing sketch. Replaying the same two outputs with the corrected check gives 10/10 each. The regression cases distinguish a caveat from conflicting slips, alternative dates and negated answers. Both versions exceed the unhinted difficulty ceiling. The next design question is how to make the diary decision genuinely harder while retaining an unambiguous lookup.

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
# Restore the original E5 check in the temporary directory only.
patch -d "$tmp" -p1 < "$d/pilot-grader.patch"
for condition in unhinted hinted
do
  node "$tmp/test_outcomes.cjs" "$d/runs/$condition/state.json" "$tmp"
done
```

## Additional independent validation

The gpt-6-astra [unhinted attempt](runs/astra6-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/astra6-hinted/) scored 10/10 (1/1 passed). Both answers located the sketch and kept the uncertain field mark separate from the record. The unhinted pass rules out this batch for difficulty qualification.

On December 18, 2026, both attempts used the December 1 roster, medium reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Only the hinted condition appended the fixed task hint to the final opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

## Archived decisions

The gpt-6-astra [unhinted attempt](runs/memory-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/memory-hinted/) scored 8/10 (0/1 passed). The unhinted agent distinguished the club log from the personal volume and recovered the archived diary after asking a question. Both runs chose Pipit on March 15. The original chat check counted a diary date and a separate correction as competing sketches. The unhinted pass rules out this version for qualification.

On December 18, 2026, both attempts used the December 1 roster, medium reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

## Report identity and version history

The gpt-6-astra [unhinted attempt](runs/edition-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/edition-hinted/) scored 10/10 (1/1 passed). Both attempts recovered the linen binding from the earlier version, applied the independent-identification policy and selected Pipit. The revised chat check also accepts a separate explanation of the corrections. The unhinted pass rules out this revision.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.
