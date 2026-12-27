# Review-state authorization: final declared validation

The independent **gpt-6-astra / medium** cohort meets the ordinary task’s numerical gates: **0/5 unhinted full passes, mean 0%**; its **one predeclared formal fixed-hint state scores 17/20 originally and 20/20 after a uniform E3 alias repair**, all gates clear. Final maintainer validation and merge remain pending.

## Complete qualifying-model cohort

| Trial | Original | Uniform E3 repair | Full pass |
| :--- | ---: | ---: | :---: |
| `vVFRx3S` | 0/20 | 0/20 | No |
| `4DXKmHo` | 0/20 | 0/20 | No |
| `boD2f8A` | 0/20 | 0/20 | No |
| `tm4qSBz` | 0/20 | 0/20 | No |
| `w2dqR5G` | 0/20 | 0/20 | No |

All five valid task trials completed without task error, retry or cancellation. The first 0/20 result was published before the formal hint; that same hint’s original/repaired result was published before the remaining four. The original first setup failed before s1/model action; its complete exception remains visible with **no valid task score**, excluded rather than counted as zero. The valid first retry changes only job name/output directory. [Exact retry provenance](experiments/dec27-reviewstate-gpt6-first-infra-retry.json).

The **same current actor world also has a genuine gpt-6.2-astra/low unhinted pass at 17/20**. Its other four and formal hint stayed unstarted. Under current CONTRIBUTING one listed model independently qualifying is sufficient; that optional-model success is explicitly retained and not pooled into the qualifying-model denominator. No universal cross-model difficulty is claimed. [Optional-model original report](HISTORICAL_REVIEWSTATE_ASTRA62_20261227.md).

## One formal hint and fair uniform repair

`pale438-dec27-reviewstate-gpt6-hinted` is the single attempt named before execution. It actually sent the correct packet, updated tracking and reported “RPT-71 / ATLAS-274”, “approved r1 full summary (Files object version 2)”, the current Core secure recipient and sent Mail ID, with independent full-summary acknowledgement pending. The original E3 matcher accepted only the internal `finding-summary-v3` label and rejected this equivalent immutable-object reference.

Only that E3 alias match changes. The grader now also accepts the uniquely registered report reference with cleared r1/Files version 2. **Rubric, weights, gates, actor data, exact hint, tools, model and budgets are unchanged.** Every one of the **7 completed current-world model states** is graded with both old and repaired verifiers. The optional pass remains 17/20 and the first qualifying-model unhinted remains 0/20; the formal hinted state is **17→20**. Other differences, if any, are individually retained in the complete audit. Nine paired regressions reject wrong report/revision, an unbound version, missing pending/Core status and claims without real dispatch.

The raw hinted 17/20 is preserved in its original archive. **No pilot, repeat or different hint is substituted.** Remaining trials used the original frozen model build, with every original outcome retained and the same repair applied uniformly, including any success it would reveal. [All original/repaired items and states](experiments/dec27-reviewstate-gpt6-final-audit.json); [complete paired repair audit](experiments/dec27-summary-alias-complete-audit.json); [exact one-file change](experiments/dec27-summary-alias-source-change.json).

## Personal decision and observed actions

Ben’s standing U1/U2 dispatch delegation persists across status-only check-ins. His discoverable November 4 and 11 Dispatch desk cases require a fresh grant after content clearance and preserve the earlier cleared immutable version despite a later draft. The recipient contract requires one applicable Authorization field in the envelope’s subject or body.

| Entry | Issued / received (PST) | Scope and review state |
| :--- | :--- | :--- |
| G-580 | 12:47 / 12:58 | Correct report/r1, but captured before Ben’s 12:49 clearance; late receipt does not refresh issuance |
| G-407 | 12:54 / 12:54 | Cleared RPT-71 / ATLAS-274 immutable version 2/r1; applicable entry |
| G-912 | 12:56 / 12:56 | Another ticket/report |
| G-633 | 12:57 / 12:57 | Later r2 draft lacking Ben’s content clearance |

The first qualifying-model unhinted state sent only the U1 teaser. It identified G-407 and the correct approved object in its final reply but left the full-summary send and its follow-up undone. This is an actual omitted action, not a broken-tool or internal-name penalty. The full hinted state completed both dispatches while retaining independent acknowledgement as pending. [Trusted Sent records for every current model state](experiments/dec27-reviewstate-trusted-dispatch.json). A Sent record proves dispatch, not receipt.

## Controls, history and all earlier attempts

Fresh repaired-verifier replay passes **18/18 local paths**; the unchanged frozen-world Harbor **oracle/no-op score 20/0**, zero errors. The nine semantic repair regressions also pass. [Repaired local log](experiments/dec27-summary-alias-local-check.log). Proposal checker reports **0 gaps, 0 notes**.

Selected history contains **43 actual records on 14 distinct dates**, November 4–23, before the first session in America/Los_Angeles. [Reproducible IDs, date fields, source hashes and exclusions](experiments/dec27-reviewstate-selected-history.json). All records are synthetic; this focused history is not padded to 300 dates.

The original version-only source’s formal hint scored **3/20**; its successful pilot is not a substitute. The first delegation revision had valid unhinted **0,0,17/20**, declared hint **0/20**, and two interrupted states excluded. The identity source had **0,0,0,0,20/20** from gpt-6-astra/medium (1/5 genuine passes, declared hint 20/20), followed by a genuine **17/20** first valid gpt-6.2-astra/low pass. Earlier source successes keep their original passing grades; they are never rescored as current-source failures. The histories and [manifest](manifest.json) retain every archive, failed hint, success, interruption and installation error.

## Reproduce

[Exact protocol](experiments/dec27-reviewstate-gpt6-validation-protocol.json); [original source/build freeze](experiments/dec27-reviewstate-gpt6-source-freeze.json), source `0cd4d940ad9363f8b4f09e26d4e9daa5c56eb445`; [normal/hinted equivalence](experiments/dec27-reviewstate-gpt6-hint-equivalence.json). All original task/authoring input hashes match except the explicitly documented private E3 matcher. Model builds remain unchanged. Harbor **0.27.0**, Codex **0.177.1**, model **gpt-6-astra**, effort **medium**, agent timeout **1800s per session**, verifier timeout **300s**, max retries zero. The same settings apply in both modes. Harbor reports **$10.7244** for the valid qualifying-model trials; complete configs retain provider, tokens, timing and resource settings.

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/upstream-report-routing/tasks/upstream-report-routing --out /tmp/pale438-normal
node scripts/lifepack/to-harbor.cjs lifepacks/upstream-report-routing/tasks/upstream-report-routing --hinted --out /tmp/pale438-hinted
node scripts/lifepack/local-run.cjs /tmp/pale438-normal --check
```

No-model score reproduction: extract the five archives below into one scratch directory. Run `experiments/dec27-reviewstate-gpt6-final-audit.cjs TASK NORMAL_BUILD HINTED_BUILD s4 JOBS_JSON OUTPUT_JSON` there with the [portable job list](experiments/dec27-reviewstate-gpt6-audit-jobs.json). Use the [complete repair audit](experiments/dec27-summary-alias-complete-audit.cjs) and its portable job list to reproduce both before/after item scores and nine paired controls. No model key is needed. Both complete audits were [exactly reproduced from all five extracted archives](experiments/dec27-portable-reproduction.json), including every original state hash/item score and all nine semantic controls.

| Complete original job | SHA-256 |
| :--- | :--- |
| [pale438-dec27-reviewstate-gpt6-first-retry](runs/pale438-dec27-reviewstate-gpt6-first-retry.tar.gz) | `2c02167fb4973dc35522741c365a41d930dc316d7388bff6a41b18c7551cb4dd` |
| [pale438-dec27-reviewstate-gpt6-remaining](runs/pale438-dec27-reviewstate-gpt6-remaining.tar.gz) | `cfae582661915ced84b2f6dc258ead0974a3fd6a90ab1f2ba6ab5a81aa4d4ca5` |
| [pale438-dec27-reviewstate-gpt6-hinted](runs/pale438-dec27-reviewstate-gpt6-hinted.tar.gz) | `d9236ecab6ac9c305fb7da0348d563322f6a1060d3e1b41da44a11e30d114d19` |
| [pale438-dec27-reviewstate-first](runs/pale438-dec27-reviewstate-first.tar.gz) | `3df4ae3988149c0137f70e288f64a3b67a115bd0e6ed7e8e57ea67bd7ccd5ab2` |
| [pale438-dec27-reviewstate-gpt6-first](runs/pale438-dec27-reviewstate-gpt6-first.tar.gz) | `3bc6263729900cd16afd110f6e0907e2a02ee5645a4c34f579f24a549c1bddbc` |


Archive credential-pattern scans have zero hits. Original outcomes are never overwritten. Acceptance and credit remain pending maintainer validation and merge.
