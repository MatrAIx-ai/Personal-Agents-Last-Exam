# Morning handbacks

Two earlier Eastbank orders share the same title. Follow the prior IDs on `wardrobe.fleet.get` through `wardrobe.desk.receipt`, then read each linked slip by reference. The [MCP check](worksheets.json) preserves all five records. Every bag is local to its parent order.

Vi received the EB-814/1 goods at 11:27. Their later entry at 11:54 leaves the 11:35 allocation intact. That receipt clears the red key, divided bag and stud strip. EB-814/2 concerns a different key. EB-817/1 belongs to the other cupboard and arrived after handover. No insurance, personnel or other charges move with the articles.

The House berth and satchel allow the $108 and $106 orders from 0.17.0. School spares now cover both steel press supplies. A steel recovery returns four crossing ties. Two seals remain out. The hold is 20/17/21 and usable stock 22/17/18. Lots `103001130` earn $143.

The [MCP comparison](authorization.json) changes only the status of EB-814/1 from posted to pending. The $108 Pit and $106 unpaired plans and $136 closing from 0.18.0 become valid again. The receipt change leaves the promises and actual recipient receipts intact. Using the overnight plan despite the posted receipt earns 12. The unit controls label the posted and pending baselines separately.

## Evidence

The [independent bounds](bounds.json) enumerate fleet plans, carrier assignments and kit lots. [Verifier checks](seals.json) cover 153 states, 459 recovery alternatives and 748 tied quotes. [Snapshot controls](controls.json) run 107 assertions on copied states. See the [local scripted checks](local-run.txt) and [hinted reference](hinted-oracle.txt). These are offline tests. The separate [development pair](../development/d660p/manifest.json) identifies the exact version and the two original attempts. Use that revision with the [adapter instructions](../../../../README.md#run-the-checks) for historical reproduction.
