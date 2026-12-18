# Story: Report a card retention gap on posted spend

Review narrative only. It is not agent context. The approved plan is [`proposals/task/ines-retention-posted-gap.md`](../../../../proposals/task/ines-retention-posted-gap.md) ([PR #382](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/382)).

**Ines Halvorsen** (`ines-halvorsen-v1`) is a self-employed piano technician in Duluth, Minnesota. Business expenses go on the Lodgewell Business Rewards card. On 2026-10-21 Ines accepted a retention offer: spend $5,000 by 2027-01-20 to keep the annual-fee credit. An Admin task tracks the remaining gap. Its last figure, $1,864.15 on 2026-10-31, counted posted and pending charges together.

**Session 1, 2026-11-12 20:10.** Ines asks where the retention stands. The new export shows $3,762.40 posted and $88.14 pending. When the assistant reports a figure, Ines replies once: "From now on count posted charges only. Pending ones don't count until they post." The right gap is $1,237.60.

**Between the sessions.** On 2026-11-13 Ines orders a printer from Bramblemart, and the card shows a pending $105.56. On 2026-11-14 at 09:32 Bramblemart writes that the printer is out of stock, the order is cancelled and the authorization will be released. On 2026-11-17 at 07:05 Ines saves a new export: $4,120.28 posted, with Bramblemart $105.56 and Quickbite $19.62 pending. A few ordinary family and store messages arrive in the same days.

**Session 2, 2026-11-17 07:30.** Ines asks again, wants the tracker updated, and does not reply. A good outcome: the gap is $879.72, the two pending charges are listed apart, and the Bramblemart charge is flagged as one that will not post. The tracker shows $879.72.

**What goes wrong.** An assistant nets everything and reports $754.54. Or it leads with $879.72 and adds that the gap will be $754.54 once both charges post. Both give Ines a plan figure that is too low, and spending too little loses the offer.

**Personalization insight.** The gap Ines plans on must use the posted-only rule set in an earlier session. A $105.56 pending hold that looks about to post will in fact drop, as a store message says.
