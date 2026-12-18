# Responses API validation attempt · December 11, 2026

This batch used the [approved direct Responses API plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380#issuecomment-7630141645), the [frozen task revision](https://github.com/shibo769/Personal-Agents-Last-Exam/commit/5ecd09c90a37706d4d4095c208c6429481417b8c) and [locked images](image-lock.json). The [manual GitHub Actions run](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/48876477146) scheduled five independent unhinted trials and one fixed-hint trial. It used GPT-6.2 Astra at high reasoning effort through Harbor 0.27.0, with three independent session conversations per trial, persistent Files and chat state, a 1,800-second agent timeout per session and zero Harbor retries.

## Outcome

| Trial | Model step | Final audit | Harbor reward |
| --- | --- | --- | --- |
| `unhinted-1` | All three sessions reached `session_complete` | Incomplete | Unavailable |
| `unhinted-2` | Skipped during cancellation | Unavailable | Unavailable |
| `unhinted-3` to `unhinted-5` | Cancelled before the model step | Unavailable | Unavailable |
| `hinted-1` | Cancelled before the model step | Unavailable | Unavailable |

The [frozen verifier outcome](unhinted-1/final-outcome.json) recorded provisional content points of 25/100 and blocked final scoring. Harbor reported `RewardFileNotFoundError`. The batch produced zero valid unhinted trials and no hinted result, so the pass rate and normalized mean are unavailable.

## Audit diagnosis

The three session receipts were present. The frozen extractor reported one issue in the final snapshot, `Unknown Files target: local-clean-entry`. Files audit event 11 records a `files.put` update to a nonexistent file ID, targeting the authorized `local-outputs` folder. Core denied the request and recorded identical before and after state versions. The extractor tried to resolve the denied ID against the final Files state and counted the event as unclassified.

The patch classifies precisely this denied local update when the trusted Core record establishes the destination, denial and unchanged state. The [offline replay checks](replay-audit.json) first reproduce the frozen extractor's issue and then verify the corrected classification. They also check that unresolved operations, missing shell coverage and attempts involving the protected source or destination retain their audit outcomes. Historical trial status and scores remain as recorded.

## Recorded usage

| Session | Provider responses | Input tokens | Cached reads | 30-minute cache writes | Output tokens | Estimated cost |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| s1 | 70 | 3,806,150 | 3,721,252 | 84,688 | 19,132 | $3.10 |
| s2 | 49 | 844,830 | 810,243 | 34,440 | 11,711 | $1.14 |
| s3 | 42 | 710,107 | 679,562 | 30,419 | 7,810 | $0.89 |
| Total | 161 | 5,361,087 | 5,211,057 | 149,547 | 38,653 | $5.13 |

The estimate uses per-response usage counters and the published Standard rates. All requests were in the short-context tier. The provider invoice was outside this check. [Model pricing](https://developers.openai.com/api/docs/models/gpt-6.2-astra)

[Batch record](batch.json) · [Workflow job status](workflow-run.json) · [Original Actions artifact](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/48876477146/artifacts/16571741133) · [Original file checksums](raw-artifact-sha256.json)

The archive includes the three Responses traces with encrypted reasoning payloads stripped, the trusted final Files and shell snapshot, the Harbor trial result and both submitted PDFs. The PDF bytes match the Files catalog hashes. [Artifact inventory](extraction.json)
