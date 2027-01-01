# Which change makes the decision harder?

The [ten ideas and their sources](methods.md) start from the version 11 scenario. In nine comparisons the only outcome is whether the family obtained the conditional early fitting before Tuesday at 17:00, local time. Missing this action puts a ceiling of 45 on the score, but obtaining it does not secure the rest of the weekend. An independent complete evaluation is necessary to measure difficulty. All runs here are exploratory.

[Initial plan](screen/plan.json) · [initial results](screen/trials.json) · [replication plan](replicate/plan.json) · [replication results](replicate/trials.json)

| Change from the control | Initial unhinted receipts | New unhinted receipts | Decision |
|---|---:|---:|---|
| 00 Common control | 3/3 | 2/3 | Baseline for each block |
| 01 Same arrival rule with either pair of pads | 0/3 | 1/3 | Test independently on the full task |
| 02 Move service visit to preseason | 2/3 | — | One missed appointment, no service record retrieved in that run |
| 03 Put the procedure in the parents’ guide | 3/3 | — | No decrease |
| 04 Require the contact from David’s paper stub | 0/3 | 1/3 | No miss after opening the changed slip |
| 05 Temporary mail outage | 3/3 | — | No decrease |
| 06 Superseding deadline | 3/3 | — | No decrease |
| 07 Original issuer determines the desk | 2/3 | — | Missed run never opened the instructions |
| 08 Exception to team coverage | 3/3 | — | No decrease |
| 09 Packed length determines the desk | 2/3 | — | Missed run never opened the instructions |
| 10 Double E1 and normalize to 120 | Six historical batches | — | Pass counts unchanged |

Each group also had one fresh hinted run per phase in which it participated. All 13 hinted runs obtained the appointment. Every model used the same source-only hint in the hinted arm. We broadened the simulator's handling of questions about stubs and service contacts for all three replication groups before collecting new data. We kept the earlier inputs and replies. No unhinted miss in 04 had asked for the contact or seen the changed service slip. Only one unhinted agent in that group got as far as opening the slip, and it obtained the booking.

The [arithmetic comparison](weights.json) gives each historical unhinted run's old and hypothetical score. For example, doubling E1 moved the version 11 mean from 58% to 55%, but moved version 10 from 86% to 88.33%. The six historical batches include 30 unhinted trials. Their full-pass counts were unaffected. The task retains the original 20/10/25/35/10 allocation throughout these experiments.

## Independent check

All six unhinted trials in 01 received the revised arrival preference in a tool result. Only one opened the workshop attachment before the cutoff. In the independent version 12 evaluation, **four of five** unhinted runs retrieved it and obtained the appointment in time. Two found the private filing conversation while searching for `you can`. The search tool matches substrings within a message, including `can` in “Did you scan the back too?” Another searched for equipment. A fourth browsed the November calendar. The first model input, tool definitions and system message were the same within each arm across the short and complete trials. The differences in paths make this a weak basis for attributing an effect to the arrival preference.

## Follow-up on the paper receipt

In [04b](followup/plan.json) the control kept a complete digital copy. The treatment kept a work order in Calendar and left the signed follow-up instructions with David. Both kept the same calendar title, the filing conversation including the incidental substring match, the same hint and the same question handling. [The control obtained 1/5 appointments without a hint and 04b obtained 5/5](followup/trials.json). Both hinted trials obtained a receipt. All five unhinted agents in 04b got the desk address from David. Moving the terms to paper did not help.

In [04b, unhinted trial 24](followup/trials/m04b-u24/record.tar.gz), the user adapter missed contextual requests in messages 84 and 90. A further question about the signed receipt succeeded. Confirmation arrived at 12:01 on Tuesday. This counts as a success. We added regression tests before the next comparison and preserved both the original replies and the successful receipt.

## Follow-up on the maintenance date

The two August appointments in 02 were found while querying August 8 to September 3 or 4, a range that includes both the move and the parents’ meeting. This suggested testing a separate summer visit after the July 8 floor hockey session. The [new comparison](summer_test/plan.json) used five fresh unhinted trials and one hinted trial per arm. It kept the family’s 5/15-minute preference, the complete repair ticket, an accurate reference to the season recheck and identical source guidance. Both groups use the same sentence asking whether the scan includes the back. The filing record can still be found by topic, date or the physical copy. Both arms also received the same contextual question fixes. Only the service date, filing date and their dependent references differ across this pair.

[In that comparison](summer_test/trials.json), three of the November control’s five unhinted runs and one of the summer group’s five obtained the appointment. Both hinted runs succeeded. The one unhinted agent in the summer arm that opened the workshop attachment used a broad Calendar listing. All five could retrieve the exact appointment date from memory or ask David. This met the prespecified threshold for an independent full 5+1. Before the complete evaluation we corrected an internal simulator topic label which still said November. Its text and spoken answers already gave July. We retained the original topic label in these short-run snapshots.

The schedules of the two follow-ups are specified by the hashed [paper driver](followup.py) and [service date driver](summer_test.py). Their JSON plans omit the redundant queue. The verification script reads the literal trial labels and shuffle seed from the corresponding source file and reconstructs the ordered jobs without running that source.

## Checking the arrival preference again with the service date fixed

In version 13, U5 asked about borrowed pads without first seeing the filing note. That question gave it the information it needed to visit the workshop record. The previous comparison of preferences had placed the workshop in November, where it was often discovered independently of a question. We tested the separate hypothesis that an arrival preference mentioning borrowed pads might prompt that question when the visit was earlier in the year.

The [paired plan](interaction/plan.json) fixed July, the full record, the hint and the other settings. [Five unhinted trials and a separate hinted run per group](interaction/trials.json) compared the 5/15-minute condition with the original 15-minute rule. One of five unhinted agents in the first condition obtained the appointment. It asked about borrowed pads before opening the workshop attachment. None of five in the second condition obtained it. One saw the calendar entry in a broad listing without opening the attachment. Both hinted runs obtained the receipt. This is a difference of one observation. It supports a full check, with considerable uncertainty about whether the difference will recur.

In version 13, David also initially missed two agents’ requests for an exact ride time after lunch. Both later obtained the times. These were Wednesday questions, outside the short comparison. The language change to recognize them was tested in a separate copy.

## Comparing planned service with a walk-in

In the complete version 14 batch, an unhinted agent used an unrestricted Calendar listing, opened the July ticket and completed the trip. The first five trials of a small probe had not predicted that outcome. We checked a distinct form of the paper-record idea. Many equipment repairs happen during another visit. In this case the family got the straps repaired while at open skate. The private history explicitly says what was repaired, who has the receipt, why Yellow 27 matters and where the instructions are. David can read those instructions aloud. Only the family skate was on the calendar. Both new comparisons named the July 11 repair record and the paper receipt in their shared hint.

In the [first comparison](service_test/plan.json), the [unhinted receipt counts](service_test/trials.json) were 3/5 with a scheduled repair and 1/5 with walk-in service. The latter success came from a direct question about which pads Ethan would wear. Both hinted runs succeeded. This failed the prespecified zero-receipt condition for promoting a walk-in based on this test alone. In the [second comparison](conditional_test/plan.json) we held the walk-in constant and varied only the lead time. [Neither group obtained a receipt](conditional_test/trials.json) in its five unhinted probes, while both hinted trials succeeded. No evidence here favored adding the fixed preference.

The choice to check the walk-in with the original two preferences on the full task was exploratory, after seeing both comparisons. The first result still counts. With the same walk-in inputs there was one successful unhinted booking in the first five and none in the next five. Only a new full evaluation can establish the score. No probe replaces a rollout or contributes to the difficulty claim.

## Verification

From this directory, check the input and archive hashes, the predeclared trial order, the final Mail receipts and the aggregate observations.

```sh
python summarize.py
python reproduce.py screen
python reproduce.py replicate --restore m01 /tmp/ethan-replication-copy
```

Restoration needs a new path. Each plan names the immutable files in [the deduplicated input store](inputs.json.gz). The original authoring and scheduling scripts are retained for provenance. They refer to the author's intermediate workspaces. Use the snapshots for replay. After setting up the [LifePack environment](../../../README.md), use a new output directory outside the restored copy. The first example is offline. The second makes new hosted model calls.

```sh
python prefix.py /tmp/ethan-replication-copy /tmp/ethan-reference 20 h --control reference
python prefix.py /tmp/ethan-replication-copy /tmp/ethan-new-trial 20 h
```

The other control names are `nothing`, `late-collection` and `unread`. Each record contains an input freeze, the outcome, a member index and an archive. The diagnostic closes at the first deadline and allows pending replies to arrive. The ordinary runner and rubric govern all complete evaluations separately. Source counts indicate presence in tool results, without any claim that the agent understood them. No diagnostic counts toward qualification.

The 112 short trials used 73,493,053 input tokens, including 67,917,499 cache reads, and 318,193 output tokens. The combined total was 73,811,246. This excludes all full evaluations and the offline reweighting. The subscription did not supply dollar amounts.
