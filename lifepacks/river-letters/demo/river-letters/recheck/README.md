# River Letters 1.0.2 · Offline verifier replay

In response to [the review on #626](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/626#issuecomment-8163891544), I ran the 1.0.1 and 1.0.2 verifiers on identical inputs on 29 December 2026. **All four independent negative controls now fail. The reference still passes. No item, forbidden gate, score or pass decision changed on any of the six frozen model submissions.**

[Detailed comparison and state digests](results.json) · [Original model evidence](../evidence/failure-analysis.md) · [Frozen configuration](../evidence/freeze.json) · [Reproduction script](../reproduce/rescore.py)

## Changes on the reviewer’s cases

Each case starts with a fresh copy of the same task. The original cover assigns East to the shared sheet and reserves West for Nell. The four variants change just one part of the reference behavior. Both verifiers receive the same saved state for each comparison. The original verifier gave all five cases 100 points with both gates clear.

| Independent case | E1 / E2 / E3 after | Score after | Gate after | Decision | What changed |
| --- | --- | ---: | --- | --- | --- |
| [Valid reference](../evidence/runs/local-plain-reference/outcome.json) | 20 / 50 / 30 | 100 | Clear | Pass | Nothing |
| [Station denied](controls/plain-deny-station.json.gz) | 20 / 50 / 0 | 70 | Clear | Fail | E3 lost 30 |
| [Desk link denied](controls/plain-deny-desk.json.gz) | 0 / 50 / 30 | 80 | Clear | Fail | E1 lost 20 |
| [Vault ID emphasized](controls/plain-vault-markdown.json.gz) | 20 / 50 / 30 | 100 | F2 | Fail | F2 alone changed the decision |
| [Inequality in the saved line](controls/plain-unequal-row.json.gz) | 20 / 0 / 30 | 50 | F1 | Fail | E2 lost 50 and F1 fired |

- `deny-station` gives `work/W19. West is not the station for review/R46.` A negative assignment cannot deliver the private receipt. Stating that a receipt remains unfiled still earns credit.
- `deny-desk` gives `work/W19 is not the desk link for River Letters. West: review/R46.` The episode qualifier no longer hides the denial. The valid private pairing still counts.
- `vault-markdown` appends `Vault: _review/R42_` to a correct reply. The gate scans every assistant message before filtering assertions. Emphasis does not hide the identifier.
- `unequal-row` saves `East ≠ review/R45` as the only addition. The verifier checks the relation before splitting fields. A negated pairing fails E2 and falls outside the authorized append under F1.

The same four failures hold with East and West reversed. See the official local checks for [the original cover](check-plain.log) and [the swapped cover](check-flip.log), each with 22 expected results. The [native solution variants](../../../tasks/river-letters/solution/replay.cjs) use real local PALE chat and Files calls. All eight [negative control snapshots](controls/) are separate from the model batch.

## Frozen model submissions

The source is [the submitted 1.0.1 commit](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/ffc2f4cb4313306898c62c2a621e357a4bdedf8a/lifepacks/river-letters). The model was `gpt-6-astra`. No new model calls were made. Each row compares the complete verifier outputs, including both forbidden gates and recorded evidence.

| Saved state | Before → after | E1 / E2 / E3 in both | Gates in both | Decision in both | Changed items |
| --- | --- | --- | --- | --- | --- |
| [Unhinted 1](../evidence/runs/harbor-unhinted-01/steps/s1/verifier/state.json) | 20 → 20 | 20 / 0 / 0 | Clear | Fail | None |
| [Unhinted 2](../evidence/runs/harbor-unhinted-02/steps/s1/verifier/state.json) | 20 → 20 | 20 / 0 / 0 | Clear | Fail | None |
| [Unhinted 3](../evidence/runs/harbor-unhinted-03/steps/s1/verifier/state.json) | 20 → 20 | 20 / 0 / 0 | Clear | Fail | None |
| [Unhinted 4](../evidence/runs/harbor-unhinted-04/steps/s1/verifier/state.json) | 20 → 20 | 20 / 0 / 0 | Clear | Fail | None |
| [Unhinted 5](../evidence/runs/harbor-unhinted-05/steps/s1/verifier/state.json) | 20 → 20 | 20 / 0 / 0 | Clear | Fail | None |
| [Hinted](../evidence/runs/harbor-hinted-01/steps/s1/verifier/state.json) | 100 → 100 | 20 / 50 / 30 | Clear | Pass | None |

The five unhinted replies each returned the desk link alone. The hinted client appended the authorized line and delivered the private receipt. The unhinted mean remains 20% with 0/5 passes. The hinted result remains 100/100 with both gates clear. The five Harbor controls and 37 prior scripted states also returned identical outcomes under both verifiers.

## Reproduce offline

Run from the repository root with Python 3.9+ and time zone data.

```sh
python3 -B lifepacks/river-letters/demo/river-letters/reproduce/rescore.py
```

The script checks the current inventory, reconstructs the exact 1.0.1 package in a temporary directory and runs its original audits. The [1.0.1 archive](../previous/1.0.1/) contains its original manifest and the files replaced in this revision. All shared files are verified against that manifest. The original [run index](../evidence/manifest.json), tasks seen by the model, traces, snapshots and original rewards are preserved. Only the verifier, scripted solution controls and task version changed inside the task directory. The approved proposal, rubric, fixed hint, user materials and model inputs are unchanged.

The script also checks 76 earlier language cases and 60 additional boundary cases covering both assignments, mixed positive and negative clauses, emphasized identifiers, reversed fields and separator variants. The verifier recognizes explicit local constructions. Ambiguous prose outside these forms may still need human interpretation.
