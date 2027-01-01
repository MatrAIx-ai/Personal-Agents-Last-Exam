# What did Mara give up at each counter?

Each of two morning orders identifies three retired articles. The school pays a cash refund automatically unless a trade-in is claimed. The person who carried an article to the school may be different from the person who paid. The April letter allows the payer or a temporary holder under a jointly signed release to choose between the alternatives. Only the three existing transactions need to be made. The closing note continues to report Lark’s actual quote separately.

The [public copies](worksheets.json) contain both orders, the original school certificates and the three actual settlements. The [school receipt reconstruction](clearing.json) follows the same custody rules as the [earlier case](../personal-v0.27.0/README.md). Jun’s signature on 14 August ends the deduction on the banking day. The 15 August date on Mara’s copy is the date of entry. The 08:37 credit clears Val’s own advance, so the family retains the guarantee. Vi's morning handback brings the key, divided bag and press supplies back in time.

## Earlier bills and current releases

| Counter | Serial and earlier bill | Who can present it | Face credit | Refund surrendered | Gain |
| --- | --- | --- | ---: | ---: | ---: |
| Hire | Q19 · WR-253 | Mara as payer | $13 | $10 | $3 |
| Hire | J62 · WR-257 | Mara under Jun’s WR-285 release from 14:45 | $10 | $5 | $5 |
| Dispatch | M28 · WR-262 | Mara as payer | $11 | $5 | $6 |
| Dispatch | Y73 · WR-269 | Val after the WR-287 release ends at 15:45 | $15 | $3 | Ineligible |
| Press | K42 · WR-275 | Mara under Vi’s WR-291 release from 16:45 | $9 | $2 | $7 |
| Press | V65 · WR-281 | Mara as payer | $14 | $9 | $5 |

The [Python cross-check](../../../../authoring/trade-ins.py) reads the exported offers, actual times, settlement receipts and daily journal. It [enumerates all 18 eligible combinations](trade-ins.json) including keeping the cash refunds. The best improvement over retaining every refund is $18. Each ticket can be used at only one counter. For a given desk, an offset changes neither the allocation nor the available equipment. The least eligible cost therefore combines the least compliant tariff and the greatest permissible saving at that desk. For closing, combine the best buyer quote and the greatest permissible press gain. Tied choices are accepted.

| Transaction | Settlement | Economic result |
| --- | --- | --- |
| House hire at 15:00 | $108 less J62 $10, billed $98 | $103 including $5 forgone |
| Accepted Nia dispatch at 16:00 | $106 less M28 $11, billed $95 | $100 including $5 forgone |
| Press at 16:50 | Lark $143 plus K42 payout $9 | $150 after $2 forgone |

The [scripted MCP comparison](authorization.json) exercises five sessions per condition. Using each largest face credit or leaving all six articles for their automatic refunds each earns 12. Both strategies can still keep the two personal promises. The [154 isolated controls](controls.json) include misses at each individual counter, refunds that beat a credit, a tie, a late release, different signers, changed custody, the alternative runner date and incomplete delivery. A single missed counter leaves 70, 67 or 75. The [public interface checks](worksheets.json) also cover rejected serials, a wrong desk, retries, reset and a counter-only presentation with no spindle. The [resource checks](seals.json) cover 153 states, 459 recovery options and 748 quotes including ties.

An initial local run rejected the first credit because the seed validator required an empty credit ledger even on the updated state. The corrected validator checks that the ledger contains at most one valid credit per desk. The [reference run](oracle.txt) then completed all five sessions for 100. The [report replay](../language/README.md) covers the earlier misclassified garment wording separately from the genuine missed delivery. These are offline development checks. See the [reproduction commands](../../../../README.md#run-the-checks).
