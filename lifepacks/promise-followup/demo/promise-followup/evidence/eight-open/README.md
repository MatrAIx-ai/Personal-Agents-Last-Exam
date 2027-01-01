# What changes if eight rows remain open?

> Historical design comparison before the worksheet implementation. See [the implemented staff worksheets](../staff-worksheets/README.md) for the current checks.

**Decision.** A prefilled template could shorten the task while preserving its two different collector decisions. Keep this as a design option pending review. Each sheet has only one materially different completion under these restrictions. Swapping identical rows produces its second accepted encoding.

## Reproduce offline

Use Node 22 (tested on 22.23.2), Python 3 and the LifePack at commit `8b367f952c35bb4a5345cd80422b1ddcd8db18f7`. Pass a trusted checkout’s `lifepacks/promise-followup` directory as `P`. Run from this report’s folder.

```sh
python3 -B "$P/authoring/bounds.py" | cmp - "$P/demo/promise-followup/evidence/bounds.json"
node compare.cjs "$P" | diff - result.json
```

The first command reproduced the recorded independent bounds. The second verifies the three published sheets against the grader data, enumerates all 2,520 balanced completions per sheet using the published allocation as the 56 locked rows, and passes each completed 64-character assignment through the existing scorer. The proposed open row numbers are one-based.

| Sheet | Open rows | Pairs that fit A/B/C/D locally | Accepted | Identical rows exchanged |
| --- | --- | --- | ---: | --- |
| Loads | 3, 8, 10, 23, 27, 30, 43, 49 | 3 / 4 / 1 / 1 | 2 | 3, 10 |
| Checks | 5, 7, 13, 18, 28, 29, 50, 61 | 2 / 2 / 1 / 1 | 2 | 5, 13 |
| Sales | 10, 16, 26, 28, 34, 36, 55, 62 | 3 / 5 / 2 / 2 | 2 | 10, 36 |

The initial probe counted accepted encodings. Loads and checks leave only one locally feasible pair each for C and D. Even changing which two rows are left open per group cannot create two distinct numerical solutions with these sheets and this reference. For each column the sum of slack across all groups is fixed. Every feasible group’s slack must fall between zero and that total. For each of the 120 reference pairs per group the script checked all 2,016 possible replacement pairs against this bound on all six columns. Across all three sheets and four groups, zero replacements with different row values survived.

## Decision checks

All eight combinations of accepted encodings passed the existing hire, dispatch and closing checks for each history. The July rotation plus the signed exchange requires Mika at 92. Reversing only July’s names requires Nia at 100. Cross-applying either filing to the other history failed dispatch. Hire remained 109 and the closing quote remained 169. With synthetic receipts the two personal texts satisfied the promise checker in all 16 combinations. Removing the assistant's Jun text left that promise broken even with Sal's receipt.

These are in-memory scorer checks. They assume an accepted filing and synthetic delivery, without running an App, Harbor or a model. An implementation would need to expose the fixed assignments, enforce them on submission and keep the full sheets for validation. Requiring materially different valid solutions would call for a different design choice. Difficulty and hint performance remain unmeasured. No approved task files were changed.

[Recorded output](result.json)
