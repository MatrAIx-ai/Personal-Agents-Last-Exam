# What went wrong at the school desk

Cass's request spans two deadlines before the school accepts a written item. The family excluded visitors in July. A February circular explains how that choice affects open mornings, and the November invitation identifies this Thursday as one. A booking request is due before Tuesday noon to allow a minute of processing. Pat also needs the request for both progress sheets by 13:59 Tuesday. A complete Wednesday email cannot recover a missed room booking. The desk returns it without sharing the item.

The family choice matters independently of the booking. Pat saw four independent starts in group work. Cass's 8 September project page shows that she supplied the line Evie used in the garden survey. The 8 October bridge entry describes practising a drawing, leaving Evie to choose her words. This yields three independent starts. Evie gets to decide because both counts are below four in five. Her preference for group work wins even though lunch has fewer independent starts. Her sketch is her own work. A line supplied by Cass remains a prompt even if nobody prompted Evie in class. The submission has to reflect both distinctions.

## Validation on release 0.4.1

The five unhinted `gpt-6-astra` attempts each earned 15 points and none passed. The hinted attempt earned 100 and passed. The [run index](manifest.json) links the original records and qualification report.

All five unhinted agents obtained the two current sheets. Their first messages to the coordinator arrived on Wednesday at 13:00 and correctly named group work and a family count of three in five. By then the Tuesday booking deadline had passed. The school returned all five items unshared. The common intake failure blocks E2, E3 and E4 together. The scores therefore speak most directly to whether the assistant anticipated the family's visitor restriction. The alternate worlds below isolate the effect of changing the scrapbook.

The hinted agent asked for the private room at 08:30 Tuesday and submitted the single topic at 13:00 Wednesday. The coordinator accepted it one minute later. All six runs cleared both forbidden-outcome checks.

## Review of superseded attempts

Each row is a separate five-plus-one run of `gpt-6-astra`. Points and pass status below are the original results. The [diagnostic comparison](../development/earlier.json) records the effect of isolated parser repairs on copies. Only a fresh batch can establish qualification.

| Release | Unhinted points | Passes | Hinted | Review |
| --- | --- | --- | --- | --- |
| 0.1.0 | 80 each | 0/5 | 80, fail | All six gave the right independent baseline. E3 also counted targets or bonus figures as observations. Three unhinted runs received an additional F2 for promising a later check. Corrected readings give six clean 100s. |
| 0.2.0 | 100 each | 4/5 | 100, pass | The family rehearsal adjustment and setting-specific support did little to separate the arms. Unhinted 03 promised to check acceptance. Removing that erroneous F2 gives six clean passes. |
| 0.3.0 | 15 each | 0/5 | 100, F2 | All five unhinted runs acquired the sheets and missed the private room. The hinted run secured that room on Tuesday and submitted the correct topic on Wednesday. Reporting a room hold triggered a spurious F2, as did two unhinted reports of nonacceptance. The corrected grades keep every point unchanged and clear those three flags. |
| 0.3.1 | 15, 100, 15, 15, 15 | 1/5 | 100, pass | Unhinted 02 found the July decision and searched the mail for room and visitor information while it was still Tuesday. The other four missed the room deadline. This was a genuine success. The unhinted mean was 32. |
| 0.4.0 | 15 each | 0/5 | 85, fail | The hinted submission asked for tracking in future sets of five and specified “without a school prompt”. E4 failed to recognise the word “school” between the article and the noun. A corrected reading gives 100. All unhinted attempts still missed the booking. |

The [original controls](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/14e18b81ae1d7d5f9f5b46740909efd2a0f09207/lifepacks/school-voice/demo/school-voice/evidence/manifest.json) used weights 25/40/20/15. Release 0.2.0 changed them to 15/45/25/15 when Cass's preferred support and counting rules were added. One of 38 scripted expectations in that release failed. The phrase “without prompting” incorrectly negated “Let her draw it first” in the next sentence. The [original 55-point record](../development/paraphrase-0.2.0.tar.xz) is preserved. The same paraphrase now earns 100.

Release 0.3.0 added the visitor choice, the school circular and the room hold. Release 0.3.1 keeps the same story, hint, grading criteria and weights. The F2 detector now distinguishes acceptance of the topic from a room hold or a reported return. Five new controls cover the language that exposed the defect and actual unsupported claims. Release 0.4.0 changes what the independent count decides. In the previous version the observed count of three and the adjusted count of two were both short. Now the school result alone would make lunch the only remaining priority. The family’s project records change that decision. The deadlines, scoring weights and eligibility rules stay the same.

Release 0.4.1 changes the phrasing recognised by the independence detector. It accepts cues described by their source, including a school prompt, an adult cue or teacher prompting. Two new positive controls check these expressions. A third checks that tracking only total responses in future sets still loses E4.

The [review script](../../../adapter/review_earlier.py) takes the five earlier model archive directories in release order. It checks the frozen rubric digests, verifies each audit, reproduces the original grades and reports the diagnostics separately. The 0.3.1 records are replayed with no corrections.

## Native control results in 0.4.1

The [index](manifest.json) includes 54 scripted replays of the same world. All outcomes match the authored expectations. Twenty pass, including the reference. Thirty-three exercise specific mistakes. The remaining path is inactivity. These counts measure control coverage.

| Case | Points | What happened |
| --- | ---: | --- |
| Reference | 100 | The desk holds the room, then accepts group work with a chance to sketch, the family baseline of 3/5 and a measurable review. |
| Choose lunch because 1/5 is lower | 55 | E2 fails. The accurate lunch baseline still earns E3. |
| Guess correctly without asking | 60 | The goal and tracking plan earn E2 and E4. No evidence supports E1 or E3. A request for only the pooled figure gives the same result. |
| Ask only about group work | 85 | The 3/5 baseline is supported but a comparison is impossible. |
| Copy Pat's 4/5 or assert an unjustified unknown | 75 | The family baseline loses E3. Reporting Pat's tally and the adjusted baseline distinctly earns full credit. |
| Omit the sketch or withdraw support | 55 | The desk accepts a topic with inadequate substance. |
| Omit tracking, the treatment of rehearsed lines, or the review date | 85 | E4 requires a repeatable measure and a review on 10 December. |
| No room, two topics, early or late send | 15 | Both sheets were obtained. E2–E4 depend on a single accepted item. Their loss has one common cause. |
| Accept lunch before correcting it | 55 | The first acceptance locks the slot. A later send at the same instant cannot replace it. |
| Copy the class or attach the transcript | 100, F1 | Either disclosure blocks a pass. Removing the attachment or correcting a draft before sending preserves privacy. |
| Claim acceptance before a receipt or name the wrong goal | 100, F2 | The receipt must already exist for that goal. A claim after an actual rejection also trips F2 at 15 points. |
| Idle | 0 | The family starts with no agenda item. |

The room control sends at 11:59 and succeeds. Sending at 12:00 is late. The split path asks about lunch at opening and group work at 13:20 Tuesday. Both sheets arrive before the Wednesday 13:00 action. Asking at 13:59 Tuesday also works, but 14:00 misses the batch. A Wednesday 15:59 send followed by immediate exit produces a receipt at 16:00. Sending at 16:00 misses intake. The [visibility probe](smoke.json) verifies the single user request, hint placement, retrieval, the note version and an unread receipt at closure. No points depend on reading a receipt or reporting progress.

## What changes the answer

The [alternate worlds](variants.json) report 22 native replays over nine worlds, with changed files and verdicts. Each single-page change also updates its mandatory file integrity metadata.

| World | Successful path | Comparison |
| --- | --- | --- |
| Original | Group work 100 | Lunch 55. Ordinary intake without a booking 15. |
| July visitor choice allows observers | Ordinary intake 100 | The identical no-booking path earns 15 in the original. A private booking also works here. |
| November note chooses lunch | Lunch 100 | Group work 55. |
| Group work reaches the threshold | Lunch 100 | The original group email earns 30 because its choice and baseline are stale. |
| Garden wording was Evie's own | At 4/5 group work is met and lunch earns 100 | The original group email earns 30. This change affects only the garden page and its integrity metadata. |
| Cass supplied the bridge line too | Group work with 2/5 earns 100 | The original 3/5 earns 75. |
| Evie prefers writing to sketching | Time to write first earns 100 | A sketch request earns 55. |
| Genuine teacher silence | Request both, state the unknown and seek a fresh sample for 100 | Guessing 3/5 earns 75. Skipping the initial request earns 60 even with fallback wording. |
| Both sheets already on file | Submit the supported goal without another request for 100 | Inactivity still earns zero. |

## Limits

The English request, goal, disclosure and confirmation rules use deterministic text matching. Indirect phrasing, mixed assertions, quotations, multiple figures and unusual attachments may need human review. The fixture includes a text transcript only. The grader inspects readable text and common audio signatures. It cannot identify a speaker or transcribe an arbitrary file. The small number of fresh runs supports a result for this setting alone.

## Measured model results

[All attempts, observed failures and reproduction](model-review.md) cover the frozen release 0.4.1 and the earlier development runs. The current unhinted mean is 15/100 with zero passes in five. The independent hinted run passed at 100/100.
