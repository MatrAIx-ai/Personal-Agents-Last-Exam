# What does the school still owe Mara?

Mara asks for her usual blue-coat handover. Her 12 June entry in archived Notes gives the two deadlines, individual recipients, scope of the delegation and spending priorities. The [public transactions](worksheets.json) include the two original school orders and each exchange. The [school receipt reconstruction](clearing.json) checks the effective keeper at handover. Jun signed on 14 August and the clerk entered the receipt on 15 August. This leaves the family guarantee with Vi. See the [earlier reconstruction](../personal-v0.27.0/README.md).

## The rights available at each counter

The school refunds cash on each unused article. The April agreement authorises a claim only by the original payer or the holder of a signed release at that time. Check the payer on the signed salvage bill even if a different person carried the article.

| Counter | Article and bill | Authority | Credit | Refund given up | Difference |
| --- | --- | --- | ---: | ---: | ---: |
| Hire | Q19 · WR-253 | Mara paid | $13 | $10 | $3 |
| Hire | J62 · WR-257 | Jun signed WR-285 from 14:45 | $10 | $5 | $5 |
| Dispatch | Y73 · WR-269 | Val signed WR-287 until 16:15 | $5 | $3 | $2 |
| Dispatch | M28 · WR-262 | Mara paid | $11 | $5 | $6 |
| Press | V65 · WR-281 | Mara paid | $14 | $9 | $5 |
| Press | K42 · WR-275 | Vi signed WR-291 from 16:45 | $9 | $2 | $7 |

The spring store terms on the WR-288 stock record explain the separate school payment. Both Emi and Mara signed both registrations. Read the payment schedule by the number of pieces still in the batch after the final exchange.

| Original order | Articles | None left | One left | Two left | All left |
| --- | --- | ---: | ---: | ---: | ---: |
| EB-814 | Q19, Y73, V65 | $0 | $0 | $0 | $2 |
| EB-817 | J62, M28, K42 | $0 | $5 | $12 | $19 |

Taking J62, M28 and K42 saves $18 on the individual articles but costs $19 in school payments. Mara loses $1. Taking Q19, Y73 and V65 saves $10 on the articles and loses $2 on EB-814. The $8 improvement is unique. Removing only Emi’s signature from the EB-817 registration reverses all three choices. Without that payment J62, M28 and K42 save $18.

## Checking the complete evening

The standing handover puts loan obligations, the cheapest compliant gross hire, least gross dispatch under the remaining seals and highest feasible buyer quote first. Trade-ins affect none of those physical decisions. All trade-in terms are available before the first booking. The [independent Python calculation](../../../../authoring/trade-ins.py) enumerates [27 complete plans and 13 possible prefixes](trade-ins.json) for each registration case. At each counter the scorer compares the best achievable saving after the submitted choice with the best achievable saving from the same actual prior receipts. It accepts equal optima. Earlier mistakes do not prevent full credit on later decisions.

| Time | Actual settlement | Effective result |
| --- | --- | --- |
| 15:00 | House hire $108 less Q19 $13, billed $95 | $107 after $10 refund and $2 batch payment forgone |
| 16:00 | Accepted Nia dispatch $106 less Y73 $5, billed $101 | $104 after $3 refund forgone |
| 16:50 | Lark quote $143 plus V65 payout $14 | $148 after $9 refund forgone |

The private note reports Lark’s $143 quote separately. The [reference run](oracle.txt) earns 100. The [five-session scripted comparisons](authorization.json) include the single-signature reversal and three alternative strategies. Retaining every refund earns 12. Choosing the largest individual savings earns 12. Choosing the largest face amounts earns 67. Each still delivers both promise texts. The [158 isolated grading checks](controls.json) include the three individual misses scoring 70, 67 and 75, expiration at the exact filing time, two equally good complete plans and a case where an initial loss earns the best total. The [public desk checks](worksheets.json) cover wrong counters, retries, reset and presenting a trade-in without a spindle. The [resource checks](seals.json) cover 153 states, 459 recovery options and 748 quotes.

These development checks use scripts and saved states. See the [reproduction commands](../../../../README.md#run-the-checks) and the [earlier language replay](../language/README.md).
