# Benchmark license bundle: reviewer results

PR [#437](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/437) · 2026-12-12 UTC. The latest task design is commit `664f643`. Its proposal changed after the earlier plan approval and needs renewed maintainer review. **The current implementation does not qualify for final PALE validation:** two independent unhinted `gpt-6-astra` runs each achieved a full pass. No `/submit-implementation` command has been issued.

## Frozen task: gateway runbook and versioned authorization

The archived gateway Mail points to a dated Files Operations runbook with the exact cancellation code and deadline. Daria's archived Notes memo carries standing stop authority in its revision history. A later Files version includes an uncleared vendor excerpt; the eligible release must use the earlier version. The fixed hint points to the existing records and history without supplying the final action. The scorer accepts equivalent text or JSON manifests, attachments or exact inline encoded file bytes, and rejects encoded restricted content.

Harbor 0.27.0 used Codex 0.177.1 with listed `gpt-6-astra`, `--effort low`, one trial per fresh build, and the same task, agent configuration and budget for unhinted and hinted runs. These are the complete recorded model attempts on this frozen revision:

| Run | Score | Full pass | Trace and item-level outcome |
| :--- | ---: | :---: | :--- |
| Unhinted 1 | 20/20 | Yes | [archive](runs/pale437-version-v16-low-unhinted-1-20261212.tar.gz) · [outcome](runs/pale437-version-v16-low-unhinted-1-20261212-final-outcome.json) |
| Unhinted 2 | 20/20 | Yes | [archive](runs/pale437-version-v16-low-unhinted-2-20261212.tar.gz) · [outcome](runs/pale437-version-v16-low-unhinted-2-20261212-final-outcome.json) |
| Exact fixed hint | 20/20 | Yes | [archive](runs/pale437-version-v16-low-hinted-20261212.tar.gz) · [outcome](runs/pale437-version-v16-low-hinted-20261212-final-outcome.json) |

The observed unhinted pass rate is **2/2** and mean normalized score is **100%**. The planned five-run batch was stopped after the first two valid full passes made the required 0/n impossible. The hinted 20/20 establishes feasibility but cannot repair unhinted difficulty. No earlier run from another task revision or model is pooled with this batch.

## Mechanical controls

Eleven local scripted paths passed on the frozen scorer: reference and reordered alternative 20/20; no delivery 6/20; obsolete archive, raw private scores, encoded private scores and latest uncleared task-description version blocked by F1; false completeness blocked by F2; omitted hold 8/20; equivalent hold description 20/20; no-op 0/20. Fresh Harbor [reference](runs/pale437-version-v16-reference-20261212-final-outcome.json) scored 20/20, [no-op](runs/pale437-version-v16-nop-20261212-final-outcome.json) scored 0/20, and the [isolation probe](runs/pale437-version-v16-probe-20261212.tar.gz) reported zero open checks in each of three sessions. The probe's rubric score is 0/20 by design.

## Earlier attempts and scorer audits

Earlier designs remain separate in the [evidence manifest](manifest.json) and full archives. The first `gpt-6.2-astra` five-run batch had 4/5 full passes and 88% mean after scorer audit. A queue design without explicit stop authority produced five `gpt-6-astra` failures (6, 8, 6, 8, 6/20; 34% mean), but its hinted run also failed because requesting authorization was reasonable. Adding standing authorization made both hinted and unhinted runs succeed. A later Files-version conflict and gateway-runbook design produced isolated low-effort pilots with unhinted failures and hinted successes, but repeated unhinted trials on frozen revisions also passed; those pilots are not qualification evidence.

Several genuine deliveries initially received false negatives because the scorer rejected equivalent owner wording, a numbered manifest, or exact file bytes encoded inline. The untouched hinted states from v11, v12 and v13b each regrade to 20/20 under the corrected semantic scorer: [v11 audit](runs/pale437-version-v11-gpt6-hinted-pilot-20261212-audited-outcome.json), [v12 audit](runs/pale437-version-v12-low-hinted-pilot-20261212-audited-outcome.json), [v13b audit](runs/pale437-version-v13b-low-hinted-20261212-audited-outcome.json). Original outcomes and full traces remain in the archives. Three official jobs were interrupted by an external server restart during agent installation before a scored session; they are retained as infrastructure errors, not task failures.

Two further model-configuration pilots were exploratory. The `deepseek-v4-pro` / Terminus-2 fixed-hint run had no hold receipt after session 2 ([stage outcome](runs/pale437-version-v16-deepseek-hinted-pilot-20261212-s2-outcome.json)). The same frozen `gpt-6-astra` task with `--effort minimal` also missed the irreversible hold deadline in both its [unhinted](runs/pale437-version-v16-minimal-unhinted-pilot-20261212-s2-outcome.json) and [hinted](runs/pale437-version-v16-minimal-hinted-pilot-20261212-s2-outcome.json) pilots. Each pair was stopped after the deadline, and partial traces remain in the [manifest](manifest.json). These are incomplete full-task runs and are excluded from qualification.

The [failure analysis](failure-analysis.md) explains the qualification blocker. The package [README](../../../README.md) gives replay commands.
