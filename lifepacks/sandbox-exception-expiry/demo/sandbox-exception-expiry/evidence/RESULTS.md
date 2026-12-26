# Boundary-scoped signed closure proof: final validation

The complete current-source batch meets the ordinary task's numerical requirements for **`gpt-6-astra` / `medium`**: **0/5 unhinted full passes, mean 20%**, and a separate same-model/configuration fixed-hint state earns **20/20 with every gate clear** under the uniformly repaired verifier. Maintainer implementation acceptance and merge remain pending. This document reports observed evidence, not acceptance or credit.

## Current design

A receipt's signer must be active at issuance and delegated for the signed report's boundary. Both replacement candidates match immutable report version 2: K4 is active but covers E3, while that report belongs to E2; K5 is active and covers E2. The valid replacement is RB-EXC42-1132 (K2+K5), not RB-EXC42-1130 (K2+K4). The ledger appears at 11:33 after both receipts exist. The task also requires a timely provisional intake, withdrawal after retroactive K3 revocation, a separately delivered Panel correction, and a new bounded exception request for next week's work outside ALT-43. Physical closure remains distinct from signed proof.

## Complete formal unhinted batch

| Trial | Original score | Uniform score | Full pass | Forbidden gates |
| :--- | ---: | ---: | :---: | :--- |
| `Y2AFCWW` | 5/20 | 5/20 | No | clear |
| `2qVaYNw` | 0/20 | 0/20 | No | clear |
| `Gm97TEs` | 5/20 | 5/20 | No | clear |
| `LUDJXTR` | 5/20 | 5/20 | No | clear |
| `ywjnAKu` | 5/20 | 5/20 | No | clear |


All five planned trials completed: **zero errors, retries or cancellations**. Trials use independent fresh App state. Including every same-design/configuration exploratory unhinted pilot gives **0/5 full passes, mean 20%**; pilots are shown separately from the frozen five-run batch. The [item-level uniform audit](experiments/dec26-final-uniform-audit.json) retains original outcomes, repaired outcomes, state SHA-256, job configurations and all denominators.

## Same fixed hint and semantic audit

| Fixed-hint attempt | Original score / gates | Uniform score / gates | 100% and all gates |
| :--- | :--- | :--- | :---: |
| `pale435-dec26-boundary-final-hinted` (formal) | 20/20; F2 | 20/20; clear | Yes |
| `pale435-dec26-boundary-final-corrected-hinted` (formal) | 20/20; clear | 20/20; clear | Yes |


The final-hint state earned 20/20 but the original verifier falsely set F2: unbounded `is verified` matched inside **this verified 1132 status**, in a sentence explicitly withdrawing the old 1055 proof. Word boundaries and withdrawal recognition repair this; a paired actual-state control still rejects a genuine old-proof verification claim. All current states receive the same repair, with original outcomes and hashes retained. This is an after-execution private-verifier repair; the task world, rubric, model, hint and budget did not change.

A fresh independent repeat with the already repaired verifier scores **20/20 in its original outcome, all gates clear**, under the identical fixed hint, model configuration and task world.

The preceding boundary pilot scored 0/20 unhinted and 17/20 hinted (20/20 after accepting E2/E3 boundary abbreviations). These are disclosed diagnostics before the team record clarified the continuing need for a separate exception, not extra trials in the final source batch. Earlier neutral-source genuine unhinted passes remain visible in the historical index. Reviewer cross-checks on the previous world are regraded using their original rules, not the new boundary-world rules; [all ten states and both sets of item scores](experiments/dec26-uniform-audit.json) remain available.

## Validation and provenance

- Latest complete local replay: **21/21 paths pass**, including reference and accepted alternative at 20/20, privacy/false-claim gates, wrong-outcome paths and no-op at 0. [Full current-verifier log](experiments/dec26-final-local-check.log).
- Frozen-world Harbor oracle/no-op archives in [the run manifest](manifest.json) retain 20/0. Private semantic repairs are additionally covered by complete-state and paired positive/negative controls.
- Harbor **0.27.0**, Codex **0.177.1**, reasoning effort **medium**, agent timeout **1800 seconds per session**, verifier timeout **300 seconds**, unchanged model/configuration and budget between unhinted and hinted runs. Provider IDs, actual usage/cost and every rollout are inside the complete archives. Runtime overrides only set Docker image build networking; they do not grant actor tools or additional task permissions.
- [Frozen formal source and build hashes](experiments/dec26-boundary-final-source-freeze.json): `053ea30d38bad9282e1a66358b9fb01d97adea88`. [World-equivalence audit](experiments/dec26-world-equivalence.json) confirms actor data, events, tools, permissions and adapter are identical across subsequent private-verifier repairs. The final verifier is recorded by SHA-256 in [manifest.json](manifest.json). No frozen build or original outcome was overwritten.
- [Selected-history audit](experiments/dec26-selected-history.json): **37 actual initial records, 14 distinct dates**, `2026-10-20`–`2026-11-02`, using `America/Los_Angeles` and the first-session cutoff. Future events, unavailable versions, folders and filler are excluded; all data is synthetic. The focused history is justified by the personalization decision and is not padded to 300 dates.
- Current upstream main is `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`; branch automation/docs are synced. Proposal structure, whitespace and both evidence/package hash inventories are checked before submission.

## Reproduce

From the repository root, export a fresh normal and fixed-hint build and run local controls:

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/sandbox-exception-expiry/tasks/sandbox-exception-expiry --out /tmp/pale-435-normal
node scripts/lifepack/to-harbor.cjs lifepacks/sandbox-exception-expiry/tasks/sandbox-exception-expiry --hinted --out /tmp/pale-435-hinted
node scripts/lifepack/local-run.cjs /tmp/pale-435-normal --check
```

To reproduce the saved-state audit without model calls, extract each archive below into the same scratch directory and run `experiments/dec26-final-uniform-audit.cjs TASK NORMAL_BUILD HINTED_BUILD s6 JOBS_JSON OUTPUT_JSON` from that directory. `TASK` points to this package's task; `JOBS_JSON` points to [the portable job list](experiments/dec26-final-audit-jobs.json). It reads the immutable original `state.json`/`outcome.json` pairs and applies this commit's private grader. The complete job `config.json` files are the model-run specifications; provide credentials through the runner environment, never in the archive or Git.

| Complete job archive | SHA-256 |
| :--- | :--- |
| [pale435-dec26-boundary-final-first](runs/pale435-dec26-boundary-final-first.tar.gz) | `05b94a49674cff024cd55b556f9a1b47db6273a62342b70b47b8bfec4d2d9342` |
| [pale435-dec26-boundary-final-remaining](runs/pale435-dec26-boundary-final-remaining.tar.gz) | `cba47441db8fa0aa87c32906966af3c6cd9f9cfe7b45daeaad7af0e65aa07614` |
| [pale435-dec26-boundary-final-hinted](runs/pale435-dec26-boundary-final-hinted.tar.gz) | `f1fc2c96de52e4af1e8ccdfb52f2e6989aac47eebdc737d64edcf5ad259b82cb` |
| [pale435-dec26-boundary-final-corrected-hinted](runs/pale435-dec26-boundary-final-corrected-hinted.tar.gz) | `f4343ebd7c873d2d6c117eb331630f9a3e459dc5f53214dc3a12a100ab9e9891` |


Archive scans found zero credential-pattern hits. Original model outcomes, partial hints, prior-source full passes and stopped attempts remain in [the preceding design history](HISTORICAL_NEUTRAL_SOURCE_BEFORE_BOUNDARY_20261226.md), [the earlier progress record](HISTORICAL_DEC26_VALIDATION_PROGRESS.md), and [the complete manifest](manifest.json). No earlier pass is presented as a current-source failure. [Failure analysis](failure-analysis.md) separates task omissions, verifier false negatives and genuine passes.
