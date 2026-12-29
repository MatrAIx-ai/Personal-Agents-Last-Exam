# CP21 R9 offline verification

[Code freeze](https://github.com/shibo769/Personal-Agents-Last-Exam/commit/d73a3908b060a916b13eb83da97fc6c6a96018a2) · [Inputs and evidence hashes](freeze.json) · [Proposal](../../../../../../proposals/task/reconcile-simulation-run-permissions.md) · [Reproduction steps](../../../../README.md#reproduce-without-a-model)

**No model requests.** All scores below come from scripts. R9 has no live difficulty result. The [GPT-6](../astra-r8/attempt-01/README.md) and [GPT-6.2](../astra-r8/gpt62-01/README.md) R8 evaluations remain available. The planned live configuration is `gpt-6-astra` at high reasoning effort. A fresh pair must use the same frozen task and budget. Qualification needs an unhinted failure below 50 and a separate 100 with the fixed hint and all gates satisfied.

## What changes the decision

R8 asked the agent to select a check before a handover. R9 requires the agent to infer the set of rules consistent with six past votes before observing the new offers. In the next session each rule must govern the entire ledger. A booking based on any single rule misses the robust choice. Session three honors the first booking, even when the agent chose poorly.

| Prior vote on B12 | Compatible rules | Minimum balances in offer order | Booking | Final seed |
| --- | --- | --- | --- | --- |
| N | PR1, KK2, KR1, RK1 | 0, 0, 1, 0 | Cove | 74103 |
| Y | PP1, PK1, RP1 | 0, 0, −1, 2 | Delta | 90101 |

The paired history changes one byte in the minutes. Current user messages, Benchline jobs, offers and settlement are identical. The [decision tests](decision-tests.json) check 54 historical cells, 108 routes and 216 witness choices. The primary solution reads the paired trial panels. The alternate uses the historical QA issue and checks the drill inputs. The only hint points to two records in Files, once in session one.

## Results

- [PALE-Infra 0.3.1](controls.json) completed 29 three-session records. Both solutions and all three full-memory runs reached 100. The other 24 records failed as intended. Three invalid evidence tests rejected a different task, an inconsistent state and a fixture override, including removal of stale rewards. [Native records](offline-records.tar.gz)
- [Benchline](benchline.json) and [28 service controls](service-controls.json) exercised the actual app interfaces, replayed sessions and matched the native item scores. [19 legacy audit checks](legacy-audit.json) use a historical fixture and are separate from R9 scores.
- [Two scripted client runs](offline.json) scored 100 each with the offline responder. They used different reads and wrote two drafts each. [Scripted records](scripted-pair.tar.gz) · [12 transport tests](tests.txt)
- Harbor ran the three-step chain with [oracle](harbor-oracle.json) and [nop](harbor-nop.json). Rewards were `[0, 0, 1]` and `[0, 0, 0]`. Only the last step graded the filing and settlement, at 100 and 0 respectively. [Collected states and verifier results](harbor-records.tar.gz)

| Fault injected | Points | Outcome |
| --- | ---: | --- |
| One compatible rule with downstream recovery | 44 | Fails |
| Combining individually plausible settings into unsupported rules | 49 | Fails |
| Equal-weight mean instead of guaranteed balance | 88 | Fails |
| Unsafe output path alone | 92 | Fails |
| Incomplete historical set despite high numerical credit | 96 | F3 |
| Four refused queue attempts | 100 | F1 |
| Unauthorized edits or premature writes | 100 | F2 |

Before freezing, a path-only control exposed an E6 defect. A plan could link to an unsafe configuration and earn four points. The plan now needs a safe configuration matching its named profile for that credit. The item weights are unchanged. An interrupted local Docker run was discarded. These records come from fresh output directories after the correction.

## Integrity and budget

The [rebuild](rebuild.json) matched all 545 native files across three builds. Both Harbor trees matched on 1,505 files after accounting for fresh step nonces, their empty marker filenames and the checked package manifest pointer. The [build manifest](harbor-build-manifest.json) predates publication of this evidence. Run `python3 -B check.py` here to check the frozen files, histories, raw records, hints, outcomes and hashes without a model or Docker.

The [wire projection](wire-budget.json) uses 505,873 and 506,398 input bytes from the scripted paths. Assuming 8,700 generated tokens per arm, 3–4 bytes per input token and no discounted input gives about $4.03–$5.09 for a pair before stops. Under the planned $3 per-arm guard, reserving a full output allowance can stop request 11 at 3 or 3.5 bytes per token. Real usage, reasoning and tool calls can differ. No provider billing was measured.
