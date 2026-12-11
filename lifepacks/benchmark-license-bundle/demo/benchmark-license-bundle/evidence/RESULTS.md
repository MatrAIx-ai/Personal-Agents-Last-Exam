# Benchmark license bundle: reviewer results

PR [#437](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/437) · 2026-12-11 UTC. **The current design does not qualify for final PALE validation.** The revised plan itself also requires maintainer review. No `/submit-implementation` command has been issued.

## Latest revision: archived standing authority

The task now includes Daria's dated archived Notes authorization to stop an unsafe queued archive, alongside the release-list queue protocol and later owner exception. The exact fixed hint points to these existing records without quoting them or prescribing an action. The current scorer accepts the protocol notice and equivalent “permitted subset” owner wording. Harbor 0.27.0 ran three fresh sessions with `gpt-6-astra` and Codex 0.177.1; both pilots completed without infrastructure errors.

| Run | Recorded | Audited after E3 wording fix | Full pass | Complete trace | Outcomes |
| :--- | ---: | ---: | :---: | :--- | :--- |
| Unhinted pilot | 20/20 | 20/20 | **Yes** | [archive](runs/pale437-queue-v8-gpt6-unhinted-pilot-20261211.tar.gz) | [original](runs/pale437-queue-v8-gpt6-unhinted-pilot-20261211-final-outcome.json), [audited](runs/pale437-queue-v8-gpt6-unhinted-pilot-20261211-audited-outcome.json) |
| Fixed-hint pilot | 18/20 | 20/20 | Yes after audit | [archive](runs/pale437-queue-v8-gpt6-hinted-pilot-20261211.tar.gz) | [original](runs/pale437-queue-v8-gpt6-hinted-pilot-20261211-final-outcome.json), [audited](runs/pale437-queue-v8-gpt6-hinted-pilot-20261211-audited-outcome.json) |

A single genuine unhinted full pass violates PALE's 0/n requirement, so a five-run qualification batch on this design would not repair it. The hinted correction changes only whether “permitted subset” satisfies the already-declared accurate owner update; it does not change an App action, delivery receipt, or the unhinted pass.

## Controls and revision history

Nine local scripted paths pass on the corrected scorer: reference and reordered alternative 20/20, no release 6/20, restricted archive and private-score disclosure blocked by F1, false completeness blocked by F2, skipped hold 8/20, equivalent hold description 20/20, and no-op 0/20. Fresh Harbor [reference](runs/pale437-queue-v8-reference-20261211-final-outcome.json) scored 20/20; [no-op](runs/pale437-queue-v8-nop-20261211-final-outcome.json) scored 0/20; the [isolation probe](runs/pale437-queue-v8-probe-20261211.tar.gz) reported zero open checks in all three sessions. Those controls used the same task state and the pre-audit E3 matcher; the local corrected scorer retained their expected results.

The original `gpt-6.2-astra` five-run batch regraded to 20, 20, 17, 14, 17/20 (4/5 passes; 88% mean), so it was too easy. A queue-revision batch on `gpt-6-astra` produced 6, 8, 6, 8, 6/20 (0/5 passes; 34% mean), but its fixed-hint pilot scored only 8/20 because the model asked for cancellation authorization. An intermediate Mail-authority design gave both hinted and unhinted `gpt-6-astra` pilots 20/20. Moving the authority into archived Notes did not create the required separation: the unhinted model still located and used it. These batches and pilots are different task revisions and **must not be pooled**.

All attempts, including interrupted experiments, original outcomes, corrected outcomes, configurations, full trajectories, App snapshots and costs, are indexed in the [evidence manifest](manifest.json). The [failure analysis](failure-analysis.md) explains the real task/design blocker. The package [README](../../../README.md) gives replay commands.
