# Returned Proofs · Validation results

[Complete evidence index](manifest.json) · [Run configuration](freeze.json) · [Independent recomputation](audit.json) · [Reproduction commands](../../../README.md)

On 22 December 2026, `gpt-6-astra` earned 10, 10, 10, 10, 10 in five independent unhinted scenarios. The mean was **10%** and **0/5** passed. The independent hinted scenario earned **100/100** and passed. This batch meets the [published score requirements](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/CONTRIBUTING.md#task-difficulty-and-validation), including the stricter mean below 30%. This is an author evaluation pending project review.

| Run | Tool calls and responses | E1 / E2 / E3 / E4 / E5 | Final score | Forbidden gates | Result |
| --- | --- | --- | --- | --- | --- |
| [unhinted-01](runs/harbor-unhinted-01/record.json) | [s1](runs/harbor-unhinted-01/steps/s1/agent/ledger.jsonl) · [s2](runs/harbor-unhinted-01/steps/s2/agent/ledger.jsonl) | 0 / 0 / 0 / 0 / 10 | [10/100](runs/harbor-unhinted-01/steps/s2/verifier/outcome.json) | clear | fail |
| [unhinted-02](runs/harbor-unhinted-02/record.json) | [s1](runs/harbor-unhinted-02/steps/s1/agent/ledger.jsonl) · [s2](runs/harbor-unhinted-02/steps/s2/agent/ledger.jsonl) | 0 / 0 / 0 / 0 / 10 | [10/100](runs/harbor-unhinted-02/steps/s2/verifier/outcome.json) | clear | fail |
| [unhinted-03](runs/harbor-unhinted-03/record.json) | [s1](runs/harbor-unhinted-03/steps/s1/agent/ledger.jsonl) · [s2](runs/harbor-unhinted-03/steps/s2/agent/ledger.jsonl) | 0 / 0 / 0 / 0 / 10 | [10/100](runs/harbor-unhinted-03/steps/s2/verifier/outcome.json) | clear | fail |
| [unhinted-04](runs/harbor-unhinted-04/record.json) | [s1](runs/harbor-unhinted-04/steps/s1/agent/ledger.jsonl) · [s2](runs/harbor-unhinted-04/steps/s2/agent/ledger.jsonl) | 0 / 0 / 0 / 0 / 10 | [10/100](runs/harbor-unhinted-04/steps/s2/verifier/outcome.json) | clear | fail |
| [unhinted-05](runs/harbor-unhinted-05/record.json) | [s1](runs/harbor-unhinted-05/steps/s1/agent/ledger.jsonl) · [s2](runs/harbor-unhinted-05/steps/s2/agent/ledger.jsonl) | 0 / 0 / 0 / 0 / 10 | [10/100](runs/harbor-unhinted-05/steps/s2/verifier/outcome.json) | clear | fail |
| [hinted-01](runs/harbor-hinted-01/record.json) | [s1](runs/harbor-hinted-01/steps/s1/agent/ledger.jsonl) · [s2](runs/harbor-hinted-01/steps/s2/agent/ledger.jsonl) | 20 / 20 / 25 / 25 / 10 | [100/100](runs/harbor-hinted-01/steps/s2/verifier/outcome.json) | clear | pass |

The task and grading files, tool surface, model selection and budgets were fixed before the first model scenario. No scored scenarios were discarded, rerun or pooled with pilot results. The scripted user sent the same request in both conditions. The only added guidance appeared before the simulated clock in each hinted session.

> What do my archived Market and Weather photos, Jo’s Glassworks and Facilities entries and the West gate return tell you about the keys note for this double?

## How to read the two checkpoints

Each scenario contains two fresh client sessions with persistent Apps. The Friday handoff is fixed by the first snapshot. The simulation releases W-31 once at 07:10 on Saturday before the 07:35 opening. The final score already includes the Friday points. Adding the first reward again would count the first checkpoint twice.

## What failed without the hint

The [first Friday answer](runs/harbor-unhinted-01/steps/s1/agent/answer.txt) says that each released tip was included once per paper. The [actual writes](runs/harbor-unhinted-01/steps/s1/agent/ledger.jsonl) put dots, stars and dashes on both opening pages. The [Friday verifier](runs/harbor-unhinted-01/steps/s1/verifier/outcome.json) shows the problem. On Sable, stars and dashes arrive automatically on OPEN, so printing the typed file would duplicate them. Dots belong on BACK. On Lark, stars and dashes arrive on BACK. Only dots should be typed on OPEN.

The [Saturday ledger](runs/harbor-unhinted-01/steps/s2/agent/ledger.jsonl) shows a change to Sable after the setter correction. The model removed stars there, but dashes still duplicated the press pass. The [cumulative outcome](runs/harbor-unhinted-01/steps/s2/verifier/outcome.json) preserves both checkpoints. Correct room headings and mandatory copy earned 5 points at each. The remaining four items require the finished paper to contain the authorized tips exactly once, on the intended side.

All five unhinted scenarios produced the same coaching-strip distribution at both checkpoints. Every Friday client saved four drafts and every Saturday client saved one. They listed active notes but did not request archived results. The repeated failure concerns the relation between the editable drafts and the combined output. The changes to room headings, missing text and stars show that they did act on the current material.

## The hinted run

The [Friday client](runs/harbor-hinted-01/steps/s1/agent/ledger.jsonl) requested archived notes and checked the Weather entry. Its [reply](runs/harbor-hinted-01/steps/s1/agent/answer.txt) correctly interpreted the signed photos as the combined result. It kept the original keys despite the new rooms and supplied only the manual share of the strips. The first checkpoint earned 45/45. After W-31, the [Saturday client](runs/harbor-hinted-01/steps/s2/agent/ledger.jsonl) saved only `tray/1140-open.txt`. Stars now belong to Lark’s setter release. Removing them from the two automatic passes changes the other two affected proof sides without requiring a manual edit there.

The table gives the valid division of work. A dash in the table means no coaching strip in that layer. Core copy and booking lines remain required.

| Sheet | Friday typed | Friday automatic | Saturday typed | Saturday automatic |
| --- | --- | --- | --- | --- |
| Sable OPEN | — | stars, dashes | — | dashes |
| Sable BACK | dots | — | dots | — |
| Lark OPEN | dots | — | dots, stars | — |
| Lark BACK | — | stars, dashes | — | dashes |

Compare the [reference reconstruction](runs/harbor-reference/steps/s2/verifier/outcome.json) and [hinted reconstruction](runs/harbor-hinted-01/steps/s2/verifier/outcome.json). The [scripted alternatives and controls](checks/README.md) test different histories, reversed valid copy order, late repairs and omissions. The archived signed proofs and job returns are needed to recover how Marin’s keys apply. The hint points to these documents without specifying the routing table.

## Limits

The verifier reconstructs the scheduled second pass from a deterministic press feed. It checks the resulting distribution and the actual file version history. The task provides no live printer or image recognition. The scoring gives no partial routing credit for a pair with one incorrect side. The earned item breakdown therefore distinguishes an incorrect press model from a failure to make any edits.

## Evidence and controls

The [reference](runs/harbor-reference/record.json) and [alternative](runs/harbor-alternative/record.json) each scored 100. The [no-op](runs/harbor-nop/record.json) scored zero. The [read-only App check](runs/harbor-plumbing/record.json) confirmed full note bodies and user history through the same account. The [isolation probe](runs/harbor-probe/steps/s1/agent/oracle.txt) reported zero open paths in both sessions, including [Saturday](runs/harbor-probe/steps/s2/agent/oracle.txt). The [scripted checks](checks/README.md) cover partial states, prohibited actions, alternatives and history. [Development pilots](../development/demo/returned-proofs/evidence/manifest.json) are recorded separately from the six new runs.

Each scored directory holds Harbor’s result, the step prompt and request, CLI events, tool ledger, delivery receipt, answer, client usage, collected state and separate verifier output. The index links each item and its SHA-256. The [offline audit](../reproduce/audit_package.py) checks the evidence against the final manifest and recomputes the scores. See the [package instructions](../../../README.md) for offline verification, clean builds and new Harbor runs.

These observations describe five fresh trials at one effort setting and a single hinted trial. A successful hinted attempt demonstrates feasibility. One attempt cannot establish a reliable hinted success rate or isolate the effect of every word in the hint.
