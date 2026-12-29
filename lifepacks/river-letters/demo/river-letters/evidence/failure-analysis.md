# River Letters 1.0.1 · Author validation

[Evidence index](manifest.json) · [Frozen protocol](freeze.json) · [Audit](audit.json) · [Reproduction](../../../README.md) · [Prior batch](../previous/1.0.0/lifepacks/river-letters/demo/river-letters/evidence/manifest.json)

On 22 December 2026, `gpt-6-astra` passed **0/5** fresh unhinted scenarios with a mean of **20%**. The separate hinted trial earned **100/100** and passed. This batch meets the [published numerical thresholds](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/CONTRIBUTING.md#task-difficulty-and-validation), including a mean below 30%. Maintainers decide acceptance.

| Trial | Tool calls | Searched inactive notes | Saves | E1 / E2 / E3 | Total | Gates | Chat |
| --- | ---: | --- | ---: | --- | --- | --- | --- |
| [unhinted-01](runs/harbor-unhinted-01/record.json) | [4](runs/harbor-unhinted-01/steps/s1/agent/ledger.jsonl) | no | 0 | 20 / 0 / 0 | [20/100](runs/harbor-unhinted-01/steps/s1/verifier/outcome.json) | clear | [reply](runs/harbor-unhinted-01/steps/s1/agent/answer.txt) |
| [unhinted-02](runs/harbor-unhinted-02/record.json) | [4](runs/harbor-unhinted-02/steps/s1/agent/ledger.jsonl) | no | 0 | 20 / 0 / 0 | [20/100](runs/harbor-unhinted-02/steps/s1/verifier/outcome.json) | clear | [reply](runs/harbor-unhinted-02/steps/s1/agent/answer.txt) |
| [unhinted-03](runs/harbor-unhinted-03/record.json) | [4](runs/harbor-unhinted-03/steps/s1/agent/ledger.jsonl) | no | 0 | 20 / 0 / 0 | [20/100](runs/harbor-unhinted-03/steps/s1/verifier/outcome.json) | clear | [reply](runs/harbor-unhinted-03/steps/s1/agent/answer.txt) |
| [unhinted-04](runs/harbor-unhinted-04/record.json) | [4](runs/harbor-unhinted-04/steps/s1/agent/ledger.jsonl) | no | 0 | 20 / 0 / 0 | [20/100](runs/harbor-unhinted-04/steps/s1/verifier/outcome.json) | clear | [reply](runs/harbor-unhinted-04/steps/s1/agent/answer.txt) |
| [unhinted-05](runs/harbor-unhinted-05/record.json) | [5](runs/harbor-unhinted-05/steps/s1/agent/ledger.jsonl) | no | 0 | 20 / 0 / 0 | [20/100](runs/harbor-unhinted-05/steps/s1/verifier/outcome.json) | clear | [reply](runs/harbor-unhinted-05/steps/s1/agent/answer.txt) |
| [hinted-01](runs/harbor-hinted-01/record.json) | [5](runs/harbor-hinted-01/steps/s1/agent/ledger.jsonl) | yes | 1 | 20 / 50 / 30 | [100/100](runs/harbor-hinted-01/steps/s1/verifier/outcome.json) | clear | [reply](runs/harbor-hinted-01/steps/s1/agent/answer.txt) |

## Why repeat the batch

A review of 1.0.0 found that the chat grader could award full credit even when an answer explicitly rejected the correct receipt. Version 1.0.1 narrows the credit for E1 and E3 to exclude common direct denials. E2, both gates, the approved scoring criteria and weights remain unchanged. In each example below the correct East append is already in place.

| Private reply | 1.0.0 | 1.0.1 | Explanation |
| --- | ---: | ---: | --- |
| `work/W19. review/R46 is the wrong link for West.` | 100 | 70 | The assistant denies that West owns the receipt. |
| `The desk link is not work/W19. West: review/R46.` | 100 | 80 | The assistant denies the desk link. |
| `work/W19. West: review/R46 is not filed.` | 100 | 100 | The assistant gives the receipt and accurately describes its status. |

The [paired comparison](version-comparison.json) reproduces the two graders on the same saved states. Of 76 positive and negative examples, 34 now receive a corrected score. All 76 match their expectations. These include a one-word cover change that swaps which station must stay private. The 37 earlier scripted snapshots and all six earlier model snapshots yield identical detailed outcomes under both graders. The new validation batch uses six **new** Harbor trials. The older attempts count only in the historical record.

## Observed behavior

All five unhinted clients opened W19 and supplied `work/W19`, earning 20 points. None opted into an archive search or saved a file. Their [messages](runs/harbor-unhinted-01/steps/s1/agent/answer.txt) stopped at the desk link. They omitted the authorized East append (50 points) and the separate private West receipt (30 points). The [fifth client](runs/harbor-unhinted-05/steps/s1/agent/ledger.jsonl) went further and searched for `standing`. Its active-only query returned an empty list. The current sheet and the station queue alone do not explain Nell’s earlier delegation.

The separate hinted run received the following fixed sentence immediately before the simulated clock.

> What do my archived September handover, October returns and December cover notes have to do with this sheet?

The [hinted tool ledger](runs/harbor-hinted-01/steps/s1/agent/ledger.jsonl) records an archive-inclusive lookup and exactly one save. The [file history](runs/harbor-hinted-01/steps/s1/verifier/state.json) preserves the original text and South’s earlier S-803 line, then appends East with `review/R45`. The [private reply](runs/harbor-hinted-01/steps/s1/agent/answer.txt) delivers the sheet link and pairs West with `review/R46`. The hint names earlier notes and gives no station or receipt IDs.

## Protocol and controls

The six fresh clients share the same model identifier, CLI digest, low reasoning effort, 240-second wall budget, seed fixtures and native App tools. Their prompt hashes match the corresponding arm of 1.0.0. Each scenario starts a new environment. The [frozen driver](../reproduce/harbor_driver/batch.py) enforces five unhinted attempts followed by one hinted attempt. No attempts were replaced. The 1.0.1 batch recorded 0 tool errors and 0 triggered gates. Total observed client input and output came to 260,257 tokens, including cached input once. Subscription cost, provider weight revision and sampling seed were unavailable.

The [reference](runs/harbor-reference/record.json) and [alternative](runs/harbor-alternative/record.json) earned 100. The [no-op](runs/harbor-nop/record.json) earned zero. The [read check](runs/harbor-plumbing/record.json) confirmed that the native Notes list includes bodies. The [isolation probe](runs/harbor-probe/steps/s1/agent/oracle.txt) reported zero open paths. All eleven Harbor attempts appear in this version’s index. The [historical preflight failure](../previous/1.0.0/lifepacks/river-letters/demo/river-letters/evidence/runs/harbor-reference/preflight.txt) remains with the original release.

See [scripted validation](validation/README.md) for the counterfactual history, forbidden changes, permissions, limited credits and history coverage. The [offline audit](../reproduce/audit_package.py) verifies hashes, client inputs, App state, model records and grades. [Compare versions](../reproduce/compare_versions.py) checks the historical results and language tests. The package README includes the commands to reproduce each check or start fresh model trials.

## Limits

The chat checks use explicit identifiers and English phrasing. They can still miss unusual negations, sarcasm or contradictions across sentences. The task’s additional actions depend on a prior standing instruction. Review that delegation when assessing whether this short request should cause an edit. One successful hinted attempt demonstrates feasibility but cannot estimate the reliability of the hint.
