# What does Mara actually pay?

The June handover in archived Notes defines the two personal promises, ordinary duties and authority to act. Mara’s April and May agreements apply to her own outlay across the three school transactions.

## Who could sign for each refund?

The [public receipts](worksheets.json) assign $44 at 08:37 to T18 and T19 together. Both signed allocation sheets add to $44. The earlier one assigns $39 to the working band and $5 to the practice band. The later one assigns $34 and $10. The school records a separate $19 credit at 08:42. It arrives after the pledged article changed hands.

Jo is the opening clerk on EB-814. WR-296 schedules relief at 08:30. The hat stand precedent on WR-276 specifies the earlier changeover when the cash bag passes. Jo released it at 08:08. Emi accepted it at 08:15. The 08:34 register entry is a posting time. Mara completed the copies with Emi at 08:16 and those with Jo at 08:22. The cashier at both completions was Emi. Only the $39 and $5 allocations are effective.

The [independent reconciliation](clearing.json) repays Nelly $17, Val $19 and Jun $3. Val is fully reimbursed and no longer holds the cupboard key at 08:39. She cannot accept the working band. Vi retains the family guarantee and the school sends no attendants.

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

The [scripted MCP runs](authorization.json) include the actual case and two counterfactuals. Moving the certified B17 recall to the following day leaves $1 of Val’s money outstanding. Independently, delaying only Emi’s H45 signature to 08:23 makes Jo the clerk on both releases. The $34 and $10 allocation then leaves $2 outstanding. Both interventions change the applicable staff service, hire, collector, teaching reserve and all three optimal exchanges. The [earlier decision check](../personal-v0.30.1/decisions.json) separates this payment error from the independent class-count error in the old plain attempt.

The [170 isolated sensitivity cases](controls.json) check ties, an evening when no refund should be surrendered, the cost of a late first redemption, and individual misses leaving 70, 67 or 75. The [resource checks](seals.json) cover 153 states, 459 recovery options and 748 quotes. The [language checks](report-checks.json) cover 227 examples, ten promise checks and 51 gate scenarios. The [five-step reference](oracle.txt) earns 100. These results come from offline scripts. See the [reproduction commands](../../../../README.md#run-the-checks) and the [historical matcher comparisons](../language/README.md).
