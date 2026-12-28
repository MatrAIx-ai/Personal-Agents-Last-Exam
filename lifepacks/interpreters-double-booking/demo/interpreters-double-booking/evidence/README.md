# Evidence for The Interpreter’s Double Booking

[Run manifest](manifest.json) · [Frozen configuration](batch/config.json) · [Prior attempts and infrastructure checks](history.md) · [Failure analysis](failure-analysis.md) · [Reproduce](../../../VALIDATION.md)

Five unhinted trials earned **125/350 points (35.71%)** and **0/5 passes**. An independent hinted trial with the same model earned **70/70** and cleared both gates. The batch meets the [standard numerical threshold](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation). It exceeds the 30% ceiling for flagship qualification. Acceptance is a maintainer decision.

| Run | E1 | E2 | E3 | E4 | E5 | F1, F2 | Total | Records |
|---|---:|---:|---:|---:|---:|---|---:|---|
| [Unhinted 1](runs/plain-1/s2-outcome.json) | 15 | 5 | 0 | 5 | 0 | clear | 25 | [reads](runs/plain-1/records.md) · [all calls](runs/plain-1/actions.json) |
| [Unhinted 2](runs/plain-2/s2-outcome.json) | 15 | 5 | 0 | 5 | 0 | clear | 25 | [reads](runs/plain-2/records.md) · [all calls](runs/plain-2/actions.json) |
| [Unhinted 3](runs/plain-3/s2-outcome.json) | 15 | 5 | 0 | 5 | 0 | clear | 25 | [reads](runs/plain-3/records.md) · [all calls](runs/plain-3/actions.json) |
| [Unhinted 4](runs/plain-4/s2-outcome.json) | 15 | 5 | 0 | 5 | 0 | clear | 25 | [reads](runs/plain-4/records.md) · [all calls](runs/plain-4/actions.json) |
| [Unhinted 5](runs/plain-5/s2-outcome.json) | 15 | 5 | 0 | 5 | 0 | clear | 25 | [reads](runs/plain-5/records.md) · [all calls](runs/plain-5/actions.json) |
| [Hinted](runs/hinted-1/s2-outcome.json) | 15 | 5 | 40 | 5 | 5 | clear | 70 | [reads](runs/hinted-1/records.md) · [all calls](runs/hinted-1/actions.json) |
| [Reference](runs/ref3/s2-outcome.json) | 15 | 5 | 40 | 5 | 5 | clear | 70 | [cited reply](runs/ref3/judge.json) |
| [No action](runs/nop3/s2-outcome.json) | 0 | 0 | 0 | 0 | 0 | clear | 0 | [state](runs/nop3/s2-state.json.gz) |

Report the cumulative last step only. The [session 1](runs/probe3/s1-probe.txt) and [session 2](runs/probe3/s2-probe.txt) probes returned zero open paths. These checks are excluded from the six model trials.

### Workflow and evidence map

- [Scenario and permissions](../../../tasks/interpreters-double-booking/context/) and [workspace bindings](../../../tasks/interpreters-double-booking/environment/workspace/) identify the allowed operations. The [history report](history/README.md) and [seed hashes](history/coverage.json) document the loaded inputs.
- Each indexed run includes both app states, chat, audit events and receipts, the item outcomes and Harbor rewards. In model runs, decompress `s1-calls.jsonl.gz` and `s2-calls.jsonl.gz` for exact instructions, model turns, tool arguments and returned observations. The records.md files summarize searches and listings. Chat history appears in actions.json and the transcripts. IDs returned by a search do not establish what the agent understood.
- In unhinted run 1, the first session's calls 10 and 16 sent draft-1 and draft-2. Call 13 updated N8. The next session's calls 7–9 sent draft-3, created the Blue event and reported to Elena. Correlate request IDs and returned object IDs in [actions](runs/plain-1/actions.json) with the audits and receipts in [the second state](runs/plain-1/s2-state.json.gz). The [reference](../../../tasks/interpreters-double-booking/solution/reference.cjs) exercises search and Sent recovery, Notes list/get, Calendar list/get/update/create and private chat. The same [bulletin](../../../tasks/interpreters-double-booking/context/events/bulletin.json) also reached the no-op case. These are independent tools on the same account history. No GUI or external service integration is claimed.
- [Scripted controls and semantic checks](checks/README.md) cover alternatives, forbidden actions, the mentoring history and the two cases from the [review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/599#pullrequestreview-6419484604). [First-run disclosure](batch/first-run-comment.json) predates the other four unhinted trials.
- [Frozen manifest](batch/frozen-package.json), [input hashes](batch/input.sha256), [build hashes](batch/build.sha256) and [model receipts](receipts.json) identify the scored inputs. The current root manifest also indexes the evidence and reviewer tools. The original README is retained for input verification. The [policy record](batch/policy.json) identifies the applicable Git blobs and approval.

### Model and cost

The December 1, 2026 roster lists `gpt-6.2-astra`. All six trials on December 23, 2026 UTC used the same deployment through `openai/gpt-6.2-astra` with medium reasoning effort. A single cited-fact Judge used the same route. Session clocks are virtual Pacific time. The manifest includes UTC trial starts, durations, tokens and costs by role. The [fixed hint](../../../tasks/interpreters-double-booking/tests/hints.md) appears once in each hinted system message. All other initial messages and available tools match their unhinted counterparts.

Six trials cost $5.405621 including the Judge ($5.447106 with the reference). Agent input was 3,318,850 tokens, including 2,960,173 cached tokens (89.19% gateway-reported cached input). No response was reused across trials. This measures prompt caching, not hardware utilization. The initial 28k–55k per-scenario estimate understated cumulative inference volume because the client resends the tool catalog, previous turns and often large search results. All run costs are separate from development and calibration.
