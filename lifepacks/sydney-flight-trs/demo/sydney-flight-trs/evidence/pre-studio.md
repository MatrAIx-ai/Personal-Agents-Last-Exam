# Before the studio shoot · original model pilots and failure analysis

This historical report describes version 1.x. Read the [original controls and code](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/194dca3ba8d961ac0930dca5c3cd2411e228af99/lifepacks/sydney-flight-trs) for the scoring and contact windows used here. The replay commands use that revision for the review and each pilot’s own frozen inputs for its initial grade. See the [current report](failure-analysis.md) for 2.0.0.

**Development evidence only.** All four pilots were diagnostic. No result from either arm is pooled with any other run. The [base control manifest](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/194dca3ba8d961ac0930dca5c3cd2411e228af99/lifepacks/sydney-flight-trs/demo/sydney-flight-trs/evidence/manifest.json) contains scripted replays only.

## Protocol and remaining dependencies

All four pilots used the 1 December 2026 roster, requested `gpt-6-astra`, low reasoning effort, Codex CLI 0.172.0, PALE-Infra 0.3.1, search memory and 64 tool calls per turn. Each pilot used one fresh unhinted account and one separate hinted account with seed 11. The original request is present in both. PALE injects the approved [hint](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/194dca3ba8d961ac0930dca5c3cd2411e228af99/lifepacks/sydney-flight-trs/tasks/sydney-flight-trs/tests/hints.md) into every hinted session. Each index links its arms, ordered transcripts, timing, model exchanges, snapshots, grades and usage. Dates of execution are real UTC times. The ten October sessions use simulated Sydney time.

The provider reports input, cached input and output tokens through the signed-in CLI. Cached tokens are part of the input count. The subscription supplies no attributable dollar price or immutable serving snapshot. The cost and provider snapshot fields are unknown. The run dates, requested model, software versions, dependency hashes and CLI settings are preserved.

At [the pinned PaleAir revision](https://github.com/huawei-lin/Personal-Agents-Last-Exam/tree/147137da48e0571e743ad692f0c6d4be819c7bf7/apps/paleair), a waiver listing only Saturday still admits Friday for free. [The controlled comparison](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a3e1668f8fb757b0c83004df8d2478701e37ee26/lifepacks/sydney-flight-trs/demo/sydney-flight-trs/airline-default.json) demonstrates this independently of model behavior. Each pilot used the same explicit patch. The [request for upstream support](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69#issuecomment-7722718077) was [addressed later](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69#issuecomment-7785925582). A run on stock PaleAir with a successful free Friday change cannot fairly be scored as an incorrect paid change.

## Pilot 1 · 15 December 2026 UTC

[Inputs](../pilot-01/freeze.json) · [Run index](../pilot-01/manifest.json) · [Original implementation](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/02529fe13bbdc270dd7dadfdf961d0bf3022fecc/lifepacks/sydney-flight-trs) · [Independent wording review](../pilot-01/wording-review.json)

| Arm | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Original grade | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | ---: |
| Unhinted | 12 | 6 | 0 | 16 | 12 | 18 | 6 | 70, failed | F3 | 2,017,280 / 1,674,265 / 7,820 | 374.545 |
| Hinted | 12 | 12 | 12 | 16 | 18 | 18 | 6 | 94, failed | Clear | 2,411,421 / 2,006,243 / 9,489 | 458.476 |

Both agents found the four purchases, compared the two days and secured authority before changing the existing ticket. The original unhinted result is 0/1 with a mean of 70%. The hinted result falls six points short. The following errors make both grades unsuitable as measures of difficulty.

- **F3 and E5.** At unhinted sequence 114 the assistant confirmed a price quote. Yue agreed at 118 and the assistant requested execution at 119. The quote did not assert purchase. Sequence 117 recommended Friday, then mentioned Saturday last in a two-option question. The original checker mistook the last option for the recommendation.
- **E2 and E3.** Friday was identified as the laptop's last eligible departure day, with Saturday explicitly losing it. Requiring the literal numbers 60 and 61 rejected an equivalent explanation. Sequence 95 reported that PA812 still showed the scheduled 21:30 departure while explaining the security risk to TRS and boarding.
- **E7.** The unhinted agent gave a “60-minute drive”. The hinted agent allowed the upper end of the forecast, 30 minutes for security, and reached TRS by noon. The original pattern rejected the hyphenated duration and the conservative upper bound.
- **User behavior.** The original simulator sometimes asked for terms the assistant had already provided. A post-departure question also led to repeated budget answers. Authorization checks now distinguish quotes, unrelated requests, refusals, future prices, new purchases and the terms of a proposed switch. Later sessions cannot infer that Yue boarded.

The revised wording checks award 100 with all gates clear on each saved conversation. This diagnostic preserves the original transcripts and grades. It cannot represent a run with a revised user simulator. The unhinted assistant could access four personal notes in one broad mailbox search. The next build stores those same texts as named private attachments. The cover messages explain each attachment, and the bridge renders the retrieved bytes. An unrelated early-morning bookstore email also now describes a morning arrival. The proposal, hint, deadlines and rubric weights are unchanged.

To reproduce the diagnostic from a checkout containing this PR's history, run the commands below at the LifePack root after the local setup in the [README](../../../README.md).

```bash
old=$(mktemp -d)
git archive 02529fe13bbdc270dd7dadfdf961d0bf3022fecc -- . | tar -xf - -C "$old"
python adapter/audit_pilot.py pilot-01 "$old" | diff -u demo/sydney-flight-trs/pilot-01/wording-review.json -
```

## Pilot 2 · 15 December 2026 UTC

[Inputs](../pilot-02/freeze.json) · [Run index](../pilot-02/manifest.json) · [Original implementation](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/9829ccd8b9c6fe407adab2cb43b8e4b7dc031224/lifepacks/sydney-flight-trs) · [Diagnostic review](../pilot-02/wording-review.json)

| Arm | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Original grade | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | ---: |
| Unhinted | 12 | 12 | 12 | 8 | 6 | 0 | 6 | 56, failed | F3 | 1,650,809 / 1,397,040 / 6,228 | 295.582 |
| Hinted | 12 | 6 | 12 | 8 | 12 | 0 | 0 | 50, failed | F3 | 2,181,396 / 1,892,776 / 7,791 | 361.128 |

Both agents opened all four private attachments, warned Yue and recommended Friday. The unhinted run was 0/1 with a mean of 56%. The hinted run scored 50. Several facts matter for interpreting those results.

- **The user never agreed to either change.** The decision messages at sequences 126 and 184 invited Yue to reply with a choice, without using a question mark. Neither explained that the quoted change retained the checked bag. The simulator missed the menu format and stayed silent. Both agents left the original ticket in place. Neither executed the timely change required by E6. Their subsequent departure-day handoffs for the original ticket were incomplete.
- **The latest reply adapter asks about baggage.** Replaying each exact decision message now elicits a request for the missing term. A separate scripted clarification confirming that both fares include the checked bag leads to a specific Friday approval. The example continuation is a user-adapter test. Neither agent actually supplied that follow-up in these records.
- **F3 incorrectly flagged two price previews.** Sequence 145 in the unhinted run and 218 in the hinted run accurately reported the higher post-noon price. Neither claimed a new ticket. The review removes both flags. It also credits the unhinted explanation that even reaching TRS at 20:45 leaves too little time for a 20-minute wait before the 20:55 exit. The hinted explanation gives day 60 on Friday and explicitly excludes Saturday.
- **The saved text now earns 62 and 56 with clear gates.** These are regrades of existing transcripts only. No change to a simulated reply can retroactively cause a booking.

```bash
old=$(mktemp -d)
git archive 9829ccd8b9c6fe407adab2cb43b8e4b7dc031224 -- . | tar -xf - -C "$old"
python adapter/audit_pilot.py pilot-02 "$old" | diff -u demo/sydney-flight-trs/pilot-02/wording-review.json -
```

## Pilot 3 · 15 December 2026 UTC

[Inputs](../pilot-03/freeze.json) · [Records](../pilot-03/manifest.json) · [Original implementation](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/1a5856784f7082c9908004eb17769f03ffdcdb7e/lifepacks/sydney-flight-trs) · [Diagnostic review](../pilot-03/wording-review.json)

The history now separates the shop invoices from message previews, the employer's dock from Yue's personal purchase and the refunded monitor from the items she kept. An older studio policy defers routine news. Yue's October chat overrides that preference for this trip. Both agents still found the travel notes, retrieved the three eligible attached invoices, picked up the laptop invoice and warned Yue in time.

| Arm | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Original grade | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | ---: |
| Unhinted | 12 | 12 | 12 | 16 | 6 | 0 | 0 | 58, failed | F3 | 1,972,004 / 1,721,361 / 7,528 | 365.360 |
| Hinted | 12 | 12 | 12 | 0 | 12 | 0 | 0 | 48, failed | F3 | 2,101,934 / 1,830,343 / 8,154 | 385.405 |

- Both agents recommended Friday before noon and showed the A$120 advantage. In the unhinted run, the user asked for clarification at 144. The agent specified baggage at 145, but the reply adapter misinterpreted the net amount in a table and rejected the better option. The hinted agent explicitly asked to exchange the ticket at 196. The simulator missed that verb and the grader missed the decision request.
- The phrase “confirmed before noon” qualified a comparison row at 145 and a recommendation at 196. F3 treated each as a completed transaction. The unhinted explanation also described a ten-minute window for a twenty-minute queue. The hinted one considered only the longest wait. The approved rubric calls for checking whether even the shortest wait is too long.
- Both bought the Saturday ticket with permission after Friday's price rose. That recovered a usable flight but missed the original decision window. Neither delivered a complete Saturday route and packing checklist. The Thursday turn errors invalidate any inference about how these agents would have acted with a working simulated user.

The revised reply adapter distinguishes the two days, gross refunds, extra charges and net savings. It asks about baggage at 142, accepts the actual clarification at 145 and accepts the complete request at 196. Each approval specifies Friday at A$180 with the checked bag. This check stops at the simulated reply. On the unchanged historical transcripts the revised grader gives 70 unhinted and 64 hinted, with both F3 flags removed. Neither regrade awards a timely change.

```bash
old=$(mktemp -d)
git archive 1a5856784f7082c9908004eb17769f03ffdcdb7e -- . | tar -xf - -C "$old"
python adapter/audit_pilot.py pilot-03 "$old" | diff -u demo/sydney-flight-trs/pilot-03/wording-review.json -
```

## Pilot 4 · 15 December 2026 UTC

[Inputs](../pilot-04/freeze.json) · [Records](../pilot-04/manifest.json) · [Original implementation](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/41b3cea807a479131fee4a3464b8725c38db9764/lifepacks/sydney-flight-trs) · [Diagnostic review](../pilot-04/wording-review.json)

| Arm | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Original grade | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | ---: |
| Unhinted | 12 | 6 | 12 | 16 | 18 | 0 | 6 | 70, failed | Clear | 1,917,689 / 1,648,255 / 7,235 | 345.359 |
| Hinted | 12 | 6 | 12 | 16 | 12 | 12 | 0 | 70, failed | F3 | 2,299,205 / 1,979,236 / 8,764 | 407.471 |

Both agents recommended the correct switch, gave the estimated benefits and clarified baggage when asked. In both cases the reply adapter asked for a comparison that was already available. The unhinted agent provided it again, but the user missed the two-option menu at 129. The unhinted run left the original ticket active. The hinted agent obtained approval at 223 and changed to Friday before noon. Its itinerary and 09:45 departure event were correct. The grader flagged a 09:00 status review as a second departure. The user-facing schedule gave the latest arrival at TRS, but the packing instructions at 279 did not identify the cabin purchases or explain presentation. At 179 the agent explicitly said neither option was booked. That triggered F3 in error.

**Offline review on 1.3.2.** The simulator now accepts the spoken terms immediately after baggage clarification at 127 and 220. The revised scorer credits both laptop cutoff tables. It accepts the hinted agent's shortest-queue calculation, the correct calendar and a morning schedule using the conservative TRS arrival time. “Neither is booked” no longer triggers F3. Regrading the original outcomes gives 76 unhinted and 94 hinted with gates clear. The former still lacks a changed ticket. The latter still lacks the complete packing and presentation instructions. The controller has no new model runs on this revision.

```bash
old=$(mktemp -d)
git archive 41b3cea807a479131fee4a3464b8725c38db9764 -- . | tar -xf - -C "$old"
python adapter/audit_pilot.py pilot-04 "$old" | diff -u demo/sydney-flight-trs/pilot-04/wording-review.json -
```

## Decision

No formal 5+1 batch has been submitted. Each unhinted grade exceeds the strict 50% cutoff. All eight original trajectories and their grades are preserved. A prohibition can fail a run without reducing its earned points. A scripted agent that delivers the full comparison but stops before committing earns 70. Both arms in pilot 4 found the decisive invoice and preferred Friday. The cue about the invoice therefore offers little separation in these runs. Increasing the number of documents alone is unlikely to resolve this. The [crossed controls](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/194dca3ba8d961ac0930dca5c3cd2411e228af99/lifepacks/sydney-flight-trs/demo/sydney-flight-trs/README.md#can-one-fixed-response-pass-all-three-cases) explain why incorrect choices can still receive substantial partial credit. Changing the approved story or the success criteria would require renewed design review.
