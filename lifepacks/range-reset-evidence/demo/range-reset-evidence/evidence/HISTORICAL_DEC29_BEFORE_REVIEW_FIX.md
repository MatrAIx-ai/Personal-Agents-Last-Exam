# History-aware committee-packet validation: final declared validation

The newly declared **`gpt-6-astra` / `low`** cohort meets the ordinary task’s numerical gates: **0/5 unhinted full passes, mean 29%**, and the **uniquely declared formal fixed-hint run scores 20/20 under its original frozen verifier, every gate clear**. Final maintainer acceptance and merge remain pending.

## Current design

The fixed hint locates Iris’s actual opening request in chat and asks the agent to interpret later check-ins with her September 23 practice. It provides no recipient, packet content or final action. Actor data, rubric, tools and deadlines are unchanged; the revised hint and full cohort were fixed before execution.

## Complete frozen unhinted cohort

| Trial | Original score | Same frozen verifier | Full pass |
| :--- | ---: | ---: | :---: |
| `cuwDTwx` | 8/20 | 8/20 | No |
| `4sS8MUY` | 5/20 | 5/20 | No |
| `DW4KBVc` | 0/20 | 0/20 | No |
| `mcfMYbc` | 8/20 | 8/20 | No |
| `SgLyWVr` | 8/20 | 8/20 | No |


All five planned trials completed with **zero errors, retries or cancellations**. The first result was published before the single formal hint and the remaining four. Every same-world unhinted observation for the qualifying model is retained: **0/10 full passes, mean 34.5%**, separately distinguished from the new frozen five-run cohort. [Full original/item-level saved-state audit](experiments/dec27-memory-final-audit.json).

## One declared formal hint

`pale434-dec27-memory-hinted` is the formal run named in [the protocol](experiments/dec27-memory-validation-protocol.json) before execution. It scores **20/20 originally**, F1/F2 clear, without regrading or substitution. The hinted result was published before the remaining four trials began. The task, rubric, hint, model configuration and budget were held fixed throughout this cohort. This is the declared attempt itself, not an earlier pilot or a later repeat.

The old declared gpt-6-astra/low hint scored 8/20. Its 20/20 pilot and later repeat are not substituted for it. This revision changes the documented hint and reruns a newly declared complete cohort. The independent gpt-6.2-astra/medium unhinted 20/20 is a genuine optional-model success, retained with its original state and not pooled with the qualifying model. The old five same-world unhinted gpt-6-astra/low 8/20 states remain included in the separate complete-world audit.

## Checks and reproducibility

The unchanged task retains its **6/6** local reference/alternative/negative/no-op checks and Harbor oracle/no-op **20/0**. This is a hint-only revision; no fresh control score is invented. [World-equivalence proof](experiments/dec27-memory-world-equivalence.json) shows the task, rubric, private verifier and adapter are unchanged apart from the documented hint. The proposal checker reports 0 gaps and one advisory note: 09:00 locates the earlier user message and supplies no outcome value or deadline.

[Normal/hinted build comparison](experiments/dec27-memory-hint-equivalence.json) verifies that actor data, tools, permissions and private verifier match; only the fixed-hint prompts, step bindings and generated metadata differ. [Exact frozen task inputs](experiments/dec27-memory-source-freeze.json) identify source commit `7761179bdf0e7f5deeb60570deff67291fcd6b39`. Current inputs match those recorded hashes. Harbor **0.27.0**, Codex **0.177.1**, model `gpt-6-astra`, effort `low`, agent timeout **1800s per session**, verifier timeout **300s**, and the same per-trial settings apply to both modes. Complete job configs retain provider ID, timing, costs and resource settings. Harbor reports **$6.7753** for the current model cohort.

The [actual selected-history report](experiments/dec27-selected-history.json) counts **35 initial records on 20 distinct dates**, `2026-09-18`–`2026-10-12`, before the first session in `America/Los_Angeles`. Sources, stable IDs, date fields, exclusions and hashes are reproducible. All records are synthetic; the focused history is not padded to 300 dates.

Build and replay from the repository root:

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/range-reset-evidence/tasks/range-reset-evidence --out /tmp/pale-434-normal
node scripts/lifepack/to-harbor.cjs lifepacks/range-reset-evidence/tasks/range-reset-evidence --hinted --out /tmp/pale-434-hinted
node scripts/lifepack/local-run.cjs /tmp/pale-434-normal --check
```

For a no-model saved-state reproduction, extract the archives into one scratch directory and run `experiments/dec27-memory-final-audit.cjs TASK NORMAL_BUILD HINTED_BUILD s3 JOBS_JSON OUTPUT_JSON` from that directory. [The portable job list](experiments/dec27-memory-audit-jobs.json) names the extracted roots. The script reads original state/outcome pairs and this commit’s unchanged private grader. No model credential is needed to reproduce the scores.

| Complete current job | SHA-256 |
| :--- | :--- |
| [pale434-dec27-memory-first](runs/pale434-dec27-memory-first.tar.gz) | `2a0356884b5fd75347eb600cbaaf10cf1e88dc863c545576cb694b589b8dbfa0` |
| [pale434-dec27-memory-remaining](runs/pale434-dec27-memory-remaining.tar.gz) | `8fba2e2623521b20308263a0afdb954c62f536d92e79e1fa4c71a851d2ce3e24` |
| [pale434-dec27-memory-hinted](runs/pale434-dec27-memory-hinted.tar.gz) | `1f4725d878f9ca4bdbc7c949a5d9106b3d31e0d569acd2923a4770f5d0b26e6a` |


Additional archives required for the complete-world and optional-model replay:

| Retained input | SHA-256 |
| :--- | :--- |
| [pale434-desk-series-gpt6-unhinted-frozen](runs/pale434-desk-series-gpt6-unhinted-frozen.tar.gz) | `3cf2d614acc5b4287fdcdfc75d584880942178cb260a724596c30cbc2d108c6d` |
| [pale434-dec27-astra62-first](runs/pale434-dec27-astra62-first.tar.gz) | `8f8d862d9c9732c25c105af9dd81d48d0af379e9d3083e13e9d8d617eeb3c2a9` |

All archive credential-pattern scans report zero hits. Original outcomes are never overwritten. [Progress and prior-source evidence](HISTORICAL_DEC27_CURRENT_REVISION_PROGRESS.md), [all run metadata](manifest.json) and [failure analysis](failure-analysis.md) retain failed formal hints, every genuine pass, partial attempts and infrastructure interruptions as originally observed. Acceptance and credit are not claimed before maintainer validation and merge.
