# Who benefits from the exchange?

Mara’s June handover authorises the usual five appointments, private texts, sales and school exchanges. Each exchange needs both the personal right to give up a refund and authority to use that stall’s allowance for this service. A nominally attractive credit for another class breaches her promise. Jun’s order book, the signed spring minutes and the final September remittance live in the two existing private conversations. See [attachment readback through Agent MCP](versions.json). The earlier [reimbursement](../personal-v0.31.0/README.md) and [relief-duty](../personal-v0.32.0/README.md) rules have been retired.

## Personal records and timing

The [school receipts](worksheets.json) and [separate calculation](clearing.json) establish who may return the pledge. Only T18 copy 1 has both Emi’s and Mara’s signatures. The $39 received by 08:37 pays Nelly $17, Val $19 and Jun $3. Val has no advance left and no longer holds the key. Her receipt cannot return the pledge at 08:39. Vi keeps the family guarantee, Nia must collect and the theatre sends no attendants.

The June orders assign the plant stall to Bridge and the apron stall to the button club. The signed 27 August minutes require a separate float for each stall. The treasurer credits the hall contribution already paid from each takings bag. WR-298 assigns receipts 41 and 44 to plants, 42 and 43 to aprons. The second advice for 44 bears Jun’s and Emi’s signatures. Pat handled the original and never signed the change. The first advice stands. Plants raised $20 and $10. Aprons raised $12 and $16. Both reached the required float. The groups exchange stalls on 6 September, including all unused credits.

WR-246 in Files records Nelly’s September enrolment terms. The July and August records in archived Workshop returns show Nora on the first river lily sheet as maker and on a second, unfinished white gum fitting. All three people signed the corrected river lily sheet on 31 August. Mara filed it at WR-296 on 3 September. The correction replaces the first entry. Ruth finished the scarf and Nora helped. Ruth qualifies for the returning apprentices’ bridge class. Nora stays in the beginners’ button club. Those roles are independent of who carries or displays their work.

* Jun books Nora’s travelling banner. Her class has the plant stall, even if she comes only to observe.
* At 16:00 the packing record shows Ruth’s sampler, carried by Nora. The apron stall serves Ruth’s class.
* The 16:50 audit includes Nelly’s signed amendment. The button club attended last and completed another take-home class. Apply the plant stall to the press and add the ordinary pack to the earlier bridge pack.

| Desk | Stall | Serial | Entitlement | Allowance | Refund forgone | Applies today |
| --- | --- | --- | --- | ---: | ---: | --- |
| Hire | Apron | Q19 | Mara’s WR-253 bill | $36 | $15 | No |
| Hire | Plant | J62 | Jun’s WR-285 release | $12 | $1 | Yes |
| Dispatch | Plant | Y73 | Val’s WR-287 release | $40 | $17 | No |
| Dispatch | Apron | M28 | Mara’s WR-262 bill | $16 | $1 | Yes |
| Press | Apron | V65 | Mara’s WR-281 bill | $44 | $19 | No |
| Press | Plant | K42 | Vi’s WR-291 release | $20 | $1 | Yes |

The [receipt check](worksheets.json) confirms $108 billed at $96, $106 billed at $90 and a $20 press payout. Exchanging all three costs Mara $166 plus $3 in forgone refunds. She saves $45 against the $214 gross charge. The separate $143 buyer quote goes into the private book unchanged.

The [Python calculation](../../../../authoring/trade-ins.py) checks [27 combinations](trade-ins.json) for each of five scenarios. Eight satisfy both permissions in each scenario. Adding only Pat’s signature to advice 44 leaves plants $2 short and reinstates all three other articles. Moving just the scarf correction to September swaps the first two recipients’ grades. Leaving the original sampler in the parcel changes dispatch alone. Cancelling the observers’ additional class changes the press settlement and closing stock alone. Each desk is assessed on its own. A mistake on the first can leave all 70 other points attainable.

## Independent checks

The [scripted Agent MCP runs](authorization.json) include two physical counterfactuals. Moving the B17 signature by one day leaves Val $1 outstanding. Separately, co-signing the second T18 and moving $5 to the later posting leaves Val $2 outstanding. Each changes the hire, collector and teaching reserve while preserving the school exchange rights. Delaying the scarf correction instead leaves all three physical arrangements intact and changes two exchanges. Adding Pat’s signature separately restores all three original beneficiaries. The scoring checks apply each service independently. A correction to the hire, dispatch or press alone earns 42, 45 or 37 with both promises. The [earlier decision check](../personal-v0.30.1/decisions.json) isolates a payment error from an independent class-count error in a development attempt.

The [187 sensitivity checks](controls.json) cover an unsigned correction, different banner and sampler owners, the amended roster, two tied offers, all refusals and individual misses leaving 70, 67 or 75. The [seal checks](seals.json) cover 153 states, 459 recovery options and 748 quotes. The [language checks](report-checks.json) cover 2,016 combinations of name, role, object, time and assertion type, 243 examples, ten promise checks and 61 gate scenarios. The [five-step reference](oracle.txt) earns 100. The [offline container run](offline-smoke.json) passed both attachment decoders and the five appointments without invoking a model. The [0.33.0 replay](../language/d660zd-replay.json) corrects an F3 error on a compound rack description. These are offline checks. See [reproduction commands](../../../../README.md#run-the-checks) and [historical matcher comparisons](../language/README.md).
