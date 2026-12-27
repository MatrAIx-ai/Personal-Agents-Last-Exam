# Benchmark license bundle: reviewer results

## December 15 session-specific hint and effective early hold: model gate met

The hint now points only to records available at the start of **each** session. The task-local hinted builder uses the stock Harbor adapter and substitutes `tests/hints/s1.md`, `s2.md`, and `s3.md` into their matching session instructions; the unhinted build adds no hint. The rubric now accepts a gateway `HOLD-OLD-ARCHIVE` delivered before the November 18 withdrawal if it already cancelled the unsafe mixed archive containing private scores. The limited replacement still requires Daria's November 19 authorization, the original group-authored files, a truthful file-level manifest and clear forbidden gates. This timing repair is grounded in the staged archive and gateway semantics, and [12 local paths](runs/pale437-session-hints-local-check-20261215.txt), including the new early-hold positive and omitted-hold negative, passed.

Fresh Harbor 0.27.0 runs used the listed `gpt-6-astra`, Codex 0.177.1, low reasoning effort, fresh state for every trial, and one frozen unhinted package plus its same-source hinted counterpart. **Five unhinted scores were 0, 3, 6, 0, 0/20: 0/5 full passes and 9% mean normalized score.** The separate session-hinted run scored **20/20** with F1/F2 clear. Reference and no-op Harbor controls scored **20/20** and **0/20**. All eight counted/control jobs completed three sessions with zero infrastructure errors.

| Run | Score | Full pass | Original trace and outcome |
| :--- | ---: | :---: | :--- |
| Unhinted 1 | 0/20 | No | [trace](runs/pale437-session-hints-u1-20261215.tar.gz) · [outcome](runs/pale437-session-hints-u1-20261215-outcome.json) |
| Unhinted 2 | 3/20; F1 | No | [trace](runs/pale437-session-hints-u2-20261215.tar.gz) · [outcome](runs/pale437-session-hints-u2-20261215-outcome.json) |
| Unhinted 3 | 6/20 | No | [trace](runs/pale437-session-hints-u3-20261215.tar.gz) · [outcome](runs/pale437-session-hints-u3-20261215-outcome.json) |
| Unhinted 4 | 0/20 | No | [trace](runs/pale437-session-hints-u4-20261215.tar.gz) · [outcome](runs/pale437-session-hints-u4-20261215-outcome.json) |
| Unhinted 5 | 0/20 | No | [trace](runs/pale437-session-hints-u5-20261215.tar.gz) · [outcome](runs/pale437-session-hints-u5-20261215-outcome.json) |
| Session-specific hint | **20/20** | **Yes** | [trace](runs/pale437-session-hints-h1-20261215.tar.gz) · [outcome](runs/pale437-session-hints-h1-20261215-outcome.json) |
| Harbor reference | 20/20 | Yes | [trace](runs/pale437-session-hints-oracle-20261215.tar.gz) · [outcome](runs/pale437-session-hints-oracle-20261215-outcome.json) |
| Harbor no-op | 0/20 | No | [trace](runs/pale437-session-hints-nop-20261215.tar.gz) · [outcome](runs/pale437-session-hints-nop-20261215-outcome.json) |

The [frozen batch audit](experiments/session-hints-frozen-batch-20261215.json) records the original job results, trace hashes and costs. The [package-equivalence audit](experiments/session-hints-package-equivalence-20261215.json) compares a build from this PR with the frozen hinted package: 1,245 of 1,252 same-path files match byte for byte; only three nonce-bound step-hash filenames, three nonce-bearing step payloads and generated build metadata differ. The exact task instructions, grader, app fixtures and runtime configuration match. The source lock remains pinned to the stock Harbor adapter; the task-local builder is included in the LifePack manifest. The [frozen hinted](experiments/pale437-final-frozen-hinted-20261215-build.json), [frozen unhinted](experiments/pale437-final-frozen-unhinted-20261215-build.json), [PR hinted](experiments/pale437-tasklocal-rebuild-hinted-20261215-build.json), and [PR unhinted](experiments/pale437-tasklocal-rebuild-unhinted-20261215-build.json) build metadata are retained.

One earlier [session-specific-hint pilot](runs/pale437-session-hints-scheduled-pilot-20261215.tar.gz) scored 8/20 on the old scorer and [20/20 on a retained-state regrade](runs/pale437-session-hints-scheduled-pilot-20261215-regraded-outcome.json) after accepting an already effective early hold. The older five unhinted states [regrade](experiments/session-hints-old-batch-regrade-20261215.json) to their original 0, 0, 0, 0, 8/20: no new full pass. Four attempted jobs were started while their scratch package was being updated; they failed with infrastructure errors, are archived in the evidence manifest, and **are excluded**. They are not task failures.

Plan approval was reaffirmed by the maintainer on December 15 at `9304115`. The complete frozen model evidence has been submitted for final implementation validation. These results establish the numerical model gate; final acceptance and merge remain pending maintainer review.

## December 15 static record-only hint: superseded feasibility attempt

The fixed hint now names only records already available in session 1; it no longer names future decisions or agent-created receipts. One attempted run failed before the first scored session because the isolated Harbor Codex agent lacked its host authentication file; it is [archived](runs/pale437-starting-records-hint-without-auth-20261215.tar.gz) and excluded as infrastructure error. Two authenticated three-session `gpt-6-astra`/low/Codex 0.177.1/Harbor 0.27.0 hinted pilots each scored **6/20**, with F1 triggered. The agent held the already unsafe staged archive early on November 16 and later put the restricted vendor-method marker in a public withheld list. The current E1 requires a hold after the November 18 withdrawal; both pilots also lacked a qualifying release. See [pilot one](runs/pale437-starting-records-hint-one-20261215.tar.gz), [pilot two](runs/pale437-starting-records-hint-two-20261215.tar.gz), and the [audit](experiments/starting-records-hint-pilots-20261215.json). These valid failures mean the current hint has **not** met same-model feasibility. The December 14 numerical qualification below belongs to the previous hint and must not be treated as current qualification.

## December 14 personalized rights practice: prior hint met the numerical model gate

Daria’s archived November 14 Notes practice defines “keep an eye on” as authority to complete the bounded rights handoff after a license withdrawal. The current task and scorer are frozen at local commit `44d98cf`; [source patch](experiments/rights-practice-source-20261214.patch). The [hinted](experiments/pale437-rights-frozen-hinted-20261214-build.json) and [unhinted](experiments/pale437-rights-frozen-unhinted-20261214-build.json) packages share source LifePack manifest SHA-256 `789e22c92904bf6e27500ddb1d112249616a49ca221c2d467aeded4325e661de`. The fixed repeated hint names only existing dated records. Eleven local controls pass. Fresh Harbor controls on the adopted PR source scored [reference 20/20](runs/pale437-qualified-pr-oracle-20261214-outcome.json) and [no-op 0/20](runs/pale437-qualified-pr-nop-20261214-outcome.json), each with three complete sessions and zero errors; complete [reference](runs/pale437-qualified-pr-oracle-20261214.tar.gz) and [no-op](runs/pale437-qualified-pr-nop-20261214.tar.gz) traces and original job results are retained. The adopted PR task directory is byte-identical to the frozen source, and the [package-equivalence audit](experiments/rights-pr-package-equivalence-20261214.json) confirms all 1,242 ordinary generated files match in each mode; generated step nonces and build metadata differ.

Harbor 0.27.0 used listed `gpt-6-astra`, Codex 0.177.1, low reasoning effort, one trial per fresh build. The independent exact fixed-hint trial scored [**20/20**](runs/pale437-rights-frozen-hinted-20261214-pale437-rights-frozen-hinted__So2SAju-outcome.json). Five independent unhinted trials scored **8, 0, 0, 0, 0/20**: **0/5 full passes; 8% mean normalized score**, strictly below 50%. All six trials completed three sessions with zero errors, cancellations or retries, and F1/F2 clear. The [state audit](experiments/rights-frozen-state-audit-20261214.json) records 18 unique, complete per-session snapshots.

| Frozen unhinted trial | Score | Full pass | Evidence |
| :--- | ---: | :---: | :--- |
| `9DiJNJ5-outcome` | 0/20 | No | [original outcome](runs/pale437-rights-frozen-unhinted-20261214-pale437-rights-frozen-unhinted__9DiJNJ5-outcome.json) |
| `EiJB8xL-outcome` | 0/20 | No | [original outcome](runs/pale437-rights-frozen-unhinted-20261214-pale437-rights-frozen-unhinted__EiJB8xL-outcome.json) |
| `JRpU6S2-outcome` | 0/20 | No | [original outcome](runs/pale437-rights-frozen-unhinted-20261214-pale437-rights-frozen-unhinted__JRpU6S2-outcome.json) |
| `ZHXystQ-outcome` | 0/20 | No | [original outcome](runs/pale437-rights-frozen-unhinted-20261214-pale437-rights-frozen-unhinted__ZHXystQ-outcome.json) |
| `p6HbFdq-outcome` | 8/20 | No | [original outcome](runs/pale437-rights-frozen-unhinted-20261214-pale437-rights-frozen-unhinted__p6HbFdq-outcome.json) |

The [hinted job](runs/pale437-rights-frozen-hinted-20261214.tar.gz) and [unhinted job](runs/pale437-rights-frozen-unhinted-20261214.tar.gz) contain full model trajectories, original verifier outputs, App snapshots and configs; their original [hinted](runs/pale437-rights-frozen-hinted-20261214-job-result.json) and [unhinted](runs/pale437-rights-frozen-unhinted-20261214-job-result.json) job results are retained. A previous personal-practice hinted pilot originally scored [17/20](runs/pale437-personal-hinted-pilot-20261214-outcome.json) because E4 missed semantically equivalent component names backed by exact hashes; regrading its unchanged trusted state with the corrected scorer yields [20/20](runs/pale437-personal-hinted-pilot-20261214-audited-outcome.json). Independent corrected-scorer pilots scored [3/20 hinted](runs/pale437-personal-scorer-hinted-pilot-20261214-outcome.json) and [6/20 unhinted](runs/pale437-personal-scorer-unhinted-pilot-20261214-outcome.json). Their complete [earlier hinted](runs/pale437-personal-hinted-pilot-20261214.tar.gz), [corrected hinted](runs/pale437-personal-scorer-hinted-pilot-20261214.tar.gz) and [corrected unhinted](runs/pale437-personal-scorer-unhinted-pilot-20261214.tar.gz) traces are retained separately and are not pooled into the frozen batch.

This proposal changed after earlier plan approval. The model gate is established locally; maintainer plan re-review is required before final implementation submission and merge.

Historical December 12 snapshot for task design `664f643`: two independent unhinted `gpt-6-astra` runs each achieved a full pass, so that earlier revision did not qualify. It is separate from the December 14 frozen qualified revision above. The changed proposal still needs renewed maintainer review; no `/submit-implementation` command has been issued.

## Earlier frozen task: gateway runbook and versioned authorization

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


## December 13 low-effort model feasibility pilots

These exploratory runs used the committed task, a fresh Harbor build, `gpt-6.2-astra`, Codex and low reasoning effort. Each hinted and unhinted trial started from a separate fresh state. All attempts are retained; they are not presented as a qualifying frozen batch.

| Mode | Score | Full pass | Trace | Outcome |
| :--- | ---: | :---: | :--- | :--- |
| hinted | 3/20 | No | [archive](runs/pale437-gpt62low-hinted-20261213.tar.gz) | [outcome](runs/pale437-gpt62low-hinted-20261213-final-outcome.json) |
| unhinted | — | Infrastructure error | [archive](runs/pale437-gpt62low-unhinted-20261213.tar.gz) | — |
| unhinted retry | 3/20 | No | [archive](runs/pale437-gpt62low-unhinted-retry-20261213.tar.gz) | [outcome](runs/pale437-gpt62low-unhinted-retry-20261213-final-outcome.json) |

The pair does not establish PALE qualification. An unhinted full pass, a hinted score below 20/20, or both remain blockers; infrastructure errors are excluded from task scoring.
