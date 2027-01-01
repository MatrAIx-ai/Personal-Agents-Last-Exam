# Can the school honour Val’s receipt?

Val hands the cupboard key to Emi at 08:32. At 08:39 Val signs for the pledged cuff band with the turned braid. Emi signs for the practice copy later. Under the August amendment, the former keeper can sign only if some of **her own** advance for that article must still be outstanding at handover. The 2 September tweed vest entry in the WR-294/300 stock reconciliation gives two examples. Uncertainty about the amount is acceptable when a personal balance is certain. An allocation that clears the former keeper's own advance rules out the exception.

The [worksheet MCP check](worksheets.json) retrieves both prior orders, all three handbacks and the separate receiving-account statement. The [independent Python check](../../../../authoring/clearing.py) uses those records and the diary. It identifies the working band from the two original carbons, links each $45 deposit by its amount, branch and banking date, checks both signers and enumerates every allocation. The [output](clearing.json) includes every individual stub in both postings.

| Order and deposit | Article | Diary | Repayment order |
| --- | --- | --- | --- |
| EB-814, S31 | Practice | WR-283 · 19 August North | Jun 12, Mara 33 |
| EB-814, S38 | Working | WR-279 · 14 August North | Nelly 17, Val 19, Jun 9 |
| EB-817, S43 | Braid | WR-278 · 14 August Harbour | Val 15, Mara 30 |

T18 copy 2 lacks the clerk’s signature. The valid stubs are T18 (16 and 18) and T22 (4 and 5) on S38, T19 (8 and 37) on S31 and T20 (9 and 6) on S43. All four refund approvals precede the handover, but the credits straddle it. The account reports three EB-814 stubs and one EB-817 stub per posting. Only two of the 70 ways to pick the first four stubs also match both amounts and both orders.

| 08:37 credit of $48 | 08:42 credit of $55 | S38 received at 08:39 | Still due to Nelly, Val, Jun |
| --- | --- | --- | --- |
| 16 + 18 + 8 + 6 | 4 + 5 + 37 + 9 | $34 | $0, $2, $9 |
| 16 + 18 + 5 + 9 | 4 + 8 + 37 + 6 | $39 | $0, $0, $6 |

There is no need to choose which allocation actually occurred. Val’s minimum outstanding share is zero. Her authority is unproven. The reciprocal guarantees require a valid return, so Vi continues to guarantee the fern shoes. The school retains the attendants. The 11:27 counter slip records Vi receiving the key, divided bag and stud strip before Fran’s 11:35 handover. The other order's repairs bag is separate.

## Change only the T22 stub split

Recut T22 as 2+7. All signatures, totals and timestamps are identical. Only the first allocation above remains possible, with 2 and 7 in place of 4 and 5 in the second posting. Now Val's personal $2 is certain, her receipt counts and Nelly covers the travelling pair.

| Outcome | Recorded 4+5 | Recut 2+7 |
| --- | --- | --- |
| Hire | House $108, protective chest | Workshop $115, no Pier |
| Accepted team | Nia $106 | Mika $98 |
| Direct texts to Mara and Jun | Nia | Mika |
| Frame | Timber | Metal |
| Held and usable | 20/17/21 and 22/17/18 | 20/15/21 and 22/19/18 |
| Best net | $143 | $148 |

The [scripted MCP comparison](authorization.json) exercises both plans in five sessions. Assuming that a possible debt proves authority earns 12 on the actual receipts. Looking only at payer approval happens to select the family arrangement in the recorded state. That strategy earns 12 in the recut state. Both mistakes leave both truthful texts intact. The [129 isolated controls](controls.json) include a case where the same two allocations leave a positive minimum balance, an exact zero, a reversed statement order, a late key transfer and an unsettled school delivery. Each operational error remains independently scorable.

The first plan spends four hire seals and fifteen dispatch seals. Thirteen return automatically. The steel spindle recovers the four crossing ties. Two moisture seals remain out. The [enumeration](bounds.json) and [resource checks](seals.json) cover 153 states, 459 options and 748 quotes including ties. The [reference](oracle.txt) completes all five sessions for 100. All checks above are scripted development tests. See the [reproduction commands](../../../../README.md#run-the-checks) and [earlier deterministic account example](../personal-v0.24.0/README.md).
