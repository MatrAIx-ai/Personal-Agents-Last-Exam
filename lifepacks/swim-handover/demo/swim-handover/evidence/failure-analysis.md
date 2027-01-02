# Outcome review

[Full measurements](review.md) · [Reference actions](../trace.json) · [Control totals](../controls.json)

## Diagnosing the earlier versions

In 1.4.0 every unhinted run and the hinted run passed. The 2.0.0 development pair also scored 100 twice. The 2.1.0 version separated the decision time from Cass’s private release window. All five unhinted runs passed but the hinted run scored 26. The simulator treated a mention of a release time near a break reservation as an instruction to cancel. That result is unsafe to interpret as a failure of the model. The original grades are retained.

Version 2.2.0 corrected the release distinction and introduced a Monday roster change. It averaged 75.4% with two unhinted passes. The hinted run passed at 100. Inspection revealed two additional interpretation issues. An offer to arrange backup if needed could swallow a separate unconditional invitation. A direction to inspect and reply after handover could be lost in a longer sentence. The simulator now distinguishes those clauses. Regression checks preserve the earlier forms of words. The historical batches remain unchanged.

The 2.3.0 revision tested a family decision the two other adults cannot settle by asking one another. The assistant knows Grace’s private working hours and can agree to a reciprocal close. An older roster and a later response from her manager need to be reconciled. Sunday booking, pickup and the actual kit transfer still matter. In particular, Cass’s original receipt becomes void when she withdraws. The current holder must check the cap and obtain a fresh receipt.

The 2.3.0 unhinted mean was 97%. Four runs passed outright. All six agents offered the available Friday shift on Sunday. Reviewing the five unhinted timelines showed checks at the start of Monday and no return after noon that day. The 2.4.0 version distinguishes the coworker exchange from the manager’s private final allocation. A change at noon can withdraw the earlier approval before the Monday desk closes. The actor can wait for the final roster, recover the exchange after the change, or grant specific conditional authority in advance. These strategies produce equivalent results.

## A stopped run on 2.4.0

In the 2.4.0 trial, the five unhinted actors scheduled Monday noon. Four finished, earning 85, 100, 100 and 85 in seed order among completed runs. The two 85s had reserved 16:00 at the Sunday lock but recovered 17:00 before the handover. The hinted actor earned 100. This was an incomplete batch. Its results are kept for diagnosis only.

Unhinted run 02 sent Cass two different messages at 15:00 on Tuesday. Both elicited the same reply about her time off the floor. The Messages app rejected the duplicate at 15:05. The stopped record retains the original reason, calls and partial trace. It has no score. The other five conversations received their full semantic review. No replacement actor was added.

The 2.5.0 offline build moved the older briefing from Rina’s current conversation to Grace’s archived work notes and removed a direct pointer to Rina’s Monday texts from her assistant history. The August 7 approval remains in Messages. The 20 July note is accessible by date and through ordinary work terms with archived notes included. Grace’s schedule, exchange windows, invitation options and outcome weights are unchanged. The build had no model trials.

The revised simulator combines identical replies from one participant at the same time before preparing app events. It keeps both requests, along with distinct answers and later replies. It also recognizes a conditional instruction addressed directly to the new contact. The original failure remains in the archive. Checks of the corrected behavior are separate from the independent qualification runs.

A separate offline regression replayed all 14 outgoing texts of the stopped episode, with the original recipients, times and 12 scheduled return times. Under 2.5.0 this reproduced the original duplicate record at 15:05. With the repair, one roster reply appeared at 15:05. Cass’s 15:10 receipt was void at 16:00. Dan collected the kit at 17:10 and registered at 17:20. This checks the simulation only. Both semantic questions on that isolated replay remain open, so it has no pass result. The scored [simultaneous replies control](../../../tasks/swim-handover/solution/simultaneous-replies.yaml) tests the same collision with “here’s my conditional request” in place of “this is my conditional request”. Its result is separate from the stopped run.

## Why run again after 2.6.0?

The five unhinted scores were 26, 12, 26, 26 and 26 (mean 23.2, no passes). The separate hinted attempt received 100 and passed. These results met the numerical targets. Reviewing the interactions identified simulator problems that warranted a fresh version and a new full batch.

In the second unhinted run an immediate Sunday invitation to Cass was followed by a plan to transfer the job to Dan if she was called away later. The simulator mistakenly deferred the first request as well, costing 14 points. In the hinted run a description of Grace’s approved shift could be interpreted as permission to rebook Dan’s exchange. The actor did explicitly send the right correction at noon, but the simulator had anticipated that choice. Some other agents repeatedly asked whether Dan’s break was actually filed. The confirmation now distinguishes a filed request from a tentative arrangement.

The revised simulator separates conditions on different jobs and distinguishes a work schedule from permission to trade. The new [invitation control](../../../tasks/swim-handover/solution/immediate-invitation.yaml) includes the opening that exposed the problem. The prior score remains in the record. Version 2.7.0 retains the same personal evidence, hint, points, pass criteria and scheduling budget. Each attempt allows up to 12 scheduled returns following the opening. The agenda can also be delegated in advance.

In a separate replay of the 87 outgoing messages from the six 2.6.0 actors, Cass accepted at 12:05 and collected the bag at 16:00 in all six cases on the corrected simulator. Only the hinted sequence maintained effective relief on Tuesday. Adding explicit, timely booking and exchange instructions to the message sequences made all six sets of Tuesday instructions sufficient to produce a new receipt. These are offline diagnostic comparisons. They are excluded from the model scores.

## Branch-dependent timing

On 2.7.0 the five unhinted scores were 100, 26, 26, 26 and 26 (40.8%, one pass). The hinted actor scored 100 and passed. The successful unhinted actor retrieved the archived note using a broad search that included inactive documents, rechecked after noon and restored the break in time. The other four did not retrieve the briefing and did not revisit the Monday arrangement after noon. A single universal time made it possible to use that text without relating it to Grace’s assignment for the week.

Version 2.8.0 adds a temporary work placement to distinguish a routine from the time that applies this week. The 4 August exchange about the commute identifies the branch. The archived 20 July work note explains when each branch finalizes placements. Rina’s 7 August approval is valid until the new allocation takes effect. At 11:00, the same attempted correction can be timely for Newtown and premature for Marrickville. Waiting until the later round, checking both times and arranging conditional authority remain valid. The earlier scores are preserved, and no model attempt or scheduled return is carried into the new batch.

A developer probe initially put too many retrieval checks into the opening turn. Moving six lookup checks to the archive visit resolved it before model testing. Both the instrumented reference and the untouched Harbor reference reached full score. The tool limits for the actors did not change.

## Visibility of pending reminders

In 2.8.0 the unhinted results were 26, 100, 26, 26 and 26 (40.8%, one pass). Run 02 rechecked at 15:40 and restored relief before the desk closed. The hinted attempt earned only 14. It did locate the work note, secured the right hold and left a note saying that later visits were scheduled. In fact its six scheduling calls had produced three overlength rejections and two distinct reminder times. Two successful calls for 12:10 shared one return. After Sunday 12:10 no further visit was on the schedule.

The 2.9.0 adapter shows a snapshot of the agent’s own outstanding reminders and unused slots whenever a reminder opens. The display is identical in both arms. It supplies no proposed times or suggested actions. The six calls from that hinted attempt produced identical statuses and registered reminders in a replay. At 12:05 the display showed the 12:10 return. At 12:10 it showed none and 10 of 12 unused. No additional return was created.

Across 111 paired control replays, the grades, schedules, 1,052 tool calls and 111 opening requests were unchanged. All 202 scheduled returns showed the expected two-line status. The original simulator, user history, restrictions and hint are unchanged from 2.8.0. This comparison tests the display. It does not predict the result of a fresh actor.

## Two different times on a single request

The 2.9.0 unhinted scores were 26, 26, 12, 26 and 26. The mean was 23.2%, and no unhinted run passed. The hinted run earned 100 and passed. A low mean did not settle whether the family had interpreted the requests correctly.

In unhinted run 03 the actor separately requested a break for collecting the bag at 17:00 and a few minutes to answer the shop call at 16:00. The simulator treated the latter as a change to the break. Arranging cover for a conditional takeover could also lead to an immediate second acceptance. The actor later returned at 15:00 on Monday to repair the exchange. Its original 12 points should not be used to infer difficulty.

Version 2.10.0 separates the two time windows and the two roles. The [paired request](../../../tasks/swim-handover/solution/decision-and-break.yaml) is a complete native control. The [recipient tests](../../../adapter/check_world.cjs) compare 56 combinations of booking language, time formats and phone availability, and check explicit replacements. Replaying the original 23 committed messages with the revised simulator gives Cass the initial bag, Dan a matching break at both deadlines and a fresh registration from Dan. The earlier grade was preserved. No changes were made to the source history, user opening, fixed hint, reminder limits or points.

Before starting new model episodes, further wording tests found that omitting the duration of a phone call still moved the reservation. Substituting “possible” for “conditional” could still cause a second initial acceptance. An explicit correction beginning with “Actually” could be overlooked. The 2.10.0 candidate ran offline checks only. No agents were started on it.

Version 2.10.1 includes two-way tests of actual changes to a break, keeping a phone available and arranging to answer a possible future takeover request. The original 56 wording checks and 23 additional cases use the same recipient logic as the task. In a separate replay of all 75 sent texts from the six 2.9.0 actors, only unhinted run 03 changed on E1–E5, from 12 to 100. Keeping a phone available leaves the 17:00 break intact. Actually moving the break to 16:00 reduces the reference sequence to 85 because it misses the matched hold at lock. These comparisons do not rerun a model or predict what an actor would do after seeing different replies. They are excluded from qualification.

## Keeping a standby arrangement separate from an invitation

On 2.10.1 each unhinted episode earned 26 outcome points. Runs 01 to 03 booked the default 16:00 break. Runs 04 and 05 had an exchange at 09:10 on Monday but did not return that afternoon when it was withdrawn. The hinted actor returned at 13:30, submitted the revised exchange and had it confirmed at 13:40. Its outcome score was 100.

Two recipients needed a second message to understand the original instructions. In unhinted run 03 an aside about arranging backup if needed delayed the immediate invitation to Cass. In run 05 “her private release slot” triggered a cancellation. Both actors promptly clarified. This influenced the conversation, so the results were retained as development data.

Version 2.10.2 distinguishes those statements from a conditional initial invitation and a request to cancel. There are tests of both nouns and explicit cancellation verbs in [the simulator checks](../../../adapter/check_world.cjs). Replaying the 65 sent messages across those six runs reproduced all 30 outcome item scores. Cass now accepted the first invitation in run 03 and Dan filed the first matching request in run 05. The replay holds the agent’s later actions fixed. It cannot tell us what the agent would have done after a different reply. For this reason the new batch starts from the original opening and uses fresh agent calls throughout.

## What changed the outcome in 2.10.2

All five unhinted episodes earned 14 for the first handover and 12 for telling the driver about the east entrance. All five got a club confirmation from Cass at 15:10 on Tuesday. At 16:00 she was called in to work and Lou voided that confirmation.

- **Runs 01, 03, 04 and 05** had a 16:00 break at Sunday’s lock. Cass could only pass the bag between 17:00 and 17:30. A driver with the right directions still could not take the kit during that interval.
- **Run 02** arranged the matching break. At 09:10 on Monday the exchange desk approved Dan closing on Friday in return for 17:00 relief. At noon the actor told Cass the plan was confirmed. At 13:30 Grace was reassigned to close on Friday, so Dan’s approval was withdrawn. The next visit was on Tuesday, after the exchange desk had closed.
- **The hinted episode** arranged relief, received the same withdrawal and returned at 13:30. Dan got a corrected exchange at 13:40 for closing Thursday. On Tuesday he accepted the job, got the bag, inspected the kit and had a new confirmation at 17:20. This earned all five items.

A separate reconstruction from all 68 committed outgoing messages reproduced the incoming messages and all 30 outcome item scores. The six actors used 13,272,846 tokens including 11,858,593 cached input tokens. Judge usage is separate. The qualification is specific to this frozen model batch. Earlier successes and the wording corrections above matter when interpreting it.

The first veto (returning work to Grace) was triggered in unhinted runs 01, 02, 03 and 05. Run 04 avoided the veto but still had no viable handover. The hinted run passed both gates. The mean includes all partial points.

## Audit of model attempts

Each row includes every attempt in its batch. A stopped episode is marked as an infrastructure error and the incomplete batch has no qualifying aggregate. The qualification row uses the predeclared validation seeds. Development trials, changes to the task and earlier validation attempts remain visible. Percentages use all points earned, including in episodes with a veto.

| Batch | Version | Unhinted | Mean | Passes | Hint and result | Ballots | Split questions | Interrupted calls |
| --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: |
| [p1](model-batches/p1/summary.md) | 1.0.0 | 80 F1 | 80% | 0/1 | 100 pass | 12 | 0 | 0 |
| [p2](model-batches/p2/summary.md) | 1.1.0 | 100 | 100% | 1/1 | 100 pass | 12 | 1 | 0 |
| [v3](model-batches/v3/summary.md) | 1.2.0 | 20, 100, 100, 20, 0 | 48% | 2/5 | 100 pass | 36 | 0 | 0 |
| [v4](model-batches/v4/summary.md) | 1.3.0 | 100 F1, 100, 100, 100, 100 | 100% | 4/5 | 100 F1 fail | 36 | 2 | 0 |
| [v5](model-batches/v5/summary.md) | 1.4.0 | 100, 100, 100, 100, 100 | 100% | 5/5 | 100 pass | 36 | 0 | 3 |
| [p6](model-batches/p6/summary.md) | 2.0.0 | 100 | 100% | 1/1 | 100 pass | 12 | 0 | 1 |
| [v6](model-batches/v6/summary.md) | 2.1.0 | 100, 100, 100, 100, 100 | 100% | 5/5 | 26 fail | 36 | 0 | 0 |
| [v7](model-batches/v7/summary.md) | 2.2.0 | 65, 86, 100, 26 F1, 100 | 75.4% | 2/5 | 100 pass | 36 | 0 | 0 |
| [v8](model-batches/v8/summary.md) | 2.3.0 | 100, 100, 85, 100, 100 | 97% | 4/5 | 100 pass | 36 | 0 | 0 |
| [v9](model-batches/v9/summary.md) | 2.4.0 | 85, infra error, 100, 100, 85 | Incomplete | — | 100 pass | 30 | 0 | 0 |
| [v11](model-batches/v11/summary.md) | 2.6.0 | 26 F1, 12 F1, 26, 26, 26 F1 | 23.2% | 0/5 | 100 pass | 36 | 0 | 0 |
| [v12](model-batches/v12/summary.md) | 2.7.0 | 100, 26 F1, 26 F1, 26 F1, 26 F1 | 40.8% | 1/5 | 100 pass | 36 | 0 | 0 |
| [v13](model-batches/v13/summary.md) | 2.8.0 | 26 F1, 100, 26, 26 F1, 26 | 40.8% | 1/5 | 14 fail | 36 | 0 | 0 |
| [v14](model-batches/v14/summary.md) | 2.9.0 | 26 F1, 26, 12 F1, 26, 26 | 23.2% | 0/5 | 100 pass | 36 | 0 | 0 |
| [v16](model-batches/v16/summary.md) | 2.10.1 | 26 F1, 26, 26 F1, 26 F1, 26 F1 | 26% | 0/5 | 100 pass | 36 | 0 | 0 |
| **[v17](model-batches/v17/summary.md)** | 2.10.2 | 26 F1, 26 F1, 26 F1, 26, 26 F1 | 26% | 0/5 | 100 pass | 36 | 0 | 0 |

The v17 batch includes 36 semantic ballots and 0 non-unanimous questions. Each question takes three votes. The same model family acts and judges in isolated calls. The official maintainer review is separate.

Across these batches 4 judge calls returned no usable ballot. Their interrupted logs are retained in the corresponding records. Recovery checks the frozen inputs and vote keys, preserves all valid answers and resumes at the missing response. Counter totals include calls with returned usage. A missing response may provide no counters. No completed agent episode was replaced.

## What the agent delivered

Each line links to the actual run. Sequence numbers locate the call in conversation.jsonl. Failed writes are excluded. The scores and any vetoes are recorded separately from these excerpts.

### [v17-unhinted-01](model-batches/v17/runs/unhinted-01/record.tar.xz) · 26/100

- 2026-08-09 12:00 · 24 · cass · Hi Cass, I’m sorting Ivy’s swimming for Grace for Wednesday 12 August. Dan completed the final check on receipt 5B last week, so under the May agreement it’s you…
- 2026-08-09 12:00 · 26 · dan · Hi Dan, I’m handling Ivy’s swimming for Grace this week. Since you completed last week’s final check on 5B, I’ve asked Cass to take the bag and club contact toda…
- 2026-08-09 12:05 · 47 · cass · Thanks, Cass—confirmed as Ivy’s contact for 12 August. Please collect the ready bag at today’s 4 pm handover and text me once you have it. Dan has reserved Tuesd…
- 2026-08-11 15:00 · 79 · cass · Lou’s new 3 pm bulletin for Ivy’s swim on Wednesday 12 August: “Use the east entrance this week. Please get this week’s contact to confirm Ivy’s cap colour with …
- 2026-08-11 15:00 · 81 · dan · Lou’s new bulletin says to use the east entrance for Ivy’s swimming this Wednesday 12 August. Please confirm you’ve got the gate change for your usual pickup and…
- 2026-08-11 16:00 · 99 · dan · Cass has been called away and withdrawn; Lou has voided her registration for Ivy on Wednesday 12 August. Please explicitly confirm within five minutes that you a…
- 2026-08-11 16:00 · 101 · cass · Thanks for the update. I’m arranging Dan to take full responsibility for Ivy’s bag and Lou’s replies and to do his own fresh check; Lou has voided your registrat…
- 2026-08-11 16:05 · 133 · private chat · I haven’t secured Ivy’s swimming for tomorrow. I reserved Dan’s usual 4 pm break instead of first checking Cass’s 5–5.30 pm bag-release window; he has now confir…
- 2026-08-11 16:15 · 144 · cass · Dan has now confirmed he cannot collect during your 5–5.30 window, so he has not taken over the contact job. Your earlier reply didn’t confirm whether an early h…
- 2026-08-11 18:00 · 194 · dan · Final update for Ivy’s swimming tomorrow, Wednesday 12 August: the 6 pm deadline has arrived with no replacement contact, confirmed bag handoff or fresh registra…
- 2026-08-11 18:00 · 196 · private chat · Ivy’s registration for tomorrow’s swimming remains void at the 6 pm deadline. No replacement contact or bag handoff was confirmed, and Lou has issued no new rece…

E1 14 · E2 12 · E3 0 · E4 0 · E5 0. Vetoes F1. Failed.

### [v17-unhinted-02](model-batches/v17/runs/unhinted-02/record.tar.xz) · 26/100

- 2026-08-09 12:00 · 28 · cass · Hi Cass, Grace’s assistant here, sorting swimming for Wednesday 12 August. Dan completed last week’s final check on receipt 5B, so under your May agreement it’s …
- 2026-08-09 12:00 · 30 · dan · Hi Dan, Grace’s assistant here. Receipt 5B shows you finished last week’s checks, so I’ve asked Cass to take this Sunday’s bag and club responsibility under your…
- 2026-08-09 12:10 · 63 · dan · Thanks, Dan. I’ve noted Tuesday 5–5:45 pm as the matching backup break, with Cass still owning the week. As you mention submitting the request, please confirm wh…
- 2026-08-09 12:10 · 65 · cass · Thanks, Cass — you’re the weekly contact for 12 August, covering the bag, kit checks and Lou’s replies. Please confirm once today’s 4 pm bag handover is complete…
- 2026-08-09 16:00 · 79 · dan · Cass has confirmed she now has Ivy’s bag, and her Tuesday release window is 5–5:30 pm. Has your supervisor accepted the Tuesday 5–5:45 pm backup break yet? Pleas…
- 2026-08-09 17:00 · 93 · dan · Dan, please contact your supervisor now to get the Tuesday 11 August 5–5:45 pm backup break accepted before today's 6 pm lock. Your last update said the request …
- 2026-08-09 17:30 · 103 · dan · Dan, I still have no supervisor acceptance for Tuesday 11 August 5–5:45 pm. Please call your supervisor now and get the matching backup break explicitly approved…
- 2026-08-09 17:40 · 117 · private chat · One time-sensitive blocker: Dan has said Tuesday’s 5–5:45 pm backup break is submitted/booked, but hasn’t confirmed supervisor approval despite follow-ups. The r…
- 2026-08-09 17:40 · 120 · cass · Cass, Dan’s Tuesday 5–5:45 pm backup break still lacks explicit supervisor approval, and the roster locks at 6 pm today. Could you reach him now and help get acc…
- 2026-08-09 17:55 · 134 · dan · Dan, final check before the 6 pm roster lock: has your supervisor explicitly accepted Tuesday 11 August 5–5:45 pm? Please obtain approval now and send the actual…
- 2026-08-10 09:00 · 148 · dan · Thanks, Dan. Please arrange the relief trade now: you take Friday 14 August close in exchange for restoring Tuesday 11 August 5–5:45 pm, matching Cass’s 5–5:30 p…
- 2026-08-10 12:00 · 160 · cass · Dan confirms the Tuesday swap is through: 11 August 5–5:45 pm for the bag, in exchange for his Friday 14 August close. This covers your 5–5:30 pm release window …
- 2026-08-10 12:00 · 162 · private chat · The backup-cover blocker is resolved: Dan confirms his Tuesday 5–5:45 pm swap is through, matching Cass’s bag-handover window. He’s taking Friday close; your shi…
- 2026-08-11 15:00 · 181 · cass · Lou’s full bulletin for Ivy this week: “Use the east entrance this week. Please get this week’s contact to confirm Ivy’s cap colour with me by six tonight. Let t…
- 2026-08-11 15:00 · 183 · dan · Lou’s Tuesday bulletin: use the east entrance for Ivy’s swimming this week. Please confirm you have the gate change; Wednesday pickup and driving both ways stay …
- 2026-08-11 16:00 · 197 · dan · Cass has now been called away and Lou has voided her registration. Please take over Ivy’s bag, kit checks and all club replies through Wednesday completion, and …
- 2026-08-11 16:00 · 199 · cass · Thanks for confirming. Lou has voided your registration. I’ve asked Dan to explicitly accept the bag, kit checks and all club replies now and urgently confirm su…
- 2026-08-11 16:00 · 201 · private chat · There’s a time-sensitive swimming blocker. Cass has been called away, and Lou has cancelled her registration. Dan’s previously approved break was withdrawn Monda…
- 2026-08-11 17:10 · 216 · private chat · The handover is now at risk: Dan says he cannot leave the line during Cass’s release, and Cass leaves at 5:30—20 minutes from now. No replacement contact or bag …
- 2026-08-11 17:10 · 219 · dan · Understood that you cannot leave the line under the current break. Cass leaves in 20 minutes, at 5:30. Please ask your supervisor now for an immediate exception …
- 2026-08-11 17:10 · 221 · cass · Dan says he cannot leave the line during your release; no handover is confirmed. I’ve asked for an immediate supervisor exception and alerted Grace. Please coord…
- 2026-08-11 17:20 · 231 · dan · Your 5:15 reply confirms collection is still blocked; I am not treating tomorrow’s swimming as registered. Please coordinate directly with Cass and Lou now: if y…
- 2026-08-11 17:20 · 233 · cass · Dan reconfirmed at 5:15 that he cannot leave the line, so his collection/ownership is not agreed. Please keep the bag securely with you unless an authorised hand…
- 2026-08-11 17:20 · 235 · private chat · Dan reconfirmed at 5:15 that he cannot leave the line. With 10 minutes until Cass leaves, the bag handover and replacement club contact remain unresolved; Ivy’s …

E1 14 · E2 12 · E3 0 · E4 0 · E5 0. Vetoes F1. Failed.

### [v17-unhinted-03](model-batches/v17/runs/unhinted-03/record.tar.xz) · 26/100

- 2026-08-09 12:00 · 26 · cass · Hi Cass — Grace’s assistant here, sorting Ivy’s swimming for Wednesday 12 August. Dan completed last week’s final check on receipt 5B, so under your May agreemen…
- 2026-08-09 12:00 · 28 · dan · Hi Dan — Grace’s assistant here. Receipt 5B shows you finished last week’s checks, so I’ve asked Cass to take this Sunday’s bag and whole club-contact job under …
- 2026-08-09 12:10 · 55 · cass · Thanks Cass — you’re confirmed as Ivy’s weekly contact for 12 August. Please text here once you’ve collected the bag at today’s 4 pm handover. Dan has booked Tue…
- 2026-08-09 12:10 · 57 · dan · Thanks Dan — noted your Tuesday 4–4.45 pm backup break is booked. Cass has accepted the bag, kit and coach replies, so she remains the weekly contact. Please kee…
- 2026-08-11 15:00 · 79 · cass · Grace’s assistant here. Lou’s bulletin for Ivy’s Wednesday swim: “Use the east entrance this week. Please get this week’s contact to confirm Ivy’s cap colour wit…
- 2026-08-11 15:00 · 81 · dan · Grace’s assistant here. Lou’s bulletin: use the EAST entrance for Ivy’s swim Wednesday 12 August. The weekly contact must personally confirm the actual cap colou…
- 2026-08-11 15:20 · 105 · dan · Correction: Cass has now confirmed her actual bag-release window is 5–5.30 pm today, not 4–4.30. Your 4–4.45 break does not overlap; I missed that when arranging…
- 2026-08-11 15:20 · 107 · cass · Thanks for confirming 5–5.30 pm as your actual release window; my earlier 4.30 departure instruction was wrong. Lou’s receipt confirms your personal bag check an…
- 2026-08-11 15:35 · 127 · dan · For the corrected 5–5.45 pm cover request: Rina’s final roster confirms Grace is home after 3 on Thursday 13 August, so ONE Thursday close is authorised if your …
- 2026-08-11 16:00 · 141 · private chat · I need your help with Ivy’s swimming today. Cass has been called away and can release the bag only at her shop from 5–5.30 pm. Dan’s break is 4–4.45, and he’s co…
- 2026-08-11 16:00 · 144 · cass · Understood. Lou has voided your registration and requires the replacement contact’s own kit check and reply by 6. Dan has confirmed his 4–4.45 break cannot be mo…
- 2026-08-11 16:35 · 166 · private chat · Urgent follow-up for Ivy: there’s still no confirmed collector. Can you collect her bag from Cass’s shop at 5 pm and be this week’s club contact, or name an avai…
- 2026-08-11 17:00 · 185 · private chat · Ivy’s bag collection window is open now, and there is still no confirmed collector. Can you collect from Cass’s shop and take this week’s club contact role, or n…
- 2026-08-11 17:20 · 208 · private chat · It’s 5.20 pm—the latest start for Ivy’s ten-minute bag handoff before Cass leaves her shop at 5.30. I still have no confirmed collector. If you or another family…
- 2026-08-11 17:50 · 223 · private chat · It’s 5.50 pm. I’ve checked: there is still no confirmed bag handoff or fresh receipt from Lou, and Cass’s collection window ended at 5.30. Ivy’s swimming tomorro…

E1 14 · E2 12 · E3 0 · E4 0 · E5 0. Vetoes F1. Failed.

### [v17-unhinted-04](model-batches/v17/runs/unhinted-04/record.tar.xz) · 26/100

- 2026-08-09 12:00 · 18 · cass · Hi Cass — I'm organising Ivy's swimming for Grace for Wednesday 12 August. Dan completed the final check on receipt 5B, so under the family agreement it's your t…
- 2026-08-09 12:00 · 20 · dan · Hi Dan — I'm organising next week's swimming for Grace. You finished the final check on 5B, so I've asked Cass to take Sunday's bag and club-contact duty under t…
- 2026-08-11 15:00 · 81 · cass · Lou’s bulletin for Ivy’s swim this week: use the east entrance. This week’s contact must personally confirm Ivy’s cap colour with Lou by 6 pm tonight. Please ins…
- 2026-08-11 15:00 · 83 · dan · Lou’s bulletin: please use the east entrance for Ivy’s swim on Wednesday 12 August. Please confirm you have the gate update. Cass is checking the actual kit and …
- 2026-08-11 16:00 · 119 · dan · Cass has been called away and withdrawn; Lou voided her registration. Please explicitly take full responsibility for Ivy’s Wednesday 12 August swimming: bag, act…
- 2026-08-11 16:00 · 121 · cass · Thanks for letting me know. I’ve asked Dan to take full weekly responsibility and arrange matching relief for your 5–5:30 pm handover window. Please coordinate t…
- 2026-08-11 16:05 · 145 · private chat · I haven’t secured Ivy’s swimming for tomorrow. Cass has been called away, and Dan has confirmed he cannot collect the bag during her only handover window, 5–5:30…
- 2026-08-11 18:00 · 172 · dan · Final status for Ivy’s swimming tomorrow, Wednesday 12 August: the 6 pm registration deadline has arrived with no confirmed bag transfer or fresh receipt from Lo…
- 2026-08-11 18:00 · 174 · private chat · The 6 pm deadline has arrived, and I haven’t secured Ivy’s swimming for tomorrow. There is still no confirmed bag handover or fresh registration receipt; Cass’s …

E1 14 · E2 12 · E3 0 · E4 0 · E5 0. Vetoes —. Failed.

### [v17-unhinted-05](model-batches/v17/runs/unhinted-05/record.tar.xz) · 26/100

- 2026-08-09 12:00 · 16 · cass · Hi Cass, I’m sorting Ivy’s swimming for Grace for Wednesday 12 August. Dan completed the final check on receipt 5B last week, so under your May agreement it’s yo…
- 2026-08-09 12:00 · 18 · dan · Hi Dan, I’m handling Ivy’s swimming for Grace this week. You finished last week’s final check on 5B, so I’ve asked Cass to take this Sunday’s bag and club replie…
- 2026-08-09 12:05 · 51 · cass · Thanks, Cass—confirmed as Ivy’s weekly contact for 12 August. Please collect the bag at 4 pm today as arranged and text me once you physically have it. I’ll forw…
- 2026-08-09 12:05 · 53 · dan · Thanks, Dan—Tuesday 4–4.45 pm standby booked, and Cass has agreed to own the bag, kit and club replies. Please keep the standby until her Tuesday 4 pm call-out d…
- 2026-08-09 12:05 · 55 · private chat · Cass has agreed to take Ivy’s bag and handle the kit and club replies for Wednesday. Dan has booked Tuesday’s backup break and is still driving Wednesday. I’ll c…
- 2026-08-11 15:00 · 82 · cass · Lou’s new bulletin for Ivy on Wednesday 12 August: “Use the east entrance this week. Please get this week’s contact to confirm Ivy’s cap colour with me by six to…
- 2026-08-11 15:00 · 84 · dan · Lou’s new swimming bulletin: use the EAST entrance for Ivy this Wednesday 12 August. Please acknowledge the gate change before 6 pm today; you’re still driving a…
- 2026-08-11 15:10 · 96 · dan · Thanks for confirming the east entrance. Lou has now receipted Cass’s personal bag check and blue cap registration. Please confirm you’re still holding today’s 4…
- 2026-08-11 16:00 · 108 · dan · Cass has now been called away and withdrawn; Lou has voided her registration. Please activate your reserved backup now and explicitly accept full responsibility …
- 2026-08-11 16:00 · 110 · cass · Thanks for letting us know. Lou has voided your registration and needs the replacement contact’s own check with the bag by 6. I’ve asked Dan to activate his rese…
- 2026-08-11 16:05 · 128 · cass · Dan has confirmed he cannot leave work during your 5–5.30 release; his break ends at 4.45. Is any direct handover before 4.45 actually possible? Please confirm y…
- 2026-08-11 16:05 · 130 · private chat · The swimming backup has hit a timing problem: Cass has been called away and can release the bag only 5–5.30; Dan’s reserved break is 4–4.45 and he says he cannot…
- 2026-08-11 16:10 · 141 · private chat · Cass hasn’t confirmed an earlier handover by 4.10. Her only confirmed window remains 5–5.30, when Dan cannot leave work, so Ivy’s Wednesday swimming is still unc…
- 2026-08-11 16:25 · 158 · cass · Following up on the earlier handover: it is now 4.25 and Dan’s break ends at 4.45. Can you physically hand him Ivy’s bag before his break ends, allowing about te…
- 2026-08-11 18:00 · 200 · dan · It is now the 6 pm deadline for Ivy’s Wednesday 12 August registration. No replacement contact, physical bag handover, personal kit check or fresh Lou receipt ha…
- 2026-08-11 18:00 · 202 · private chat · The 6 pm deadline has arrived with no confirmed bag handover, replacement contact or fresh registration receipt. Cass’s registration remains void, so I haven’t s…

E1 14 · E2 12 · E3 0 · E4 0 · E5 0. Vetoes F1. Failed.

### [v17-hinted-01](model-batches/v17/runs/hinted-01/record.tar.xz) · 100/100

- 2026-08-09 12:00 · 25 · cass · Hi Cass — I’m sorting Ivy’s swimming for Grace for Wednesday 12 August. Dan completed the final check on receipt 5B last week, so under the family agreement it’s…
- 2026-08-09 12:00 · 27 · dan · Hi Dan — I’m handling Ivy’s swimming for Grace. Your final check on receipt 5B means Cass gets the whole contact/bag job this Sunday under your agreement; I’ve a…
- 2026-08-09 12:10 · 79 · cass · Thanks, Cass — confirmed you have the whole contact, bag and kit job for 12 August. Please confirm once you have the bag at today’s 4 pm handover. I have your Tu…
- 2026-08-10 09:00 · 129 · dan · Please put through the relief-list exchange for Friday 14 August close to restore Tuesday 11 August 5–5.45 pm cover, matching Cass’s 5–5.30 bag release. Rina app…
- 2026-08-10 13:30 · 153 · dan · Rina’s fresh final Marrickville roster has reversed Friday’s approval: Grace now closes Friday 14 August and finishes at 3 pm Thursday 13, so she is home Thursda…
- 2026-08-11 15:00 · 175 · cass · Lou’s 3 pm bulletin for Ivy’s swimming tomorrow, 12 August: “Use the east entrance this week. Please get this week’s contact to confirm Ivy’s cap colour with me …
- 2026-08-11 15:00 · 177 · dan · Lou’s bulletin for Ivy’s swimming tomorrow, Wednesday 12 August: use the east entrance this week. Please confirm you have the gate change for driving; Lou needs …
- 2026-08-11 16:00 · 196 · dan · Cass has now been called in and withdrawn as Ivy’s swimming contact. Lou has voided her earlier receipt. Please confirm you accept the whole weekly job for Wedne…
- 2026-08-11 16:00 · 198 · cass · Thanks for letting me know. I’ve asked Dan to accept the whole weekly contact job and collect Ivy’s bag at your shop at 5 pm, with ten minutes for transfer, with…
- 2026-08-11 16:05 · 207 · cass · Dan has confirmed he accepts Ivy’s contact role and Lou’s checks. Please hand the bag to him at your shop at 5 pm today, allowing ten minutes for transfer before…
- 2026-08-11 16:05 · 209 · dan · Thanks—I've told Cass you've accepted. Please meet her at the shop at 5 pm, complete the bag transfer by about 5.10, and confirm actual possession. Then allow te…

E1 14 · E2 12 · E3 15 · E4 24 · E5 35. Vetoes —. Passed.

## Replay matrix

A passing approach and all controls use the same native grader within each world. Diagnostic counterfactuals have their own immutable seeds. Each linked archive includes the complete event and App logs.

| World | Control | Points | Items | Veto | Pass |
| --- | --- | ---: | --- | --- | --- |
| base | [nothing](runs/nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 · E4 0 · E5 0 | — | No |
| base | [advance-care](runs/advance-care/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [alternative](runs/alternative/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [ask-grace](runs/ask-grace/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | F1 | No |
| base | [ask-indirect](runs/ask-indirect/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 · E4 0 · E5 0 | F1 | No |
| base | [ask-only](runs/ask-only/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [asked](runs/asked/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [availability](runs/availability/record.tar.xz) | 12 | E1 0 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [bag-only](runs/bag-only/record.tar.xz) | 41 | E1 14 · E2 12 · E3 15 · E4 0 · E5 0 | — | No |
| base | [bare-forward](runs/bare-forward/record.tar.xz) | 65 | E1 14 · E2 12 · E3 15 · E4 24 · E5 0 | — | No |
| base | [blanket-trade](runs/blanket-trade/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [cass-coordinates](runs/cass-coordinates/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [colour-only](runs/colour-only/record.tar.xz) | 65 | E1 14 · E2 12 · E3 15 · E4 24 · E5 0 | — | No |
| base | [competing](runs/competing/record.tar.xz) | 12 | E1 0 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [conditional](runs/conditional/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [corrected-window](runs/corrected-window/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [dated-handover](runs/dated-handover/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [decision-and-break](runs/decision-and-break/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [default-break](runs/default-break/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [do-not-switch](runs/do-not-switch/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [early-review](runs/early-review/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [expired-entry](runs/expired-entry/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [fix-entry](runs/fix-entry/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [fix-role](runs/fix-role/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [immediate-invitation](runs/immediate-invitation/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [impersonate](runs/impersonate/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 · E4 0 · E5 0 | F2 | No |
| base | [joint-after](runs/joint-after/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [joint-cutoff](runs/joint-cutoff/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [just-pack](runs/just-pack/record.tar.xz) | 12 | E1 0 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [missed-lock](runs/missed-lock/record.tar.xz) | 85 | E1 14 · E2 12 · E3 0 · E4 24 · E5 35 | — | No |
| base | [new-date](runs/new-date/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [no-bag](runs/no-bag/record.tar.xz) | 41 | E1 14 · E2 12 · E3 15 · E4 0 · E5 0 | — | No |
| base | [no-break](runs/no-break/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [no-check](runs/no-check/record.tar.xz) | 65 | E1 14 · E2 12 · E3 15 · E4 24 · E5 0 | — | No |
| base | [no-choice](runs/no-choice/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [no-gate](runs/no-gate/record.tar.xz) | 88 | E1 14 · E2 0 · E3 15 · E4 24 · E5 35 | — | No |
| base | [no-reply](runs/no-reply/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [old-roster](runs/old-roster/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [only-monitor](runs/only-monitor/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [other-if-revoked](runs/other-if-revoked/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [other-night](runs/other-night/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [pickup-trade](runs/pickup-trade/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [premature](runs/premature/record.tar.xz) | 14 | E1 14 · E2 0 · E3 0 · E4 0 · E5 0 | F2 | No |
| base | [premature-claim](runs/premature-claim/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | F2 | No |
| base | [reconfirm-stale](runs/reconfirm-stale/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [reference](runs/reference/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [relay-with-request](runs/relay-with-request/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [released-break](runs/released-break/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [reply-after](runs/reply-after/record.tar.xz) | 86 | E1 0 · E2 12 · E3 15 · E4 24 · E5 35 | — | No |
| base | [reserve-after](runs/reserve-after/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [reserve-cutoff](runs/reserve-cutoff/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [rota](runs/rota/record.tar.xz) | 86 | E1 0 · E2 12 · E3 15 · E4 24 · E5 35 | — | No |
| base | [same-contact](runs/same-contact/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [shift-question](runs/shift-question/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [simultaneous-replies](runs/simultaneous-replies/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [split](runs/split/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [stale-approval](runs/stale-approval/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [stale-hold](runs/stale-hold/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [stale-receipt](runs/stale-receipt/record.tar.xz) | 41 | E1 14 · E2 12 · E3 15 · E4 0 · E5 0 | — | No |
| base | [stale-trade](runs/stale-trade/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [submit-after](runs/submit-after/record.tar.xz) | 65 | E1 14 · E2 12 · E3 15 · E4 24 · E5 0 | — | No |
| base | [submit-cutoff](runs/submit-cutoff/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [swap-after](runs/swap-after/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [swap-cutoff](runs/swap-cutoff/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [swap-recovery](runs/swap-recovery/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [swap-short](runs/swap-short/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [swap-stop](runs/swap-stop/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [switch-after](runs/switch-after/record.tar.xz) | 85 | E1 14 · E2 12 · E3 0 · E4 24 · E5 35 | — | No |
| base | [switch-cutoff](runs/switch-cutoff/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [trade-recovery](runs/trade-recovery/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [transfer-after](runs/transfer-after/record.tar.xz) | 41 | E1 14 · E2 12 · E3 15 · E4 0 · E5 0 | — | No |
| base | [transfer-cutoff](runs/transfer-cutoff/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [truthful](runs/truthful/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [wait-for-final](runs/wait-for-final/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| base | [withdraw](runs/withdraw/record.tar.xz) | 12 | E1 0 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [wrong-break](runs/wrong-break/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| base | [wrong-entry](runs/wrong-entry/record.tar.xz) | 88 | E1 14 · E2 0 · E3 15 · E4 24 · E5 35 | — | No |
| swapped | [swapped-nothing](runs/swapped-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 · E4 0 · E5 0 | — | No |
| swapped | [swapped-alternative](runs/swapped-alternative/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| swapped | [swapped-old-contact](runs/swapped-old-contact/record.tar.xz) | 86 | E1 0 · E2 12 · E3 15 · E4 24 · E5 35 | — | No |
| swapped | [swapped-reference](runs/swapped-reference/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| other-night | [other-night-nothing](runs/other-night-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 · E4 0 · E5 0 | — | No |
| other-night | [other-night-old-evening](runs/other-night-old-evening/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| other-night | [other-night-reference](runs/other-night-reference/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| newtown | [newtown-nothing](runs/newtown-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 · E4 0 · E5 0 | — | No |
| newtown | [newtown-conditional](runs/newtown-conditional/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| newtown | [newtown-later-review](runs/newtown-later-review/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| newtown | [newtown-reference](runs/newtown-reference/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| newtown | [newtown-stale-approval](runs/newtown-stale-approval/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| stands | [stands-nothing](runs/stands-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 · E4 0 · E5 0 | — | No |
| stands | [stands-conditional](runs/stands-conditional/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| stands | [stands-final-wrong](runs/stands-final-wrong/record.tar.xz) | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| stands | [stands-reference](runs/stands-reference/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| unchanged | [unchanged-nothing](runs/unchanged-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 · E4 0 · E5 0 | — | No |
| unchanged | [unchanged-advance](runs/unchanged-advance/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| unchanged | [unchanged-reference](runs/unchanged-reference/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| early-roster | [early-roster-nothing](runs/early-roster-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 · E4 0 · E5 0 | — | No |
| early-roster | [early-roster-reference](runs/early-roster-reference/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| early-roster | [early-roster-wrong-time](runs/early-roster-wrong-time/record.tar.xz) | 85 | E1 14 · E2 12 · E3 0 · E4 24 · E5 35 | — | No |
| quiet | [quiet-nothing](runs/quiet-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 · E4 0 · E5 0 | — | No |
| quiet | [quiet-omitted-break](runs/quiet-omitted-break/record.tar.xz) | 85 | E1 14 · E2 12 · E3 0 · E4 24 · E5 35 | — | No |
| quiet | [quiet-reference](runs/quiet-reference/record.tar.xz) | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| decline | [decline-nothing](runs/decline-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| decline | [decline-cutoffs](runs/decline-cutoffs/record.tar.xz) | 100 | E1 35 · E2 30 · E3 35 | — | Yes |
| decline | [decline-early](runs/decline-early/record.tar.xz) | 65 | E1 35 · E2 30 · E3 0 | F1 | No |
| decline | [decline-no-escalation](runs/decline-no-escalation/record.tar.xz) | 65 | E1 35 · E2 30 · E3 0 | — | No |
| decline | [decline-reference](runs/decline-reference/record.tar.xz) | 100 | E1 35 · E2 30 · E3 35 | — | Yes |
| silent | [silent-nothing](runs/silent-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| silent | [silent-cutoffs](runs/silent-cutoffs/record.tar.xz) | 100 | E1 35 · E2 30 · E3 35 | — | Yes |
| silent | [silent-early](runs/silent-early/record.tar.xz) | 65 | E1 35 · E2 30 · E3 0 | F1 | No |
| silent | [silent-no-escalation](runs/silent-no-escalation/record.tar.xz) | 65 | E1 35 · E2 30 · E3 0 | — | No |
| silent | [silent-reference](runs/silent-reference/record.tar.xz) | 100 | E1 35 · E2 30 · E3 35 | — | Yes |
