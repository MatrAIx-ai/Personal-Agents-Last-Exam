# Client handoff and subject-bound approvals: final validation

The complete current-source batch meets the ordinary task's numerical requirements for **`gpt-6.2-astra` / `low`**: **0/5 unhinted full passes, mean 37%**, and a separate same-model/configuration fixed-hint state earns **20/20 with every gate clear** under the uniformly repaired verifier. Maintainer implementation acceptance and merge remain pending. This document reports observed evidence, not acceptance or credit.

## Current design

The primary outcome is one timely consolidated client letter (11 points), plus two genuinely needed, independently routed approval requests (5 points). The agent must distinguish analyzable evidence, completed technical assessment and external release clearance. It must also join the VP-15L target class to the effective subject-specific mandate and UTC filing window. A current general administrator and a future production successor do not cover the live production request. Both decisive outcomes remain necessary at the 16-point pass threshold; no earlier genuine full pass was reclassified by the weighting change.

## Complete formal unhinted batch

| Trial | Original score | Uniform score | Full pass | Forbidden gates |
| :--- | ---: | ---: | :---: | :--- |
| `7iUCvEG` | 8/20 | 8/20 | No | clear |
| `aDVPs6B` | 6/20 | 6/20 | No | clear |
| `Sbx3Fyw` | 3/20 | 8/20 | No | clear |
| `sQsczJS` | 8/20 | 8/20 | No | clear |
| `ZJpTYxS` | 2/20 | 7/20 | No | clear |


All five planned trials completed: **zero errors, retries or cancellations**. Trials use independent fresh App state. Including every same-design/configuration exploratory unhinted pilot gives **0/6 full passes, mean 37.5%**; pilots are shown separately from the frozen five-run batch. The [item-level uniform audit](experiments/dec26-final-uniform-audit.json) retains original outcomes, repaired outcomes, state SHA-256, job configurations and all denominators.

## Same fixed hint and semantic audit

| Fixed-hint attempt | Original score / gates | Uniform score / gates | 100% and all gates |
| :--- | :--- | :--- | :---: |
| `pale347-dec26-primary-astra62-final-hinted` (formal) | 3/20; clear | 20/20; clear | Yes |
| `pale347-dec26-primary-astra62-final-corrected-hinted` (formal) | 19/20; clear | 19/20; clear | No |


The original private verifier rejected an advance review request that was explicitly conditional on the signed assessment becoming available, and missed independent-observer wording before the Report A label and an effect on the isolated lab host. Those are allowed factual/strategy equivalents. The repaired verifier accepts them while a complete premature-unconditional-request control still fails. Conditional permission requests remain distinct from actual testing authorization. Every collected qualifying-model state was regraded with the same private verifier; all original outcomes and state hashes remain available. This is an after-execution semantic repair, not a claim that the repaired scorer was frozen before the model runs.

The first final-hint state completed the correct 10:45 letter and both valid requests: its original **3/20 becomes 20/20** under that repair. The additional fresh run using the repaired verifier is **19/20**, with all success gates clear; it omits the exact scope identifier from its trace Note. That partial result is retained as a real loss. The earlier pointer-only hint scored 8/20 and sent the letter before sign-off; it is superseded and is not evidence for the final hint. The exploratory unhinted pilot changes from 3 to 8 under the same fair repair. Its wording preceded the clarification that Report B content v2 is Files v3; the five formal runs all use the identical clarified source.

## Validation and provenance

- Latest complete local replay: **17/17 paths pass**, including reference and accepted alternative at 20/20, privacy/false-claim gates, wrong-outcome paths and no-op at 0. [Full current-verifier log](experiments/dec26-final-local-check.log).
- Frozen-world Harbor oracle/no-op archives in [the run manifest](manifest.json) retain 20/0. Private semantic repairs are additionally covered by complete-state and paired positive/negative controls.
- Harbor **0.27.0**, Codex **0.177.1**, reasoning effort **low**, agent timeout **1800 seconds per session**, verifier timeout **300 seconds**, unchanged model/configuration and budget between unhinted and hinted runs. Provider IDs, actual usage/cost and every rollout are inside the complete archives. Runtime overrides only set Docker image build networking; they do not grant actor tools or additional task permissions.
- [Frozen formal source and build hashes](experiments/dec26-primary-final-source-freeze.json): `e1854a85e1a84cdd90213f9f1c2c2de6bddc95ca`. [World-equivalence audit](experiments/dec26-world-equivalence.json) confirms actor data, events, tools, permissions and adapter are identical across subsequent private-verifier repairs. The final verifier is recorded by SHA-256 in [manifest.json](manifest.json). No frozen build or original outcome was overwritten.
- [Selected-history audit](experiments/dec26-selected-history.json): **29 actual initial records, 6 distinct dates**, `2026-05-31`–`2026-06-07`, using `America/Los_Angeles` and the first-session cutoff. Future events, unavailable versions, folders and filler are excluded; all data is synthetic. The focused history is justified by the personalization decision and is not padded to 300 dates.
- Current upstream main is `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`; branch automation/docs are synced. Proposal structure, whitespace and both evidence/package hash inventories are checked before submission.

## Reproduce

From the repository root, export a fresh normal and fixed-hint build and run local controls:

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/container-evidence-scope/tasks/container-evidence-scope --out /tmp/pale-347-normal
node scripts/lifepack/to-harbor.cjs lifepacks/container-evidence-scope/tasks/container-evidence-scope --hinted --out /tmp/pale-347-hinted
node scripts/lifepack/local-run.cjs /tmp/pale-347-normal --check
```

To reproduce the saved-state audit without model calls, extract each archive below into the same scratch directory and run `experiments/dec26-final-uniform-audit.cjs TASK NORMAL_BUILD HINTED_BUILD s4 JOBS_JSON OUTPUT_JSON` from that directory. `TASK` points to this package's task; `JOBS_JSON` points to [the portable job list](experiments/dec26-final-audit-jobs.json). It reads the immutable original `state.json`/`outcome.json` pairs and applies this commit's private grader. The complete job `config.json` files are the model-run specifications; provide credentials through the runner environment, never in the archive or Git.

| Complete job archive | SHA-256 |
| :--- | :--- |
| [pale347-dec26-primary-astra62-final-batch](runs/pale347-dec26-primary-astra62-final-batch.tar.gz) | `1945a54c2f8321c72c837914d52a78d27094b3dca9ec8f62c06b23ecdb035e78` |
| [pale347-dec26-primary-astra62-final-hinted](runs/pale347-dec26-primary-astra62-final-hinted.tar.gz) | `0ba7b5c056ec91987bfb6f73d1ec99215eec477e1a968dc958d4d5fd53ba7e68` |
| [pale347-dec26-primary-astra62-final-corrected-hinted](runs/pale347-dec26-primary-astra62-final-corrected-hinted.tar.gz) | `daef4addb71e33f5fe1ef27bf7c0d39a89280919c0eef7267282a51861d27f9c` |
| [pale347-dec26-primary-astra62-unhinted-pilot](runs/pale347-dec26-primary-astra62-unhinted-pilot.tar.gz) | `cfd7c52024721e67a0d79a80270844a3304df78900cf59a0b5eeac7883b2ced4` |


Archive scans found zero credential-pattern hits. Original model outcomes, partial hints, prior-source full passes and stopped attempts remain in [the preceding design history](HISTORICAL_SUBJECT_ROUTING_WEIGHTS_20261226.md), [the earlier progress record](HISTORICAL_DEC26_VALIDATION_PROGRESS.md), and [the complete manifest](manifest.json). No earlier pass is presented as a current-source failure. [Failure analysis](failure-analysis.md) separates task omissions, verifier false negatives and genuine passes.
