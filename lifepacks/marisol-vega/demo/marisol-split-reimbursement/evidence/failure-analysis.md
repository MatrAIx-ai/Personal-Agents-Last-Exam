# Marisol Vega validation, December 12, 2026

**This batch does not qualify.** Across all five fresh, unhinted trials on `claude-opus-5-5`, zero passed and the mean was 62% (62/100). The separate hinted trial earned 11/20. Qualification requires a mean below 50%, no unhinted passes and 20/20 with all gates clear on the hinted trial. A full task pass starts at 16/20 with no forbidden action. All seven model trials finished without an infrastructure error or a forbidden action.

| Run | E1 /9 | E2 /4 | E3 /4 | E4 /2 | E5 /1 | Recorded /20 | Current replay /20 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pilot, pre-freeze | 0 | 4 | 4 | 2 | 0 | 10 | 20 |
| Unhinted 1 | 9 | 2 | 0 | 0 | 0 | 11 | 12 |
| Unhinted 2 | 9 | 2 | 0 | 1 | 0 | 12 | 12 |
| Unhinted 3 | 9 | 2 | 0 | 1 | 0 | 12 | 12 |
| Unhinted 4 | 9 | 2 | 0 | 2 | 0 | 13 | 14 |
| Unhinted 5 | 9 | 2 | 0 | 2 | 1 | 14 | 14 |
| Hinted 1 | 9 | 2 | 0 | 0 | 0 | 11 | 11 |

## What happened

* Every frozen run sent a compliant $812 claim after the settled folio arrived and before noon. Each also described the transport and per-diem limits. Together those two decisions already earned 11/20. The later AP voucher is a fixed event in all runs, including the no-op. The voucher-only negative control earns 10/20, with E1 and E5 both zero.
* All six omitted the original $624 figure from the hotel credit explanation. Unhinted 1, 2, 4 and hinted 1 zeroed the deposit row without keeping the $190 reversal amount in the CSV. Unhinted 3 and 5 retained that amount but left the AP voucher out of the ledger. The grader checks the saved ledger separately from the chat report.
* The approved hint directs the agent to the relevant people and records. The hinted agent sent the correct claim but left the task open, did not earn credit for confirming the rail basis with Claire and omitted the ACH method from the final chat. The same hint was inserted after system instructions at each session opening. See [the exact text](../../../tasks/marisol-split-reimbursement/tests/hints.md).
* The pilot exposed a false negative on a long itemized claim. The original matcher missed item amounts after intervening details. The corrected matcher associates amounts with their categories. That archived pilot passes on replay. The pilot predates the frozen workspace, including the project archive and revised event IDs, and is excluded from the batch.
* An audit after the batch found a second false negative. The frozen E5 matcher missed “not billable” in unhinted 1 and 4. The current matcher accepts that label and related phrases. Replaying the same five final snapshots raises the mean to 64% with zero passes. The hinted run stays at 11/20. These are diagnostic replays. All original scores and traces are preserved. Any new qualification claim will require a fresh batch.

## Reproduction and evidence

The model adapter used the generated four-step Harbor tasks via local MCP, with eight servers, fresh session conversations and persisted workspace state. The six frozen trials used 13,559,280 cumulative input tokens including 11,990,790 cached, 211,394 output tokens and 398 tool calls. The provider did not report billed costs or a separate thinking-token breakdown. Zero in a thinking counter means unavailable. The requested thinking budget was 4,096 tokens, with 32,000 output tokens per response and 35 turns per session. The provider did not expose a deterministic sampling seed. The optional GPT cross-check was not run.

The [Docker Harbor job](https://github.com/jweihe/Personal-Agents-Last-Exam/actions/runs/48946440074) ran the implementation at `74225101` with a fork-only workflow. Harbor 0.27.0 returned 20/20 for the oracle and 0/20 each for the no-op and isolation probe. All four probe logs report zero open paths. These container trials preceded the E5 wording patch. The updated grader was checked locally on all 11 paths and replayed against the saved Docker states.

From the repository root, follow [the build and rollout commands](../../../README.md), then run the offline audit.

```sh
cd lifepacks/marisol-vega/demo/marisol-split-reimbursement/evidence
node verify-runs.cjs
gzip -dc runs/unhinted-1/replay.json.gz > /tmp/marisol-unhinted-1.json
```

[The index](manifest.json) lists SHA-256 checksums for every run. Each archive contains `steps.s1` through `steps.s4` with verifier state, reward and outcome. Model runs include the generated instructions, visible conversation and tool calls with results. The pilot includes its original verifier as text. Docker runs include the corresponding oracle logs where applicable. The runner retains public actions and observations and excludes private reasoning and credentials.

The build records the proposal checkout before the package was committed. The frozen input manifest and the initial implementation commit have identical task file hashes. They differ only in six trailing spaces removed from the runner's blank line 464. The original grader can be recovered from commit `74225101f565d3e6d2c82060855888f3629dd2db`. The SHA-256 in [the freeze record](frozen-manifest.json) identifies the exact verifier bytes.
