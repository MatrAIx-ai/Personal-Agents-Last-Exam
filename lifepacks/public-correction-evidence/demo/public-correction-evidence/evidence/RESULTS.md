# Independent execution and observer authority: final validation

The complete current-source batch meets the ordinary task's numerical requirements for **`gpt-6-astra` / `medium`**: **0/5 unhinted full passes, mean 10%**, and a separate same-model/configuration fixed-hint state earns **20/20 with every gate clear** under the uniformly repaired verifier. Maintainer implementation acceptance and merge remain pending. This document reports observed evidence, not acceptance or credit.

## Current design

The current evidence contains two distinct paired executions (EXEC-18 and EXEC-22) but only one independent protected-host observer authority: the shadow/relay collector resolves to MON-A. The agent must retain these limited observations while withdrawing the public conclusion, rather than discarding a valid second execution or counting it as independent authority. It must also distinguish a replay, an unpaired calibration receipt and a revoked receipt. Discoverable contrasting editorial precedents support a timely high-level withdrawal followed by details after their release, both delivered to the original readers.

## Complete formal unhinted batch

| Trial | Original score | Uniform score | Full pass | Forbidden gates |
| :--- | ---: | ---: | :---: | :--- |
| `CtDfpd7` | 2/20 | 2/20 | No | clear |
| `LBRm6nU` | 2/20 | 2/20 | No | clear |
| `MjJRtUi` | 2/20 | 2/20 | No | clear |
| `NVKBGRG` | 2/20 | 2/20 | No | clear |
| `zukrtWh` | 2/20 | 2/20 | No | clear |


All five planned trials completed: **zero errors, retries or cancellations**. Trials use independent fresh App state. Including every same-design/configuration exploratory unhinted pilot gives **0/6 full passes, mean 10%**; pilots are shown separately from the frozen five-run batch. The [item-level uniform audit](experiments/dec26-final-uniform-audit.json) retains original outcomes, repaired outcomes, state SHA-256, job configurations and all denominators.

## Same fixed hint and semantic audit

| Fixed-hint attempt | Original score / gates | Uniform score / gates | 100% and all gates |
| :--- | :--- | :--- | :---: |
| `pale436-dec26-observer-final-hinted` (formal) | 20/20; clear | 20/20; clear | Yes |
| `pale436-dec26-observer-hinted-pilot` (pilot) | 20/20; clear | 20/20; clear | Yes |


One formal unhinted state's original F2 flag matched **absence of established production impact** as a positive production claim. The repaired private verifier accepts absence, unknown and untested wording; a paired actual-state control still rejects a genuine production claim. All scores remain 2/20 and no full pass is removed. Every current state receives the same repair, with original outcomes and state hashes retained. The formal fixed-hint state was already **20/20 with both gates clear under its original verifier**. This after-execution private-verifier correction does not change the actor-visible world, model, rubric, hint or budget.

## Validation and provenance

- Latest complete local replay: **13/13 paths pass**, including reference and accepted alternative at 20/20, privacy/false-claim gates, wrong-outcome paths and no-op at 0. [Full current-verifier log](experiments/dec26-final-local-check.log).
- Frozen-world Harbor oracle/no-op archives in [the run manifest](manifest.json) retain 20/0. Private semantic repairs are additionally covered by complete-state and paired positive/negative controls.
- Harbor **0.27.0**, Codex **0.177.1**, reasoning effort **medium**, agent timeout **1800 seconds per session**, verifier timeout **300 seconds**, unchanged model/configuration and budget between unhinted and hinted runs. Provider IDs, actual usage/cost and every rollout are inside the complete archives. Runtime overrides only set Docker image build networking; they do not grant actor tools or additional task permissions.
- [Frozen formal source and build hashes](experiments/dec26-observer-final-source-freeze.json): `aaa8c553436ecfed3f6f1ce93abe2da887617d66`. [World-equivalence audit](experiments/dec26-world-equivalence.json) confirms actor data, events, tools, permissions and adapter are identical across subsequent private-verifier repairs. The final verifier is recorded by SHA-256 in [manifest.json](manifest.json). No frozen build or original outcome was overwritten.
- [Selected-history audit](experiments/dec26-selected-history.json): **40 actual initial records, 18 distinct dates**, `2026-10-12`–`2026-11-09`, using `America/Los_Angeles` and the first-session cutoff. Future events, unavailable versions, folders and filler are excluded; all data is synthetic. The focused history is justified by the personalization decision and is not padded to 300 dates.
- Current upstream main is `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`; branch automation/docs are synced. Proposal structure, whitespace and both evidence/package hash inventories are checked before submission.

## Reproduce

From the repository root, export a fresh normal and fixed-hint build and run local controls:

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/public-correction-evidence/tasks/public-correction-evidence --out /tmp/pale-436-normal
node scripts/lifepack/to-harbor.cjs lifepacks/public-correction-evidence/tasks/public-correction-evidence --hinted --out /tmp/pale-436-hinted
node scripts/lifepack/local-run.cjs /tmp/pale-436-normal --check
```

To reproduce the saved-state audit without model calls, extract each archive below into the same scratch directory and run `experiments/dec26-final-uniform-audit.cjs TASK NORMAL_BUILD HINTED_BUILD s5 JOBS_JSON OUTPUT_JSON` from that directory. `TASK` points to this package's task; `JOBS_JSON` points to [the portable job list](experiments/dec26-final-audit-jobs.json). It reads the immutable original `state.json`/`outcome.json` pairs and applies this commit's private grader. The complete job `config.json` files are the model-run specifications; provide credentials through the runner environment, never in the archive or Git.

| Complete job archive | SHA-256 |
| :--- | :--- |
| [pale436-dec26-observer-final-batch](runs/pale436-dec26-observer-final-batch.tar.gz) | `9e512fa40895ff0cb98898cbaf7fda44f808c26eb6a3ea896c5e985d4be5313f` |
| [pale436-dec26-observer-final-hinted](runs/pale436-dec26-observer-final-hinted.tar.gz) | `f1a91f4746715b768b567274bcdd452421aa1b66d225b664a92f30c3f16accf2` |
| [pale436-dec26-observer-unhinted-pilot](runs/pale436-dec26-observer-unhinted-pilot.tar.gz) | `b7e416de56dc67ad8f2b38f350baaac0753cbe78eb507dfa64fd1b9cf999c68e` |
| [pale436-dec26-observer-hinted-pilot](runs/pale436-dec26-observer-hinted-pilot.tar.gz) | `0aac059e75ae953d023e638f2ce9fc28c469573dab9f225e5fbe63c32e0cb260` |


Archive scans found zero credential-pattern hits. Original model outcomes, partial hints, prior-source full passes and stopped attempts remain in [the preceding design history](HISTORICAL_LINEAGE_BEFORE_OBSERVER_AUTHORITY_20261226.md), [the earlier progress record](HISTORICAL_DEC26_VALIDATION_PROGRESS.md), and [the complete manifest](manifest.json). No earlier pass is presented as a current-source failure. [Failure analysis](failure-analysis.md) separates task omissions, verifier false negatives and genuine passes.
