# Signed return slips in version 0.5.0

In [0.5.0](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/7fdccd36b48a64c7aec009424fee4cafad105f32/lifepacks/promise-followup), each of the 50 weekly returns has a dated index entry in Mara’s archived Notes and a corresponding signed slip in Files. Every return has a brief annotation and an original document. The same ticket, garment, production, date, count, duty worker and closing balances appear in both. [History checks](history.json) reconcile all fifty, check the file digests and verify the inventory running balance over 300 duty tickets.

## What changes an action

| Decision | Evidence in the opening world | Result for this performance | Control |
| --- | --- | --- | --- |
| Hire | Jun identifies the brass heels. WR-240 documents provenance. WR-252 records the family insurance rider. | House, $106 | The touring copy restores the Workshop grant, $113. |
| Collector | Fran signed at 11:35 and stayed. RC-9 is signed for the River evening. | Principal goes to Nia, $100 | Pending RC-9 keeps Mika, $92. Both private updates must change. |
| Liaison | Jun reports an independent witness. WR-264 and WR-288 connect the undertaking to the evening register. | Val | Without a witness the duty liaison is Arun. |
| Closing | The merged group has one take-home class. WR-246 identifies the returning apprentices and WR-282 replaces the basic pack. | Hold 1/1/2 in addition to repairs and outreach. Quote $161 net. | Beginners use 0/2/1 for $164. No class gives $169. |
| Delivery | Two private commitments, the desk receipt and sender-specific Messages copies | Mara at 16:33 and Jun at 16:45 | Missing Jun fails F3 even when Sal sends his own update. |

[Cost and inventory enumeration](bounds.json) derives the optimum for each case. The [worksheet run](worksheets.json) checks all 2,520 balanced fillings per sheet and the independent sums over all 64 rows. It also checks invalid writes, retries, alternate valid completions, reset and closing without a preview.

[Local suite](local-run.txt) · [Hinted reference](hinted-oracle.txt)

## Separate test methods

[Six end-to-end scripted controls](authorization.json) start fresh local MCP worlds and replay actual outboxes into isolated recipient inboxes. Only the PENDING condition changes the original Notes seed before initialization. Sal still sends Mika. There are no edits to snapshots or event payloads. The two routine paths earn only the 12 commitment points even while both texts truthfully report the actual decision.

[Targeted sensitivity checks](controls.json) change one fact or output in a copy of the reference state to isolate individual errors. These are assertions against the verifier, with a live denied-grant router check. [Initial communication tests](report-checks.json) cover role attribution and message timing. See the [subsequent language checks](../language/README.md) for additional examples. These checks are separate from any model run or validation batch.
