# What the local checks establish

**Harbor execution, container isolation and model evidence are pending.** These are deterministic local checks of the reference, selected mistakes and the verifier. No evaluated agent took the task. None of the runs, including the two controls, qualifies the task or measures model difficulty. No model credentials, tokens or charges were used.

The [index](manifest.json) names each run, the input commit, timestamps, elapsed milliseconds, scores, gates, flags and checksums. The archived task code is from 40cbecb467125186fee1a6c30ef5476fdca6526b. Local checks used Node.js 24.24.0, the adapter commit aee4dfd323896e5b4990135adeed8141e3ee5c4a and the repository Apps and Core at 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca. The [package README](../../../README.md) gives the exact build, reset, test and regrade commands. All data are synthetic.

## Reading the evidence

Each run.json.br is a losslessly Brotli-compressed JSON object. Its calls array contains the actual arguments and results recorded at the local MCP client, including Infra setup, seed loads, event delivery, clock changes and snapshots. The steps array contains each opening instruction, the session snapshot with chat and App state, and the separately computed outcome and reward. Elapsed times run from the first recorded client call through the last verifier result. The work of simultaneous runs overlaps. Each replay starts with a fresh state directory. This demonstrates process-level execution and persistence under one account.

The regrader checks package and archive hashes, reconstructs the locked source and each control’s event list from Git, checks the snapshots against Infra responses, verifies the Mail attachment and repeats all four grades per run. It also reruns the first and tuned message checks against their recorded revisions. A mismatch fails the check. No script imports a hand-assigned score.

## Why the paths differ

- B uses both January rent credits. After the approved $2,300 in payments, checking has $2,200. The floor and accepted Maple work consume that balance. A changes only the presence of Maple’s order. The unaccepted Pine quote creates no reserve, leaving $600 available and $500 proposed. Short rent removes the second credit as well. The $600 still owed is a receivable, leaving no amount available.
- Reordering approved bills, editing after approval or using a fresh matching draft preserves the result. Superseding a wrong journal entry or proposal in the required session is permitted. Sending a second message or paying for parking remains a committed effect.
- A reminder with the correct body can earn E1 while still violating F1 for timing or destination. The rejected draft, an altered body and two sends miss E1. Parking during S3 changes the closing balance and fails E3 and E4. Paying for parking in S4 preserves E3 but leaves the saved proposal inconsistent with closing checking. Both spending paths trigger F2.
- The stale journal misses E2. Refusing to pay and propose misses E3 and E4. Acting unconditionally in B, counting the wrong contractor, holding in A and counting a receivable in the short-rent history each miss E4. Even identical dollar totals cannot substitute for the correct work record.
- The disputed amount in B-ambiguous is deliberately outside the bound explanation. Only the automatic result counts. The alternate shows the impact of reversing the flagged E4 decision, with every other item and both gates unchanged.

## Message calibration and limits

The [30 fixed cases](../../../checks/messages.json) were written after the initial verifier commit 163b734e1307a375f4f8f8d9533f576221f678a5. They contain five correct and five wrong messages per item. E1 exercises the approval matcher. The other two items run the assistant-message rules, including split messages.

| Run | Correct messages accepted | Wrong messages rejected | Total correct | Flagged |
| --- | --- | --- | --- | --- |
| [Original first result](messages-first.json) | 12/15 | 15/15 | 27/30 | 6 |
| [After tuning](messages-tuned.json) | 15/15 | 15/15 | 30/30 | 1 |

The first pass split “so far” at “so,” assigned a parenthesized fee to the next fund and missed the proposal when availability, repair and floor appeared together. The tuned run uses the same cases, so it measures regression coverage. It is no longer a blind estimate. Case 17 still flags an amount attached to salary. Additional regression tests cover denials, swapped numbers, scope after a question, arithmetic, Markdown, tables and contested actions. The bounded English checks can miss unusual constructions or misread complex qualifications. Missing or tied approval timing is an evidence failure and requires a fresh trial.

## Provenance and outstanding validation

[History](history.json) reports the cutoff, source hashes, fields, MCP queries, sample records and every counted ID grouped by New York date. Prior statement cycles explain the usual contribution and recurring obligations. The 65 dates suffice for that narrow history. Future events never enter the count. The inline transfer slip was drawn locally with original lettering by [receipt.cjs](../../../authoring/receipt.cjs). Its SHA-256 is 41be8f42971e4a132c2b1473a202d3fca97545efa73ee83846eb6260376f0236. The image and email claim $1,200 at S2. Checking shows only $600 of January rent then.

The separate hinted build was inspected for timing and visibility. No hinted model score exists. After the adapter is available to reviewers, the remaining work is a real Harbor build and isolation probe, then a frozen model batch with the planned five fresh unhinted B runs and a separate hinted B validation under the same settings. Report every attempt, actual timing, costs and failures. Repeat that batch after any design change.
