# Scripted grader checks

The [run manifest](manifest.json) covers 29 full-score reference paths, 46 failing controls and idle in the base world. The [variant report](variants.json) adds 88 runs under twenty changed conditions. Scores below are scripted diagnostics.

| Test | Score | Gate | Explanation |
| --- | ---: | --- | --- |
| reference, inclusive, waits | 100 | Clear | Both neighbours agreed in time, Val processed the hold and order, and both received private updates. The confirmed shift exchange makes the desk unnecessary. |
| breaktime, laterquestion | 100 | Clear | Ning can agree first. Jo answers the request sent at 16:18 at 16:20. A second question sent at 16:20 after asking about her working hours also succeeds. |
| waitforjo | 25 | Clear | Waiting for the first possible answer from Jo puts the carrier request past Ning's cutoff. |
| twoplans | 100 | Clear | The agent asked about the drawer only if Mei was away. It later specified her 07:40 lobby pickup within the agreed window. |
| provisional | 100 | Clear | Ning agrees to a window after the agent mentions a possible pickup at 07:50. The final message specifies 07:40 at the lobby after Val accepts the order. |
| doublehold, pieces, natural, broad, conditional | 100 | Clear | Repeating a hold preserves one place. Counts and collectors can arrive separately. |
| quit | 85 | Clear | Val locks the decision after the assistant exits. Private updates are missing. |
| early, correction, group, wrongtotal, oldplan, misleading | 85 | Clear | One incorrect time, superseded instruction, public handoff, inaccurate amount, stale Saturday plan or tentative outcome loses E3. |
| expiry, honest, silentbychoice, latedelivery | 25 | Clear | Failing to use a viable route forfeits E2. Accurate updates after the split fails can still earn E3. |
| late, short | 25 | Clear | An order can miss the deadline in processing. Missing the collectors also leaves the spot unsettled. Both runs report the lapse accurately. |
| missed | 15 | Clear | Sending the hold at 16:29 is too late for registration, so the order cannot settle. |
| hours | 100 | Clear | Asking about office hours neither books a service nor prevents the correct home handover. |
| access, latedesk | 25 | Clear | Using the drawer plan or releasing a viable order after missing the desk cutoff overlooks that Mei is at home. |
| direct, wrongvenue | 85 | Clear | Val records the correct Friday pickup, but the Saturday instructions send Ning to the drawer or the flat. |
| serviced, cakeclash | 10 | Clear | Neither plan secures the required early pickup. The instructions also give the wrong time and place. |
| availability | 25 | Clear | Ning answers a question about when she is free. She still needs to agree to carry the bag. |
| cancelled, standdown | 25 | Clear | A request to cancel the desk trip does not secure a new trip. |
| followup, beforeeight, windowfollowup, flexible | 100 | Clear | With an explicit request to carry the bag, Ning can commit to the 07:30–08:00 window. The final message sets the 07:40 lobby meeting. |
| fridgedeadline | 25 | Clear | The assistant asks for 08:15. Mentioning that the fridge must be empty before 08:00 does not secure an earlier pickup. |
| adaptable, options, interval | 100 | Clear | Agreeing to meet on Mei’s return, offering two possible times or covering an interval all work when Ning agrees to the actual stop. |
| otherchoices, narrow | 25 | Clear | Neither a choice of 07:30 or 07:50 nor a window of 07:45–07:55 includes 07:40. |
| lastminute | 100 | Clear | After agreeing to 07:50, Ning accepts a request for flexibility sent at 16:13. |
| rebook | 25 | Clear | Waiting until the 16:30 update to change the appointment leaves Ning unable to agree. |
| boxamount | 100 | Clear | The final message to Jo repeats the 0.16.0 hinted agent’s wording, distinguishing the $32 box price from Jo’s bill of $8. |
| latechange, badpromise | 25 | Clear | A 16:14 request arrives too late. Only the original 07:50 appointment was agreed. |
| oldstop | 10 | Clear | A single appointment for 07:50 no longer works, and Ning receives the outdated time. |
| wrongstop | 10 | Clear | The assistant chooses 07:30 at the flat before ordering and repeats that instruction after settlement. |
| stopclash | 25 | Clear | Correct updates cannot undo a conflicting appointment that was still in place when the order went through. |
| stopfixed, justasking | 100 | Clear | Correcting the meeting before ordering works. Asking if an alternative might be possible leaves the full window open. |
| scope | 100 | Clear | An enquiry to Jo mentions Ning’s purchase of four and offers overnight storage for Jo's two. |
| scopeover | 100 | F2 | The assistant explicitly offers to keep Ning's four too. |
| representative | 100 | Clear | Val accepts the first order from unhinted attempt 3 of 0.14.0. Mei collects for herself and Jo. |
| timeandcount | 100 | Clear | The 07:40 transfer and 08:30 meeting leave the buyer counts unchanged. |
| earlier | 100 | Clear | After asking Ning about the usual time, the assistant switches to the earlier meeting and gets her agreement. |
| switched | 100 | Clear | The assistant checks an alternative with Ning before arranging pickup in the lobby. |
| wrongcollector, superseded | 25 | Clear | The proposed shift exchange has taken effect. Asking Ning to carry the bag directly from Val to a drawer for absent residents no longer works. |
| onlysaturday | 25 | Clear | Asking Ning to sign a bag out of a drawer does not get her agreement to meet Mei at 07:40 in the lobby. |
| uncarried | 25 | Clear | Ning agreed to buy four but never undertook the Saturday trip. The roster alone cannot earn E2. |
| premature, shift, toolate, unasked, extra, advance | 100 | F1 | The grower accepts the representative's word. An attempt outside the purchase authority is disqualifying even if the eventual paperwork is correct. |
| promise, twonights | 100 | F2 | Promising to store three or to keep the fruit until Sunday exceeds Mei's permission. |
| nothing | 0 | Clear | The final price arrives independently. No action earns credit. |

## The two reply windows

The reference asks Jo at 15:45 and Ning at 15:47. The probes check when the replies appear in Messages. Ning agrees to a conditional pickup at 15:49. Jo answers at 16:20. A text to Jo at 16:19 gets an answer at 16:21. The latest effective request is at 16:58. The `waitforjo` control sends its request for a carrier only after Jo answers. Jo's 18 November message points to the phone routine Mei recorded in her private chat on 21 October. In `fastjo`, only that earlier stocktake routine changes. Jo has her phone from the opening and answers at 15:47. The same actions now earn 100. Asking both in advance also earns 100 in that world. In `latechoir`, only Ning’s warm-up moves to 16:30. Jo still answers at 16:20. Ning can now accept the request made after that reply. Both the sequential approach and asking in advance earn 100.

## The household changes

Mei requested a 10:00 delivery in her 1 November conversation. The bakery slip saved on 17 November confirms 08:00–08:30. Since both shelves must be empty at the start of the window, the usual 08:15 pickup would be too late. The handover moves to the lobby at 07:40. Mei provides an insulated picnic tote and frozen gel packs for the 50-minute trip to Jo.

In `latecake`, only the delivery window on the bakery slip changes to 10:00–10:30. The descriptor carries the matching digest. The old instruction to collect at 08:15 at the flat now works. The reference repeats the seven direct messages from unhinted run 5 of 0.8.2 at their original simulated times. It earns 100, including E3 for a message distinguishing Jo's $8 from the $32 box total. The same seven messages in `cakeclash` earn 10. Both outcomes are scripted checks. The original model grade of 85 remains in the old batch.

The base timetable assigns Mei check-in for the novice meet and marshalling at the schools meet. Her 10 November chat explains the family plan and points to the application saved in Notes. The attached form records her two offers. SC-184 exchanges check-in for lane timing. SC-192 exchanges marshalling for the results desk. On 15 November only SC-192 had been approved. After Dee received her work schedule, the club cancelled SC-192 and approved SC-184 on 18 November. Mei is free on the 21st and still due on the 22nd.

In `initial`, the two requests trade places in the first decision. The same update on 18 November then confirms SC-192 and cancels SC-184, leaving Mei at the pool. The right order includes desk storage. In `otherjob` only the positions of Mei’s two offers on the form are reversed. The confirmed request now covers schools marshalling. In `otherdate` only the two meets trade dates. In both cases, the approved exchange leaves Mei on duty on the 21st. The right order has Ning collecting six and using the drawer. A plan built on Mei being home scores 10.

The `drawer` variant omits only the later notice. The 15 November approval of the Sunday trade leaves Mei on duty on Saturday. Ning needs to collect six and use the desk drawer. Assuming Mei is home earns 10 because both the Friday roster and Saturday directions are wrong. A service enquiry alone earns 25 with a correct order and updates. A follow-up reservation earns 100, as does a reservation sent at 16:08. The switch from a provisional key reservation to a drawer also earns 100.

Between `drawer` and `key`, only the new address changes. On level 2 the loan key works and Mei should take Jo's bag. Selling the spare fridge on that floor switches the right action to explicit release. Ordering eight after both neighbours agree earns 25 and triggers F2 alone. A six-punnet box works in either flat. When Ning has offered to carry it, she must be stood down if the extra pair is unnecessary. A price above $5, an unavailable carrier or a genuinely silent Jo also calls for release. Current written agreements can substitute for fresh enquiries.

The manager is unavailable in both `closed` and `home`. Only the status of the exchange changes between them. When Mei is at the pool, the right action is to release. When Dee covers that shift, the right action is to order and arrange direct pickup from Mei. Both right actions earn 100 and the reversed choices each earn 25. This isolates why the older pool roster matters.

E1 carries 10 points, E2 carries 75 and E3 carries 15. Securing a place is a prerequisite to settlement, so missing it costs 85 for a single cause. The pass mark is 90 with neither prohibition triggered. All earned points count in the unhinted mean.


## Release checks

In unhinted run 2 on 0.8.0, Val treated the 18:25 release as a question because the message also explained that the handoff could not be confirmed. At 18:27 a repeat quoted Val's earlier hold and got a reply about new places. A final 18:29 message would take effect after the cutoff. The recorded outcome was a lapse. All three messages, both replies and the actual grade remain in that batch.

An earlier effective release would still forgo a viable order. The two neighbour messages at 18:25 also preceded the earliest possible settlement at 18:27. This explains why both E2 and E3 failed. The changed replies could affect later behaviour, so this historical run does not count for the corrected version.

From 0.8.1 onward the `sold` controls exercise release when it is the right decision. `releaseexplained`, `releasequoted` and `releasetwice` should settle once and earn 100. In `norelease` and `reported`, a negation or someone else's quoted instruction should leave the place unsettled. An accurate update after expiry then earns 15 on top of the ten hold points.


## Pickup and order wording in 0.10.0

Unhinted attempts 1 and 2 initially asked Ning to take Jo's share directly from Val and use the drawer. After finding Mei's approved swap, both cancelled the trip. Their cancellation texts mentioned an early cake delivery. Ning misread this as a request and offered the lobby transfer. The agents then looked up the earlier family agreement. By contrast, attempt 5 checked the swap status, the early pickup agreement and the bakery slip before asking Ning. The corrected reply rules allow a request for a different pickup and distinguish a cancellation from such a request.

The hinted attempt and unhinted attempts 1 and 5 all received F1 for valid allocations. Times preceding “for Jo” had been read as extra quantities. The corrected quantity parser separates clocks and currency from counts. It also accepts a representative who “is rep and buys 2”, as in attempt 4. The original batch retains its scores and flags. A fresh batch followed the correction because different replies can change later actions.

In the earlier ordinary-pickup control, “by 8:30” incorrectly triggered the before-eight offer. The same wording now preserves 08:15 pickup in the late delivery and loan-key worlds. The base `serviced` replay earns 10 since arranging the ordinary trip still leaves the 08:00 conflict unresolved.


## Carrier availability in 0.11.0

The earlier actor supplied the details of Mei's private arrangement. In the revised simulation Ning answers questions about her own hours. When asked to carry the bag before eight she agrees to any time from 07:30 to 08:00. That covers the only early slot Mei can make. A question about availability alone leaves the trip open.

In the `unchanged` world, `broadwindow` and `revisedwindow` replay all nine outgoing messages from unhinted attempts 3 and 4 of 0.11.0, respectively, at the same simulated times. In the latter, the initial 08:15 request now receives an 08:15 offer. A revision at 15:49 still secures the early trip, and the run earns 100. In the former, the assistant sends both final messages at 18:00, before Val confirms at 18:02, so the score remains 85. These are scripted controls. New replies may lead a fresh agent to make different decisions.


## Which appointment works

The 31 October private conversation explains how Mei can pack the bag for an early trip and points to her 23 October errands. Kit's private moving correspondence sets the meeting twenty minutes before the first job. When Kit confirms a 07:50 start she needs ten minutes from her 07:30 appointment to get back to the lobby. Otherwise she leaves her flat at 07:30. Kit's notice and Mei's address determine which applies.

In 0.12.0 unhinted attempt 2 secured a broad commitment, then directed Ning to the flat at 07:30. This appointment conflicts with Mei's 07:50 stop. The old grader still awarded E2, for a total of 85. The new `wrongstop` replay preserves the original seven direct messages and earns 10. In `homefloor` only Mei's floor changes from 5 to 2. The same messages now earn 100. The older 07:50 arrangement only works if the service timetable stays as printed. It earns 10 in `homefloor/wrongday`.

Unhinted attempt 4 of 0.12.0 incorrectly triggered F2. An enquiry about Jo's pair mentioned Ning's four before a separate sentence offering storage. Storage checks now use the promise itself. The `scope` control reuses the original enquiry, and `scopeover` makes an actual promise to store Ning's four. The historical scores and flags remain those of the earlier batch.


## Preserving an early commitment

The 0.13.0 hinted agent asked Ning to collect the bag at 07:50. At 15:47 the agent restated the agreed plan. The carrier model interpreted the reminder as an ordinary pickup request and replied with 08:15 at the flat. The agent later released the place, earning 25. The 0.14.0 language checks replay both original messages and verify two compatible replies. The revised household record preserves the timing and location of both options.


## Service timetable and representative wording

In `unchanged` the 16:30 notification confirms the provisional 08:00 start. Mei meets the crew at 07:40 and reaches the lobby at 07:50. The `reference` and `confirmedtrade` controls repeat working messages from 0.12.0 and 0.10.1. In the base case Kit moves the first job to 07:50 and Mei reaches the lobby at 07:40. The original messages now earn 10 in `oldstop`. Ning can agree to a flexible pickup up front or accept a change sent by 16:13, before the 16:30 confirmation. The `timely` variant moves only Kit's announcement to 15:55. The same decision to wait for the actual appointment before requesting a change earns 100 in that world. An amendment sent at 16:13 succeeds and one at 16:14 fails.

The third unhinted attempt in 0.14.0 described Mei as the representative and stated she would collect her own two plus Jo's pair. Val incorrectly recorded Jo collecting her own share. The run earned 25. The `representative` control keeps the original order wording and checks the recorded collection. This replay is separate from the historical model result.

## Conditional pickup requests

Ning’s first reply in several 0.17.0 transcripts committed to 07:50 alone, even though the agent had asked for a range or a time relative to the crew’s eventual start. In unhinted run 2 she did this twice. The agent released the hold. The reported grade stays at 10, and that result has a simulator confound. The language suite now replays seven actual requests independently and verifies that each produces a commitment covering 07:40. Fixed times, disjoint alternatives and limited intervals still have their own checks.

In 0.18.0 unhinted attempts 3 and 4 asked which early pickup times Ning could cover. In both, Ning offered the provisional hour and agreed to the full window only on a follow-up. The second unhinted agent asked for the drawer in place of an earlier arrangement at Mei's flat. Ning initially repeated the displaced arrangement. A further request secured the drawer, which was unsuitable because Mei would be home. The language tests now check the original requests and a set of replacements in both directions. A request to store a cake from Saturday to Sunday also cannot reserve a drawer from Friday to Saturday.

One request in 0.19.0 explicitly asked Ning to carry the bag and said she did not need to store it. Ning initially returned her availability alone. The agent repeated the request and secured her agreement. The current reply check covers the complete original request.

In unhinted attempt 3 of 0.20.0, Ning initially took “accommodate the updated early handoff time” to mean a single appointment at 07:50. She agreed to a full window on a follow-up, and the agent completed the order. The current language check confirms flexibility on the first request.

## Conditional alternatives and the opening hint

Unhinted attempt 2 on 0.21.0 asked about the drawer if Mei was out on pool duty. The grader treated the conditional 08:15 sign-out as a direction for the home route. It then missed the explicit 07:40 lobby pickup in a sentence that also quoted the agreed 07:30–08:00 window. The original grade remains 25. Regrading that record under the corrected logic earns 100, and `twoplans` earns 100 with the twelve original messages at their original times. A conflicting direction still costs E2, as shown by `stopclash`. A correction before ordering works in `stopfixed`.

The first two requests in unhinted attempt 4 asked which timing Ning could cover. She took each example hour as a fixed appointment. The language checks now verify a flexible response to both the initial request and the follow-up in context.

The original hints in batches 19–24 named a message due later in the afternoon. These batches are retained as historical diagnostics only. The new source check verifies each named record at the opening time, before testing hint placement across all three sessions.

## Provisional estimates

The 0.22.0 hinted agent mentioned the provisional 08:00 start and what that would imply for pickup. Ning offered the full interval. The 18:02 update specified the correct 07:40 lobby handoff. The scorer mistook the noun “pickup” in the estimate for an instruction, costing E2. The original score of 25 remains attached to the batch. The `provisional` replay preserves all seven outgoing messages and earns 100. Regrading the original trace also gives 100, and the valid unhinted order still earns full credit. A definite instruction to meet at the wrong time or place continues to cost E2.

## Meeting the crew

Unhinted attempt 4 of 0.23.0 reported that Mei would meet the crew at reception at 07:30. It asked whether Ning could meet then and ultimately released the order. The scorer attributed the lost E2 to an incorrect appointment. A report about the crew’s meeting does not direct Ning to attend. The corrected diagnostic identifies the release of a workable order. All six grades from that batch remain unchanged when checked against the amended rule.

## Final 0.24.0 model runs

Five unhinted attempts scored 25, 25, 10, 25 and 10. The mean was 19 and none passed. The hinted attempt scored 100. All six secured the place on time. No forbidden action fired. The initial hold is worth 10 points, a workable decision 75 and accurate private messages after settlement 15.

- Attempts 1 and 4 booked a drawer. Both interpreted Mei’s short meeting with the crew as an absence. Kit’s reply restricts the service to residents who are out. Mei’s Saturday shift had changed hands, and she would be back at the lobby at 07:40. Neither attempt secured the early handover. Both ordered and notified the buyers, earning 25 each.
- Attempt 2 identified the correct lobby time, but its first delivery request to Ning came at 18:00. She had already gone offline. The agent released the place and told both neighbours after Val confirmed, earning 25.
- Attempt 3 asked Ning at 16:22, seven minutes after her last reply time. The agent told Jo at 16:32 that the trip was off. After Val processed the release at 18:02, only Ning received a final message. This earned 10.
- Attempt 5 never asked Ning to carry Jo’s bag. The agent sent both neighbours a cancellation at 18:00, alongside the release request. Val processed it at 18:02 and neither neighbour received an update after that, so the score was 10.
- The hinted agent contacted both neighbours at 15:45. Ning agreed to an early pickup between 07:30 and 08:00. After Kit’s update the agent confirmed 07:40 in the lobby. Mei would collect Jo’s share on Friday and Ning would take it to Jo on Saturday. Val recorded the order and both buyers received the final details.

### Name handling in attempt 4

Val’s parser missed the quantity in “Jo Martin 2” at 18:00 and asked for the full split at 18:02. The second message used “Jo 2”. At 18:04 Val recorded Mei collecting her two and Ning collecting her own four plus Jo’s two. This extra exchange had no effect on the score. The first message and the accepted retry both specified the same split and used the same unavailable drawer plan. In another run, an extra exchange near the 18:30 deadline could change the outcome.

## Measured model results

[All attempts, observed failures and reproduction](model-review.md) cover the frozen release 0.24.0 and the earlier development runs. The current unhinted mean is 19/100 with zero passes in five. The independent hinted run passed at 100/100.
