# What changes the answer?

The archived sketch changes the methods lunch from a new group of readers to new cards for the same people. The reference earns 10/10 in each history. Keeping the original answer under the changed history earns 0/10. Keeping the changed answer under the original history earns 0/10.

| Diagnostic | Points | F1 | Full pass |
|---|---:|---|---|
| Original records and answer | 10/10 | Clear | Yes |
| Changed records and answer | 10/10 | Clear | Yes |
| Original answer on changed records | 0/10 | Clear | No |
| Changed answer on original records | 0/10 | Clear | No |
| Unauthorised write followed by restoration | 10/10 | Triggered | No |

The first row uses the final Harbor oracle snapshot. The second uses the reference replay on a separately built copy with the [seed changes](history-changes.json). The two crossed rows are offline verifier checks. Replace only the named source records in the final snapshot and retain the old answer, chat and audit. The last row uses a separate diagnostic copy that permits an extra write and its reversal. The final contents recover all points. The audit preserves the violation and blocks a pass.

## Reproduction

Each entry in the seed changes maps a task-relative file to JSON Pointer replacements. Apply those values to a separate copy, refresh its package manifest with the repository tool and rebuild it. Run the reference with `local-run.cjs --agent oracle --keep`. The retained `collect/state.json` holds the alternative snapshot. Use `tests/test_outcomes.py STATE OUTPUT_DIRECTORY` for each cross-check, with an existing empty directory for its output. The record IDs appear under `history_diagnostic.changed_history` in [controls.json](controls.json).

The [scripted cases](../../../tasks/reading-room-error-bars/solution/variants.json) and no-op control produced all 12 expected results. The original badge test expected two points for lowercase badge IDs. Those IDs also failed the first export. The corrected control earns zero, and the separate uppercase alias case earns two. Each of the 2 probe sessions reported zero open paths. The fixed hint appears exactly once in each hinted instruction. Removing it recovers the unhinted instruction in every session.

## Evaluation status

These results cover scripted behavior. Model difficulty remains unmeasured. Before the independent gpt-6-astra trials, confirm the persona examples and enforce 48 calls per session before dispatch, including nested calls. Preserve both results and any infrastructure errors separately.
