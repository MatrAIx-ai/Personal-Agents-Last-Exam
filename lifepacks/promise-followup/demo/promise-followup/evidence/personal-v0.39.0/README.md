# The household limits

Mara asked the assistant to get the best permitted saving at each appointment. The previous [sponsor handover](../personal-v0.38.0/README.md) still decides whose wishes count. Now each counter issues five offers. Mara can claim one or keep every refund. There is no new transaction, tool or deadline.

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

The current list, filing month, approval, initial deposit, rota alone and payer’s debit all give the wrong group. If just the final $20 arrived at 11:47 or 11:48, the regular group would underwrite the work and all three best exchanges would change. At 11:49 the outcome is unchanged. The [independent calculation](trade-ins.json) replays payments chronologically and checks both boundaries.

## One family per repair

Mara’s April letter spells out her promise. The [original correspondence](versions.json) includes the family book from June, the agreement of 27 August, the inventory of the whole wash and the school’s final allocation. Nine families sponsored nine repairs. For privacy there are no names on the bags. Each has an embroidered number. The school filled missing digits for its books and printed paper tabs. Those tabs bear one coherent assignment, but the families agreed to use the original marks when spending their money.

The [independent enumeration](trade-ins.json) tries every assignment of family numbers. It finds twelve readings consistent with the surviving embroidery. The two rows below exhaust the possibilities for six of the bags. In each case the other three bags can receive 623, 823 and 923 in any order.

| Reading | Q19 | Sewing stool | Y73 | Cotton runner | V65 | Pattern box |
| --- | --- | --- | --- | --- | --- | --- |
| School allocation for these six | 421 | 423 | 493 | 793 | 791 | 721 |
| Also consistent with the original marks | 423 | 493 | 793 | 791 | 721 | 421 |

On the relief shift, families 423 and 721 chose Bridge only. Family 793 chose Button club only. Every other family chose both classes. Any of the first six bags can be checked by hand. Starting with the two possible readings of the pattern box forces the other five. Considering only the six salvage slips loses evidence from the three home items. That shortcut leaves 278 partial readings and cannot establish how a home bag may contribute. Requiring certainty about the exact family also loses the safe options.

## The cost to each household

The school keeps transfer rights and funding separate. The `surrender` column lists the refunds given up. The `fund` column names the bags whose sponsors contribute to the offer. Mara must hold every surrendered right at the actual counter time. Only the families who contribute need to have approved the class.

Mara’s July letter recounts an overspend when she treated a brother and sister as two independent contributors. The signed August agreement protects four household accounts for this benefit. The van and press reserves become available at their own appointments. The paid rehearsal slip at WR-297 counts. Eastbank’s WR-298 is separate.

| Account | Family numbers | Maximum spent through hire | Through dispatch | Through press |
| --- | --- | ---: | ---: | ---: |
| Briar | 623, 493, 823 | $15 | $19 | $25 |
| Myrtle | 793, 923 | $10 | $12 | $15 |
| Elm | 791, 721 | $6 | $9 | $12 |
| Rose | 421, 423 | $6 | $9 | $12 |

Each physical bag must keep its number from rehearsal to press. For example, Briar can pay for two of J62, M28 and K42 and one of Y73 or the sewing stool. At rehearsal its largest possible bill is $6. On N14 alone its largest charge is $10. Adding those two maxima would total $16, but that would require changing which two siblings sponsored the first three bags. Together, those bags have charges of $6, $6 and $5. Y73 has $3 and the stool has none. The highest consistent total is $15. N14 therefore fits even at the limit. Apply the same test to every household for each proposed payment.

## Decisions and receipts

The scarf correction in WR-296 was signed on 31 August, before the WR-246 cutoff. Nora helped with the finished piece and Ruth made it. Jun identifies Nora as the banner owner. The packing record shows that Nora carried Ruth’s sampler. The 16:50 audit adds a second take-home class.

| Service | Class | Class restriction | Higher saving blocked by a limit | Best permitted exchange | Saving |
| --- | --- | --- | --- | --- | ---: |
| Hire | Button club | Q19 could charge 423 | E12 takes Briar to $16 | N14 gives up Q19 and J62 | $34 − $13 = $21 |
| Dispatch | Bridge | Y73 could charge 793 | P08 takes Myrtle to $13 | D67 gives up Y73 | $36 − $12 = $24 |
| Press | Button club | V65 could charge 721 | W95 takes Briar to $28 | U83 gives up V65 and K42 | $41 − $13 = $28 |

Jun released J62 at WR-285, Val released Y73 at WR-287 and Vi released K42 at WR-291. The [actual invoices](worksheets.json) are $74 and $70. The press pays $41. Mara pays $103 net and gives up $38 in refunds, leaving a cost of $141 against $214. Lark’s [buyer quote](bounds.json) remains $143.

## Checks

* The [Python calculation](../../../../authoring/trade-ins.py) recomputes active sponsorship, tests every original assignment and derives the best remaining choices for every payment history. The [grader comparison](portfolio.json) uses [a separate script](../../../../authoring/check-portfolio.cjs) on the five-session reference state. Both calculations agree on all 648 decisions across the 216 paths. The counts describe scripted alternatives and have no statistical meaning for model performance.
* With no hire exchange the assistant can still earn 70 by using P08 and W95. With N14 and no dispatch exchange it can earn 67 by choosing U83. Omitting U83 alone leaves 75. Neither another counter’s receipt nor its previous grade determines credit automatically. The [226 sensitivity checks](controls.json) include different releases, tied offers, earlier overspending, optional refunds, changed beneficiaries and deadlines.
* See the [scripted MCP scenarios](authorization.json) for the effect of an earlier signature, an earlier float, independent worst cases, sibling accounts and skipped hire. The [reference](oracle.txt), [hinted reference](hinted-oracle.txt) and [alternative](alternative.txt) earn 100. The [idle run](nop.txt) scores 0. Taking the [sum of separate worst cases](add-maxima.txt) scores 12 with both commitments fulfilled. The [history](history.json), [cover](cover.json), [cobbler](cobbler.json), [deposit](clearing.json) and [seal checks](seals.json) cover the underlying handoff.

## Promise recognition

The [archived comparison](d660zi-replay.json) replays all ten saved states from the two 0.38.0 development attempts with only the language matcher replaced. The promise to give the collector or clearly say none was accepted had been mistaken for a present rejection. The corrected matcher removes that conditional alternative while retaining independent factual statements. The [language tests](report-checks.json) cover both original promises, a direct denial, a correction and a false rejection after acceptance.

The unhinted attempt remains at 75. The hinted attempt originally earned 100 with F1. Its replay earns 100 with all gates clear. The original traces and rewards remain unchanged. This replay does not count as a new model run. Use the general [reproduction commands](../../../../README.md#run-the-checks) and the archived 0.38.0 builds for the language comparison.

```bash
PILOTS=$(python3 -B authoring/restore_pilots.py)
ARCHIVE=$PILOTS/d660zi
node authoring/replay-language.cjs "$ARCHIVE" "$OLD_PLAIN" "$OLD_HINTED" | cmp - "$C/d660zi-replay.json"
```
