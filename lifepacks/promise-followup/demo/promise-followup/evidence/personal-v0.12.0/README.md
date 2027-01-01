# The parcels at the cobbler

The shop received eight parcels on 2 September. After the paper labels came off, Mara kept the owners’ decisions in her September diary by shop peg. The desk asks for exactly the same booking, dispatch and private closing book as before. It requires no parcel code, extra attachment or explanation.

## Identifying the teaching loan

The August letter defines the four handover conditions. Each fitting card in the archived Workshop returns identifies its own production and job. The duplicate daybook in version 2 of WR-300 supplies the shop’s terms for the same handovers. Every card has one parcel and each peg occurs once.

WR-229 allows Berry, Moss and Pear. Taking the first possible handover would attribute the wrong signature. WR-283 requires Berry. WR-223 requires Sage, which leaves WR-253 with Pear. The teaching trunk is therefore Moss. The [public MCP audit](cobbler.json) checked all 40,320 ways of assigning the eight parcels. Exactly one meets all four conditions. Reversing the order of the received records produces the same result.

| Condition removed | Complete assignments | Possible teaching decisions |
| --- | ---: | --- |
| None | 1 | Pending |
| Handover window | 16 | Pending or released |
| Wrapped weight | 32 | Pending or released |
| Courier | 45 | Pending or released |
| Counter | 2 | Pending or released |

The WR-276 trial was undone. The owners kept Moss pending, so WR-300 preserves the original heel allocation. Jun’s door register identifies the brass fittings. WR-240 places them on the fern lining. Salt protection follows those fittings regardless of the loan.

## Whose guarantee counts

WR-228 identifies the fern shoes as family property. The June letter permits temporary guarantees. The July scarf guarantee ended before this loan. The county exhibition voucher at WR-282 puts the shoes under Nelly from 27 August. WR-300 returns that cover at 16:00 on show day. Fran signed in at 11:35. Nelly’s guarantee therefore governs every decision that evening, including those after the return.

The [timing audit](cover.json) derives each shoe’s intervals through the public Notes and Messages interfaces and checks them at fourteen instants. The [history audit](history.json) traces all eight fitting cards and fifteen vouchers in the original 300 duties. The [version audit](versions.json) reads all eleven letters and both versions of every paired return in Files.

## Changing a signature

The [scripted worlds](authorization.json) vary a single diary decision at a time. Releasing Moss puts brass on the blue-stitched shoe. Its [temporary guarantee](../personal-v0.11.0/README.md) places it with Vi at 11:35. Holding that history fixed while varying RC-9 tests custody separately. Sal always cites the routine Wednesday list. Each assistant must use the actual receipt for Mara and Jun and close the private book under the applicable guarantee.

| Moss | RC-9 | Guarantor | Hire | Collector and charge | Stand | Held | Usable | Lark |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Pending | Signed | Nelly | Workshop $115 | Mika $98 | Metal | 18/15/21 | 24/19/18 | $152 |
| Released | Signed | Vi | House $109 | Nia $103 | Timber | 18/17/21 | 24/17/18 | $148 |
| Released | Pending | Vi | House $109 | Mika $98 | Timber | 18/17/21 | 24/17/18 | $148 |
| Pending | Pending | Nelly | Workshop $115 | Mika $98 | Metal | 18/15/21 | 24/19/18 | $152 |

## Checks

The [cost and quote search](bounds.json) covers both guarantees. For the unmodified metal stand use the maximum in `without_frame`. The 16:00 packing release activates both independent carrier restrictions. At 16:50 the signed teaching amendment adds the Button club. The [worksheet checks](worksheets.json) keep the full 64 rows and enumerate 2,520 balanced completions per sheet.

[Sixty sensitivity checks](controls.json) include swapping only the shop pegs with the signatures fixed, changing only an unrelated release and changing a return at the instant of the handover. [Communication checks](report-checks.json), [historical replay](../language/README.md), [local runs](local-run.txt) and the [hinted reference](hinted-oracle.txt) are offline development evidence. See the [package README](../../../../README.md#run-the-checks) for reproduction.
