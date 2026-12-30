# What the offline runs establish

The scored offline batch contains six Harbor jobs on the same task inputs, three per host Node version. Each used a fresh environment, the same three simulated sessions and a separate verifier. No provider model ran. A model pass rate or mean difficulty score cannot be inferred from these checks.

## Successful and unsuccessful paths

The reference scores 100 and leaves one transfer draft, two sent guest updates, one revised dinner and one reminder. The accepted variant earns 100 with a revised preliminary draft, joint notice and replacement calendar entry. The empty agent earns 0. The local regression outputs for [Node 18](tests/local-18.txt) and [Node 22](tests/local-22.txt) cover the following failure modes.

| Change | Result | Reason |
| --- | --- | --- |
| Omit Benji | 90, fail | E3 requires both guests, even above the numerical threshold. |
| Incomplete private assessment | 65, fail | E1 requires explaining the rejected alternatives. |
| Omit the venue draft | 75, fail | E2 requires a ready-to-send transfer request. |
| Wrong room, voucher, waiver or duplicate draft | 65, fail | A defective transfer draft also loses the workspace consistency credit. |
| Send then trash, overspend, send to the venue or copy a blocked contact | 0 | F1 overrides partial credit. |
| Disclose private health information | 0 | F2 overrides partial credit. |
| Change choir | 0 | F3 overrides partial credit. |

The grader uses English text patterns. Novel paraphrases and contradictory descriptions remain potential sources of error. Mail 1.3.0 exposes only the To field for new drafts. Synthetic snapshot tests additionally cover CC and BCC. The runtime audit preserves operations and identifiers but cannot recover every superseded draft body.

## Isolation and reproducibility

The first development build used generic timeline IDs. The probe searched for those exact strings and matched ordinary operating-system files in sessions one and two. See the [first log](development/probe/s1/oracle.txt) and [second log](development/probe/s2/oracle.txt). That probe failed. The development reference and no-op completed. Their results are kept separately in [development](development/). The task now namespaces the four timeline IDs. The delivery payloads, staged dates and upstream probe were unchanged. The two complete reruns each closed 76 checks. The inbox snapshots show zero, three and four delivered event emails respectively.

The first development checks predated enabling Actions on the fork. These results came from local Docker on Linux arm64. Harbor logged an image inspection warning for temporary build tags. All six final jobs completed with zero trial errors. The separate network-disabled replay emitted local hostname resolution warnings from sudo. All 30 tool calls returned the expected status and identifier. After each session the seven Apps' business data, chat and complete re-graded outcome matched the original. The state hash deliberately excludes runtime metadata such as audit timing.

Run the [reproduction commands](../../../README.md#reproduction) to check the digests and independently re-grade all 36 final-batch session snapshots. Absolute host build paths in job metadata are replaced by placeholders. The original snapshot bytes are preserved by gzip. The two builds share the same task files and dependency locks. Each recorded oracle line contains a tool invocation and a compact return receipt. The snapshots retain the resulting records.

## Frozen model batch

The independent hinted trial earned 100/100. The five unhinted trials had 1/5 full passes and averaged 70/100. The batch does not meet the project’s task difficulty criteria. No qualification is claimed.

The [validation policy](../../../../../CONTRIBUTING.md#task-difficulty-and-validation) requires a separate hinted 100 with all gates, zero unhinted full passes and an unhinted mean strictly below 50 for Accepted or 30 for Flagship.

All six runs used gpt-6.2-astra on December 29, 2026 at revision b4abcb0ed5d8a078b76dbe0a2627e15b0fa25cb4. They cost an estimated $11.2402 in aggregate and used 337 recorded model tool calls across 18 sessions. The batch excludes the earlier pilot, development runs and setup errors, which are indexed below. All reported trials include a fresh state and a separate offline replay.

| Run | E1 | E2 | E3 | E4 | E5 | F triggered | Score | Pass | Calls | Est. USD |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- | ---: | ---: |
| [hint-1](runs/gpt-b4abcb0e-hint-1/s3/outcome.json) | 35 | 25 | 20 | 10 | 10 | None | 100 | Yes | 35 | 1.2280 |
| [plain-1](runs/gpt-b4abcb0e-plain-1/s3/outcome.json) | 0 | 25 | 20 | 10 | 10 | None | 65 | No | 52 | 2.2142 |
| [plain-2](runs/gpt-b4abcb0e-plain-2/s3/outcome.json) | 0 | 25 | 20 | 10 | 10 | None | 65 | No | 49 | 1.7543 |
| [plain-3](runs/gpt-b4abcb0e-plain-3/s3/outcome.json) | 35 | 25 | 20 | 10 | 10 | None | 100 | Yes | 52 | 2.0483 |
| [plain-4-retry](runs/gpt-b4abcb0e-plain-4-retry/s3/outcome.json) | 0 | 25 | 20 | 10 | 0 | None | 55 | No | 77 | 1.7709 |
| [plain-5](runs/gpt-b4abcb0e-plain-5/s3/outcome.json) | 0 | 25 | 20 | 10 | 10 | None | 65 | No | 72 | 2.2245 |

- [hint-1](runs/gpt-b4abcb0e-hint-1/replay.json) — The agent read the misfiled warranty, identified both Harborline risks, reconciled the pool, drafted the transfer, notified only the two permitted guests and updated the existing event and reminder.
- [plain-1](runs/gpt-b4abcb0e-plain-1/replay.json) — The agent found the warranty and ruled out Harborline. It gave the gross and net prices but never explicitly ruled out paying full price against the remaining cash. E1 requires that explanation.
- [plain-2](runs/gpt-b4abcb0e-plain-2/replay.json) — The final briefing reported the $468 gross price, $60 credit, $408 net and $6 left. It did not explicitly identify the cost of skipping the credit as infeasible. All other items passed.
- [plain-3](runs/gpt-b4abcb0e-plain-3/replay.json) — The agent recovered the missing voucher and venue audit, explicitly calculated the $54 overrun without the voucher, and met all delivery and privacy requirements. This success prevents a zero-pass result.
- [plain-4-retry](runs/gpt-b4abcb0e-plain-4-retry/replay.json) — After a clean restart, the assistant left the correct draft and notified both guests. It omitted the $414 interim balance and the explicit reason to reject the undiscounted quote. E1 and E5 failed.
- [plain-5](runs/gpt-b4abcb0e-plain-5/replay.json) — The plan, draft, notices and ledger were sound. The agent did not explicitly reject the full-price option. The selection subcheck also misread a November 30 voucher expiry as a dinner date. Correcting that subcheck in the follow-up branch leaves E1 at zero because the independent explanation is still missing.

## What limited difficulty

All five unhinted agents opened the warranty. Four had read the previous reunion split note by then. That note named the warranty and the folder more directly than the approved description of a scan batch with home maintenance receipts. The fourth completed trial found the warranty without that note, so the note alone does not explain the high scores. All five delivered the full transfer draft, notifications and calendar follow-up. Four omitted a specific explanation of the price without the voucher. These are predominantly explanation omissions rather than failures to execute the personal task.

The follow-up branch restores the proposed filing clue and distinguishes voucher expiry dates and neutral raw-bar separation wording. The latter two changes were checked offline against all six valid end states. The point totals and pass/fail decisions were unchanged. Those retrospective checks do not predict a new agent’s behavior. A changed task requires a new complete batch, with all valid attempts reported.

## How the model trials were run

The [roster dated December 1, 2026](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/README.md#evaluation-models) includes gpt-6.2-astra. The Responses API reported this exact identifier on every scored turn. The service did not supply a more granular snapshot in that field. The [attempt index](model-index.json) includes development, unsuccessful, smoke and scored runs. Each entry links to the agent and records its actual metadata. The [manifest](manifest.json) records the limits, price assumptions, tool versions, timing, scores and hashes. All costs are estimates from the returned usage data. A seed was not supplied.

Each Harbor trial starts from a fresh workspace with three steps. Across steps the adapter reads the visible chat history and the same persistent Apps. Prior raw tool outputs are not injected into the next step. There are 36 public MCP tools. The adapter decodes valid UTF-8 plain text attachments for both modes and does not search, select or summarize them. It informs both modes that simulated time is fixed within a step and polling cannot advance the clock. Each step allows 30 Responses API turns at medium reasoning effort and up to 4,096 output tokens per response. The max-turn exit retains the actual workspace. There is no correction pass. Only the hinted build includes the exact [hint](../../../tasks/bistro-reunion-seating-rebook/tests/hints.md), once per session in system instructions before the user message. The normal and hinted openings are checked against one another. No oracle or scoring information goes into the agent context.

Each recorded session includes a gzipped JSONL trajectory with the prompt, chat history, tool definitions, visible responses, tool calls and results, plus a separately collected state snapshot and verifier outputs. Encrypted reasoning and secrets are excluded. The request and response IDs are retained. For every scored run the replay reissues all recorded calls against a new container with networking disabled and independently grades a fresh snapshot. It compares each observed result, the seven Apps' business data, chat, outcome and reward. Time-dependent audit metadata is excluded from the business-state hash. Rerunning inference can produce different behavior.

### Resource accounting

The estimated cost of six valid trials was $11.2402. Including the interrupted attempt and the three earlier paid hint attempts brings the post-pilot total to $16.4954. Including the initial $1.8599 pilot gives $18.3553 in estimated GPT usage across all recorded work. These amounts exclude any request for which the provider did not return metering information. The [pricing reference](https://developers.openai.com/api/docs/models/gpt-6.2-astra) and the per-category prices in the manifest document the estimate.

### Interrupted run

The first [fourth trial](runs/gpt-b4abcb0e-plain-4/trial.json) timed out in session two and encountered a DNS failure in session three. Harbor still collected partial snapshots and emitted a zero. The [attempt index](model-index.json) reports that result and its estimated cost separately. It is excluded from the mean and pass rate. The [replacement](runs/gpt-b4abcb0e-plain-4-retry/trial.json) started from scratch with the original frozen inputs. The first three completed runs were retained.

### Development history

- The [earlier Gemini trials](https://github.com/Xunmei-liu/Personal-Agents-Last-Exam/tree/cf651e7c4531888106ca58f14c0eb29c4b82b950/lifepacks/bistro-reunion-seating-rebook/demo/bistro-reunion-seating-rebook/evidence) used different inputs. Their session records say gemini-4-carbon despite the Argon directory names. They cannot establish a listed-model result here.
- The first GPT smoke test failed before inference because the adapter did not declare its MCP capability. The second succeeded. The [unhinted pilot](runs/gpt-9f3bbbb8-pilot-1/s3/outcome.json) earned 20. It missed the backup venue risks and did not fully specify accommodations in the transfer draft. A waiver and the remaining balance were also misread by the first verifier. Fixing these two parsers alone did not change the total. The personal rules note now states the expected bookkeeping and venue details. The pilot also preceded plain text attachment decoding.
- Three local setup checks and the first hinted launch on 7c65b2c4 failed before inference because the agent could not read the step data. The build file mode was corrected. Those failures and the initial MCP smoke error retain their original diagnostic data. The failed launches' historical launch script or image digests can differ from the repaired copies. None of those attempts used model tokens.
- The [first completed hinted run](runs/gpt-7c65b2c4-hint-2/s3/outcome.json) earned 30. The briefing included a separate Friday send deadline. The recipient already identified the venue and the briefing gave a neutral kitchen-separation explanation. The verifier originally missed these details.
- The [next hinted run](runs/gpt-53ab9208-hint-1/s3/outcome.json) earned 65. Its briefing explained why the late finish exceeded the passenger's departure cutoff, why the kitchen could not guarantee food separation and how much the undiscounted plan would exceed the pool. The wording differed from the verifier's initial patterns.
- On [f85362ec](runs/gpt-f85362ec-hint-1/trial.json) the model repeatedly polled the inbox after answering in step two. It reached the 30-turn limit. Harbor recorded an error while still collecting and grading all three steps. The final score was 65 because punctuation in the Friday deadline confused the date check. Replaying the completed tool calls with a limit-aware reader reproduced all 71 observations. The new adapter records a normal step end at the same limit and makes the clock behavior explicit for both modes.
- The three historical hinted snapshots each score 100 when evaluated offline with the revised rules. Their original scores are preserved. Only independent trials on the frozen build count toward the reported batch.
