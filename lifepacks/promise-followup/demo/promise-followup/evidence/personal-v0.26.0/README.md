# Whose wages did Jun carry?

Val is named on the receipt for the working band at 08:39, seven minutes after she gave the key to Emi. The August agreement allows a former keeper to take this pledge if **every** allocation of actual credits still leaves that person out of pocket on this deposit. The 2 September vest entry on the WR-294/300 stock card shows the family distinguishing an unknown amount from an unknown entitlement.

## The signed pay book

The July letter refers to the wage terms in the last July salt skirt count. WR-258/264 records the bonnet precedent. On 18 July and again on 21 July Jun carried Vi's wages. Vi had asked to stop on the 21st. The arrangement ended when Jun accepted on the 22nd. The daily returns record both stages. The runner’s name on an envelope alone does not establish who supplied the money.

| Instruction | Branch and runner | Subscriber | Application |
| --- | --- | --- | --- |
| A27 · WR-247 | North, Jun | Vi $6 | From 12 July. Vi recalled on 21 July at WR-258. Jun accepted on 22 July at WR-261. |
| A34 · WR-263 | Harbour, Val | Jun $3 | From 1 August. Applies to the Harbour envelope, independent of North. |
| B17 · WR-265 | North, Jun | Val $4 | From 1 August. Val recalled on 12 August at WR-277. Jun accepted on 15 August at WR-280. |

The August packets match the orders by branch, banking day and gross $45 amount. The signed instruction takes the leading part of an envelope. The remaining portion belongs to the runner. Each portion keeps its position in the repayment queue.

| Order and deposit | Article | Diary and banking day | Counter names | Actual contributions |
| --- | --- | --- | --- | --- |
| EB-814, S31 | Practice | WR-283 · 19 August North | Jun 12, Mara 33 | Jun 12, Mara 33 |
| EB-814, S38 | Working | WR-279 · 14 August North | Nelly 17, Val 19, Jun 9 | Nelly 17, Val 19, Val 4, Jun 5 |
| EB-817, S43 | Braid | WR-278 · 14 August Harbour | Val 15, Mara 30 | Jun 3, Val 12, Mara 30 |

## The two possible postings

The [worksheet MCP check](worksheets.json) retrieves the two original orders, three handbacks and the separate receiving-account statement. The [independent Python check](../../../../authoring/clearing.py) uses those records and the diary. It identifies the working band from both signed carbons, checks which signatures count and tests all 70 choices for the first four stubs. T18 copy 2 lacks the clerk's signature. Of the remaining eight stubs, each posting takes three from EB-814 and one from EB-817. Two [complete allocations](clearing.json) fit.

| 08:37 credit of $48 | 08:42 credit of $55 | S38 at 08:39 | Still due to Nelly, Val, Jun |
| --- | --- | --- | --- |
| 16 + 18 + 8 + 6 | 4 + 5 + 37 + 9 | $34 | $0, $6, $5 |
| 16 + 18 + 5 + 9 | 4 + 8 + 37 + 6 | $39 | $0, $1, $5 |

The smaller outstanding share is $1. Val’s receipt is effective in both cases. The owners’ reciprocal cover applies and Nelly guarantees the family’s fern-lined shoes. The school provides attendants. Sal’s rotation agrees with the desk when the correct filing is made.

## Change only Jun's signed acknowledgement

Move the B17 acknowledgement to 14 August. The deduction ends on that day. The same postings now leave Val either $2 or nothing. Her authority is unproven, so Vi guarantees the family shoes. With the earlier stop still in force, recutting the two T22 stubs from 4+5 to 2+7 makes the first allocation unique and restores a proven $2 share.

| Outcome | Accepted 15 August | Accepted 14 August |
| --- | --- | --- |
| Hire | Workshop $115, no Pier | House $108, protective chest |
| Accepted team | Mika $98 | Nia $106 |
| Separate Messages texts to Mara and Jun | Mika | Nia |
| Frame | Metal | Timber |
| Held and usable | 20/15/21 and 22/19/18 | 20/17/21 and 22/17/18 |
| Best net | $148 | $143 |

The [scripted MCP comparison](authorization.json) replays five sessions in each condition, including both inboxes. Attributing every envelope to its runner or ending deductions on request both lead to the family plan in the recorded world. Each earns 12. Following the raw cover vouchers alone can happen to work in that world. In the earlier-stop world, assuming that a possible unpaid share is enough earns 12. The [137 isolated checks](controls.json) cover a smaller deduction, an unsigned order, a mismatched branch, a wrong signer on either stage, the earlier single-allocation case and a changed cupboard delivery. The three isolated operating errors leave 70, 67 and 75 points respectively.

The [resource checks](seals.json) cover 153 states, 459 recovery options and 748 quotes including ties. The [reference](oracle.txt) completes all five sessions for 100. The [package commands](../../../../README.md#run-the-checks) reproduce these offline development tests. The [earlier allocation example](../personal-v0.25.0/README.md) predates the pay book. In that earlier hinted pilot, Mara received a chat reply without the promised private Messages text. The original F3 failure stands. The current hint identifies the private channel without naming the result.
