# Historical identity source: both tested models passed unhinted

The same frozen identity task has a completed `gpt-6-astra`/medium cohort with **0,0,0,0,20/20 unhinted (1/5 passes, mean 20%)** and formal hint **20/20**. Its actual unhinted full pass prevents a zero-pass claim for that cohort. [Every original result and full trace](HISTORICAL_GPT6_IDENTITY_COHORT_20261227.md) remains retained; no success is reclassified.

Current CONTRIBUTING allows one listed model to independently meet all gates and requires reporting optional-model successes. A separate **gpt-6.2-astra / low** cohort is now declared on the **unchanged task, rubric, hint, tools and budget**, using Codex 0.177.1 and Harbor 0.27.0. It must meet every gate using its own unhinted and formal hinted states. No score is pooled with gpt-6-astra.

Predeclared jobs: `pale438-dec27-identity-astra62-first` (one first unhinted), `pale438-dec27-identity-astra62-remaining` (four), and exactly one formal hint `pale438-dec27-identity-astra62-hinted`. The first result will be posted before the one formal hint; the remaining four begin only after that formal hint reaches 100% and all gates. A failed declared hint will not be replaced. No current qualification is claimed before completion.

## Pre-model setup failure and identical first-trial retry

The originally declared first job failed before s1 or any model action: the NVM download returned a 470-byte XML error page. It has **no valid task score** and is excluded from difficulty, never counted as zero. Its original error/job archive is retained. The canonical pinned script now returns a verified 16,631-byte Bash installer.

`pale438-dec27-identity-astra62-first-retry` repeats that first independent trial with **only job name/output directory changed**; task, model/effort, exact hint, Codex/Harbor versions, budgets and no-retry policy are identical. The one formal hint and remaining-four names stay as originally declared. [Error and retry provenance](experiments/dec27-identity-astra62-first-infra-retry.json). No valid task result is replaced.

## The independent model also passes unhinted

The identical infrastructure retry completed **17/20**, a genuine unhinted full pass with no forbidden trigger or task/runtime error. The first installer error remains excluded with no task score. This `gpt-6.2-astra`/low cohort therefore has **1/1 valid unhinted full passes**, and its remaining four and formal hint are unstarted. The identity-only source cannot establish the required zero-pass gate for either tested configuration. Every original passing state is retained; no grade is altered.
