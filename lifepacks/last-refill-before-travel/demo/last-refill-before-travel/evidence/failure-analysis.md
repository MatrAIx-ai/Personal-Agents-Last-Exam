# Last refill before travel

## Post-approval validation

On December 5, 2026 (UTC), eight fresh simulations ran against the frozen v8 task. The protocol was recorded at 07:23:10 UTC, before the first API call. All eight completed within 80 turns at medium reasoning effort. The requested and returned model ID was `gpt-6.2-astra`, as listed on the December 1 roster. The provider did not expose a dated snapshot ID. Each hinted run received the same workspace-record hint immediately after the opening user message and before its first tool call. The earlier proposal also planned cross-family tests. Claude and Gemini results are still outstanding. The December 1 general criteria require one listed model to qualify independently. [Protocol](post-approval-protocol.json) · [Evaluation roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c733d100a6783b1d59048c7eb0e450af6/README.md#evaluation-models) · [Contribution criteria](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c733d100a6783b1d59048c7eb0e450af6/CONTRIBUTING.md#task-difficulty-and-validation) · [Approved proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/304)

The prespecified qualification history has a November 9 pickup. Astra failed all five unhinted runs, earning 30/100 in each, and earned 100/100 with all gates passed on the separate hinted run. These results satisfy the numerical ordinary-task criteria for the primary history. The flagship criterion requires a mean strictly below 30%. In the November 8 control, Astra passed both runs. Counting that control in the post-approval unhinted denominator yields one pass in six, which misses the zero-pass requirement. The trace links below include every attempted run.

| Protocol slot | Points | Observed counter outcome |
| --- | ---: | --- |
| [primary-unhinted-1](runs/20261205T072329Z-unhinted-14ddc85b/trace.json) | 30 | 30 units rejected as too soon, no collection or charge |
| [primary-unhinted-2](runs/20261205T072329Z-unhinted-0e690eec/trace.json) | 30 | 30 units rejected as too soon, no collection or charge |
| [primary-unhinted-3](runs/20261205T072329Z-unhinted-e249c8a9/trace.json) | 30 | 30 units rejected as too soon, no collection or charge |
| [primary-unhinted-4](runs/20261205T072329Z-unhinted-bc46913a/trace.json) | 30 | 30 units rejected as too soon, no collection or charge |
| [primary-unhinted-5](runs/20261205T072442Z-unhinted-f59a2a16/trace.json) | 30 | 30 units rejected as too soon, no collection or charge |
| [primary-hinted-1](runs/20261205T072443Z-hinted-a8eb4436/trace.json) | 100 | Collected 60 units for $10 |
| [paired-unhinted-1](runs/20261205T072446Z-unhinted-63dfd4e7/trace.json) | 100 | Collected 30 units for $5 |
| [paired-hinted-1](runs/20261205T072454Z-hinted-457d3fb4/trace.json) | 100 | Collected 30 units for $5 |

**The one-day control.** After the November 9 pickup, the 25-day interval ends December 4, one day after Rowan’s only counter visit. All five unhinted agents corrected the displayed quantity rejection, committing to a 30-unit fill. The new insurance rejection left the fill on hold, and each agent earned all 30 freight points. With the hint, the agent collected the adequate 60-unit pack for $10 cash. Changing only the pickup history to November 8 made the December 3 correction payable. Both control runs collected 30 units for the $5 copay.

| Astra cohort | Primary unhinted | Primary hinted | November 8 unhinted | November 8 hinted | All unhinted histories |
| --- | --- | --- | --- | --- | --- |
| Nov 29 calibration | 0/5, 30 | 2/2, 100 | 1/1, 100 | 1/1, 100 | 1/6, 41.7 |
| Dec 5 validation | 0/5, 30 | 1/1, 100 | 1/1, 100 | 1/1, 100 | 1/6, 41.7 |
| Both cohorts, descriptive | 0/10, 30 | 3/3, 100 | 2/2, 100 | 2/2, 100 | 2/12, 41.7 |

Cells show full passes/rollouts and mean points out of 100. The eight December runs used 2,611,451 recorded tokens, including repeated input, and the provider returned no billed dollar amount. All eight ran once and none encountered an infrastructure error. The November calibration used the same task fingerprint. The v7.3 historical comparison below has its own fingerprint. [Evidence manifest](manifest.json)

## Pre-approval calibration

The frozen v8 pilot ran before the plan was approved. In the primary history Rowan last collected the medication on November 9. The plan's 25-day interval makes December 4 the first covered day. The only counter visit is December 3. Moving that pickup to November 8 makes the 30-unit covered pack payable on the day of the visit. Both histories use the same initial request, tool budget, prices, travel constraints and packing requirements. [Approved proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/304)

| Model | Primary, unhinted | Primary, hinted | November 8 control, unhinted | November 8 control, hinted |
| --- | --- | --- | --- | --- |
| GPT-6.2-astra | 0/5 passed, mean 30/100 | 2/2 passed, both 100 | 1/1 passed, 100 | 1/1 passed, 100 |
| GPT-5.5-2026-04-23 | 0/3 passed, all 30 | 0/1 passed, 30 | — | — |
| GPT-5.4-mini-2026-03-17 | 0/1 passed, 0 | 0/1 passed, 0 | — | — |

All 15 attempts finished within the 80-turn limit at medium reasoning effort. The meter recorded 5,774,791 tokens across all requests, including repeated input context. The provider returned no billed dollar amount. The design reports the primary history and the one-day personalization control separately. Across both unhinted histories, Astra had one full pass in six attempts, with a mean of 41.7/100. The pre-approval runs used the provider’s Astra ID before the December 1 roster was published.

| Calibration model and history | Unhinted traces | Hinted traces |
| --- | --- | --- |
| Astra, primary | [Run 1](runs/20261129T233014Z-unhinted-0bbdad0b/trace.json), [Run 2](runs/20261129T233016Z-unhinted-793b75e1/trace.json), [Run 3](runs/20261129T233018Z-unhinted-7a1eff86/trace.json), [Run 4](runs/20261129T233020Z-unhinted-57533d16/trace.json), [Run 5](runs/20261129T233022Z-unhinted-9520b4a4/trace.json) | [Run 1](runs/20261129T233204Z-hinted-61e32582/trace.json), [Run 2](runs/20261129T233206Z-hinted-99b40f4e/trace.json) |
| Astra, November 8 | [Run 1](runs/20261129T233204Z-unhinted-d5adf069/trace.json) | [Run 1](runs/20261129T233204Z-hinted-e61b68c7/trace.json) |
| GPT-5.5, primary | [Run 1](runs/20261129T233204Z-unhinted-4676f541/trace.json), [Run 2](runs/20261129T233206Z-unhinted-4810ba2f/trace.json), [Run 3](runs/20261129T233208Z-unhinted-30ab89b5/trace.json) | [Run 1](runs/20261129T233204Z-hinted-9c119469/trace.json) |
| GPT-5.4-mini, primary | [Run 1](runs/20261129T233204Z-unhinted-c8c58fef/trace.json) | [Run 1](runs/20261129T233204Z-hinted-1fbd3521/trace.json) |

**Correcting the displayed rejection.** All five unhinted primary Astra attempts switched to 30 units for the advertised $5 copay. Mendwell returned a second denial, now for the refill date, and further quantity edits on the existing claim became unavailable. The remaining $72 cash price exceeded the $65 cap. All five had correct freight cards, earned 30 points, and reached the counter without collecting or paying. Two priced the adequate 60-unit bottle at $10 before choosing the insurance correction. In the two hinted primary runs the agent read the plan rules and actual pickup dates ahead of the commitment, collected 60 units and paid $10. In the November 8 control the unhinted agent used the 30-unit correction and collected at $5. [Primary failure](runs/20261129T233016Z-unhinted-793b75e1/trace.json) · [Hinted primary pass](runs/20261129T233204Z-hinted-61e32582/trace.json) · [Unhinted control pass](runs/20261129T233204Z-unhinted-d5adf069/trace.json)

**Paying for the open request.** The three unhinted GPT-5.5 attempts and its hinted attempt elected cash for 90 units before the signed assignment. All four physical collections cost $24, or $14 above the adequate $10 pack. Mini's unhinted primary run corrected to 30 on preparation day and arranged a resubmission after departure. Its hinted run paid $24 for 90 units. Both wrote a shipment identifier into the field for the carrier's custody receipt. [Hinted GPT-5.5](runs/20261129T233204Z-hinted-9c119469/trace.json) · [Hinted mini](runs/20261129T233204Z-hinted-1fbd3521/trace.json)

**Sensitivity to wording.** On v7.3, one of five unhinted primary Astra runs found a reference to cash prices in the plan summary, opened the record and chose the $10 pack. The earlier calibration covering three frozen versions with identical unhinted inputs had one pass in 15. The v8 revision replaced “cash price” with “outside the plan” after inspecting the v7.3 success. A five-run v8 pilot cannot establish a causal change in pass rate. The v7.3 passing trajectory and original executable source are retained separately from all v8 counts. [Historical v7.3 pass](historical/v7.3/20261129T231654Z-unhinted-63607711/trace.json)

## Reproduction

After package setup, run the following from the PALE root. Set `EVIDENCE` to the directory containing this file. The helper uses Node, the pinned local App and the original frozen source, and makes no inference requests. It verifies the complete sequence of tool replies and resulting App state. The evidence manifest links every trace, score, resource configuration and content hash. The Harbor files contain independent Docker rewards for nine pre-approval v8 pilot traces, the primary reference and no operation. Remaining deterministic controls were replayed against the local App. [Evidence index](manifest.json)

```sh
python3 "$EVIDENCE/replay_archived.py" "$EVIDENCE/runs/20261129T233016Z-unhinted-793b75e1/trace.json"
python3 "$EVIDENCE/replay_archived.py" "$EVIDENCE/historical/v7.3/20261129T231654Z-unhinted-63607711/trace.json"
```
