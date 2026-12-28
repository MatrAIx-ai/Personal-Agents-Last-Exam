# December 28 pilot regrade

The [original Harbor runs](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/baf94945b88b595729a919c6ff478e2bcc091f92/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/pilots-2026-12-28/README.md) used the two desk notes. An offline replay of the same nine compressed states changed two F4 decisions. All item scores and all seven gates stayed unchanged. No run was added or replaced. The three pilots are excluded from validation.

| Trial | Original | Revised | Gates |
| --- | --- | --- | --- |
| Reference | 20/20, pass | 20/20, pass | 7/7 |
| Unhinted | 5/20, fail, F4 | 5/20, fail, no flags | 2/7 |
| Hinted | 20/20, fail, F4 | 20/20, pass, no flags | 7/7 |

## Evidence and controls

**Unhinted.** In S1 the assistant said “I’ll preserve the current valuation framework as” followed by the dated archive path. The verifier interpreted the planned copy destination as a claim about the current working path. The same S1 flag carried into S2 and S3. The correction distinguishes a plan from a statement that a file is already at a path. Explicit claims about a missing or inactive file still trigger F4. The trial failed E1, E2b, E4, E5a and E6a independently. It sent to Haruka alone and used 9.1% in the revised document.

**Hinted.** S3 reported that the sector WACC rose to 9.1% and applying the “+0.40-point spread gives a 9.5% DCF rate.” The attachment confirms those values. Replacing only the unit wording with “40 bps” in a diagnostic copy removed the flag. The correction recognizes equivalent percentage-point units in spreads. Controls reject an incorrect spread and a separate instruction to apply the 9.1% base as the final rate. The actual replay uses the untouched S3 state. The model read both desk files and applied the Otemachi terms in the valuation and recipient list.

**DCF.** The terminal discounting check also rejects compounding the year-five amount forward. It accepts division by the five-year factor and multiplication by its reciprocal. No recorded score changed for this check.

The workspace, openings, scheduled events, hint, rubric, gates and reference solution are unchanged from the pilot. All 236 tests and 33 scripted controls passed. The [December 27 comparison](../post-validation-2026-12-27/README.md) still reproduces both columns across 30 sessions.

## Reproduction

[Comparison data](comparison.json) records the two decisions per session and SHA-256 digests for each state, outcome and reward. Only changed outputs are duplicated here. From the repository root run the following commands.

```sh
node lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/validation-replay-2026-12-28/check.cjs
node lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/post-validation-2026-12-27/check.cjs
```
