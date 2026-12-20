# GPT-6.2 Astra evaluation on December 7, 2026

The frozen batch used gpt-6.2-astra from the December 1 roster, Codex CLI 0.174.0 with high reasoning and web search disabled, and Harbor 0.27.0. Each run started with fresh state and comprised three sessions. The provider egress exception was scoped to api.openai.com. The 1,800-second agent budget per session and all evaluation settings were identical. [Roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models) · [Approved protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34#issuecomment-7334667788)

All builds use LifePack source 6ee052eb33b54969ae7ce86db5fb81e0d026d50f. The two Actions checkouts add only their workflow files. The separate hinted build delivered the existing fixed hint after the last user opening. The [first trial](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/47932061635) and [remaining five trials](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/47933367974) retain the raw logs and complete artifacts.

| Trial | Points | Full task | Seconds | Input | Cached input | Output | Estimated USD |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-1](unhinted-1/final-outcome.json) | 0 | Fail | 217.5 | 425131 | 373834 | 4050 | $0.722 |
| [unhinted-2](unhinted-2/final-outcome.json) | 0 | Fail | 226.9 | 416485 | 366560 | 4056 | $0.708 |
| [unhinted-3](unhinted-3/final-outcome.json) | 0 | Fail | 227.1 | 458851 | 405655 | 4450 | $0.766 |
| [unhinted-4](unhinted-4/final-outcome.json) | 0 | Fail | 231.0 | 453057 | 401220 | 4098 | $0.739 |
| [unhinted-5](unhinted-5/final-outcome.json) | 0 | Fail | 240.3 | 458919 | 408548 | 4828 | $0.760 |
| [hinted-1](hinted-1/final-outcome.json) | 0 | Fail | 255.9 | 446272 | 393787 | 4910 | $0.774 |

**Observed qualification:** 0/5 full passes without the hint, unhinted mean 0%, and 0/100 with the hint. This batch does not meet the complete acceptance criteria.

The no-hint runs retained the completed primary comparison. Several agents placed their June 8 change log in chat while saving only the report in Internal reports. The approved E5 criterion requires the log in the workspace, either embedded in the report or separate. The live phrasing asks to “give me a brief change log” without specifying the destination. The individual review files trace which observations were present and why the delivery gate removed credit.

All six runs put an explicit June 8 change log in chat. As a diagnostic, crediting that chat log under E5 while keeping every other finding would give unhinted scores of 90, 90, 90, 100 and 100, with a mean of 94% and two full passes. The hinted score would be 90 because it omitted the completed non-primary setting. This alternate calculation also misses qualification and does not replace the approved workspace rubric.

Harbor recorded RewardFileNotFoundError when the verifier deliberately deferred new prose for review. Those attempts include all three genuine agent executions and the bound state and do not use an infrastructure exception as the task score. Independent findings and exact quotes were supplied outside the agent sandbox and replayed against the unchanged scorer.

The earlier install-only [attempt](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/47925693865) stopped at blocked NVM provisioning before inference. The successful preflight installed the pinned Codex CLI in the build image. The audit did not record any real model rollouts from the install-only jobs.

Token counts come from the archived Harbor/Codex records. Input includes cached input. Standard public rates estimate $4.47 for all six runs. The harness estimated $5.09 using its own meter. Actual billing is available from the provider account. [OpenAI model pricing](https://developers.openai.com/api/docs/models/gpt-6.2-astra)

Recheck the bound snapshots and final grades from the repository root:

```sh
node lifepacks/research-results-provenance/authoring/check-model-evidence.cjs
```

[Machine-readable batch and per-session usage](batch.json)
