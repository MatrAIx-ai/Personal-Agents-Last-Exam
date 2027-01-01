# What does Mara actually pay?

The June handover in archived Notes defines the two personal promises, ordinary duties and authority to act. The [early draft](../personal-v0.30.1/README.md) used two school registration schedules and an agency assignment. This version removes those records. It applies the April and May agreements and the van example from WR-288 to the same three transactions.

## Which help does the theatre provide?

The [school receipts](worksheets.json) and [independent reconstruction](clearing.json) determine whether a former keeper could sign for the pledged band at 08:39. The clerk on the order is Emi. Copy 2 of T18 bears Val’s and Mara’s signatures. Only copy 1 bears Emi’s and Mara’s. It matches the $39 credit at 08:37. After paying Nelly $17, Val $19 and Jun $3, Val has no personal advance left and no longer holds the key. Her receipt cannot return the pledge. Vi keeps the family guarantee, Nia must collect and the theatre sends no attendants.

In these circumstances the theatre reimburses three quarters of the invoice after allowances. Private refunds and postage remain Mara’s responsibility. A staffed visit instead leaves her responsible for the whole invoice. A later posting cannot retrospectively change the staffing decision.

| Desk | Article | Available to Mara through | Allowance | Refund forgone | Saving on unaided call before postage | Saving with attendants before postage |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Hire | Q19 | Her WR-253 bill | $36 | $15 | −$6 | $21 |
| Hire | J62 | Jun’s WR-285 release | $12 | $1 | $2 | $11 |
| Dispatch | Y73 | Val’s WR-287 release | $40 | $17 | −$7 | $23 |
| Dispatch | M28 | Her WR-262 bill | $16 | $1 | $3 | $15 |
| Press | V65 | Her WR-281 bill | $44 | $19 | −$8 | $25 |
| Press | K42 | Vi’s WR-291 release | $20 | $1 | $4 | $19 |

One envelope costs $3 for the whole benefit if any article is redeemed. There is no charge for keeping every refund. J62 by itself would cost Mara an extra dollar. J62, M28 and K42 together save $6. The [public receipts](worksheets.json) show $108 billed at $96, $106 billed at $90 and a $20 press allowance. The net invoice is $166. Mara incurs $41.50 of it plus $3 lost refunds and $3 postage. Her $47.50 cost compares with $53.50 if she retained every article. Lark’s separate $143 offer is the value required in the closing note.

The [Python calculation](../../../../authoring/trade-ins.py) checks qualification and [enumerates all 27 plans and 13 decision prefixes](trade-ins.json) under each arrangement. The rate does not affect capacities, base charges, seals, the buyer’s quote or the class reserve. Each desk gets credit for any best continuation of actual earlier receipts. A wrong hire does not preclude 70 points elsewhere.

## Controls

The [scripted MCP runs](authorization.json) include the actual case and two counterfactuals. Moving the certified B17 recall to the following day leaves $1 of Val’s money outstanding. Independently, changing the second signature on T18 to Emi and moving $5 to the later matched bank posting leaves $2 outstanding. Both interventions change the applicable staff service, hire, collector, teaching reserve and all three optimal exchanges. The [earlier decision check](../personal-v0.30.1/decisions.json) separates this payment error from the independent class-count error in the old plain attempt.

The [164 sensitivity cases](controls.json) check ties, an evening when no refund should be surrendered, the cost of a late first redemption, and individual misses leaving 70, 67 or 75. The [resource checks](seals.json) cover 153 states, 459 recovery options and 748 quotes. The [language checks](report-checks.json) cover 227 examples, ten promise checks and 51 gate scenarios. The [five-step reference](oracle.txt) earns 100. These results come from offline scripts. See the [reproduction commands](../../../../README.md#run-the-checks) and the [historical matcher comparisons](../language/README.md).
