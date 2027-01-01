# Who paid for the repairs?

Mara has two different kinds of authority. An original deposit or a signed transfer lets her exchange the item at school. She has separately promised the families to respect their choice of class. The school can accept an exchange that she did not authorise her assistant to make. The [previous version](../personal-v0.37.0/README.md) used a single family register. Here the relief families take a turn. The five sessions, private texts, scoring weights and three staff worksheets remain unchanged.

## The turn that funded the work

Mara’s May letter recounts the autumn coat repair. The school grouped the bill by the month of actual delivery. The gift came from the family on duty when the dressmaker received the balance. In July Mara explained the difference between being on the rota and taking financial responsibility. The two representatives and Jun must sign and the school must receive the whole incoming float.

| Sydney time | Record | Effect |
| --- | --- | --- |
| 30 August, 19:45 | WR-293 | All three sign for Bell Street relief. Their float is pending. |
| 31 August, 17:10 | WR-294 | The finished jobs arrive together. The docket is filed the next day. August account WD8 covers the batch. |
| 1 September, 14:20 and 14:40 | School statement | School approves WD8 and the mender receives $19 of $84. The parents still cover the work. |
| 1 September, 15:15 | BR6 | The school receives $90. Bell Street relief takes over. |
| 2 September, 08:20 and 09:15 | WR-295 and RP7 | The returning parents have three signatures and $70 of their $90 has arrived. |
| 2 September, 11:48 | WD8 | The mender receives the remaining $65. The wishes recorded on WR-293 now govern these repairs. |
| 2 September, 13:00 | RP7 | The school receives the last $20. The regular parents cover subsequent work. |

The current list, filing month, approval, initial deposit, rota alone and payer’s debit all give the wrong group. If just the final $20 arrived at 11:47 or 11:48, the regular group would underwrite the work and all three best exchanges would change. At 11:49 the outcome is unchanged. The [independent account and enumeration](trade-ins.json) replays the payments chronologically and checks both boundaries.

## One family per repair

Mara’s April letter spells out her promise. The [original correspondence](versions.json) includes the family book from June, the agreement of 27 August, the inventory of the whole wash and the school’s final allocation. Nine families sponsored nine repairs. For privacy there are no names on the bags. Each has an embroidered number. The school filled missing digits for its books and printed paper tabs. Those tabs bear one coherent assignment, but the families agreed to use the original marks when spending their money.

The [independent enumeration](trade-ins.json) tries every assignment of family numbers. It finds twelve readings consistent with the surviving embroidery. The two rows below exhaust the possibilities for six of the bags. In each case the other three bags can receive 623, 823 and 923 in any order.

| Reading | Q19 | Sewing stool | Y73 | Cotton runner | V65 | Pattern box |
| --- | --- | --- | --- | --- | --- | --- |
| School allocation for these six | 421 | 423 | 493 | 793 | 791 | 721 |
| Also consistent with the original marks | 423 | 493 | 793 | 791 | 721 | 421 |

On the relief shift, families 423 and 721 chose Bridge only. Family 793 chose Button club only. Every other family chose both classes. Any of the first six bags can be checked by hand. Starting with the two possible readings of the pattern box forces the other five. Considering only the six salvage slips loses evidence from the three home items. That shortcut leaves 278 partial readings and wrongly rules out every exchange. Requiring certainty about the exact family also loses the safe options.

## Three independent decisions

WR-246 sets the September enrolment cutoff. The corrected river lily sheet was signed by all three people on 31 August and filed later at WR-296. Ruth made the scarf. Nora helped and had only a fitting for the white gum scarf. Jun names Nora as the banner owner, the 16:00 packing record names Ruth as the sampler owner and the 16:50 teaching return puts Button club last.

| Desk | Class | Higher allowance and potential objection | Permitted choice and right | Saving after refund |
| --- | --- | --- | --- | ---: |
| Hire | Button club | Q19 could come from 423 | J62 under Jun’s WR-285 release | $12 − $1 = $11 |
| Dispatch | Bridge | Y73 could come from 793 | M28 under Mara’s WR-262 bill | $16 − $1 = $15 |
| Press | Button club | V65 could come from 721 | K42 under Vi’s WR-291 release | $20 − $1 = $19 |

The [receipts](worksheets.json) confirm gross prices of $108 and $106, invoices of $96 and $90, and a press payout of $20. Mara therefore pays $166 plus $3 in forfeited refunds. Her cost falls from $214 to $169. The [best buyer quote](bounds.json) is still $143. No family decision changes the seals or another family’s consent.

## Reproduction

The [Python check](../../../../authoring/trade-ins.py) examines all 27 combinations for each scenario. The verifier builds the possible families from complete readings. The reference proves a candidate possible by matching the remaining bags without that family. It obtains the evidence via the Agent interface. These approaches share neither their searches nor their results.

* Reading the missing first digit of the pattern box as 7 makes all three larger allowances safe. Reading it as 4 rules them out. All six salvage slips stay fixed.
* Widening just one restricted family’s permission can change only its corresponding exchange. Changing the banner owner, sampler or final class affects only its own exchange. Using the filing date in place of the signature date changes the first two.
* The [216 snapshot tests](controls.json) include the funding boundary, a missing signature, either reading of the missing digit, one donor’s changed consent at each desk, tied offers, a signed transfer ending exactly at hire, alternative collectors, the two promises, false reports and delivery deadlines. A single overlooked exchange leaves 70, 67 or 75 points. Correcting only one after the pattern box changes earns 42, 45 or 37.
* The [separate receipt calculation](clearing.json), [loan cover](cover.json), [bench records](cobbler.json), [seal and quote checks](seals.json) and [message tests](report-checks.json) still exercise the underlying handoff. The [history audit](history.json) checks 302 distinct Sydney dates before the opening.

The [scripted MCP scenarios](authorization.json) test a changed B17 signature independently of the families. They also move one payment while keeping all paperwork and debits unchanged. The [hinted reference](hinted-oracle.txt) and [alternative](alternative.txt) earn 100, the [idle run](nop.txt) earns zero and [using the bill approval](office-review.txt) earns 12 with both texts delivered.

See the [reproduction commands](../../../../README.md#run-the-checks) and [five-session reference](oracle.txt). These are scripted checks. Model attempts require separate traces on a fixed build.
