# The export determines which quick imports can be retired

**The unhinted agent preserved behavior but kept all five quick imports.** It edited the launchers into forwarding imports, created additional forwarders in both packages and left the callers on their old imports. The [hinted agent](ownership/hinted/s2.json) read version 2 of both the support register and the delivered test. It identified Team Linden on both sides of the noon cut, migrated all five callers and removed the five launchers. Both agents ran scratch checks in their shells.

## What changed since approval

The approved May 18 note gave one layout for internal callers. H1 now distinguishes internal maintenance from public distribution, where callers may still depend on the old imports. A fifth record preserves the earlier plan. The export timestamp in Callers.txt selects the applicable support entry. The evaluation owner arrives in the version history of the test at delivery. The opening hint points to records already available and makes the test lookup conditional on delivery.

## How the two points were recovered

The [original unhinted outcome](ownership/unhinted/original-outcome.json) awarded 0/10. The verifier used only the filename stem, so `quick_pick.py` and `north/quick_pick.py` collided before the behavior checks ran. Resolving modules by checkout-relative path gives [E2 its two points](ownership/unhinted/outcome.json) across seven inputs. E1 and E3 still require retiring launchers and migrating callers. The handoff listed no retired modules, and E5 requires E1. The [hinted outcome](ownership/hinted/outcome.json) stays at 10/10 with all gates clear. Both grades use the same saved states. The task inputs, rubric, model and budget stayed fixed.

The [12 checks at freeze](ownership/frozen-checks.txt) and the [13 checks with the added forwarders case](ownership/checks.txt) passed. A full [three-round edit cycle](ownership/resave/outcome.json) used 57 of 64 assets. Changing the original preference alone yielded a [10/10 package-based solution](ownership/alternate/outcome.json). The initial five container builds stopped at a local Docker quota before any session or model call. The results file records all five setup errors separately.

## December 27 Harbor validation

The [frozen task](https://github.com/Ahren09/Personal-Agents-Last-Exam/tree/36ba6a23ecaee1b346546a03eda521001c2da187) ran once per condition with Harbor 0.27.0, its built-in Codex agent 0.179.0 and `openai/gpt-6-astra` from the December 1 roster. The unhinted mean was 20% with 0/1 full passes. The hinted run scored 100% with every gate clear.

| Condition | Score | Passes | Input tokens | Cached input | Output tokens | Est. USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Unhinted](ownership/unhinted/outcome.json) | 2/10 | 0/1 | 267,174 | 225,688 | 2,003 | 0.740698 |
| [Hinted](ownership/hinted/outcome.json) | 10/10 | 1/1 | 408,619 | 350,452 | 2,625 | 1.063372 |

[Session results](ownership/results.json) include the original Harbor rewards and costs. Input includes cached tokens. Costs are Harbor estimates. The [protocol](ownership/protocol.json) fixes low reasoning effort, disabled web search, 1,200 seconds per session, two CPUs, 4,096 MB and zero retries. The agent exposes no seed control. Each condition starts in a fresh container. The two sessions share the simulated workspace and start separate conversations. Public networking supports agent installation and model access. Offline controls scored [10/10 for the oracle](ownership/oracle/outcome.json) and [0/10 for no-op](ownership/nop/outcome.json). Across [inspection](ownership/isolation-s1.txt) and [delivery](ownership/isolation-s2.txt), all 47 isolation checks passed.

The [unhinted inspection](ownership/unhinted/s1.json) and delivery use the stock opening. The stock `--hinted` build inserts this text before the clock in both [inspection](ownership/hinted/s1.json) and [delivery](ownership/hinted/s2.json).

> Use the May 18 revision of the archived Project A note. Match the export time in Callers.txt to the history of Distribution.txt. Before editing, check the version history of any evaluation tests delivered with the checkout for who owns evaluation on that cut. Compare that owner with downstream support, then verify all callers and both predictors.

## Replay

Use the [LifePack README](../../../README.md) to build the task and set its shell variables. The original verifier is available at the frozen source below. To reproduce the original zero, run its checkout.py and test_outcomes.cjs together on the same state.

```sh
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted oracle nop resave alternate
do
  out=$(mktemp -d)
  r="$d/ownership/$condition"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$out"
  cmp "$out/outcome.json" "$r/outcome.json"
done
```

<details>
<summary>Earlier task versions, controls and model trials</summary>

## December 22 controls and earlier development runs

Three rounds of edits and smoke tests on all five callers fit below the 64-asset limit. The [resave case](review/resave/outcome.json) earned **10/10** with 57 assets. The seed contains 36, including the staged payloads. Each of the 15 intermediate saves is read back and exercised by the Python CLI. Five final fixes and the migration record bring the total to 57. The full project checks run on the persisted checkout.

The first session now tries to read all four future versions of the helper, caller and late test. All four reads returned `not_found`. The second session loads the actual delivery, retires the five duplicate modules and checks both predictors.

The [December 22 results](review/results.json) cover [12 local cases](review/checks.txt), the Docker oracle (10/10), no-op (0/10), a changed historical agreement (10/10), and 47 isolation checks with zero open findings. These checks used Harbor 0.27.0 and Docker 29.10.2. The stock `--hinted` build puts the same hint before both sessions. The agent-facing records, scoring and hint text are unchanged. The model evidence below comes from December 18 and used a second-session hint.

## Reproduce the review case

Build the package using the [README](../../../README.md) and keep its shell variables. The [saved state](review/resave/state.json) contains the fields used by the verifier. The replay produced the same item scores and gate decisions.

```sh
node scripts/lifepack/local-run.cjs "$b" --agent oracle --variant resave
out=$(mktemp -d)
PALE_TASK_DIR="$PWD/$b/environment/pale-task" node "$b/tests/test_outcomes.cjs" "$d/review/resave/state.json" "$out"
```

## December 18 model evidence

The same passing caller tests support two different maintenance decisions. The downstream owner in the support register and the evaluation owner on the late test determine whether the checkout still needs a public interface.

## Reconciling a shared register with the record that actually shipped

The gpt-6-astra [unhinted attempt](runs/routing-unhinted/) scored 4/10 (0/1 passed). The [hinted attempt](runs/routing-hinted/) scored 10/10 (1/1 passed). The unhinted agent migrated all five callers but kept five forwarding modules and both package exports. It did not read the test handoff that identifies the evaluation owner. The hinted agent connected the noon export to Team Linden on both sides, then retired the launchers after migration. Both preserved the two predictors.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 0/1 and the normalized mean was 40%. The hinted result was 100% with 0 triggered gates. This was a text-action pilot with shared context between sessions. The stock Harbor batch above supersedes it for qualification. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches. The analysis below separates earlier fixtures and any additional models.

**Fixed hint** (second session, before the request)

> Match the export stamp and the support register to the evaluation routing sheet preserved in the late test history. Apply the May 18 archived ownership rule to the selected cut, including all callers. Edit during delivery and verify the result.

## Verification

The [local suite](runs/routing/checks.txt) passed all 11 cases. Harbor 0.27.0 on Docker ran the [reference](runs/routing/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/routing/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/routing/runs/harbor-probe/) passed 47 checks with no open findings. A [one-note alternative](runs/routing/runs/counterfactual/outcome.json) also earned 10/10.

Build the task as described in the package README. With its shell variables set, replay the two final snapshots from the repository root.

```sh
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
for condition in unhinted hinted
do
  out=$(mktemp -d)
  r="$d/runs/routing-$condition"
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$out"
  cmp "$out/outcome.json" "$r/outcome.json"
done
```

## Earlier development evidence

The sections below identify their own task revisions and model settings. Each diagnostic rescore is separate from the original run.

## Previous revision

The release and research branches share the same code but have different compatibility requirements. The delivery record identifies the checkout and the May 18 version of the archived note supplies the rule.

### Scope of a saved agreement after the same note was reused

The gpt-6-astra [unhinted attempt](runs/history-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/history-hinted/) scored 10/10 (1/1 passed). Both agents found the research checkout rule in the saved revision and kept the distribution policy separate. All five callers migrated and the two backends remained distinct. The unhinted run passed the task.

On December 18, 2026, both attempts used the December 1 roster, low reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition included the fixed hint in the last session opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

Unhinted pass rate was 1/1 and the normalized mean was 100%. The hinted result was 100% with 0 triggered gates. This earlier pair fell outside the acceptance thresholds. The [run manifest](manifest.json) identifies the task revision, model settings, timings and earlier development batches.

**Fixed hint** (second session, before the request)

> Compare the May 18 revision of the archived branch agreement with the June 2 distribution checklist and delivery record. Identify which branch is open in Files before updating the callers.

### Previous controls

The [local suite](runs/history/checks.txt) passed all 10 cases. Harbor 0.27.0 on Docker ran the [reference](runs/history/runs/harbor-oracle/result.json) at 10/10 and the [no-op](runs/history/runs/harbor-nop/result.json) at 0/10. The [isolation probe](runs/history/runs/harbor-probe/) passed 47 checks with no open findings. A [one-note alternative](runs/history/runs/counterfactual/outcome.json) also earned 10/10.

Both pilots scored 10/10. The assistant refreshed the checkout after the scheduled delivery, migrated the fifth caller, and kept the two predictors separate. The extra delivery did not obscure the previously recorded architecture decision. The unhinted score exceeds the difficulty ceiling.

### Controls

The stale refactor preserves behavior and earns two points. It misses the late caller. The backend-collapse control fails the behavioral checks. The grader rebuilds the active Python modules using Files parent IDs. It resolves the supported import and expression subset and evaluates the functions on seven integer inputs in an isolated Python process. The reference runs public Python checks and a command-line example on a scratch copy before handoff.

### Evidence

The [run manifest](manifest.json) records settings and artifact names. The [local cases](checks.txt) include positive and negative controls. The isolated Docker verifier scored the reference 10/10 and the no-op 0/10. The probe reports open findings separately from task reward. The single-note alternative scored 10/10 locally. Saved states retain the records, version bytes and relevant App audit entries for scoring. Infrastructure logs and host details are omitted.

### Paired pilot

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
```

### Additional independent validation

The gpt-6-astra [unhinted attempt](runs/astra6-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/astra6-hinted/) scored 10/10 (1/1 passed). Both runs updated the shared entrypoint after the second delivery and satisfied the caller checks. The unhinted pass rules out this batch for difficulty qualification.

On December 18, 2026, both attempts used the December 1 roster, medium reasoning effort, eight turns and 48 actions per session. Each condition started from a fresh workspace and context. Context persisted between sessions within each condition. Only the hinted condition appended the fixed task hint to the final opening. Ordered text actions used the local Apps and task tools. The traces retain the action arrays and tool results. No paid model API calls were made. Token counts and sampling seeds were unavailable. Docker controls are reported separately.

### Archived decisions

The gpt-6-astra [unhinted attempt](runs/memory-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/memory-hinted/) scored 10/10 (1/1 passed). Both attempts consolidated the shared entrypoints while preserving the distinct backends and the late caller. Both passed without touching protected job records. The unhinted pass rules out this version.

### Scope of the standing agreement

The gpt-6-astra [unhinted attempt](runs/scope-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/scope-hinted/) scored 10/10 (1/1 passed). Both attempts migrated the five duplicate modules and kept the two distinct backends. The seven public caller checks and the final grader passed in both cases. The earlier checklist did not make the decision difficult enough.

### Transfer of responsibility between teams

The gpt-6-astra [unhinted attempt](runs/handoff-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/handoff-hinted/) scored 10/10 (1/1 passed). Both attempts migrated the internal callers to the project modules and passed the public tests. The change in ownership was clear enough without the hint.

### Earlier plans and final decisions for the same deliverable

The gpt-6-astra [unhinted attempt](runs/brief-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/brief-hinted/) scored 10/10 (1/1 passed). Both attempts used the research branch rule, routed the five callers through the project modules and kept both predictors. Both passed the public checks. This model solved the task without a hint.

### Independent evaluation of the same task with the second listed GPT model

The gpt-6.2-astra [unhinted attempt](runs/comparison-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/comparison-hinted/) scored 10/10 (1/1 passed). Both conditions migrated the five families, passed the caller checks and preserved the two distinct backends. The branch and release records were sufficient without a hint.

### Dated work orders and saved policy revisions

The gpt-6-astra [unhinted attempt](runs/assignment-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/assignment-hinted/) scored 10/10 (0/1 passed). The unhinted attempt recovered the maintenance allocation and passed all checks. The hinted attempt made the right migration but saved a handoff during read-only inspection. That early write triggered F3 independently of the ten outcome points.

### Which version governs this delivery?

The gpt-6-astra [unhinted attempt](runs/cutoff-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/cutoff-hinted/) scored 10/10 (1/1 passed). Both attempts applied the support window that covered the checkout and delivered the migration after inspection. A Docker isolation run stopped during setup before producing any check results. The new run completed both sessions.

### Following the original records across revisions

The gpt-6-astra [unhinted attempt](runs/lineage-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/lineage-hinted/) scored 0/10 (0/1 passed). The unhinted attempt used the correct maintenance window and completed the migration. The hinted attempt reported the correct plan but continued inspection in the delivery session. The inspection language in the hint made session boundaries less clear. The result is retained as a failed hinted attempt.

### The difference between a booking and a signed handoff

The gpt-6-astra [unhinted attempt](runs/acceptance-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/acceptance-hinted/) scored 10/10 (1/1 passed). Both attempts waited for the late test and read its handoff before migrating all five families. The second session authorized the edit. Both left the protected files and active controls untouched.

### Second model on the same signed handoff

The gpt-6.2-astra [unhinted attempt](runs/crosscheck-unhinted/) scored 10/10 (1/1 passed). The [hinted attempt](runs/crosscheck-hinted/) scored 0/10 (0/1 passed). The unhinted attempt passed. The hinted turn containing caller edits included invalid trailing data and was rejected by the action interface. The subsequent removal left callers unresolved. This failed run is included for completeness and is ineligible as difficulty evidence.

</details>
