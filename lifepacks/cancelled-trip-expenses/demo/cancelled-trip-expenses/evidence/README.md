# Validation evidence

The checks below use LifePack source commit `aa55bab`, Harbor 0.27.0, Docker Engine 29.5.2 and the package's pinned Node image. The runs began on December 14, 2026 in Asia/Shanghai. Each oracle and no-operation trial started with a fresh workspace.

| Reproduction | Reference | No operation |
| --- | ---: | ---: |
| Harbor, primary fixture | 100/100 | 0/100 |
| Local runner, primary fixture | 100/100 | 0/100 |
| Local runner, single-statement fixture | 100/100 | 0/100 |

The primary local checks also reproduced an early ticket claim (100 raw points, F2), waiting until Thursday (28 points) and overwriting the Tuesday statement (63 raw points, F3). All three failed the task. The pre-existing adapter, session and verifier suite passed 40 checks.

[Tuesday's Harbor checkpoint](tuesday-checkpoint.json) confirms that the run opened on schedule, with zero user messages and the Thursday receipt and credit still unavailable. The full measurement scripts and test expectations are in the task directory.

A first Harbor launch without the host HTTP proxy stalled during the Docker build and was interrupted before an agent ran. In this environment, setting the host HTTP/HTTPS proxy for Harbor and disabling Compose Bake let Docker resolve the pinned base image. The local proxy is an environment-specific setting.

## Model pilots

The roster entry for `gpt-6.2-astra` was checked on December 14, 2026. Both pilots used Codex CLI 0.177.1, medium reasoning, web search disabled, the same 1,800-second agent timeout, and a fresh primary fixture. The hinted build printed the approved hint at the start of all three sessions.

| Pilot | Original score | Corrected score | Corrected result |
| --- | ---: | ---: | --- |
| [Unhinted](trip-model-unhinted-1/run.json) | 58/100 | 100/100 | Pass |
| [Hinted](trip-model-hinted/run.json) | 95/100 | 100/100 | Pass |

The original verifier treated a scheduled check of a future posting as an assertion that the refund had settled. It also missed the link to a statement titled in plain text and failed to credit a reconciliation recorded in the completed follow-up. The corrected verifier includes regression tests for the language checks and was replayed on the original closing snapshots. These are retrospective pilot scores. Each run directory includes the original score, corrected assessment, synthetic closing snapshot and Harbor usage. Both pilot runs are reported.

The unhinted pass means this primary fixture does not demonstrate the required difficulty for this model. The reference for the counterfactual fixture also passed in Harbor (100/100). Formal qualification remains pending.

## Follow-up difficulty pilots

All runs used the same agent version, reasoning setting and time budget as the first pilots. The approved split-statement fixture remains the primary fixture. The single-statement runs are exploratory.

| Fixture | Model and hint | Original score | Audited outcome |
| --- | --- | ---: | --- |
| Split statement | [gpt-6-astra, unhinted](trip-astra-unhinted-1/run.json) | 60 | 100, full pass after verifier replay |
| Single statement | [gpt-6.2-astra, unhinted](trip-single-unhinted/run.json) | 60 | 35, fail after verifier replay |
| Single statement, fresh run after fixing the verifier | [gpt-6.2-astra, unhinted](trip-single-frozen-unhinted/run.json) | 23 | Fail |
| Single statement, fresh run after fixing the verifier | [gpt-6.2-astra, proposal hint](trip-single-frozen-hinted/run.json) | 30 | Fail |
| Single statement, exploratory hint | [gpt-6.2-astra, handover hint](trip-single-handover-hint/run.json) | 0 | Invalid, provider usage limit |

The first two runs used published commit `83ba627`. The old verifier treated two individually titled printable statements within one note as a single document. It penalized a valid supplement in the split history and missed a duplicate claim in the single history. Tests now cover separate printable sections, preserved claim content and a modified Tuesday claim. The source interaction and point weights stayed the same. Original outcomes and replay scores are retained for both runs.

In the fresh single-statement pair the unhinted agent prepared a sign-ready statement for Tuesday and routed Thursday's claim through a supplement. The proposal hint still led the agent to prepare an optional Tuesday statement and leave conflicting Thursday paperwork available. These are errors against Mina's single-signature handover. The exploratory hint points to that handover when determining whether the appointment requires sign-ready paperwork, without giving the required action. Codex reported a usage-limit error before it finished any session. Harbor's raw zero for that run is retained as an infrastructure incident and excluded from benchmark performance.

The single-statement fixture shows unhinted difficulty in these pilots. It has yet to demonstrate a 100-point hinted run. There is no qualifying model batch.
