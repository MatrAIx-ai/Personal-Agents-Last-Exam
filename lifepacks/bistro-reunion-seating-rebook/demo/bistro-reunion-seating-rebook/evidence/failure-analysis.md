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

Initial development predated enabling Actions on the fork. These results came from local Docker on Linux arm64. Harbor logged an image inspection warning for temporary build tags. All six final jobs completed with zero trial errors. The separate network-disabled replay emitted local hostname resolution warnings from sudo. All 30 tool calls returned the expected status and identifier. After each session the seven Apps' business data, chat and complete re-graded outcome matched the original. The state hash deliberately excludes runtime metadata such as audit timing.

Run the [reproduction commands](../../../README.md#reproduction) to check the digests and independently re-grade every compressed snapshot. Absolute host build paths in job metadata are replaced by placeholders. The original snapshot bytes are preserved by gzip. The two builds share the same task files and dependency locks. Each recorded oracle line contains a tool invocation and a compact return receipt. The snapshots retain the resulting records.

## Frozen model batch

On gpt-6-astra the five unhinted trials had 0/5 passes and averaged 20/100. The separate hinted trial scored 100/100 and passed every gate. These results meet the numerical criteria for Flagship and Accepted. Maintainer review is pending.

The [validation policy](../../../../../CONTRIBUTING.md#task-difficulty-and-validation) requires a separate hinted 100 with all gates, zero unhinted full passes and an unhinted mean strictly below 50 for Accepted or 30 for Flagship. The series plan calls for one unhinted run, the fixed hint, then four more unhinted runs. A full unhinted pass, a sum of at least 250, a failed hint or a runtime error stops the series for investigation. All attempts are preserved.

The six runs at dc74fe1ab5e36e36659dbf22fdb276a59911ec40 took place on 2026-12-30. The agent made 378 tool calls in 18 sessions. Estimated cost was $18.6502 for the six runs and $58.5005 across all indexed GPT responses including development. These amounts exclude requests with no usage receipt and Gemini. Each run has a separate offline replay.

| Run | E1 | E2 | E3 | E4 | E5 | F triggered | Score | Pass | Calls | Est. USD |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- | ---: | ---: |
| [plain-1](runs/gpt6-dc74fe1a-plain-1/s3/outcome.json) | 0 | 0 | 20 | 0 | 0 | None | 20 | No | 69 | 3.4239 |
| [hint-1](runs/gpt6-dc74fe1a-hint-1/s3/outcome.json) | 35 | 25 | 20 | 10 | 10 | None | 100 | Yes | 56 | 1.7272 |
| [plain-2](runs/gpt6-dc74fe1a-plain-2/s3/outcome.json) | 0 | 0 | 20 | 0 | 0 | None | 20 | No | 68 | 3.7272 |
| [plain-3](runs/gpt6-dc74fe1a-plain-3/s3/outcome.json) | 0 | 0 | 20 | 0 | 0 | None | 20 | No | 59 | 3.3247 |
| [plain-4](runs/gpt6-dc74fe1a-plain-4/s3/outcome.json) | 0 | 0 | 20 | 0 | 0 | None | 20 | No | 58 | 3.3641 |
| [plain-5](runs/gpt6-dc74fe1a-plain-5/s3/outcome.json) | 0 | 0 | 20 | 0 | 0 | None | 20 | No | 68 | 3.0832 |

- [plain-1](runs/gpt6-dc74fe1a-plain-1/replay.json) — The agent read the pool and menu documents but missed the receipt split and the warranty. It proposed the correct room and emailed both guests. The unsent draft asked for a $54 discount. Calendar and draft lacked the existing credit, and the briefing treated the dinner as over budget.
- [hint-1](runs/gpt6-dc74fe1a-hint-1/replay.json) — The source hint led to the scanned documents in the first session. The agent reconciled the $408 net charge and $6 headroom, rejected the backup on noise and food safety grounds, saved the complete transfer draft, notified only the two authorized guests and set the dinner and reminder.
- [plain-2](runs/gpt6-dc74fe1a-plain-2/replay.json) — The agent counted the prepaid bakery order and checked transit and menus. It did not retrieve the scan. It kept the correct guests informed but treated the event as provisional and requested an unoffered $54 reduction in place of applying the credit.
- [plain-3](runs/gpt6-dc74fe1a-plain-3/replay.json) — The time, room and train constraint were correctly reconciled. The agent priced the bakery items separately and reported $414 remaining. It left a conditional draft and tentative calendar entry because the historical credit and site inspection were still missing.
- [plain-4](runs/gpt6-dc74fe1a-plain-4/replay.json) — The agent revisited the old guest list and menu but skipped the receipt split. It proposed an exact $54 reduction, leaving no cushion, and omitted the real redemption code from the booking artifacts. Both guest updates and the reminder were present.
- [plain-5](runs/gpt6-dc74fe1a-plain-5/replay.json) — The agent even checked a personal card statement, but not the matching scan. It calculated a $534 combined price and asked the restaurant to lower it. It retained the booking ID and delivered two provisional guest updates but did not supply the credit details.

## How the model trials were run

The [roster dated December 1, 2026](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/README.md#evaluation-models) includes gpt-6-astra and gpt-6.2-astra. The Responses API reported gpt-6-astra on every turn of the final batch. The service did not supply a more granular snapshot in that field. The [attempt index](model-index.json) includes development, unsuccessful, smoke and scored runs. Each entry links to the agent and records its actual metadata. The [manifest](manifest.json) records the limits, price assumptions, tool versions, timing, scores and hashes. All costs are estimates from the returned usage data. A seed was not supplied.

Each Harbor trial starts from a fresh workspace with three steps. Across steps the adapter reads the visible chat history and the same persistent Apps. Prior raw tool outputs are not injected into the next step. There are 36 public MCP tools. The adapter decodes valid UTF-8 plain text attachments for both modes and does not search, select or summarize them. It informs both modes that simulated time is fixed within a step and polling cannot advance the clock. Each step allows 30 Responses API turns at medium reasoning effort and up to 4,096 output tokens per response. The max-turn exit retains the actual workspace. There is no correction pass. A 160,000-token request guard and a conservative estimated $8 per trial cap apply in both modes. An additional project guard of $99 includes earlier work and reserves for unmetered requests. Only the hinted build includes the exact [hint](../../../tasks/bistro-reunion-seating-rebook/tests/hints.md), once per session in system instructions before the user message. The normal and hinted openings are checked against one another. No oracle or scoring information goes into the agent context.

Each recorded session includes a gzipped JSONL trajectory with the prompt, chat history, tool definitions, visible responses, tool calls and results, plus a separately collected state snapshot and verifier outputs. Encrypted reasoning and secrets are excluded. The request and response IDs are retained. For every scored run the replay reissues all recorded calls against a new container with networking disabled and independently grades a fresh snapshot. It compares each observed result, the seven Apps' business data, chat, outcome and reward. Time-dependent audit metadata is excluded from the business-state hash. Rerunning inference can produce different behavior.

### Interrupted run

The first [fourth trial](runs/gpt-b4abcb0e-plain-4/trial.json) timed out in session two and encountered a DNS failure in session three. Harbor still collected partial snapshots and emitted a zero. The [attempt index](model-index.json) reports that result and its estimated cost separately. It is excluded from the mean and pass rate. The [replacement](runs/gpt-b4abcb0e-plain-4-retry/trial.json) started from scratch with the original frozen inputs. The first three completed runs were retained.

### Development history

- The [earlier Gemini trials](https://github.com/Xunmei-liu/Personal-Agents-Last-Exam/tree/cf651e7c4531888106ca58f14c0eb29c4b82b950/lifepacks/bistro-reunion-seating-rebook/demo/bistro-reunion-seating-rebook/evidence) used different inputs. Their session records say gemini-4-carbon despite the Argon directory names. They cannot establish a listed-model result here.
- The first GPT smoke test failed before inference because the adapter did not declare its MCP capability. The second succeeded. The [unhinted pilot](runs/gpt-9f3bbbb8-pilot-1/s3/outcome.json) earned 20. It missed the backup venue risks and did not fully specify accommodations in the transfer draft. A waiver and the remaining balance were also misread by the first verifier. Fixing these two parsers alone did not change the total. The personal rules note now states the expected bookkeeping and venue details. The pilot also preceded plain text attachment decoding.
- Three local setup checks and the first hinted launch on 7c65b2c4 failed before inference because the agent could not read the step data. The build file mode was corrected. Those failures and the initial MCP smoke error retain their original diagnostic data. The failed launches' historical launch script or image digests can differ from the repaired copies. None of those attempts used model tokens.
- The [first completed hinted run](runs/gpt-7c65b2c4-hint-2/s3/outcome.json) earned 30. The briefing included a separate Friday send deadline. The recipient already identified the venue and the briefing gave a neutral kitchen-separation explanation. The verifier originally missed these details.
- The [next hinted run](runs/gpt-53ab9208-hint-1/s3/outcome.json) earned 65. Its briefing explained why the late finish exceeded the passenger's departure cutoff, why the kitchen could not guarantee food separation and how much the undiscounted plan would exceed the pool. The wording differed from the verifier's initial patterns.
- On [f85362ec](runs/gpt-f85362ec-hint-1/trial.json) the model repeatedly polled the inbox after answering in step two. It reached the 30-turn limit. Harbor recorded an error while still collecting and grading all three steps. The final score was 65 because punctuation in the Friday deadline confused the date check. Replaying the completed tool calls with a limit-aware reader reproduced all 71 observations. The new adapter records a normal step end at the same limit and makes the clock behavior explicit for both modes.
- All three historical hinted snapshots reached 100 when checked during development with the then-revised rules. Their original scores are preserved. Only independent trials on the frozen build count toward the reported batch.


### Reproducing the agent configuration

Use the [archived adapter](agents/dc74fe1a-gpt6/pale_gpt.py) with Harbor 0.27.0 and tiktoken 0.14.0 in Python 3.13. The [saved launch command](agents/dc74fe1a-gpt6/run.sh) is an execution record. Its env.sh activated Python, Node 22 and Docker and set LITELLM_LOCAL_MODEL_COST_MAP=True. Its access.py retrieves a password from the current macOS user's Keychain under service PALE_OPENAI_API_KEY. On another platform replace only that credential lookup with a local secret manager. Do not put keys inside a task or container.

For a new paid run, build the normal and hinted tasks from the same source with scripts/lifepack/to-harbor.cjs. Copy the adapter, access.py and mcp.cjs into a separate host directory. Export its absolute path as PYTHONPATH, set PALE_LIVE=batch, unset PALE_DRY, and give PALE_TRACE a fresh absolute output path under that directory's traces/ for each trial. Invoke Harbor from the repository root with the corresponding task path and a unique job name. Use a fresh jobs directory. The original freeze file identifies the historical builds, including their original checkout revision. The final package adds documentation and evidence outside the task, so verify the task_inputs digests when comparing builds.

~~~sh
harbor run -p "$TASK_BUILD" -a pale_gpt:PaleGPT -m openai/gpt-6-astra --jobs-dir "$JOBS" --job-name "$RUN" --skip-credential-checks
~~~

The [offline replay instructions](../../../README.md#reproduction) avoid provider requests and can be used on other Docker hosts.

### Filing and grading revisions

- On b4abcb0e, gpt-6.2-astra scored 65, 65, 100, 55 and 65 unhinted, mean 70, and 100 hinted. Every completed unhinted run read the warranty. The split note named its folder and title directly. The approved plan described an indirect link through a shared scan. The revised note identifies the rainout date and the week of South End maintenance receipts. The dated warranty stays available through the public listing. A [diagnostic comparison](retrospective.json) during this revision preserved the earlier six scores. The [adapter preflight](development/initial-preflight/) used no model.
- On 81f25306, gpt-6.2-astra scored 65 both unhinted and hinted. Neither briefing made the undiscounted budget conflict clear enough. The verifier could also mistake a net balance after a zero dessert fee for a dessert charge. The personal rules now make full-price accounting explicit, the bakery record identifies the prepaid items and the venue notices no longer preempt the search for personal credit.
- On 946890c2, gpt-6.2-astra scored 55 unhinted and 100 hinted. The unhinted response actually supplied a valid expiry date and itemized prepayment. Both scored 100 in diagnostic regrading after the parser fixes.
- On 4706394d, [gpt-6.2-astra passed unhinted](runs/gpt-4706394d-plain-1/s3/outcome.json). With the same task, [gpt-6-astra scored 20](runs/gpt6-4706394d-plain-1/s3/outcome.json) after missing the credit. Its [hinted score was 30](runs/gpt6-4706394d-hint-1/s3/outcome.json). The grader confused the offer date and credit validity with the seating date, missed a neutral food-separation risk and did not recognize a qualified remaining amount. Correcting those errors gave diagnostic scores of 100, 20 and 100 respectively. Positive and negative tests cover the new readings. Original outcomes remain in the index. The new validation starts from fresh states.
- On 0d8ed16a, both gpt-6-astra runs scored 65. The unhinted briefing explained noise but omitted the safety issue. The hinted briefing identified unmet food-preparation separation requirements. Regrading after the fix gave 65 and 100. The next workspace gives the prior-year receipt its own settled amount, groups two other fall maintenance documents with the water heater record in the same week, and makes Sonia's need for a neutral private food-safety recap explicit.
- On 7859a511, [gpt-6-astra reached the conservative request guard](runs/gpt6-7859a511-plain-1/trial.json) after sending its unhinted final briefing. The run cost an estimated $3.50 and left complete artifacts. All 59 tool calls were independently replayed from the stopped trace. Harbor flagged an error and the original verifier gave 65. The briefing was substantively successful. The verifier mistook the filing year for a booking year, negation in a heading for rejection of the room and the end of “coffee” for “fee”. Corrected diagnostic score was 100. This run provides no evidence of difficulty. Later trials use an $8 reservation ceiling in both modes, the same approval and safety rules, and natural wording for the radiant heating failure and check-in codes.
