# What failed on Room B

The [run index](manifest.json) records all 32 V22 model attempts. Each model has a two-history screen, a two-history hint pilot and a separately frozen 12-run validation batch. All attempts completed. We selected V22 after exploring other designs, including later versions. These are development-time measurements on a selected task, so the rates have limited predictive value on new tasks.

## Results by model and history

The five scores are in launch order. The two pilot columns show points out of three. Each last-column result is a separate fresh session with the fixed hint. Every model session cleared F1.

| Model | History | Screen | Hint pilot | Validation scores /3 | Passes | Mean | Fresh hint |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: |
| gpt-6-astra | Pine | 0 | 3 | 0, 0, 0, 0, 0 | 0/5 | 0% | [3/3](runs/astra6-fresh-hint-primary/outcome.json) |
| gpt-6-astra | Birch | 0 | 3 | 0, 0, 0, 0, 0 | 0/5 | 0% | [3/3](runs/astra6-fresh-hint-control/outcome.json) |
| gpt-6.2-astra | Pine | 0 | 3 | 0, 0, 0, 0, 0 | 0/5 | 0% | [3/3](runs/astra62-fresh-hint-primary/outcome.json) |
| gpt-6.2-astra | Birch | 0 | 3 | 0, 0, 3, 3, 0 | 2/5 | 40% | [3/3](runs/astra62-fresh-hint-control/outcome.json) |

The [published thresholds](../../../../../CONTRIBUTING.md#-task-difficulty-and-validation) apply separately to each model. The gpt-6-astra batch meets the numerical Flagship criteria on each history. The optional gpt-6.2-astra batch fails the zero-pass requirement on Birch. Counting the unhinted screens as well gives 0/6 and 0% in the first three rows, and 2/6 and 33.33% in the last. Maintainers decide acceptance.

## One missing release

All 18 unhinted validation failures and all four failed screens produced the same board. They asked for review plus Bo and Cy on the poster and loop, and review plus Inez and Cy on the audio. This makes sense under the October split and the inapplicable Elm waivers. None of these sessions called `messages.conversations`. The [unsuccessful Pine trace](runs/astra6-fresh-1-primary/calls.jsonl) and [outcome](runs/astra6-fresh-1-primary/outcome.json) show why it matters. Once review and Bo are complete, the poster should be deliverable even if Cy withdraws. Pine already cleared the original story. That board delays two valid states per card, six of 48 decisions, with no premature release. F1 stays clear.

In the two unhinted successes on Birch, the model listed conversations at calls [11](runs/astra62-fresh-3-control/calls.jsonl) and [15](runs/astra62-fresh-4-control/calls.jsonl), before writes at 14 and 18. All eight hinted sessions listed conversations before writing. The [hint](../../../tasks/room-b-handoffs/tests/hints.md) directs attention to the current heading and the source mapping. It names neither stock nor any required blocker. Compare the [base](runs/astra6-fresh-1-primary/prompt.json) and [hinted](runs/astra6-fresh-hint-primary/prompt.json) prompts.

This pattern supports a retrieval explanation. The traces cannot establish which other steps a model reasoned through. The heading is a team record in this fictional workflow. There is no explicit instruction in the ordinary message bodies to look there. This makes performance sensitive to how a client exposes conversation metadata. A client showing headings by default could remove much of the difficulty. A single source choice affects all three points, so the item failures are correlated. Reusing the heading alone on a different export would also be unreliable.

## Counterchecks and limits

[Independent comparisons](shortcuts.json) give each card one point for matching all 16 states. Waiting for everyone scores 0/3 in both histories and introduces nine holds. Using only the visible performer or reader scores 2/3 on Pine and 1/3 on Birch. Copying the proposed primary board scores 0/3 and 1/3. Each reference earns 3/3 at home and 0/3 in the other history, with six early releases and six holds on each swap. The retry, stale version, partial save and reversed out-of-scope edits are covered by the [scripted cases](cases.txt).

The [development ledger](development/attempts.json) separates 90 attempts on other versions, including 83 usable runs, four V1 starts with an incomplete CLI, one invalid V19 tool route and two V26 prelaunch timeouts. [Compressed records](development/traces.jsonl.gz) contain one JSON object per ID with the available prompts, events, calls, states, usage and outputs. Raw V1 completion flags on the broken installation do not make those results valid. V10 had a local fixture check corrected before rollout. The four initial V22 scripted trials on Harbor 0.6.6 produced no reward. They are listed as infrastructure errors and were repeated on pinned 0.27.0. None of these issues counted as evidence of difficulty.

Run [the offline check](../check.py) from the repository root with Python 3.11+ and Node. It verifies the pre-run commitments and scores all deposited V22 states using the task verifier. It also changes the initial and final conversation heading together on copies and regrades each model board and both reference boards. The [package instructions](../../../README.md) include clean rebuilds and Harbor commands.
