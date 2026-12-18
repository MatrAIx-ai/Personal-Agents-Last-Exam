# GPT-6.2 Astra validation attempt on December 11, 2026

The manual batch ran from the [approved task revision](https://github.com/shibo769/Personal-Agents-Last-Exam/commit/8d56fd2cdf577269b6a459e4c1b482c215958282) with the [frozen runtime images](../../../../authoring/codex/image-lock.json). The [GitHub Actions run](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/48721018655) was configured for five independent unhinted trials and one fixed-hint trial. It used GPT-6.2 Astra from the December 1 roster, Codex CLI 0.174.0 with high reasoning effort and web search disabled, and Harbor 0.27.0. The budget was 1,800 seconds of agent time per session and zero Harbor retries. Model traffic was scoped to api.openai.com.

## Outcome

| Trial | Model step | Rubric score | Final audit |
| --- | --- | --- | --- |
| `unhinted-1` | Interrupted by provider quota | Unavailable | Incomplete |
| `unhinted-2` | Skipped during cancellation | Unavailable | Unavailable |
| `unhinted-3` to `unhinted-5` | Cancelled before start | Unavailable | Unavailable |
| `hinted-1` | Cancelled before start | Unavailable | Unavailable |

OpenAI returned `Quota exceeded. Check your plan and billing details.` after some model activity in session 1. It returned the same error in sessions 2 and 3. Harbor classified each error as `ApiUsageLimitError`. The shell journal and Files snapshot contain partial activity, including `source-figure.tex` in Local outputs. The last verifier output reports zero content points and an incomplete audit. Harbor withheld the final reward and marks the trial invalid. The batch therefore has zero valid unhinted trials and no hinted result. The mean and pass rate are unavailable. These records establish the provider failure and do not establish model difficulty or hinted feasibility.

## Recorded usage

The session 1 ATIF trajectory and Harbor record agree on 1,168,660 input tokens and 3,909 output tokens. The input includes 1,086,548 cached reads and 82,013 cache writes, leaving 99 other input tokens. The 33 per-request input records sum to the reported input total and the largest has 82,016 input tokens. Applying OpenAI's Standard short-context rates with 30-minute cache writes gives **$1.411901** for the captured usage, which agrees with Harbor's estimate. Later quota errors did not provide usage counters. The provider invoice amount was not checked. [Model pricing](https://developers.openai.com/api/docs/models/gpt-6.2-astra)

[Batch record and per-session counters](batch.json) · [Final verifier outcome](unhinted-1/final-outcome.json) · [Harbor trial result](unhinted-1/trial-result.json) · [Original artifact](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/48721018655/artifacts/16489683873) · [Raw artifact checksums](raw-artifact-sha256.json)
