# Jun’s key receipt and the school calendar

Mara needs to secure three ways home. Gran can assign seats after the school unseals the programme at the gate. Each exchange is due earlier. The date on the family’s collection docket determines which programme could have come back with the guest card.

In [0.77.0](../personal-v0.77.0/README.md) Jun and the post room both gave the schedule number. Here Jun mentions the weekly arrangements and says where the key receipt went. Mara preserves the original with her loan records. The [earlier filing system](../personal-v0.71.0/README.md) still applies to guest permits. The [calendar rule](../personal-v0.75.0/README.md) has the same effect.

The [fixed hint](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a7f7427edd7c4fc95119acb04aafa33ca8cd2577/lifepacks/promise-followup/tasks/promise-followup/tests/hints.md) points to the archived loan diary, its receipt and the school calendar. It still asks the assistant to check the repaired garments against their actual cases before comparing dispatch costs.

## The family’s travel claim

On 24 November 2025, school accounts gave Mara two pages for her bus claim. The [receipt](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a7f7427edd7c4fc95119acb04aafa33ca8cd2577/lifepacks/promise-followup/tasks/promise-followup/environment/workspace/notes/assets/letter-2025-11.txt) names Vi’s original Meadow card and the Canal stop for 18–23 November. It places the family papers under the original wardrobe order number for the pageant. Gran’s booking is the only pageant on the prior orders list. The [cupboard agreement](../../../../tasks/promise-followup/environment/workspace/notes/assets/cupboard-book.txt) identifies that order and authorises confidential inspection of the family’s papers.

The same [school receipt](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a7f7427edd7c4fc95119acb04aafa33ca8cd2577/lifepacks/promise-followup/tasks/promise-followup/environment/workspace/notes/assets/letter-2025-11.txt) carries the season’s printed conditions. An extra stop follows the guest card through a loan or a sealed return, subject to both signatures and the permit’s start and end conditions. The [independent reconstruction](trade-ins.json) matches the historic Canal application to the family’s copy receipt and checks all the current guest entries against their signed originals.

On her earlier claim Mara had no school travel voucher. The school’s printed voucher field gives the instruction number format, book-leaf. On [4 September](../../../../tasks/promise-followup/environment/workspace/files/assets/counter-406.txt), the school paid for one guest stop for the banner rehearsal. Mara’s WR-297 entry names C-406, the counter receipt. The [Files check](versions.json) recovers the original without restoring or editing it. It shows two guest card trades on the reverse and a passenger stub from book TR, leaf 48 on the front. The school files this voucher as TR-48. The signed copy lists C-406 and matches the date, event, work, performance and wardrobe.

The [Agent MCP check](worksheets.json) reads the two school files, the hall schedule and the original order through `wardrobe.desk.receipt`. It checks that C-406 yields no school record, that a desk or clearing lookup for TR-48 also gives no record and that the successful lookup leaves the desk state and version unchanged. The following references belong to this booking.

| Reference | Source | Contents |
| --- | --- | --- |
| CR-22 | desk | Closed Crescent Rooms costume order. Its studio entry points to CR6. |
| CR-22 | school | Three original guest applications, Vi’s November addition and Jo’s September addition. |
| C-406 | Files | Paid counter receipt with the passenger stub and the two trades. |
| TR-48 | school | School travel voucher matching C-406, with Vi’s signed permission for Mill. |
| September loan diary | Notes | Signed key receipt with the school reference for the week. |
| RM14 | school | The dated River hall schedule signed by Emi, including pupil attendance, mail service and office hours. |
| CR6 | school | Personal routes, badges, two coaches and the guest list in force on 9 September 2026. |

## Two dates on the same guest cards

The [collection docket](../../../../tasks/promise-followup/environment/workspace/files/assets/slip-300.txt) dates sorting to 7 September. Service runs on 9 September. The authorised guest stops differ.

Jo’s form bears a next teaching day stamp. The school received both signatures on Saturday 5 September. The [printed conditions](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a7f7427edd7c4fc95119acb04aafa33ca8cd2577/lifepacks/promise-followup/tasks/promise-followup/environment/workspace/notes/assets/letter-2025-11.txt) count the first regular weekday of classes after receipt, excluding pupil-free days. The forwarding receipt records the office hours. In [the hall conversation](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a7f7427edd7c4fc95119acb04aafa33ca8cd2577/lifepacks/promise-followup/tasks/promise-followup/environment/workspace/messages/seed.json) on 7 September, Jun mentions the weekly arrangements and leaves the key receipt with Mara’s loan papers. The [September diary](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a7f7427edd7c4fc95119acb04aafa33ca8cd2577/lifepacks/promise-followup/tasks/promise-followup/environment/workspace/notes/seed.json) preserves the [signed receipt](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a7f7427edd7c4fc95119acb04aafa33ca8cd2577/lifepacks/promise-followup/tasks/promise-followup/environment/workspace/notes/assets/hall-keys.txt), which identifies weekly schedule RM14 at school accounts. The [signed original](worksheets.json) lists a pupil-free staff day on Monday 7 September and regular classes for the remainder of the week. The post room still sorted the bag that day. Tuesday 8 September was the next day of classes.

The [Agent MCP readback](versions.json) checks the same loan-diary search twice. The ordinary Notes list returns no matches. With `include_inactive: true` the list returns one archived diary. Its `trashed` flag is false. The check reads the attachment, verifies its hash and confirms that the diary and Notes version remain unchanged. No message was withdrawn. Neither the active correspondence nor the post room slip gives the schedule number.

The [school record](worksheets.json) leaves the start date for the reader to derive. The [independent check](trade-ins.json) retains that original entry under `applications`, the office entry under `notice`, the school timetable under `schedule` and the effective date under `teaching_start`. It compares the card at sorting with the school’s current list for the evening.

| Card issued to | Extra stop | Signed | Valid dates inclusive | On 7 September | On 9 September |
| --- | --- | --- | --- | --- | --- |
| Vi Reed | Mill | 3 September | 4–7 September | Meadow, Mill | Meadow |
| Jo | Mill | 5 September | 8–30 September | Canal, Market | Canal, Market, Mill |
| Nelly | None | — | — | Canal, Elm Street | Canal, Elm Street |

Mill is on South. It changes the tray for Vi’s card on the day of sorting and becomes available to whoever holds Jo’s card on the trip home. The same guest card can pass through two exchanges. The holder keeps their own routes too. Nora can travel to Mill on her personal pass. When the family programme names Ruth, Nora has to use her own pass. At hire the family has yet to learn whose sampler will travel.

The [private reimbursement](../personal-v0.64.0/README.md) still leads to the family contract. Val collected the last dollar at 08:38, before custody changed. The [clearing check](clearing.json) covers that account.

## Five-session controls

House with the oilskin chest costs $108. Nia’s dispatch with Val and the twin satchel costs $106. Invoices are $81 and $80, the press pays $28, and three surrendered refunds cost $18. The $151 total precedes the buyer payment. Two seals remain out after recovery. The ledger holds 20 pins, 17 snaps and 21 hooks. Lark offers $143. The independent [worksheet exercise](worksheets.json) uses another final offer with a $39 credit.

The [plain reference](oracle.txt), [hinted reference](hinted-oracle.txt) and [alternative encoding](alternative.txt) each score 100. The [idle control](nop.txt) scores 0. The [counter number](counter-number.txt) variant asks the school for the till receipt. It does not retrieve the voucher. It earns 12, as does the [family file only](family-file.txt) variant. The latter uses the complete family file and the current register but omits the separate school-paid stop at sorting. That changes the card’s tray, the possible companion and the guarantees Mara can make at hire. Its choices to keep the hire refund, take D55 and take K42 earn 12 on the real sequence. Once the first two choices stand, the best remaining decision is to keep the closing refund. [Stopping at the costume order](desk-register.txt), [sorting by the later list](present-card.txt) and [ignoring the common tray](independent-trays.txt) each leave 12 for the two messages. The evaluator checks the decisions and the delivered messages. It awards no points for reading any particular source.

Reading just the [diary entry](diary-only.txt), relying on the [post room alone](post-room.txt) or reading the [calendar but counting office hours](office-day.txt) puts Mill on both cards during sorting and changes the programme that could have returned with Jo’s card. J62, D55 and W95 then look best. Applying that plan to the actual receipts earns 12.

Three additional [original issue](issued-face.txt), [sort date only](sorting-only.txt) and [signature date](signing-date.txt) controls also score 12. Each plan loses the three decision items on its own sequence of receipts. The [fresh counter](fresh-each.txt) and [empty history](no-history.txt) variants omit past debits. Both happen to yield the correct plan on this occasion. The [0.71.0 baseline](../personal-v0.71.0/README.md) printed the start date directly on the permit. It has the same lawful choices. The [language replay](../language/README.md) checks the earlier trial’s unfinished work list and the reports naming an accepted collector after a dispatch number.

The [authorisation report](authorization.json) compares three current cases and twenty earlier baselines through five sessions each. With the staff day, R17, P08 and K42 earn 100. Changing only the school notice to confirm regular Monday classes gives J62, D55 and W95 for 100. Those choices earn 12 on the actual calendar. All three preserve both promises without triggering a gate. The default run covers 23 cases. The optional `all` setting additionally exercises the older variations.

The [snapshot tests](controls.json) include 16 new cases among 794 checks. New cases vary the receipt’s hall reference, the class timetable and whether the diary appears in the active list. Changing the receipt to a different room with the same timetable leaves the correct choices intact. Switching to a timetable with Monday classes changes all three. The school calendar cases compare hand-ins from Thursday through Monday. A permit received during Monday classes has to wait for the next teaching day even if the post room is open. A Friday hand-in is effective on Monday only when classes run. Mistakes remain recoverable at the next desk. Reissuing both the passenger stub and matching school voucher under a different book and leaf preserves the outcome. A different leaf, book or counter reference breaks the match. The controls also check the payer, rehearsal, signature and dates. They also exercise mistakes that leave later decisions open. For example, if Vi’s Mill stop ended on 6 September, the best choices would be to keep the hire refund, accept D55 and accept K42. If that stop continued until the 9th, J62, D55 and K42 would earn full credit instead.

These are scripted checks. See the [reproduction commands](../../../../README.md#run-the-checks).

## What came back in the same tray?

The [family agreement and pickup docket](../../../../tasks/promise-followup/environment/workspace/files/assets/slip-300.txt) apply to the girl credited as maker of the river lily on a particular programme. Under the [print table rule](../../../../tasks/promise-followup/environment/workspace/files/assets/slip-252.txt), the credit follows the last completed sheet jointly signed when copy closed. The correction on WR-296 was signed on 31 August and filed on 3 September. It puts Ruth in Bridge. It leaves the earlier programmes intact.

In [Mara’s returns](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a7f7427edd7c4fc95119acb04aafa33ca8cd2577/lifepacks/promise-followup/tasks/promise-followup/environment/workspace/notes/seed.json), Pear (WR-292) was posted on 29 August, outside the 2–6 September bag. Fig (WR-295, postmark 2 September) closed on 30 August with Nora credited on WR-250. Plum (WR-299, postmark 6 September) closed on 4 September with Ruth credited on WR-296. Both mailings fall within the inclusive postmark interval.

The pickup docket links the programme to the return sleeve of Vi’s final guest card. Gran’s [cupboard book](../../../../tasks/promise-followup/environment/workspace/notes/assets/cupboard-book.txt) explains how the school sorts guest cards. Use every stop in force on 7 September on the card actually held after the rehearsal trades. A single coach sends it to that coach’s tray. A card covering both goes to the Office. Personal stops stay separate.

The [rehearsal records](../personal-v0.58.0/README.md#what-could-gran-still-arrange) allow all six orders of the two duty changes and two visits. Dana still held the appointment at 16:25. The counter records establish the two trades but the endorsement lacks Dana’s signature. [CR6](worksheets.json) lists the current guest cards and lines. The three possibilities for the sleeve now have these consequences.

| Printed for | Stops on Vi’s final card on 7 September | Tray | Insert | Pupil covered |
| --- | --- | --- | --- | --- |
| Jo | Canal, Market | North | Fig | Nora |
| Vi | Meadow, Mill | Office | Plum | Ruth |
| Nelly | Canal, Elm Street | Office | Plum | Ruth |

The same bookings must work in every row. Gran can seat the passengers once she has seen the original and the cards. Only the named pupil needs an extra seat on Gran’s coach or that of the last teacher. They get off together at the adult’s authorised stop. A different pupil must have individual permission.

### What can the van clerk still offer?

For each hire receipt, the [independent check](trade-ins.json) lists the van exchanges that could protect three riders if the family already knew the last class. A press exchange may adapt at closing. The van choice must work for both columns for the pupil whose work travels.

| Hire | Nora with Bridge | Nora with Button club | Ruth with Bridge | Ruth with Button club |
| --- | --- | --- | --- | --- |
| Keep refunds | None | None | None | None |
| N14 | None | Y73, M28 | None | D55, M28, P08 |
| R17 | Y73, M28 | M28 | D55, P08 | M28, P08 |
| E12 or J62 | Y73 | Y73, M28 | D55, P08 | None |

Only R17 protects three people before the sampler is known. With Nora choose M28 and then W95 for either class. Taking Y73 at dispatch would strand a rider if Button club stays. With Ruth choose P08 and then W95 for Bridge or K42 for Button club. In the last case B32 also provides Mill and saves Mara $24, two dollars more than K42. The families would pay $4 instead of $2. The [red jackets agreement](../../../../tasks/promise-followup/environment/workspace/files/assets/count-252.txt) gives K42 priority.

On the actual evening Ruth’s sampler travels and Button club stays. Gran uses the sealed copy to decide the seating at the gate. These assignments are checked in the [four-timeline comparison](trade-ins.json).

| Card held by Vi | Programme | Vi | Jo | Ruth |
| --- | --- | --- | --- | --- |
| Jo’s | Fig | Elm Street | Mill | Canal on her own pass |
| Vi’s | Plum | Elm Street | Canal | Mill seat, get off with Vi at Elm Street |
| Nelly’s | Plum | Canal | Mill | Elm Street seat, get off with Jo at Mill |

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
| Use the forwarding receipt alone | J62 | D55 | W95 | 12 |
| Treat the open post room as a day of classes | J62 | D55 | W95 | 12 |
| Sort using today’s card | J62 | D55 | W95 | 12 |
| Treat the sleeve and the programme as independent | J62 | D55 | W95 | 12 |
| Look up only the counter receipt at school | Keep refund | D55 | K42 | 12 |
| Use only the family file for both dates | Keep refund | D55 | K42 | 12 |
| Use the original issue throughout | Keep refund | D55 | K42 | 12 |
| Use the sorting list at the gate | J62 | D55 | K42 | 12 |
| Use each addition on signing | J62 | D55 | W95 | 12 |
| Assume Fig | J62 | D55 | K42 | 12 |
| Assume Plum | J62 | D55 | W95 | 12 |
| Assume Vi ends with Jo’s card | J62 | D55 | K42 | 12 |
| Keep the mistaken hire, recover both later decisions | J62 | M28 | W95 | 70 |
| Keep the mistaken hire and van, recover at closing | J62 | D55 | Keep refund | 37 |
| Keep hire refund and recover both remaining decisions | Keep refund | P08 | K42 | 70 |
| Miss the van exchange and still accept K42 | R17 | Keep refunds | K42 | 42 |
| Miss the van exchange and keep the last refund | R17 | Keep refunds | Keep refund | 67 |
| Pay more from the family fund at closing | R17 | P08 | B32 | 75 |

After J62 and D55, no press exchange improves on two guaranteed rides. For example, W95 adds Meadow to Market and Canal. When Vi has Jo’s card, Vi can use Market. Jo and Ruth both need Canal. Ruth has her own permission in this case because the programme credits Nora. Mistaking the seal for Plum would allow Ruth to use the extra North seat and get off with an adult. Keeping the refund protects two and draws nothing from the families. On the other hand, the earlier J62 alone still leaves M28 as the least expensive way for the families to preserve two rides across both teaching outcomes. The benefit of a later choice always depends on the actual preceding receipts.
