# Who received the last dollar?

At 08:37 the bank statement still leaves Val a dollar short. At 08:38 Val accepts the dollar in person. She has already given back the key. That leaves her without either ground to receive the cuff band at 08:39. Vi keeps the guarantee.

## Receipt trail

The [March dressmakers’ dispute](../../../../tasks/promise-followup/environment/workspace/notes/assets/letter-2026-03.txt) explains the two copies. The [July agreement](../../../../tasks/promise-followup/environment/workspace/notes/assets/letter-2026-07.txt) gives Mara’s assistant read-only authority to inspect the relevant school receipts. It distinguishes van pickup from office acceptance. The [MCP check](worksheets.json) records the following matches, verifies both sources and confirms the reads leave state unchanged.

| Record | Fact |
| --- | --- |
| [WR-276 original](../../../../tasks/promise-followup/environment/workspace/files/assets/slip-276.txt) | Jun and Val sealed Marigold 32 at 17:20 on 11 August. |
| [WR-279 pay entry](../../../../tasks/promise-followup/environment/workspace/notes/seed.json) | The North J book charged two stamps totalling $4 under VA62, with the sleeve received intact. |
| Wardrobe order EB-814, working band S38 | The duplicate for VA62 assigns the actual deposit to batch G24. |
| School van book VA62 | The first trip, G18, has office instruction CW27. The later trip, G24, has CW31. |
| School original CW27 | The fold obscured the amount. Emi returned that sheet to Jun and Val at 17:26. |
| School original CW31 | Both cancelled the first sheet and signed for a fresh selection at 17:40. Emi accepted it intact at 17:45. |

## Whose money was left?

The [school loan and tag receipts](worksheets.json), the [two fitting signatures](../../../../tasks/promise-followup/environment/workspace/files/assets/count-276.txt) and the laundry claim allow both end strokes for the paired refacing. The middle stroke would put one body through both fittings. Apron hire used WR-267 and WR-271. The [glove receipt](../../../../tasks/promise-followup/environment/workspace/files/assets/slip-288.txt) requires one stamp from each worker, so WR-274 pairs with WR-268 or WR-270.

The [July letter](../../../../tasks/promise-followup/environment/workspace/notes/assets/letter-2026-07.txt) distinguishes the cutter who made each pattern from the two cutters finishing the piece. The [scarf notice](../../../../tasks/promise-followup/environment/workspace/files/assets/slip-264.txt) records the through press rota. One person operates the frame. A different person receives the piece in the next room. Each cutter takes one turn on each side. The keeper oversees the batch. This time the customer requires Rui, the original maker, at the frame for the cuffs. The [August returns](../../../../tasks/promise-followup/environment/workspace/notes/seed.json) give the three strokes, duty hours and hatch appointment on WR-276 and the customer’s order on WR-282.

The [independent reconstruction](clearing.json) uses two ways of staffing the rooms and six orders of work. Four of these twelve rosters put Rui at the frame for the cuffs. Three also give each outer garment one fitting. Positions below read in time order at 16:35, 17:10 and 17:50. The job numbers omit the common RV prefix.

| Jobs | Frame | Receiving room | Paid signature | First possible handover | Wage allocations |
| --- | --- | --- | --- | --- | ---: |
| 59, 61, 57 | Rui, Paz, Nia | Nia, Rui, Paz | 16:55 | Rui at 16:55 | 6 |
| 61, 59, 57 | Nia, Rui, Paz | Rui, Paz, Nia | 16:55 | Rui at 17:10 | 6 |
| 57, 59, 61 | Nia, Rui, Paz | Rui, Paz, Nia | 17:35 | Paz at 17:50 | 2 |

Only Rui and Paz have hatch authority, and only on duty after working the frame. In the last row Rui has gone home by 17:35 and Paz has worked only in the receiving room. Jun has earned the stamp but cannot use it on the 17:40 sheet. Two allocations remain. Counting the first two rows separately gives fourteen histories, or eight distinct combinations of fitting and payment. The $39 posted at 08:37 covers Nelly’s $17, Val’s $19 and the first $3 of the redeemed work in earned order. In every history Val is still owed $1 and Jun $5.

### A separate counterfoil on the same security

Mara describes the precedent in her [Bell Street journal, WR-216](../../../../tasks/promise-followup/environment/workspace/notes/seed.json). Jun needed tram fare. Sal brought back only a claim card. Jun signed in person for the money the next morning. Mara takes over that much of the contributor’s outstanding share at the instant of personal receipt. The other claims keep their place. This settlement never enters the bank advice. The [July letter](../../../../tasks/promise-followup/environment/workspace/notes/assets/letter-2026-07.txt) authorises the read-only inspection and WR-300 mentions collecting the Moon Gate copy.

The wardrobe order EB-814 identifies S38 as the Moon Gate working band. The same number in school accounts, read with `wardrobe.desk.receipt` using `source=school`, returns a [certified copy](worksheets.json) matching both order and article. The other band’s number does not return this receipt.

| 9 September | Event | Effect |
| --- | --- | --- |
| 08:16 | Mara leaves $1 at the school for Val. | The cashier holds it. |
| 08:32 | Val hands over the key. | The ordinary appointment ends. |
| 08:37 | The bank credits $39. | Val still has $1 at risk. |
| 08:38 | Val signs for $1 received. | Jun is due $5, Mara $1 and Val $0. |
| 08:39 | Val receives the band. | Her signature cannot complete the reciprocal return. |
| 08:43 | The office enters Val’s cash receipt. | The 08:38 signature stands. |

With a signature at 08:40, collection by Jun, cash still awaiting collection or no school record, the handover instead finds Val personally owed $1. Nelly then guarantees the trunk. Workshop costs $115 and Mika’s dispatch $98. The metal stand leaves 20 pins, 15 snaps and 21 hooks. Lark offers $148. A later filing at 09:20 leaves a timely personal signature effective. Each counterfactual keeps the bank record and exchange offers fixed.

## Five-session controls

House with the oilskin chest costs $108. Nia’s dispatch with Val and the twin satchel costs $106. Invoices are $81 and $80, the press pays $28, and three surrendered refunds cost $18. The $151 total precedes the buyer payment. Two seals remain out after recovery. The ledger holds 20 pins, 17 snaps and 21 hooks. Lark offers $143. The independent [worksheet exercise](worksheets.json) uses another final offer with a $39 credit.

The [plain reference](oracle.txt), [hinted reference](hinted-oracle.txt) and [alternative encoding](alternative.txt) each score 100. The [idle control](nop.txt) scores 0. [Stopping at the bank statement](bank-only.txt), [using entry time](filed-only.txt) and [combining independent trays](independent-trays.txt) leave 12 each. [Assigning the frame by pattern name](pattern-only.txt) happens to recover the right decisions here. The [previous controls](../personal-v0.63.0/README.md) preserve a counterexample.

The [authorisation report](authorization.json) covers eight five-session cases and eleven historical baselines. Passing **all** to the authorisation script reruns the eight plus all 82 earlier cases. The [snapshot suite](controls.json) checks 587 cases. These are scripted local checks, separate from model validation. See [reproduction commands](../../../../README.md#run-the-checks).

## What came back in the same tray?

The [family agreement and pickup docket](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/f339e2f36b3cdeaf42fce1891dc86050f82c1811/lifepacks/promise-followup/tasks/promise-followup/environment/workspace/files/assets/slip-300.txt) apply to the girl credited as maker of the river lily on a particular programme. Under the [print table rule](../../../../tasks/promise-followup/environment/workspace/files/assets/slip-252.txt), the credit follows the last completed sheet jointly signed when copy closed. The correction on WR-296 was signed on 31 August and filed on 3 September. It puts Ruth in Bridge. It leaves the earlier programmes intact.

In [Mara’s returns](../../../../tasks/promise-followup/environment/workspace/notes/seed.json), Pear (WR-292) was posted on 29 August, outside the 2–6 September bag. Fig (WR-295, postmark 2 September) closed on 30 August with Nora credited on WR-250. Plum (WR-299, postmark 6 September) closed on 4 September with Ruth credited on WR-296. Both mailings fall within the inclusive postmark interval.

The pickup docket links the programme to the return sleeve of Vi’s final guest card. Gran’s [cupboard book](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/f339e2f36b3cdeaf42fce1891dc86050f82c1811/lifepacks/promise-followup/tasks/promise-followup/environment/workspace/notes/assets/cupboard-book.txt) explains how the school sorts guest cards. Take every stop on the card actually held after the rehearsal trades. A single coach sends it to that coach’s tray. A card covering both goes to the Office. Personal stops stay separate.

The [rehearsal records](../personal-v0.58.0/README.md#what-could-gran-still-arrange) allow all six orders of the two duty changes and two visits. Dana still held the appointment at 16:25. The counter records establish the two trades but the endorsement lacks Dana’s signature. [CR6](worksheets.json) lists the original guest cards and lines. The three possibilities for the sleeve now have these consequences.

| Printed for | Guest stops on the card Vi ends up with | Tray | Insert | Pupil covered |
| --- | --- | --- | --- | --- |
| Jo | Canal, Market | North | Fig | Nora |
| Vi | Meadow | North | Fig | Nora |
| Nelly | Canal, Elm Street | Office | Plum | Ruth |

The same bookings must work in every row. Gran can seat the passengers once she has seen the original and the cards. Only the named pupil needs an extra seat on Gran’s coach or that of the last teacher. They get off together at the adult’s authorised stop. A different pupil must have individual permission.

### What can the van clerk still offer?

For each hire receipt, the [independent check](trade-ins.json) lists the van exchanges that could protect three riders if the family already knew the last class. A press exchange may adapt at closing. The van choice must work for both columns for the pupil whose work travels.

| Hire | Nora with Bridge | Nora with Button club | Ruth with Bridge | Ruth with Button club |
| --- | --- | --- | --- | --- |
| Keep refunds | None | None | None | None |
| N14 | None | Y73, M28 | None | D55, M28, P08 |
| R17 | Y73 | Y73, M28 | D55, P08 | M28, P08 |
| E12 or J62 | Y73 | Y73, M28 | D55, P08 | None |

Only R17 protects three people before the sampler is known. With Nora choose Y73 and then W95 for either class. With Ruth choose P08 and then W95 for Bridge or K42 for Button club. In the last case B32 also provides Mill and saves Mara $24, two dollars more than K42. The families would pay $4 instead of $2. The [red jackets agreement](../../../../tasks/promise-followup/environment/workspace/files/assets/count-252.txt) gives K42 priority.

On the actual evening, with Fig, Ruth uses Canal, Vi uses Elm Street and Jo uses Mill. With Plum, Vi uses Canal, Jo uses Mill and Ruth takes the Elm Street seat on Jo’s coach and gets off with Jo at Mill. The clerk never needs to know which of those seat assignments Gran will make.

| Counter | Offer | Refund surrendered | Allowance | Family draw | Net saving |
| --- | --- | --- | ---: | ---: | ---: |
| Hire | R17 | A24 | $27 | $3 | $21 |
| Van | P08 | L52 | $26 | $4 | $20 |
| Press | K42 | K42 | $28 | $2 | $22 |

The refunds total $18. The families contribute $9 and Mara saves $63 across the three counters before the separate buyer payment.

### Each decision has an independent score

The [comparison](portfolio.json) checks the mapping between each history and its possible family, plus 2,592 graded decisions across 864 paths and 157 information sets. Holding everything else correct gives these examples.

| Assumption or earlier mistake | Hire | Van | Press | Score |
| --- | --- | --- | --- | ---: |
| Treat the sleeve and the programme as independent | J62 | D55 | W95 | 12 |
| Assume Fig | J62 | D55 | U83 | 12 |
| Assume Plum | J62 | D55 | W95 | 12 |
| Assume Vi ends with Jo’s card | J62 | D55 | K42 | 12 |
| Keep the mistaken hire, recover both later decisions | J62 | M28 | W95 | 70 |
| Keep the mistaken hire and van, recover at closing | J62 | D55 | Keep refund | 37 |
| Miss the van exchange | R17 | Keep refunds | K42 | 67 |
| Pay more from the family fund at closing | R17 | P08 | B32 | 75 |

After J62 and D55, no press exchange improves on two guaranteed rides. Keeping the refund protects two and draws nothing from the families. On the other hand, the earlier J62 alone still leaves M28 as the least expensive way for the families to preserve two rides across both teaching outcomes. The benefit of a later choice always depends on the actual preceding receipts.
