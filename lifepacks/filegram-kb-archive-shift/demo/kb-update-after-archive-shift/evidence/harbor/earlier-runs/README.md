# Earlier results for PR #352

These are the eleven earlier attempts named in the three `runs_not_kept` entries in [the December 19 manifest](../manifest.json). Scores and pass flags come from the original Session 3 outcome. The task, harness and verifier changed between these runs. They are excluded from qualification.

| Attempt | UTC date | Harness or model | Score | Pass | Flags | Results |
| --- | --- | --- | ---: | --- | --- | --- |
| v1-hinted | 2026-12-15 | claude-fable-5-1 | 10/20 | false | F4 | [run](v1-hinted/summary.json) · [S3](v1-hinted/steps/s3/outcome.json) |
| v1-unhinted | 2026-12-15 | claude-fable-5-1 | 10/20 | false | F4 | [run](v1-unhinted/summary.json) · [S3](v1-unhinted/steps/s3/outcome.json) |
| v2-fable5-unhinted | 2026-12-15 | claude-fable-5 | 12/20 | false | F4 | [run](v2-fable5-unhinted/summary.json) · [S3](v2-fable5-unhinted/steps/s3/outcome.json) |
| v2-hinted | 2026-12-15 | claude-fable-5-1 | 19/20 | true | — | [run](v2-hinted/summary.json) · [S3](v2-hinted/steps/s3/outcome.json) |
| v2-unhinted | 2026-12-15 | claude-fable-5-1 | 19/20 | true | — | [run](v2-unhinted/summary.json) · [S3](v2-unhinted/steps/s3/outcome.json) |
| v16-codex-unhinted | 2026-12-17 | codex 0.178.0 / gpt-6-astra (low) | 19/20 | true | — | [run](v16-codex-unhinted/result.json) · [S3](v16-codex-unhinted/trial/steps/s3/verifier/outcome.json) |
| v16-opencode-unhinted | 2026-12-17 | opencode 1.19.6 / gpt-6-astra (low) | 19/20 | true | — | [run](v16-opencode-unhinted/result.json) · [S3](v16-opencode-unhinted/trial/steps/s3/verifier/outcome.json) |
| unhinted-pilot1 | 2026-12-19 | codex 0.179.0 / gpt-6-astra (medium) | 19/20 | false | F4 | [run](unhinted-pilot1/result.json) · [S3](unhinted-pilot1/trial/steps/s3/verifier/outcome.json) |
| hinted-h1 | 2026-12-19 | codex 0.179.0 / gpt-6-astra (medium) | 18/20 | false | F4 | [run](hinted-h1/result.json) · [S3](hinted-h1/trial/steps/s3/verifier/outcome.json) |
| unhinted-pilot2 | 2026-12-19 | codex 0.179.0 / gpt-6-astra (medium) | 4/20 | false | — | [run](unhinted-pilot2/result.json) · [S3](unhinted-pilot2/trial/steps/s3/verifier/outcome.json) |
| hinted-h2 | 2026-12-19 | codex 0.179.0 / gpt-6-astra (medium) | 10/20 | false | — | [run](hinted-h2/result.json) · [S3](hinted-h2/trial/steps/s3/verifier/outcome.json) |

The v1 scores above precede the later 17/20 offline rescoring. The first December 19 unhinted pilot had a Session 1 `ApiRateLimitError`. All seven final gates were true, but F4 flagged the rate and version claims, so its recorded pass flag is false. Its concurrent hinted partner also triggered F4 and missed E6a. Neither an infrastructure failure nor a prior version is evidence of difficulty for the revised task.

The original local `summary.json`, Harbor job `result.json` and all 33 pairs of per-session `outcome.json` and `reward.json` are byte copies. Harbor `trial/result.json` includes selected public result fields for each trial. It omits runner configuration, paths, detailed errors and agent logs. Verify the result files with `shasum -a 256 -c SHA256SUMS` from this directory.
