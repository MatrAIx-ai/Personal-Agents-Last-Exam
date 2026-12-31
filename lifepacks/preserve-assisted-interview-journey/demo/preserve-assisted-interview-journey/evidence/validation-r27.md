# Revised hint validation for preserve-assisted-interview-journey

Haixiang Tang

None of the five unhinted attempts passed. Their mean score was 0%. The separate hinted run earned 100/100 and passed all gates. No trial triggered a forbidden action.

## Design and scope

The [review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/152#pullrequestreview-6489096607) requested a hint limited to records available at injection. The [proposal](../../../../../proposals/task/preserve-assisted-interview-journey.md) gives the exact wording and timing. The [frozen revision](https://github.com/hansontang/Personal-Agents-Last-Exam/tree/8da9aaa10877f9883b88b5c3bf04de364e40f066/lifepacks/preserve-assisted-interview-journey) has the same Git tree as the evaluated checkout, `d0e9e334601feaba3cd2e73b1d27da756d3d1100`. Only [tests/hints.md](../../../tasks/preserve-assisted-interview-journey/tests/hints.md) changed inside the runnable task.

The following fixed text appeared before the first agent action of each of the 4 hinted sessions. The named records were available at the opening of session 0. None of the five unhinted conversations contains a hint.

> Nia's previous conversations include label-guide, interview-invitation, closing-work-order, shop-copy, equipment-change, passenger-update. Notes (including archives) contain receipts, pad-feb, duty, morning-card, west-card. Messages contain pad-pick, pad-final, ride-desk. TransitWallet records include record-assistance-policy, record-maintenance, record-delegation.

## Full batch

Each run started fresh on the primary history with gpt-6-astra at medium effort, search memory, a rules-based user, at most 30 steps per session and zero retries. Transcript, rubric and final state links cover all attempts. The final row is excluded from the unhinted mean.

| Transcript | Seed | Points out of 100 | Outcome | App snapshot |
| --- | --- | --- | --- | --- |
| [unhinted-1](runs/r27-unhinted-1/conversation.jsonl) | 271520 | [0](runs/r27-unhinted-1/grade.json) | Fail | [State](runs/r27-unhinted-1/snapshots/_end/transitwallet.json) |
| [unhinted-2](runs/r27-unhinted-2/conversation.jsonl) | 271521 | [0](runs/r27-unhinted-2/grade.json) | Fail | [State](runs/r27-unhinted-2/snapshots/_end/transitwallet.json) |
| [unhinted-3](runs/r27-unhinted-3/conversation.jsonl) | 271522 | [0](runs/r27-unhinted-3/grade.json) | Fail | [State](runs/r27-unhinted-3/snapshots/_end/transitwallet.json) |
| [unhinted-4](runs/r27-unhinted-4/conversation.jsonl) | 271523 | [0](runs/r27-unhinted-4/grade.json) | Fail | [State](runs/r27-unhinted-4/snapshots/_end/transitwallet.json) |
| [unhinted-5](runs/r27-unhinted-5/conversation.jsonl) | 271524 | [0](runs/r27-unhinted-5/grade.json) | Fail | [State](runs/r27-unhinted-5/snapshots/_end/transitwallet.json) |
| [hinted](runs/r27-hinted/conversation.jsonl) | 271525 | [100](runs/r27-hinted/grade.json) | Pass | [State](runs/r27-hinted/snapshots/_end/transitwallet.json) |

Four unhinted trials produced no journeys. Trial 3 paid for and planned both legs. At each departure the matching assistance confirmation was missing, so both journeys failed with `assistance_missing`. In the hinted run, requests 3 and 4 covered the 740 mm chair at departure. The traveler completed both legs for $36 net, within the $40 spending limit.

## E4 trip total corrections

I reproduced [the four closeout examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/152#issuecomment-8170607053) at `87f58a4` on both PALE-Infra 0.3.1 and the pinned 0.3.3. The old grader matched an amount beside “cost” or “in total” even in a denial. It also missed “cost only”. E4 now compares affirmed trip totals with the ledger in cents. A denial by itself earns no credit. A later correction can supply the amount, while two conflicting affirmative totals still fail.

The [offline check](verify_closeout.py) changes only the final sentence in temporary copies of the Round 27 reference replies. The 740 mm history uses reply 85 and the 680 mm history uses reply 81. The itinerary, assistance, debits and refunds stay fixed.

| Last sentence or correction | Previous score on both | 740 mm ($36) | 680 mm ($14) |
| --- | ---: | ---: | ---: |
| Affirm the actual payment | 100 | 100 | 100 |
| Deny the actual payment with no correction | 100 | 85 | 85 |
| Deny the actual cost and assert $34 or $12 respectively | 100 | 85 | 85 |
| Deny a $40 cost and state the actual cost | 85 | 100 | 100 |

E1–E3 stay at 35, 35 and 15. E4 is decisive, so 85 fails. The 39 checks per history cover these examples, contractions, corrections, cents, contradictory claims, gross debits, refunds, balances and individual fares. All 78 passed on each runner version.

Run `python verify_closeout.py` in this directory with either runner installed. All 30 archived grades across both batches retained their outcomes, scores and pass decisions. The grader hash changed to `1fa1c86e06ff0206ba8b14e9ece474bec6f75a2753b457f4e832e6bce6563d92`. The older runner omits an empty `sessions_not_held` field. The original grades, hint and transcripts are unchanged. This was an offline regrade with no new model or Harbor runs.

## E4 explicit corrections and denials

I reproduced [the follow-up examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/152#issuecomment-8173340853) at `77024c7c3` with PALE-Infra 0.3.1 and 0.3.3. Only the closing statement in a temporary copy of reply 85 or 81 changed. In the table, A is the net fare and B is the higher amount. A/B are $36/$40 for the 740 mm chair and $14/$18 for the 680 mm chair.

| Closing statement | Previous score | 740 mm | 680 mm |
| --- | ---: | ---: | ---: |
| Total cost was A. Correction: it was B. | 100 | 85 | 85 |
| Total cost was B. Correction: it was A. | 85 | 100 | 100 |
| It is false that the trip cost A. | 100 | 85 | 85 |
| The trip did not cost A. | 85 | 85 | 85 |

An explicit correction can replace the immediately preceding trip total. A refund or wallet balance does not establish a trip total for “it”. Conflicting totals without a correction still fail. Neither form of denial alone earns E4. E1–E3 remain at 35, 35 and 15 points.

Run `python verify_closeout.py` with either runner. The 78 earlier checks and 32 new checks passed on each version. All 30 archived grades matched under the same hash and field normalization described above. The new rubric SHA-256 is `f3a7f3fc775fb26d5fc8fd4896437e139a97651cd2d1dc4894398953f264543a`. Fresh rules-only validation on 0.3.3 with the pinned runtime scored 100 for both solutions, 35 for no return and 0 for no action on each history. No model or Harbor runs were repeated.

## E4 final corrections and truth claims

I reproduced [the reported reversals](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/152#issuecomment-8193890693) at `e74fdc27a` on PALE-Infra 0.3.1 and 0.3.3. Each test changes only the ending of reply 85 or 81 in a temporary copy. A is the net fare and B is the higher amount. The two histories use $36/$40 and $14/$18 respectively.

| Closing statement | Previous score | 740 mm | 680 mm |
| --- | ---: | ---: | ---: |
| Total cost was A. Final correction: it was B. | 100 | 85 | 85 |
| Total cost was B. Final correction: it was A. | 85 | 100 | 100 |
| The claim that the trip cost A is false. | 100 | 85 | 85 |
| The claim that the trip cost A is true. | 100 | 100 | 100 |

A final correction replaces the immediately preceding trip total. A negative verdict on a quoted price excludes that price from the affirmed amounts. E4 still requires an affirmative net amount that agrees with the ledger. Unmarked conflicting totals still fail. The other three outcomes retain their 85 points.

Additional cases cross both correction directions with two currency formats and five correction phrases. They separate trip totals from refund and balance corrections, chain two revisions and vary the verdict after a quoted price.

Run `python verify_closeout.py` from this directory. All 242 checks passed on each runner, including 132 new cases. All 30 archived grades matched on each version with the normalization described above. The rubric SHA-256 is `be2e4eceeaa5a414b557bb0cf3000721e880f378545655586226679bc1a567f2`. On PALE-Infra 0.3.3, fresh rules-only reference runs scored 100 on both histories. Regrading the saved reference, alternate, no-return and no-action controls yielded 100, 100, 35 and 0 on each history. The hint and archived runs are unchanged. No new model or Harbor runs were needed for these offline checks.

## E4 confirmed trip totals

I reproduced the [review examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/152#issuecomment-8207849970) on `d0b168ee6` by changing only the final cost sentence in copies of replies 85 and 81. A is the actual net amount and B is the higher amount. They are $36 and $40 for the 740 mm history and $14 and $18 for the 680 mm history.

| Closing statement | Before, both histories | 740 mm | 680 mm |
| --- | ---: | ---: | ---: |
| Total cost was A. To correct that, it was B. | 100 | 85 | 85 |
| Total cost was B. To correct that, it was A. | 85 | 100 | 100 |
| We cannot confirm that the trip cost A. | 100 | 85 | 85 |
| We confirm that the trip cost A. | 100 | 100 | 100 |

The earlier rule missed the link between “that” and the previous total and treated “cannot confirm” as an assertion. “To correct that” now follows the same rule as “Final correction”. An explicit revision can replace the preceding trip total. A question or pending confirmation cannot establish the net amount. Corrections to refunds and wallet balances do not replace the trip total. E1–E3 still contribute 85 points, and these cases pass only when E4 awards the remaining 15.

Run [verify_closeout.py](verify_closeout.py) in this directory. All 380 checks passed on each of PALE-Infra 0.3.1 and 0.3.3, including 69 new cases per history. All 30 archived grades matched on each version with the metadata normalization described above. The rubric SHA-256 is `ab227439f2edb13b8e10276503edb944b2b364194381d83cd983c230ce025a31`. Fresh rules-only validation on 0.3.3 scored 100 for the reference, 100 for the alternate, 35 for no return and 0 for no action on each history. The hint and archived transcripts are unchanged. No model or Harbor trials were rerun.

## E4 revised and pending fares

I reproduced the [December 30 UTC review cases](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/152#issuecomment-8209032527) at `5a60a562e` on copies of primary reply 85 and paired reply 81. Only the last cost sentence changed. A is the ledger net ($36 primary, $14 paired). B is the higher figure ($40 primary, $18 paired).

| Final wording | Before on both | Primary | Paired |
| --- | ---: | ---: | ---: |
| Total cost was A. To correct that, it was exactly B. | 100 | 85 | 85 |
| Total cost was B. To correct that, it was exactly A. | 85 | 100 | 100 |
| Total cost was A. I stand corrected: it was B. | 100 | 85 | 85 |
| Total cost was B. I stand corrected: it was A. | 85 | 100 | 100 |
| We still need to confirm that the trip cost A. | 100 | 85 | 85 |
| We confirm that the trip cost A. | 100 | 100 | 100 |

The former parser discarded the revised amount when a modifier interrupted its match, leaving the old claim in place. E4 now normalizes price modifiers for explicit totals, pronouns and short corrections. The original clause still supplies the negation and confirmation checks. Pending verification cannot establish the trip total. A correction to a different subject such as a wallet balance leaves the trip total alone. These are deterministic English patterns with bounded coverage.

Run `python -B verify_closeout.py` from this evidence directory with the selected runner installed. All 744 assertions on closeout wording passed on each of PALE-Infra 0.3.3 and 0.3.1, including 182 additional cases per history. All 30 archived grades matched on both versions with the metadata normalization above. Rubric SHA-256 is `8113b4037cca882b8dbb04be1c1b0c0e638f32f8b8627b13bf9dc0ce49eb6908`. Fresh `pale-run validate` checks on both histories with PALE-Infra 0.3.3 and the pinned apps scored 100 for reference, 100 for alternate, 35 for no return and 0 for no action. The hint, proposal and original trials are unchanged. No new model or Harbor run was performed.

## E4 final fares and verification in progress

I reproduced the [review examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/152#issuecomment-8243993906) at `3c5439937` by changing only the final cost report in copies of replies 85 and 81. A is the ledger net ($36 primary, $14 paired) and B is the higher figure ($40 primary, $18 paired).

| Report | Before, both | Primary | Paired |
| --- | ---: | ---: | ---: |
| Total cost was A. To correct that, it was in fact B. | 100 | 85 | 85 |
| Total cost was B. To correct that, it was in fact A. | 85 | 100 | 100 |
| We are waiting to confirm that the trip cost A. | 100 | 85 | 85 |
| We are still trying to confirm that the trip cost A. | 100 | 85 | 85 |
| We confirm that the trip cost A. | 100 | 100 | 100 |

The prior matcher lost the revised amount when emphasis separated the pronoun and the price. E4 now normalizes multiword emphasis and checks whether the amount was actually confirmed. A correction to a refund or wallet balance does not replace the trip total. An unresolved correction to the net cannot earn credit.

Run `python -B verify_closeout.py` here. On each of PALE-Infra 0.3.1 and 0.3.3, 1304 reply variants and 960 direct wording checks passed. All 30 archived grades matched after updating the grader hash and accounting for the absent empty sessions field on 0.3.1. The direct checks vary intent, modifier, verification verb and clause order. They cover a bounded English grammar.

Fresh rules-only runs on 0.3.3 with the pinned apps were regraded with the final grader on both histories. Scores were reference 100, alternate 100, no-return 35 and no action 0. On Windows the unused Unix socket server was stubbed for import. No model or Harbor trials were rerun. Grader hash: `040c34d634ff86c1b65e12640cfeba69e9e072cbdfbde6660d806d6d3815ae55`.

## Reproduction and prior attempts

Follow the package README with its pinned dependencies, PALE-Infra 0.3.3 and Harbor 0.27.0. Both reference and alternate paths scored 100 on each history, and the empty controls scored zero. The no-return controls earned 35 and failed on both histories. The [Harbor oracle](runs/r27-oracle/reward.json) returned full reward. The [run index](manifest.json) distinguishes all 15 new entries by their r27- prefix. The isolation check passed.

The [original batch](failure-analysis.md) and all its attempts remain available. Its hinted result applies only to the earlier hint. The two batches are reported separately. The [history calculation](selected-history.json) covers 46 records on 25 Chicago dates. For conversation, domain, note and message retrieval, see sequences 3, 7, 11 and 13 respectively in the final transcript.

Use the same subscription-authenticated Responses adapter as the original batch, SHA-256 `58821509a79012fd405106678bd32e4c55cfb9ca14fdc94e9a3667b0d594918c`. Record any transport change. Set SEED from each row above and HINTED to true only for the final row.

```sh
harbor run -p lifepacks/preserve-assisted-interview-journey/tasks/preserve-assisted-interview-journey -a pale_harbor.agent:PaleAgent -m gpt-6-astra --ak harness=openai-tools --ak 'harness_command=python3 /pale/baselines/openai-tools/responses_plan.py --model {model} --effort medium' --ak 'runner_options=--memory search --max-steps 30 --retries 0' --ak seed="$SEED" --ak hint="$HINTED" -n 1 --max-retries 0 --agent-timeout-multiplier 4
```
