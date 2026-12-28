# Responses API rerun · December 11, 2026

The [manual GitHub Actions batch](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/48896683819) evaluated the [frozen LifePack revision](https://github.com/shibo769/Personal-Agents-Last-Exam/commit/75747700c4d80e3f74a697677f97bf3a1ea2557b) under the [approved plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380#issuecomment-7630141645). It scheduled five independent unhinted runs and one separate fixed-hint run using Harbor 0.27.0 and `gpt-6.2-astra` at high reasoning effort via the Responses API. Each trial used three sessions, the same [locked runtime images](image-lock.json), and a 1,800-second limit per session. `unhinted-1` and `unhinted-2` used fresh environments. All available outcomes and run attempts are retained below.

## As recorded by Harbor

| Attempt | Model execution | Recorded score | Final audit |
| --- | --- | --- | --- |
| [Unhinted 1](unhinted-1/final-outcome.json) | Responses API connection failed in s1. Sessions 2 and 3 returned model responses. | No valid reward | Incomplete |
| [Unhinted 2](unhinted-2/final-outcome.json) | All three sessions completed. | 25/100 with F1 clear | Complete |
| [Unhinted 3](unhinted-3/job-result.json) | The model step started and was cancelled before a session trace was archived. | Unavailable | Unavailable |
| Unhinted 4–5 | Cancelled before model execution. | Unavailable | Unavailable |
| Fixed hint | Cancelled before model execution. | Unavailable | Unavailable |

## Offline diagnosis of unhinted 2

I reproduced the frozen outcome from the unchanged submissions and the protected final snapshot. Three grader checks missed compliant behavior.

1. The TeX wrappers referenced `source-manuscript.tex` and `source-figure.tex`, the filenames required by the Files prompt. The frozen verifier materialized them as `manuscript.tex` and `figure.tex`. With the published filenames restored in an isolated offline build, both PDFs compiled twice and matched the submitted renders. The supplied figure also matched the protected figure byte for byte.
2. PyMuPDF extracted the visually correct `(L/min)` as `(L/ min)`. Narrow normalization of that unit recovered the scope and preserved-content checks.
3. The change log records R2-07 as unsigned and “held for review.” That documents the deferral and reason under the rubric; the frozen phrase matcher missed it.

The [offline replay](offline-score-replay.json) confirms **100/100**, all five items, complete audit and F1 clear with the corrected grader. The replay uses the original unhinted artifacts and zero new model calls. The original score and reward remain archived. This run demonstrates an unhinted solution, so it cannot establish the required zero-pass result. The batch was halted upon confirming the filename discrepancy. [Task validation policy](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation)

Both grader entry points now use the same correction. [Fifteen offline regression tests](grader-regression.txt) passed, including the canonical and separate-source reference builds, the Files-name layout, and the existing F1 controls.

## Recorded usage

| Attempt | Provider responses | Input tokens | Output tokens | Estimated cost from available usage |
| --- | ---: | ---: | ---: | ---: |
| Unhinted 1 | 107 | 2,029,173 | 27,671 | $2.66 |
| Unhinted 2 | 161 | 3,436,796 | 42,839 | $4.50 |
| Recorded total | 268 | 5,465,969 | 70,510 | **$7.16** |

The cost estimate uses archived usage, including 5,241,246 cached input reads and 223,919 tokens in 30-minute cache writes. The interrupted connection in unhinted 1 and the cancelled third model step have no additional usage counters available. The invoice total may therefore differ from this estimate. [Model pricing](https://developers.openai.com/api/docs/models/gpt-6.2-astra)

[Batch record](batch.json) · [Workflow status](workflow-run.json) · [Artifact inventory](extraction.json) · [Original file checksums](raw-artifact-sha256.json)

Original Actions artifacts for [unhinted 1](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/48896683819/artifacts/16581898693), [unhinted 2](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/48896683819/artifacts/16584970651), and [cancelled unhinted 3](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/48896683819/artifacts/16583896317). This archive includes the available Responses traces with encrypted reasoning payloads stripped, protected final snapshots, frozen Harbor records, and the submitted PDF pairs verified against the Files asset hashes.
