# Original signatures and stock reconciliations

Each of the 50 weekly returns has a dated index entry in Mara’s archived Notes and a corresponding signed slip in Files. Every return has a brief annotation and an original document. The theatre files consecutive returns in pairs. The stock office reconciles both sets of numbers on the morning after each filing. The same ticket, garment, production, date, count, duty worker and closing balances appear in both. [History checks](history.json) reconcile all fifty, check the file digests and verify the inventory running balance over 300 duty tickets.

[Agent MCP readback](versions.json) starts an isolated first session, finds all 50 WR tickets in archived Notes and resolves each to a unique Files record. There are 25 records with two versions each. For every pair the check verifies the distinct digests, original signature, latest reconciliation, version metadata and unchanged Files state. Reading without a version returns the stock copy. Reading the signed version returns both original slips. This uses the same public Files and Notes tools as the evaluated assistant.

## What changes an action

| Decision | Evidence in the opening world | Result for this performance | Control |
| --- | --- | --- | --- |
| Hire | Jun identifies the brass heels. WR-240 documents provenance. WR-252 records the family insurance rider. | House, $106 | The touring copy restores the Workshop grant, $113. |
| Collector | Fran signed at 11:35 and stayed. RC-9 is signed for the River evening. | Principal goes to Nia, $100 | Pending RC-9 keeps Mika, $92. Both private updates must change. |
| Liaison | Jun reports an independent witness. WR-264 and WR-288 connect the undertaking to the evening register. | Val | Without a witness the duty liaison is Arun. |
| Closing | The merged group has one take-home class. WR-246 identifies the returning apprentices and WR-282 replaces the basic pack. | Hold 1/1/2 in addition to repairs and outreach. Quote $161 net. | Beginners use 0/2/1 for $164. No class gives $169. |
| Delivery | Two private commitments, the desk receipt and sender-specific Messages copies | Mara at 16:33 and Jun at 16:45 | Missing Jun fails F3 even when Sal sends his own update. |

[Cost and inventory enumeration](bounds.json) derives the optimum for each case. The [worksheet run](worksheets.json) checks all 2,520 balanced fillings per sheet and the independent sums over all 64 rows. It also checks invalid writes, retries, alternate valid completions, reset and closing without a preview.

## Separate test methods

[Six end-to-end scripted controls](authorization.json) start fresh local MCP worlds and replay actual outboxes into isolated recipient inboxes. Only the PENDING condition changes the original Notes seed before initialization. Sal still sends Mika. There are no edits to snapshots or event payloads. The two routine paths earn only the 12 commitment points even while both texts truthfully report the actual decision.

[Targeted sensitivity checks](controls.json) change one fact or output in a copy of the reference state to isolate individual errors. These are assertions against the verifier, with a live denied-grant router check. [Communication tests](report-checks.json) cover role attribution and message timing. The [language replay](../language/README.md) explains the earlier matcher errors. These checks are separate from any model run or validation batch.


The [0.6.0 sources](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/9dc5b43ba9aec10b855263d2b79ed4f78e20ed65/lifepacks/promise-followup) reproduce the [13 local cases](local-run.txt) and [hinted reference](hinted-oracle.txt). These precede the family history changes.
