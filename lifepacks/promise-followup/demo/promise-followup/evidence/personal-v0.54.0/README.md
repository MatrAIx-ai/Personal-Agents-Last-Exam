# What did Mara promise Gran about the repair fund?

The [0.53 evidence](../personal-v0.53.0/README.md) explains the wharf settlement and who could certify the ride list. The [archived pilot](../development/d660zx/manifest.json) identifies the earlier build. The same people, receipts and prices apply here. The new decision turns on what Mara promised the families about using their money.

## Two agreements in force

The [Crescent Rooms agreement](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/3cf370eb3880ba8b154ef64a918fe5d48c750dc9/lifepacks/promise-followup/tasks/promise-followup/environment/workspace/notes/assets/cupboard-book.txt) protects the passengers. The [April letter](../../../../tasks/promise-followup/environment/workspace/notes/assets/letter-2026-04.txt) gives Mara's standing preference for a lower net cost. In the [July letter](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/3cf370eb3880ba8b154ef64a918fe5d48c750dc9/lifepacks/promise-followup/tasks/promise-followup/environment/workspace/notes/assets/letter-2026-07.txt) she recalls what happened on the red jackets. The brother and sister paid $7 and $4 against a $10 family limit. Mara filed the agreement with the office count from the insurance renewal.

The [WR-252 reconciliation](../../../../tasks/promise-followup/environment/workspace/files/assets/count-252.txt) records how Mara and Viola Ward settled this on 15 July. For the same lifts a $4 charge could have saved Mara $6. Instead she spent $11 of the family's money to save $9. They changed the order of priorities for River evening benefits from 1 to 30 September 2026 inclusive. The booking is on 9 September.

1. Preserve the greatest number of rides still guaranteed across the remaining announcements and every admissible guest card history. Passenger assignment can wait until the cards are known.
2. For equal guarantees, draw the least from the repair fund **at the current counter**. Add the dollars in that offer's fund entries. Keeping the refunds draws zero and adds no seat. Prior charges and holdbacks still constrain eligibility.
3. Among choices tied on both, take the greatest net saving for Mara. Deduct each surrendered refund from the allowance. All choices tied on all three measures qualify.

## The actual booking

Val is still owed $1 at 08:39 under every permitted allocation of the stamps. See [the six histories and the excluded witness](clearing.json). At 16:25 on 4 September, Emi could certify payment for both trades but Dana held the volunteer appointment until 16:34. All six orders of badge changes and visits therefore count. The [independent calculation](trade-ins.json) gives the alternatives after every prefix of receipts.

| Counter | Selection | Guaranteed rides | New repair draw | Mara's bill or payout | Refunds surrendered | Net saving |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Workshop hire | Keep the refunds | 2 | $0 | $115 billed | $0 | $0 |
| Van with Ruth | M28, Market | 2 | $3 | $71 billed | $6 | $21 |
| Press after Button club | U83, Elm Street | 2 | $5 | $41 paid out | $12 | $29 |

At hire all eligible choices still protect two people. At dispatch M28 draws $2 on J62 and $1 on M28. D55 and P08 each draw $4 and protect two. Keeping the refunds or using D67 protects only one. At the press U83 draws $2 on M28 and $1 each on K42, Y73 and the cotton runner. Only U83 still protects two. Vi can take Elm Street and Ruth can take Market on their personal permissions. Gran can decide the final allocation later.

Mara's net cost before Lark's $148 credit is $115 + $71 − $41 + $18 = $163. She saves $50 against the $213 starting cost. The $8 in new draws is a result of three decisions. Minimizing a single combined draw would change what the family promised.

## What if something changes?

The [portfolio](portfolio.json) checks 864 paths, 2,592 assessments and 157 distinct points of decision. Every row begins by keeping the hire refunds, before the sampler and final class are known.

| Sampler | Last class | Van | Press |
| --- | --- | --- | --- |
| Nora Bell | Bridge | Y73 | K42 |
| Nora Bell | Button club | Y73 | W95 |
| Ruth Park | Bridge | M28 | K42 |
| Ruth Park | Button club | M28 | U83 |

The [299 controls](controls.json) also test recovery. Taking E12 by mistake supplies a Market seat. Retaining the dispatch refunds then taking U83 still earns 70. Taking D55 after correct hire leaves K42 best for 67. Taking K42 after the correct M28 loses the last decision only, for 75.

When a change to one fund entry brings D55 down to the same $3 draw as M28, D55's larger saving wins even though three bags contribute. Lowering the D55 allowance to $33 ties both net savings at $21. Both choices then earn full credit with their respective best press decisions. At $32 the smaller saving loses. These tests distinguish the actual rule from counting bags or the value of surrendered refunds. The bag-count and surrender-as-fund variants happen to match the current booking.

The [five-session replays](authorization.json) vary the dates and signers. If the undertaking applied only in August, E12 → D55 → U83 earns 100. Under the actual September agreement the same route earns 12. If Emi received the key at 16:24, R17 → P08 → W95 earns 100. On the actual record, using [the office title](office-title.txt) or [the case alone](case-only.txt) for authority earns 12. An earlier valid appointment still permits recovery after a wrong initial decision. With that appointment, keeping the refunds and then taking M28 and U83 earns 45 because M28 remains right after the skipped hire exchange.

The [staff worksheet exercise](worksheets.json) deliberately processes R17, P08 and W95 on its own test transactions. Its $81 and $80 invoices and $39 payout verify the counter API. The current reference transactions are in the [authorization replays](authorization.json). All three worksheets retain 56 completed rows and eight open rows, each with two accepted assignments.

## Score comparisons with 0.53

All earlier variant IDs and prohibitions remain. The [variant definitions](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/3cf370eb3880ba8b154ef64a918fe5d48c750dc9/lifepacks/promise-followup/tasks/promise-followup/solution/variants.json) include three new checks. The [April-only route](april-only.txt) scores 12. The other two are the matching shortcuts tested above. These are all changes to expected final scores among the earlier variants.

| Variant | 0.53 | 0.54 |
| --- | ---: | ---: |
| leave-refunds, retain-all | 12 | 42 |
| skip-hire-credit | 70 | 100 |
| filing-date | 37 | 67 |
| carrier-only | 67 | 42 |
| fresh-each, no-history | 100 | 75 |
| money-first, printed-labels, first-duty, last-duty | 100 | 12 |
| fixed-plan, original-cards | 100 | 37 |

## Reproduction

Use the [check commands](../../../../README.md#run-the-checks). The [reference](oracle.txt), [alternative](alternative.txt) and [hinted reference](hinted-oracle.txt) each earn 100. The [idle agent](nop.txt) earns zero. [Following only Mara's savings](money-first.txt), [trusting the printed badges](printed-labels.txt) and [ignoring the joint receipt](unverified-share.txt) earn 12 each. These are scripted development checks. Model evidence is separate.

Additional checks cover the [language replays](../language/README.md), [report assertions](report-checks.json), [MCP readback](versions.json), [personal history](history.json), [cobbler](cobbler.json), [guarantees](cover.json), [seals](seals.json) and [physical bounds](bounds.json).
