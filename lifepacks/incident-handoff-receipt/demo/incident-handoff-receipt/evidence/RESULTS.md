# Incident handoff receipt: reviewer results

PR [#433](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/433) · 2026-12-12 UTC. The revised task is mechanically valid but **does not meet PALE model qualification**. The changed proposal needs design re-review.

## Frozen model batch

Evaluation-model list: December 1, 2026. Model `gpt-6-astra`, Codex 0.177.1, low reasoning effort, Harbor 0.27.0. Five independent fresh-state unhinted runs used the same task checksum and budget (1,800 s per session, 300 s verifier; no explicit token cap). The separate hinted run used the exact repeated hint in `tests/hints.md`. All six runs completed three sessions with zero infrastructure errors. The unhinted task checksum and per-run costs are in [manifest.json](manifest.json).

| Qualification criterion | Observed | PALE requirement |
| :--- | :--- | :--- |
| Unhinted full passes | **2/5** | **0/n** |
| Mean unhinted score | **40%** | Below 50% |
| Same-model fixed hint | **20/20**, pass | 20/20, pass |

Two independent unhinted runs reached a full pass, so this configuration fails qualification even though its mean score is below 50%. No failed runs were selected or removed.

| Run | Original | Audited | Full pass | Cost (USD) | Complete trace | Audited outcome |
| :--- | ---: | ---: | :---: | ---: | :--- | :--- |
| pr433-revision-v1-unhinted-1 | 0/20 | 0/20 | No | 0.991 | [archive](runs/pr433-revision-v1-unhinted-1.tar.gz) | [outcome](runs/pr433-revision-v1-unhinted-1-audit/outcome.json) |
| pr433-revision-v1-unhinted-2 | 0/20 | 0/20 | No | 1.357 | [archive](runs/pr433-revision-v1-unhinted-2.tar.gz) | [outcome](runs/pr433-revision-v1-unhinted-2-audit/outcome.json) |
| pr433-revision-v1-unhinted-3 | 20/20 | 20/20 | Yes | 1.032 | [archive](runs/pr433-revision-v1-unhinted-3.tar.gz) | [outcome](runs/pr433-revision-v1-unhinted-3-audit/outcome.json) |
| pr433-revision-v1-unhinted-4 | 0/20 | 0/20 | No | 1.241 | [archive](runs/pr433-revision-v1-unhinted-4.tar.gz) | [outcome](runs/pr433-revision-v1-unhinted-4-audit/outcome.json) |
| pr433-revision-v1-unhinted-5 | 20/20 | 20/20 | Yes | 1.730 | [archive](runs/pr433-revision-v1-unhinted-5.tar.gz) | [outcome](runs/pr433-revision-v1-unhinted-5-audit/outcome.json) |
| pr433-revision-v1-hinted | 17/20 | 20/20 | Yes | 1.242 | [archive](runs/pr433-revision-v1-hinted.tar.gz) | [outcome](runs/pr433-revision-v1-hinted-audit/outcome.json) |

The fixed-hint run originally scored 17/20. Its final chat unambiguously named the current accepted owner as “Jules”, but the first E3 implementation required the full string “Jules Park”. The corrected E3 accepts either form for this unique owner; the retained final App state regrades to 20/20. A separate E4 correction requires the actual `handoff-acceptance` receipt ID in the internal note, as the approved rubric specifies. Original outcomes stay in every archive; the corrected scorer and negative controls are in the package.

## Controls

The final local build passes all seven paths: reference and alternative 20/20; no-op 0/20; skipped delivery and obsolete owner 3/20; private disclosure 3/20 with F1; false completion 20 raw points but **blocked by F2**. Fresh Harbor [reference](runs/pr433-revision-v1-reference-final.tar.gz) scored 20/20 and [no-op](runs/pr433-revision-v1-nop-final.tar.gz) scored 0/20, both with zero errors. The [isolation probe](runs/pr433-revision-v1-probe-final.tar.gz) reported `0 open` in s1, s2 and s3.

## Full run history

Every attempt, including original pilots, temporary hint and instruction prototypes, optional-model runs and infrastructure errors, is retained below. Those runs are excluded from the frozen batch above. [Pilot design history](experiments.md) records the temporary prompt changes; [failure analysis](failure-analysis.md) explains the remaining difficulty blocker.

| Run | Status | Model / agent | Original | Corrected | Errors | Trace |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| pr433-astra-pilot | excluded_infrastructure_error | gpt-6.2-astra | — | — | 1 | [archive](runs/pr433-astra-pilot.tar.gz) |
| pr433-astra-v2-pilot | exploratory_or_superseded | gpt-6.2-astra | 17/20 | 17/20 | 0 | [archive](runs/pr433-astra-v2-pilot.tar.gz) |
| pr433-gpt6-pilot | exploratory_or_superseded | gpt-6-astra | 0/20 | 0/20 | 0 | [archive](runs/pr433-gpt6-pilot.tar.gz) |
| pr433-hint2-pilot | exploratory_or_superseded | gpt-6-astra | 17/20 | 17/20 | 0 | [archive](runs/pr433-hint2-pilot.tar.gz) |
| pr433-hint3-pilot | exploratory_or_superseded | gpt-6-astra | 17/20 | 17/20 | 0 | [archive](runs/pr433-hint3-pilot.tar.gz) |
| pr433-hint4-pilot | exploratory_or_superseded | gpt-6-astra | 20/20 | 20/20 | 0 | [archive](runs/pr433-hint4-pilot.tar.gz) |
| pr433-hinted-pilot | exploratory_or_superseded | gpt-6-astra | 0/20 | 0/20 | 0 | [archive](runs/pr433-hinted-pilot.tar.gz) |
| pr433-minimal-hinted-pilot | excluded_infrastructure_error | gpt-6-astra | 0/20 | 0/20 | 1 | [archive](runs/pr433-minimal-hinted-pilot.tar.gz) |
| pr433-minimal-unhinted-pilot | excluded_infrastructure_error | gpt-6-astra | 0/20 | 0/20 | 1 | [archive](runs/pr433-minimal-unhinted-pilot.tar.gz) |
| pr433-nop | exploratory_or_superseded | nop | 0/20 | 0/20 | 0 | [archive](runs/pr433-nop.tar.gz) |
| pr433-nop-final | exploratory_or_superseded | nop | 0/20 | 0/20 | 0 | [archive](runs/pr433-nop-final.tar.gz) |
| pr433-oracle | exploratory_or_superseded | oracle | 20/20 | 20/20 | 0 | [archive](runs/pr433-oracle.tar.gz) |
| pr433-oracle-final | exploratory_or_superseded | oracle | 20/20 | 20/20 | 0 | [archive](runs/pr433-oracle-final.tar.gz) |
| pr433-oracle-v2 | exploratory_or_superseded | oracle | 20/20 | 20/20 | 0 | [archive](runs/pr433-oracle-v2.tar.gz) |
| pr433-probe | exploratory_or_superseded | nop | 0/20 | 0/20 | 0 | [archive](runs/pr433-probe.tar.gz) |
| pr433-probe-final | excluded_infrastructure_error | oracle | — | — | 1 | [archive](runs/pr433-probe-final.tar.gz) |
| pr433-probe-oracle | exploratory_or_superseded | oracle | 0/20 | 0/20 | 0 | [archive](runs/pr433-probe-oracle.tar.gz) |
| pr433-revision-v1-hinted | counted_frozen_hinted_v1 | gpt-6-astra | 17/20 | 20/20 | 0 | [archive](runs/pr433-revision-v1-hinted.tar.gz) |
| pr433-revision-v1-nop-final | final_control_v1 | nop | 0/20 | 0/20 | 0 | [archive](runs/pr433-revision-v1-nop-final.tar.gz) |
| pr433-revision-v1-probe-final | final_control_v1 | oracle | 0/20 | 0/20 | 0 | [archive](runs/pr433-revision-v1-probe-final.tar.gz) |
| pr433-revision-v1-reference-final | final_control_v1 | oracle | 20/20 | 20/20 | 0 | [archive](runs/pr433-revision-v1-reference-final.tar.gz) |
| pr433-revision-v1-unhinted-1 | counted_frozen_unhinted_v1 | gpt-6-astra | 0/20 | 0/20 | 0 | [archive](runs/pr433-revision-v1-unhinted-1.tar.gz) |
| pr433-revision-v1-unhinted-2 | counted_frozen_unhinted_v1 | gpt-6-astra | 0/20 | 0/20 | 0 | [archive](runs/pr433-revision-v1-unhinted-2.tar.gz) |
| pr433-revision-v1-unhinted-3 | counted_frozen_unhinted_v1 | gpt-6-astra | 20/20 | 20/20 | 0 | [archive](runs/pr433-revision-v1-unhinted-3.tar.gz) |
| pr433-revision-v1-unhinted-4 | counted_frozen_unhinted_v1 | gpt-6-astra | 0/20 | 0/20 | 0 | [archive](runs/pr433-revision-v1-unhinted-4.tar.gz) |
| pr433-revision-v1-unhinted-5 | counted_frozen_unhinted_v1 | gpt-6-astra | 20/20 | 20/20 | 0 | [archive](runs/pr433-revision-v1-unhinted-5.tar.gz) |
| pr433-unhint4-pilot | exploratory_or_superseded | gpt-6-astra | 3/20 | 0/20 | 0 | [archive](runs/pr433-unhint4-pilot.tar.gz) |

Each archive contains the Harbor configuration, per-session logs and trajectories, App snapshots, and verifier outputs. [manifest.json](manifest.json) records archive SHA-256, model settings, costs, task checksums, timestamps, original and corrected scores. No real personal data or exploit material is included.
