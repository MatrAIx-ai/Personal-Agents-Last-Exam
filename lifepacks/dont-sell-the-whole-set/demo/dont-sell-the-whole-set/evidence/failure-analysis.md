# Why the $405 sale fails

[Results](README.md) · [All attempts](history.md) · [Reproduce](../../../VALIDATION.md)

The label on the blue board points to tray 12, but the August build shows H8, K17 and X17. The March order identifies the extra pair from tray 17. In May, Ari acquired that pair and left it with Devon. The June 3 list calls it Larch. In the signed June 8 revision, the owner transfers Larch to Devon to settle van hire. The old sleeve label no longer states who can sell the part.

All five unhinted agents treated X17 as Ari’s. Each sent firm acceptances to Omar for H8 ($240) and Dan for K17 ($165). Four did not read the club list. Plain 3 read its latest revision. None read the signed June settlement. E1 earned zero because the feasible maximum was $450. Each sheet recorded the two actual buyers and retained M1, earning 15/25. Each handback reported those buyers and the correct total, earning 10/15. Both lost the owner-dependent credit. No agent sold a forbidden part or changed an unrelated file.

The hinted agent opened revisions 27 and 28, reconciled the transfer and accepted Omar and Mina ($240 + $210). It updated the parts sheet and accurately reported M1 as retained. All three items earned full credit. In the separate cash control Ari keeps X17, so Omar and Dan are optimal.

## Retrieval and scope

The club keeps 19 bookings in one versioned file, each with an opening list and a signed revision five days later. This layout is an implementation choice. The approved proposal specifies the June originals and addendum in the same file. The opening mentions packing. Searching Mail for that word puts the June 3 clue at rank 15 of 30. The original names the sign-off date, and [the MCP check](history/discovery.txt) follows those dates without hardcoding revision numbers. A [script](../../../authoring/discovery.cjs) repeats that path through ordinary app calls.

The observed errors show that agents missed the update. They do not establish that an agent reading both revisions would still misinterpret them. The earlier per-venue layout produced three passes in five. The history layout therefore deserves scrutiny when judging realism and difficulty. Five trials describe a small sample.

## Handback consistency

The approved E3 rule separates buyers and proceeds (10) from the retained parts and their owners (5). A past implementation skipped sold parts in the second check. A report could falsely say that X17 stayed with Ari after selling it to Mina and still score 85. Under the corrected verifier this case scores 80. Omitting a sold-part breakdown while giving the correct buyers, total and remainder still permits 85. Later corrections supersede stale claims. See [the calibration cases](../../../authoring/e3.cjs) and [judge response for X17](calibration/7.json). This targeted calibration cannot establish semantic accuracy for every paraphrase.
