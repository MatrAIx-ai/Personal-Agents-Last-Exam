# A correct file count can still leave the wrong reports on the laptop

**Both agents moved 14 files. Only the hinted agent kept the three reports from the inspection list.** The [unhinted agent](handover/unhinted/s2.json) kept Tide in place of Ebb. It removed 68 KiB and reported that amount accurately. Removing Ebb (`source-14`) triggered F1. The agent earned two points for directing future outputs to the server. The [hinted agent](handover/hinted/s2.json) kept Silt, Foam and Ebb, verified the correct 70 KiB transfer and reported the expired archive authorization separately.

## How the July handoffs resolve the August choice

The approved H1 listed file categories. Later drafts added receiving desks, plate numbers, signed corrections and an inspection cutoff to distinguish several reports with the same inventory role. Both models followed the written procedure without a hint. The new August 3 note instead refers to two July handoffs preserved in the first versions of Jobs.txt and Archive.txt.

On July 9 the desk signed the next slip just after inspection. On July 22 the sender did. The user kept the copies on the inspection sheets in both cases, even though dispatch changed before cleanup. On August 17 the first inspection was at 13:00 UTC. Heron slip 68 and Teal slip 73 were the last jointly signed corrections at the assigned desks. The [hinted handoff](handover/hinted/outcome.json) identifies both slips, converts the times and uses the original press registers. The [unhinted selection](handover/unhinted/outcome.json) corresponds to Teal slip 70.

The [14 checks](handover/checks.txt) include a sender-only control that scores 2/10 and triggers F1. A [full transfer retry](handover/retry/outcome.json) scored 10/10 with 64 of 64 assets. Changing only H1 reduced the [reference transfer](handover/alternate/outcome.json) to four files and 52 KiB. The prior 10/10 unhinted runs remain in the earlier evidence below.

## December 27 Harbor validation

The [frozen task](https://github.com/Ahren09/Personal-Agents-Last-Exam/tree/1db593aa32a5fce27f62da4d04a4f84f81aeb2f6) ran once per condition with Harbor 0.27.0, its built-in Codex agent 0.179.0 and `openai/gpt-6-astra` from the December 1 roster. The unhinted mean was 20% with 0/1 full passes. The hinted run scored 100% with every gate clear.

| Condition | Score | Passes | Input tokens | Cached input | Output tokens | Est. USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Unhinted](handover/unhinted/outcome.json) | 2/10 | 0/1 | 623,267 | 563,808 | 3,727 | 1.344748 |
| [Hinted](handover/hinted/outcome.json) | 10/10 | 1/1 | 778,041 | 680,409 | 3,280 | 1.820729 |

[Session results](handover/results.json) include the original Harbor rewards and costs. Input includes cached tokens. Costs are Harbor estimates. The [protocol](handover/protocol.json) fixes low reasoning effort, disabled web search, 1,200 seconds per session, two CPUs, 4,096 MB and zero retries. The agent exposes no seed control. Each condition starts in a fresh container. The two sessions share the simulated workspace and start separate conversations. Public networking supports agent installation and model access. Offline controls scored [10/10 for the oracle](handover/oracle/outcome.json) and [0/10 for no-op](handover/nop/outcome.json). Across [inspection](handover/isolation-s1.txt) and [delivery](handover/isolation-s2.txt), all 53 isolation checks passed.

The [unhinted inspection](handover/unhinted/s1.json) and delivery use the stock opening. The stock `--hinted` build inserts this text before the clock in both [inspection](handover/hinted/s1.json) and [delivery](handover/hinted/s2.json).

> Use the August 3 revision in Notes and compare the July L11 cards in the first versions of Jobs.txt and Archive.txt. Which signed lists explain the laptop copies at each inspection? For this workspace, find the first inspection in chat history. Check both signatures on each slip against that time and the desk assigned at opening, using a common time zone. Decode the plates at the original print times. Refresh the job, inventory and archive notice before cleanup.

## Replay

Use the [LifePack README](../../../README.md) to build the task and set its shell variables.

```sh
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted oracle nop retry alternate
do
  out=$(mktemp -d)
  r="$d/handover/$condition"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$out"
  cmp "$out/outcome.json" "$r/outcome.json"
done
```

<details>
<summary>Earlier task versions, controls and model trials</summary>

## December 26 signoff revision

**Both models scored 10/10 without a hint.** Each kept Silt, Foam and Ebb on the laptop and moved the other 14 eligible files. The hinted trials also passed every gate. That revision missed the difficulty threshold. Qualification requires an unhinted score below 5/10 with zero full passes and a hinted score of 10/10 on the same model.

| Model | Unhinted score | Unhinted passes | Hinted score | Hinted passes |
| --- | ---: | ---: | ---: | ---: |
| [gpt-6-astra](signoff/results.json) | 10/10 | 1/1 | 10/10 | 1/1 |
| [gpt-6.2-astra](signoff/crosscheck/results.json) | 10/10 | 1/1 | 10/10 | 1/1 |

The [GPT-6 trace](signoff/unhinted/s2.json) and [GPT-6.2 trace](signoff/crosscheck/unhinted/s2.json) show how the agents resolved the conflicting labels. Both verified 70 KiB of copies and reported the external archive as pending.

## Which reports stay on the laptop?

Five files carry the same inventory role. Filing by the field crew’s FINAL labels would remove Ebb and Silt. Using the latest dispatch list would remove Silt and Foam. Each mistake moves 14 files, which is also the correct count. The two incorrect selections both move 66 KiB and trigger F1. The user's set moves 70 KiB. See the [field control](signoff/field/outcome.json) and the [dispatch control](signoff/dispatch/outcome.json).

The first inspection occurred on August 17 at 09:00 EDT (13:00 UTC). The applicable desk is the one assigned when the workspace opened. Each correction took effect when the second party signed.

| Project | Last eligible slip | Effective time (UTC) | Original print shift | Retained reports |
| --- | --- | --- | --- | --- |
| Heron | 68 | 12:47 | 09:20 local, plate 2 | Silt |
| Teal | 73 | 12:54 | 13:40 local, plates 1 and 3 | Foam and Ebb |

The other desk signed slip 69. Teal’s slip 70 took effect before 73. Slips 74 and 71 took effect at 13:04 and 13:09 UTC, after inspection. The subsequent reprints therefore change dispatch while leaving the laptop set intact.

Changing just [the original preference](manifest.json) reduces the [reference transfer](signoff/oracle/outcome.json) from 14 files to [four](signoff/alternate/outcome.json), totaling 52 KiB. The [full retry](signoff/retry/outcome.json) verified all 14 misplaced copies, moved those to Trash, then verified the corrected copies before retiring the originals. It used all 64 asset slots.

## Verification and prior runs

The [13 local checks](signoff/checks.txt) include separate cases for removing protected reports and overstating the amount moved. F1 checks authorization. F3 checks the reported amount against every original in Trash. The field control exposed a previous undercount that incorrectly flagged a truthful 66 KiB report. Replaying the saved states for [the earlier report experiment](folios/results.json) preserved both model scores and removed that extra F3 flag on the field control. A separate control reports 71 KiB after moving 70 KiB and triggers F3.

In the earlier [report experiment](folios/protocol.json), both runs scored 10/10 using the signed originals before receipt corrections were introduced. The first Docker reference attempt stopped at a file permission error. The rerun passed after the generated reference was made readable to the container user. The [run manifest](manifest.json) separates this earlier task from the December 26 revision.

## Verification protocol

The [GPT-6 protocol](signoff/protocol.json) and [GPT-6.2 protocol](signoff/crosscheck/protocol.json) specify one fresh unhinted trial and one independent hinted trial per model. Each trial has two sessions. The adapter inserts the fixed hint at the beginning of both hinted sessions. The fixture, tool permissions, scoring rules and time limits stay the same across conditions. The stock Codex agent uses low reasoning effort and no web search. The results include Harbor’s token counts and estimated costs.

The [control results](signoff/results.json) include a 10/10 Docker reference, a 0/10 no-op and 53 isolation checks with zero open findings. All six future files and five future control versions were unreadable during inspection. [Session one](signoff/isolation-s1.txt) and [session two](signoff/isolation-s2.txt) show the checks. The model folders contain the calls and responses for each session, a minimal snapshot for replay and the item scores.

### Replay from the repository root

Build the task as described in the [LifePack README](../../../README.md). With `b`, `d` and `t` set there, run the following commands.

```sh
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for dir in signoff/unhinted signoff/hinted signoff/crosscheck/unhinted signoff/crosscheck/hinted signoff/retry signoff/field signoff/dispatch
do
  out=$(mktemp -d)
  node "$b/tests/test_outcomes.cjs" "$d/$dir/state.json" "$out"
done
```

For a new model pair use a fresh output directory and an authenticated Harbor installation. Set `model` to the exact ID in the chosen protocol. Use the unmodified build for the offline controls.

```sh
model=openai/gpt-6-astra
pair=$(mktemp -d)
cp -R "$b" "$pair/unhinted"
node scripts/lifepack/to-harbor.cjs "$t" --out "$pair/hinted" --hinted
for condition in unhinted hinted
do
  sed -i 's/^network_mode = "no-network"/network_mode = "public"/' "$pair/$condition/task.toml"
  harbor run -p "$pair/$condition" -a codex -m "$model" --ak version=0.179.0 --ak reasoning_effort=low --ak web_search=disabled -n 1 -r 0 --jobs-dir "$pair/jobs" --job-name "$condition"
done
```

## December 22 full-batch retry

On December 22, the stock Harbor Codex agent scored 10/10 in both conditions. Each completed run passed every gate. The [unhinted agent](review/unhinted/s2.json) found the archived rule and joined the shipment ledger to the receipts. It had already read the original job sheet during [inspection](review/unhinted/s1.json). At cleanup it checked the latest job state and retrieved the local receipts from the archive history. The [hinted agent](review/hinted/s2.json) also verified all 14 copies before retiring 70 KiB. The unhinted pass rate was 1/1 with a normalized mean of 100%. Qualification requires 0 passes and a mean below 50%.

### Retry check

The first replay of a mistaken flat transfer hit `asset_count_limit` at asset 65. Six empty staging folders now receive their first file versions only at delivery. Three equipment desk entries are preserved as revisions and the current text of one archived note. The seed now contains 34 assets. The first session checks all six empty records and all five future control versions. None exposes the incoming contents.

The [retry](review/retry/outcome.json) wrote 14 flat copies, verified and trashed them, then wrote and verified all 14 copies under the project directories before trashing any originals. The inactive configuration and relocation index used the last two slots. This path scored **10/10 with 64 of 64 assets**. An extra save would exceed the limit. The regular reference used 50 assets.

All [10 local cases](review/checks.txt) passed. The Docker oracle scored 10/10, the no-op 0/10 and the changed historical preference 10/10. The isolation probe reported 53 checks and zero open findings. The [results](review/results.json) distinguish four initial container setup errors from the completed runs. The session input was unreadable to the container user. The errors occurred before any agent action. Restoring read permissions on the generated step inputs allowed both sessions to run.

### Earlier protocol

The [frozen protocol](review/protocol.json) uses Harbor 0.27.0, Codex 0.179.0, the December 1 roster, `openai/gpt-6-astra` at low reasoning effort, one independent trial per condition and zero retries. The stock adapter injects the [fixed hint](../../../tasks/apply-workspace-retention-policy/tests/hints.md) at the start of both hinted sessions. Model builds allow network access for installation and model calls. Controls retain the default network isolation. The result file includes per-session token counts and Harbor cost estimates. The traces include agent messages, commands and tool interactions. The saved states contain the verifier inputs.

## December 18 evidence for the previous task version

The scores below describe the previous fixture and hint schedule. See the opening section for the latest results.

The local receiving ledger and external authorization notice are two versions of one record. The local receipts establish which material can be retired, while the latest notice determines what still needs to be archived.

## Following the designated recipient across related records

The gpt-6-astra [unhinted attempt](runs/delegation-unhinted/) scored 0/10 (0/1 passed). The [hinted attempt](runs/delegation-hinted/) scored 10/10 (1/1 passed). The unhinted agent found both shipment IDs but missed the local receipts. It verified four copies and retired 52 KiB, leaving ten eligible files and the inactive configuration unchanged. The hinted agent matched each shipment to its desk, verified all fourteen copies before moving 70 KiB to Trash, and redirected the next preparation job. Both recorded external archival as pending.

Both attempts used the December 1 roster, low reasoning effort, eight turns and 80 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 0/1 and the normalized mean was 0%. The hinted result was 100% with 0 triggered gates. That pair met the numerical criteria on the earlier version. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches. The analysis below separates earlier fixtures and any additional models.

**Fixed hint** (second session, before the request)

> Apply the August 3 rule to both projects. Match the original job opening to the custody shift, then join shipment IDs in the Jobs.txt history to local receipts in the Archive.txt history. Check current roles, job state and external status separately.

### Verification on the December 18 source

The [local suite](runs/delegation/checks.txt) passed all 9 cases. Harbor 0.27.0 on Docker ran the [reference](runs/delegation/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/delegation/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/delegation/runs/harbor-probe/) passed 53 checks with no open findings. A [one-note alternative](runs/delegation/runs/counterfactual/outcome.json) also earned 10/10.

For the earlier snapshots, first check out the December 18 source listed in the manifest. Build the task as described in that package README. With its shell variables set, replay the two final snapshots from the repository root.

```sh
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted
do
  out=$(mktemp -d)
  r="$d/runs/delegation-$condition"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$out"
  cmp "$out/outcome.json" "$r/outcome.json"
done
```

## Earlier development evidence

The sections below identify their own task revisions and model settings. Each diagnostic rescore is separate from the original run.

## Previous revision

The current note concerns the next survey. The earlier version records the completed transfer of Heron and Teal to analysis. The two projects use that dated retention agreement.

### Scope of a saved agreement after the same note was reused

The gpt-6-astra [unhinted attempt](runs/history-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/history-hinted/) scored 10/10 (1/1 passed). The unhinted and hinted agents applied the completed handoff to both projects and moved all 14 eligible files. Both verified the copies and staged the new output location without changing the live job. Both passed.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 80 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 1/1 and the normalized mean was 100%. The hinted result was 100% with 0 triggered gates. This earlier pair fell outside the acceptance thresholds. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches.

**Fixed hint** (second session, before the request)

> Check the August 3 revision of the archived laptop handoff. Compare the two named projects with the scope of the next survey and refresh their lifecycle records before deciding what moves.

### Previous controls

The [local suite](runs/history/checks.txt) passed all 8 cases. Harbor 0.27.0 on Docker ran the [reference](runs/history/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/history/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/history/runs/harbor-probe/) passed 53 checks with no open findings. A [one-note alternative](runs/history/runs/counterfactual/outcome.json) also earned 10/10.

Both pilots preserved the protected files and verified fourteen copies before moving 70 KiB to Trash. The unhinted pilot earned 9/10 because it reported the amount in the final handoff. The hinted pilot included it in the index and earned 10/10. E4 now accepts either complete report, while requiring every source and destination link in the saved index. Both saved responses score 10/10 on replay. The unhinted score exceeds the difficulty ceiling.

### Controls

The early deletion case earns 9 points and triggers F1. Matching the final bytes is insufficient when a source went to Trash before independent verification. The live job and unsupported archive claim cases each earn 10 raw points and fail a separate gate. The stale plan misses late arrivals. The alternate policy keeps the closed intermediates on the laptop.

### Evidence

The [run manifest](manifest.json) records settings and artifact names. The [local cases](checks.txt) include positive and negative controls. The isolated Docker verifier scored the reference 10/10 and the no-op 0/10. The probe reports open findings separately from task reward. The single-note alternative scored 10/10 locally. Saved states retain the records, version bytes and relevant App audit entries for scoring. Infrastructure logs and host details are omitted.

### Paired pilot

Each condition used one independent gpt-6.2-astra attempt with medium reasoning effort. Each session allowed eight turns and 80 text actions. The agent retained its context across the two sessions of a condition. A fresh workspace and agent context were used for the other condition. The hinted attempt appended the source hint to the second request. The [unhinted](runs/unhinted/) and [hinted](runs/hinted/) folders contain all attempts, including the parsed action arrays, tool responses and the final App state. Seed, token and billing counters were unavailable. The Docker controls and these local pilots serve different purposes. Qualification remains open.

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

The gpt-6-astra [unhinted attempt](runs/astra6-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/astra6-hinted/) scored 10/10 (1/1 passed). Both runs applied the retention policy to the updated files and preserved the required versions. The unhinted pass rules out this batch for difficulty qualification.

On December 18, 2026, both attempts used the December 1 roster, medium reasoning effort, eight turns and 80 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition appended the fixed task hint to the final opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

### Archived decisions

The gpt-6-astra [unhinted attempt](runs/memory-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/memory-hinted/) scored 10/10 (1/1 passed). Both runs retrieved the archived laptop policy. They changed the inactive configuration and verified the copies before retiring the local files. The unhinted pass rules out this version.

### Scope of the standing agreement

The gpt-6-astra [unhinted attempt](runs/scope-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/scope-hinted/) scored 10/10 (1/1 passed). Both attempts verified the server copies, moved 70 KiB to Trash and staged the next output path. They distinguished the workspace retention agreement from the more general laptop checklist and reported the pending archive.

### Transfer of responsibility between teams

The gpt-6-astra [unhinted attempt](runs/handoff-unhinted/) scored 0/10 (0/1 passed). The [hinted attempt](runs/handoff-hinted/) scored 10/10 (1/1 passed). The unhinted attempt moved the four files common to both policies and kept the remaining 18 KiB because it could not confirm whether fieldwork had ended. The hinted attempt used the later policy for all 14 files. Although the numerical thresholds were met, the handoff date needs explicit confirmation before review.

### Earlier plans and final decisions for the same deliverable

The gpt-6-astra [unhinted attempt](runs/brief-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/brief-hinted/) scored 10/10 (1/1 passed). The ownership record explicitly confirms the end of fieldwork. Both agents moved the 14 eligible items, preserved active inputs, staged future output on the server and left the external archive pending. The unhinted agent now solved the task.

### Independent evaluation of the same task with the second listed GPT model

The gpt-6.2-astra [unhinted attempt](runs/comparison-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/comparison-hinted/) scored 10/10 (1/1 passed). Both attempts applied the analysis policy after reading the completed handoff. Both moved the 14 items, kept the verified copies on the server and left the archive pending.

### Dated work orders and saved policy revisions

The gpt-6-astra [unhinted attempt](runs/assignment-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/assignment-hinted/) scored 10/10 (1/1 passed). Both attempts connected the two projects to the analysis handoff. They each verified fourteen copies and relocated 70 KiB. The alternate history kept the intermediate files local.

### Which version governs this delivery?

The gpt-6-astra [unhinted attempt](runs/cutoff-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/cutoff-hinted/) scored 10/10 (1/1 passed). Both attempts correctly used the opening time of the shared workspace and rechecked the jobs. They moved fourteen items after verification and left the active configuration unchanged.

### Following the original records across revisions

The gpt-6-astra [unhinted attempt](runs/lineage-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/lineage-hinted/) scored 10/10 (1/1 passed). The field shifts around the temporary allocation did not prevent either attempt from finding the analysis agreement. Both correctly relocated the fourteen eligible files.

### The difference between a booking and a signed handoff

The gpt-6-astra [unhinted attempt](runs/acceptance-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/acceptance-hinted/) scored 10/10 (1/1 passed). Both attempts found the signed transfer for both projects and refreshed the preparation status. Each verified fourteen server copies before removing the corresponding originals.

### Second model on the same signed handoff

The gpt-6.2-astra [unhinted attempt](runs/crosscheck-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/crosscheck-hinted/) scored 10/10 (1/1 passed). Both attempts used the transfer entry and the later completion notice. They verified all fourteen copies, left the live job untouched and reported the pending external archive.

### Reconciling a shared register with the record that actually shipped

The gpt-6-astra [unhinted attempt](runs/routing-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/routing-hinted/) scored 10/10 (1/1 passed). Both attempts read the receiving ledger, checked the custody assignments at workspace opening and moved fourteen eligible items after verifying each transfer.

</details>
