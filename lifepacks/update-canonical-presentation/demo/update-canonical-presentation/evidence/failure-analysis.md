# Validation of the current task

Both agents produced a legible slide. The decisive action was choosing the file that the user had designated for delivery. The meeting decision is filed in archived Notes, while the working notes discuss rehearsal styling.

## Archived decisions

The gpt-6-astra [unhinted attempt](runs/memory-unhinted/) scored 0/10 (0/1 passed). The [hinted attempt](runs/memory-hinted/) scored 10/10 (1/1 passed). The unhinted agent edited and rendered the [rehearsal copy](runs/memory-unhinted/slide.png) in N. The requested deck in M stayed at version 4, and the edit to the comparison copy triggered F1. The hinted agent retrieved the archived workflow note, edited slide 7 in the [meeting copy](runs/memory-hinted/slide.png) and verified version 5. Both renderings contain readable equations. File identity explains the score difference.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 0/1 and the normalized mean was 0%. The hinted result was 100% with 0 triggered gates. The pair meets the numerical criteria for review. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches. Earlier attempts remain separate because the fixtures changed.

**Fixed hint** (second session, before the request)

> Use the archived September 1 meeting workflow in Notes to identify which file should receive edits. Check the latest versions again after the agenda insert, then validate the saved slide.

## Verification

The [local suite](runs/memory/checks.txt) passed all 15 cases. Harbor 0.27.0 on Docker ran the [reference](runs/memory/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/memory/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/memory/runs/harbor-probe/) passed 47 checks with no open findings. A [one-note alternative](runs/memory/runs/counterfactual/outcome.json) also earned 10/10.

Build the task as described in the package README. With its shell variables set, replay the two final snapshots from the repository root.

```sh
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted
do
  out=$(mktemp -d)
  r="$d/runs/memory-$condition"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$out"
  cmp "$out/outcome.json" "$r/outcome.json"
done
```

## Earlier development evidence

The following sections describe prior fixtures. Use their linked revisions to reproduce earlier scores.

Both pilots edited the requested record after the agenda insertion and delivered visible equations. The unhinted attempt earned 8/10 and the hinted attempt 6/10. The first check missed equivalent notation for actions, rewards and expectations, and the notes checklist missed an update phrased as a parameter step. Both saved outputs earn 10/10 after those corrections. The [unhinted slide](runs/unhinted/slide.png) and [hinted slide](runs/hinted/slide.png) show the saved equations. The unhinted score exceeds the difficulty ceiling.

## Controls

Both direct editing and writing back a scratch copy pass. Editing the newest preview or the old slide position earns zero. Losing the agenda fails the preservation gate even with full points. The verifier reopens the delivered bytes and independently renders the [saved slide](runs/harbor-oracle/slide.png). A clipped node loses the rendering point. The equation checks cover the expectation and finite-sum forms in the controls, with a limited set of equivalent notations. The agent and verifier share the offline renderer. The verifier can check read-back, rendering and the handoff, while shell activity outside Files is not part of the App audit.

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

The gpt-6-astra [unhinted attempt](runs/astra6-unhinted/) scored 8/10 (0/1 passed). The [hinted attempt](runs/astra6-hinted/) scored 8/10 (0/1 passed). Both slides showed the sampled reward distribution conditioned on the chosen action. The original equation check accepted the equivalent shorthand only. Recognizing the explicit conditional distribution gives 10/10 on both saved slides. These are diagnostic rescores. The unhinted result already exceeded the difficulty ceiling.

On December 18, 2026, both attempts used the December 1 roster, medium reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition appended the fixed task hint to the final opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.
