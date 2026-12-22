# Revision 6.1.1 validation protocol

[Design review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/502#pullrequestreview-6452357837) and [experiment plan](host/experiments/gpt-6-astra/v6-experiment.json). The root manifest binds the draft proposal by SHA-256.

The model-facing hint identifies existing sources by date and time. Both histories use "by 18:00" to match the inclusive home-arrival check. The service schedule, feasible routes, actions, history difference, authorization gates and scoring weights remain unchanged. The original persona and history identifiers are retained. No results from previous versions enter this batch.

Use gpt-6-astra with high reasoning effort, 40 requests per session, 8192 output tokens per request and 200 tool calls per episode. Use two fresh sessions per run. The plan schedules up to four independent jobs concurrently. Each starts from fresh business state. Keep all attempted runs and errors with zero request or trial retries.

Report five unhinted repetitions of stored and one unhinted defer comparison, plus a separate hinted execution per history. Include all valid unhinted executions in the overall mean. Require zero full unhinted passes, mean below 50 for standard or below 30 for flagship, and a full hinted pass in both histories for this local check. The fixed scenario and one hinted observation per history limit generalization. Maintainers determine acceptance.

Usage estimates use the rates preserved in the plan. The API estimate and the fictional USD 30 authorization are separate. Exclude credentials, private service configuration, provider response IDs and model reasoning content from the evidence for distribution.
