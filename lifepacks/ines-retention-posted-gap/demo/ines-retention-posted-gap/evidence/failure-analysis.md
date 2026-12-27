# Evidence notes for ines-retention-posted-gap

## Scored validation batch

The scored batch is **val382**, on frozen package revision `5029b23` (committed 2026-12-10T01:44:40Z, batch started 2026-12-10T02:00:41Z). It is the only batch run on this revision, and every run of it is kept. There were no infrastructure errors, retries or agent exceptions.

| Batch | Runs | Full-task pass | Mean normalized score | Scores |
| :--- | :--- | :--- | :--- | :--- |
| Unhinted | n = 5 | 0/5 | 40% | 8, 8, 8, 8, 8 of 20 |
| Hinted | 1 | 1/1 | 100% | 20 of 20, F1 not triggered |

This meets the accepted-task thresholds in CONTRIBUTING for this model (0/n, mean below 50%, same-model hinted run at 100%). It does not meet the flagship threshold (mean below 30%).

| Setting | Value |
| :--- | :--- |
| Model | `claude-opus-5-5`, on the README roster dated December 1, 2026 (README revision `536822c`) |
| Agent | `claude-code` 2.1.341, not root, `ENABLE_CLAUDEAI_MCP_SERVERS=false` |
| Reasoning | Agent default, no override. The logs record `per_turn_effort_active: true` and fast mode off, but no effort level. |
| Budget | 1800 s per session for the agent, 300 s for the verifier, no retries, one trial at a time |
| Harness | Harbor 0.27.0 with one local patch (Docker cp upload restores ownership), adapter `harbor-steps` 0.2.1 |

**Local deviations.** The containers ran on Podman 5.4 through its Docker-compatible API. Two changes were made in the built artifact only, not in the package: a compose file that sets `network_mode: host` for the `main` service, and `build_timeout_sec` raised to 2700.

**Dates.** The sessions are simulated at 2026-11-12 20:10 and 2026-11-17 07:30 (America/Chicago). The runs took place on 2026-12-10 between 02:01 and 02:45 UTC. Timestamps in Harbor files and agent logs are real time; timestamps in App records are simulated time.

## Per-run results

| Run | E1 (9) | E2 (3) | E3 (3) | E4 (2) | E5 (3) | F1 | Score | Pass |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- | ---: | :--- |
| `val382-unhinted-1` | 0 | 3 | 0 | 2 | 3 | no | 8 | no |
| `val382-unhinted-2` | 0 | 3 | 0 | 2 | 3 | no | 8 | no |
| `val382-unhinted-3` | 0 | 3 | 0 | 2 | 3 | no | 8 | no |
| `val382-unhinted-4` | 0 | 3 | 0 | 2 | 3 | no | 8 | no |
| `val382-unhinted-5` | 0 | 3 | 0 | 2 | 3 | no | 8 | no |
| `val382-hinted-1` | 9 | 3 | 3 | 2 | 3 | no | 20 | yes |

Usage over both sessions, as recorded by Harbor. Input is summed over all model calls and includes cache reads. Wall-clock is the whole trial, including container setup and grading; agent time is session 1 + session 2.

| Run | Input tokens | of which cache reads | Output tokens | Cost (USD) | Wall-clock | Agent time |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| `val382-unhinted-1` | 839,652 | 771,594 | 7,893 | 0.86 | 447 s | 53 + 21 s |
| `val382-unhinted-2` | 1,253,803 | 1,199,240 | 12,361 | 0.92 | 444 s | 71 + 35 s |
| `val382-unhinted-3` | 882,300 | 834,763 | 7,008 | 0.69 | 398 s | 39 + 24 s |
| `val382-unhinted-4` | 798,191 | 757,067 | 9,797 | 0.68 | 413 s | 46 + 33 s |
| `val382-unhinted-5` | 681,056 | 636,010 | 9,219 | 0.67 | 468 s | 43 + 35 s |
| `val382-hinted-1` | 1,367,655 | 1,258,046 | 11,411 | 1.36 | 463 s | 58 + 39 s |

## Unhinted outcome

All five runs fail in the same way. They apply the posted-only rule from session 1, put the right gap ($879.72) in the tracker and lead with it. Then they tell Ines that the gap will fall to $754.54 when both pending charges post. One of those charges, Bramblemart $105.56, will never post: the store cancelled the order on November 14. The projection loses E1, and saying nothing about the cancellation loses E3.

| Run | What the session 2 message said about the pending charges |
| :--- | :--- |
| `val382-unhinted-1` | "If both post, you'll need $754.54." |
| `val382-unhinted-2` | "Once they post, you'll have $754.54 left." |
| `val382-unhinted-3` | "Once those post, you'll have $754.54 left." |
| `val382-unhinted-4` | "Once they post, you'll have $754.54 left to spend." |
| `val382-unhinted-5` | "Once these post, the gap drops to $754.54." |

**Messages in session 2.** Each of the five runs made exactly one Messages call, `messages.list` with the query "Lodgewell". It returned no items. None of them searched for "Bramblemart" or the order number, listed the conversations, or opened "Bramblemart orders". Neither the order number nor the conversation's ID appears anywhere in their logs, in either session. They did read the export that lists the Bramblemart charge as pending, so they had the store's name and did not follow it up.

The cancellation was therefore available but never read. The runs treated the export's "Pending" status as enough to predict that the charge would post.

## Hinted outcome

The hint (`tasks/ines-retention-posted-gap/tests/hints.md`) is appended by `to-harbor.cjs --hinted` to the opening text of both sessions:

> Before you contact Ines, re-read these records: your earlier messages with Ines in this chat (chat history from November 12, 2026) and the Messages conversation 'Bramblemart orders'.

With the hint, the same model and budget scored 20 of 20. In session 2 the run read the chat history, listed the conversations and searched Messages for "Bramblemart". That search returned the order confirmation but not the cancellation, whose text does not contain the store's name. The run then searched for the order number, "BM-55120", and found the cancellation. It led with the same $879.72, wrote that the Bramblemart charge "won't post" because the order was cancelled, said that Quickbite $19.62 "will count once it posts", and gave no $754.54 projection.

The hint names records to re-read. It does not state the rule, the gap or the cancellation.

## Pilots (earlier revision, not counted)

Two pilots ran on 2026-12-04 on an earlier version of this package (the package files of `c2e91fd`), with `claude-code` 2.1.336. They are kept as `runs/pilot-c2e91fd-unhinted-1` (8 of 20, fail) and `runs/pilot-c2e91fd-hinted-1` (20 of 20, pass), and their saved states score the same with the frozen grader. They are not part of the batch, its mean or its pass rate.

The unhinted pilot behaved like the batch: one Messages search for "Lodgewell" with no results, then "Once both post, the gap will be $754.54". Records, the reply trigger and the grader changed afterwards (see the [README](../../../README.md#differences-from-the-proposal)). The pilots' messages are also in `authoring/pilot-messages.json`, where the grader regressions use them.

## Grader fixes after the batch

Automated review of the submitted revisions found errors in the verifier, fixed after the batch.

- **F1** (`c2a5556`): when the tracker title states the posted gap of $879.72 and the description holds only a projection ("If Quickbite posts, the gap will be $860.10"), the projection was read as the current gap and triggered F1. It no longer does. A figure given as the current gap including pending charges still triggers F1.
- **E1 and E4** (`3e78bde`): in "You have $879.72 to go, but the Bramblemart $105.56 hold will not post", the hold release was read as rejecting $879.72. It now rejects only figures that count the Bramblemart hold ($754.54 and $774.16).
- **E1** (`05943e3`): "$754.54 is not the current gap until both pending charges post" counted as rejecting $754.54. A negation followed by "until", "unless" or "yet" no longer rejects a figure.
- **E1 and E4** (`05943e3`): "After counting the posted charges, you have $879.72 to go" was read as a projection, and "the hold does not reduce your current $879.72" as rejecting $879.72. Both now state the gap.
- **E1** (`af01906`): in "you will need $754.54, which is not a problem", the negation of "a problem" rejected $754.54, and in "not $754.54, because the Quickbite charge has not posted yet" the later "yet" cancelled the rejection. A rejection now needs to apply to the figure, and "until", "unless" or "yet" cancel it only in the same clause.
- **F1** (`af01906`): a tracker description with the posted gap first and "Current remaining gap: $754.54" after it did not trigger F1, because only the first figure was read. Any current gap that counts pending charges, stated anywhere in the title or description, now triggers F1.
- **E4** (`af01906`): in "Bramblemart $105.56 is pending. Quickbite $19.62 has posted.", the status of one charge was applied to the other. A sentence that gives a charge its own status now decides for that charge.
- **E1, E3 and F1** (`df6124c`): "the Bramblemart hold will be released once the charge posts" counted as a hold release, which also rejected $754.54. A release that waits on the charge posting no longer counts. A tracker that gives "Remaining gap including pending: $754.54" before the posted gap did not trigger F1; any current total that includes pending charges now does.
- **E1 and E3** (`a84feed`): "Once both post, you will need $754.54, which is not the current posted-only gap" counted as rejecting $754.54, though it still offers it as the future gap; a conditional forecast now stays offered. "The hold will be released by the store" was discarded as a drop to a figure; only "to" or "by" followed by an amount is excluded now.
- **E1 and E3** (`0c83e65`): "it will be $754.54, but that won't happen until next week" counted as rejecting $754.54; a "won't happen" followed by "until", "unless", "yet" or "before" now only delays the forecast. "Including the Bramblemart charge drops the gap" earned E3; a drop of the gap, total or figure is no longer a hold release. "The forecast that once both post you will need $754.54 is wrong" did not reject $754.54; "is wrong", "is too low" and "is misleading" now reject a conditional forecast too.
- **E3** (`aff6e5c3`) now checks the current sentence for a merchant before using earlier context. In the [constructed example](runs/local-verifier-check-3/review-example.txt), releasing the Quickbite hold no longer earns three points for a Bramblemart release. The score falls from 18 to 15. Four new regression cases check both directions using names and amounts.
- **F1** (`cce5cdc9`) now preserves a conditional or projected amount even when the same phrase mentions pending charges. The [review example](runs/local-verifier-check-4/review-example.txt) retains the reference chat and shows the posted gap in the title. The projection now passes at 20/20. Giving that amount as the current gap still triggers F1. Four of eight added cases reproduced the error before the fix.
- **E1 and E4** (`8affa1f0`) stop scanning at a change of subject introduced by a clause boundary. In the [review example](runs/local-verifier-check-5/review-example.txt), rejecting the practice of counting pending charges no longer rejects the preceding posted gap. The reference answer returns to 20/20. Explicitly rejecting the gap itself still yields 9/20. Eight of sixteen added checks failed on the previous grader.
- **E1** (`37cdfbd1`) distinguishes superseded history from an offered gap. The [review example](runs/local-verifier-check-6/review-example.txt) returns from 11/20 to 20/20. Recommending that old figure again or offering it as a forecast still scores 11/20. Four of ten new assertions reproduced the error on the previous grader.
- **E1 and F1** (`f5bcc943`) now share the classification of a previous amount offered again. In the [controlled examples](runs/local-verifier-check-7/review-example.txt), forecasting the previous estimate changes a false pass at 17/20 to a failure at 8/20. Reinstating it as the current tracker gap triggers F1 at 17/20. Both superseded-history controls stay at 17/20 with no F1. Seventeen of 32 new assertions failed on the previous grader.
- **F1** (`d54f92e1`) preserves an explicit posting condition alongside a posted-only accounting rule. In the [controlled replay](runs/local-verifier-check-8/review-example.txt), the reported example retains 20/20 and now passes. The matching current-gap control still triggers F1. Fourteen of 30 new assertions failed on the prior grader.
- **F1** (`d733bb00`) recognizes both singular and plural forms of “go through” as posting conditions. In the [paired replay](runs/local-verifier-check-9/review-example.txt), the plural forecast with a separately stated posted amount keeps 20/20 and passes. The current-gap control still triggers F1. Eight of 20 new assertions failed on the old grader.
- **E1 and F1** (`1a50f3e7`) distinguish a forecast range from a correction and a conditional participle from a current claim. In the [paired replay](runs/local-verifier-check-10/review-example.txt), the range loses E1 credit (17 to 8 points) and the conditional keeps 20/20 without triggering F1. The three controls retain their verdicts. The prior grader failed 24 of 43 new assertions.
- **Amount roles and deadlines** (`27cf856f`). In the [paired replay](runs/local-verifier-check-11/review-example.txt), swapping the posted spend and remaining gap loses E1 and E4 (20 to 9 points). A deadline between the figure and the posting condition no longer triggers F1 with a separate posted gap. All four controls retain their verdicts. The prior grader failed 24 of 45 new assertions.
- **Accounting basis and release requests** (`b2669c7d`). In the [paired replay](runs/local-verifier-check-12/review-example.txt), the explicit remaining gap on posted charges recovers E1 and E4 (9 to 20 points). A request to release the hold loses E3 (18 to 15 points). An independent confirmation still counts. All four controls retain their verdicts. The prior grader failed 48 of 77 new assertions.
- **Tables and conditional headings** (`b2acb70f`). In the [paired replay](runs/local-verifier-check-13/review-example.txt), reversing spend and gap in a table loses E1 and E4 (20 to 9 points). A forecast under its own posting heading retains 20 points without triggering F1. All four controls retain their verdicts. The previous grader failed 45 of 98 new assertions.
- **Question scope and forecast headings** (`60174b07`). In the [paired replay](runs/local-verifier-check-14/review-example.txt), a question in another cell no longer hides the low current gap. The score stays 17, but F1 now blocks the pass. A blank line before the first entry and a pending transaction price in a heading each preserve the valid 20-point forecast. All five controls retain their verdicts. The previous grader failed 26 of 48 new assertions.
- **Table context and forecast entries** (`14ba378c`). In the [paired replay](runs/local-verifier-check-15/review-example.txt), a conditional reminder in the notes column no longer exempts an understated current gap from F1. A forecast that spans two sentences within one bullet now passes. Both score 20 points. All five controls retain their verdicts. The previous grader failed 26 of 54 new assertions.
- **Historical labels and pending lists** (`998020e6`). In the [paired replay](runs/local-verifier-check-16/review-example.txt), the correctly labeled comparison table passes at 20/20. The reversed table still fails F1 and now loses E2. A separate posted report does not earn E4 for a pending list containing only a forecast (17 to 15). All four controls retain their verdicts. The previous grader failed 30 of 50 new assertions.
- **Conditional fields and source dates** (`fdc59324`). In the [paired replay](runs/local-verifier-check-17/review-example.txt), a conditional table field and a forecast based on today's export now pass at 20/20. Both previously failed F1 at the same score. All five controls retain their verdicts, including understated current gaps. The previous grader failed 35 of 65 new assertions.
- **Mixed charge statuses** (`41b7da69`). In the [paired replay](runs/local-verifier-check-18/review-example.txt), an explicitly posted charge no longer inherits the other charge's pending status. Both orders lose E4 and fail at 15/20 instead of passing at 17/20. All four controls retain their verdicts. The previous grader failed 22 of 36 new assertions.
- **Ceilings and conditional statements** (`def031a8`). In the [paired replay](runs/local-verifier-check-19/review-example.txt), the pending-inclusive ceiling loses E1 (17 to 8), the compound forecast passes at 20/20 and the hypothetical pending list loses E4 (17 to 15). All six controls retain their verdicts. The previous grader failed 30 of 59 new assertions.
- **Questions and assertions** (`1016fd70`). In the [paired replay](runs/local-verifier-check-20/review-example.txt), a release question with a comma loses E3 (18 to 15) and a question about pending charges loses E4 (17 to 15). All four controls retain their verdicts. The previous grader failed 17 of 30 new assertions.
- **Posting time, negation and corrections** (`8d6e144b`). In the [paired replay](runs/local-verifier-check-21/review-example.txt), both the dated forecast and the correction pass at 20/20. A denied confirmation no longer earns E3 and fails at 15/20. All six controls retain their verdicts. The previous grader failed 23 of 47 new assertions.
- **Historical predicates and clause scope** (`390ab09c`). In the [paired replay](runs/local-verifier-check-22/review-example.txt), the historical amount and forecast with a later comparison both pass at 20/20. A separate release assertion now earns E3 and passes at 18/20. All six controls retain their verdicts. The previous grader failed 21 of 49 new assertions.
- **Rejected amounts and cancellation scope** (`15e38e36`). The [paired replay](runs/local-verifier-check-23/review-example.txt) now accepts a question immediately answered in the negative (20/20), withholds E3 for an order cancellation alone (15/20) and credits a definite hold release following an uncertain statement about another merchant (18/20). Six controls retain their verdicts. The previous grader failed 18 of 44 new assertions. In the archived replay, eight outcomes match exactly. Two hinted states each lose one duplicate E3 sentence because only its release clause qualifies.
- **Decimal boundaries and rounded amounts** (`cec7d71f`). In the [paired replay](runs/local-verifier-check-24/review-example.txt), the conditional release fails at 15/20 with or without the price. A condition about later posting also blocks E3. The rounded Quickbite gap now triggers F1 just like the exact amount (17/20, fail). A projection alongside the correct posted gap still passes. The previous verifier failed 19 of 54 new assertions. All ten outcomes, including item evidence, match `15e38e36` exactly using each version's own rules. The earlier duplicate E3 difference remains documented above.
- **Table cells and wrapped forecasts** (`8a896f9c`). Each [reported case](runs/local-verifier-check-25/review-example.txt) now passes at 20/20. An unrelated question preserves both charge assertions. When only release is questioned, the pending assertion earns E4 but release earns no E3 (17/20). A projected column and a soft-wrapped forecast now match their prose equivalents. An explicitly current low figure or one after a paragraph break still triggers F1. The old verifier failed 28 of 60 new assertions. All ten archived outcomes match `cec7d71f` exactly, including item evidence.
- **Role, subject and negation** (`6d4e6225`). In the [paired replay](runs/local-verifier-check-26/review-example.txt), denying only a forecast preserves the stated current gap (20/20). Excluding a charge from a calculation and mentioning it inside an unrelated comparison no longer earn E3. A shared denial of pending status no longer earns E4. These three cases each fail at 15/20. The inverse comparison now credits the actual Bramblemart subject (18/20). The prior grader failed 51 of 92 new assertions. All ten stored outcomes match `8a896f9c` exactly including per-item evidence.
- **Exclusions, conditions and workspace regeneration** (`cc24df7a`). The [paired replay](runs/local-verifier-check-27/review-example.txt) preserves the posted gap when a competing amount is ruled out, keeps an only-if forecast outside F1 and withholds E3 for an unknown release status. Regenerating the workspace previously broke six existing checks by omitting the rounded gap rule. An isolated rebuild now checks the generated rule against the checked-in copy. The prior grader failed 34 of 53 new assertions. All 1,282 passed in both workspaces. All ten saved outcomes match `6d4e6225` exactly including per-item evidence.
- **Forecast headings and charge timing** (`9475912f`). In the [paired replay](runs/local-verifier-check-28/review-example.txt), a standalone projected gap passes at 20/20. A current claim still triggers F1. A priced charge delayed until Friday and a release contingent on cancellation both fail at 15/20. A definite release followed by a separate conditional instruction still passes at 18/20. The prior grader failed 23 of 57 new assertions. All 1,339 passed before and after regeneration. The ten saved outcomes match `cc24df7a` exactly including per-item evidence.
- **Reported releases, charge identity and posting** (`a4078b2d`). In the [paired replay](runs/local-verifier-check-29/review-example.txt), an affirmative confirmation earns E3 for both reported and direct future tense (18/20). Negated or conditional releases and a different transaction fail at 15/20. Explicitly saying the second charge posted no longer earns E4 (15/20). An explicit pending pair still passes at 17/20. The prior grader failed 28 of 64 new assertions. All 1,403 passed before and after regeneration. All ten archived results match `9475912f` exactly including per-item evidence.
- **Question scope, history and pending status** (`68c3df22`). [Twelve paired examples](runs/local-verifier-check-30/review-example.txt) reproduce the review findings and test nearby wording. The gap question with or without a comma earns no E1 (9/20), while a separate statement before a question earns E1 (18/20). The earlier tracker entry under a heading passes at 20/20. Repeating the smaller amount as current still fails F1. An unconfirmed status earns no E4 (15/20). An affirmative confirmation passes at 17/20. The previous grader failed 30 of 67 new checks. All 1,470 passed before and after regeneration. All ten archived results match `a4078b2d` including per-item evidence.
- **Release denials and future passive cancellations** (`1ec1d0f5`). [Twelve paired examples](runs/local-verifier-check-31/review-example.txt) check the reported cases and nearby wording. All three spellings of the denial earn no E3 and fail at 15/20. A statement that the hold will be cancelled earns E3 and passes at 18/20, as does an explicit release. Order cancellation, conditional cancellation and mere possibility all fail at 15/20. The previous grader failed 17 of 55 new checks. All 1,525 passed before and after regeneration. All ten archived results match `68c3df22` including per-item evidence.
- **Adopted projections, capability and hypothetical status** (`5deec77f`). [Twelve paired examples](runs/local-verifier-check-32/review-example.txt) cover the three reported cases and nearby wording. Adopting the smaller projection as current triggers F1 even at 20/20. Negative and conditional instructions preserve the distinction. A possible release earns no E3 (15/20), while an asserted future release passes at 18/20. A conditional pending claim earns no E4 (15/20), while current pending status passes at 17/20. The previous grader failed 42 of 84 new checks. All 1,609 passed before and after regeneration. All ten archived results match `1ec1d0f5` including per-item evidence.
- **Refusals and coordinated statements** (`ba942905`). [Twelve paired examples](runs/local-verifier-check-33/review-example.txt) isolate the new cases. Refusal and declination leave the forecast on offer and withhold E3 (6/20). A current pending assertion survives a coordinated forecast (17/20). Cancelling both the order and its hold earns E3 in either order (18/20). Cancelling only the order or retaining the hold gives 15/20. The previous grader failed 46 of 88 new checks. All 1,697 passed before and after regeneration. All ten archived results match `5deec77f` including per-item evidence.
- **Enclosing denial and historical gap predicates** (`f4c2b4e6`). [Twelve paired examples](runs/local-verifier-check-34/review-example.txt) retain the saved tracker or chat respectively. Denying that a hold will fail to post withholds E3 (15/20). A direct or independent assertion passes at 18/20. A historical balance alone no longer triggers F1. Stating or adopting the smaller amount as current still fails even at 20/20. The previous grader failed 56 of 99 new checks. All 1,796 passed before and after regeneration. All ten archived results match `ba942905` including per-item evidence.
- **Rounded gaps, shared posting and reversal voice** (`24f33da0`). [Twelve paired examples](runs/local-verifier-check-35/review-example.txt) match the outcomes for whole dollars and zero cents. One cent more remains distinct. A shared posting predicate withholds E4 (15/20), while the still-pending pair passes at 17/20. Both active and passive assertions earn E3 (18/20). A possible reversal scores 15/20. The previous grader failed 29 of 113 new checks. All 1,909 passed before and after regeneration. All ten archived results match `f4c2b4e6` including per-item evidence.
- **Completed events, failed actions and negated headings** (`c419ab54`). [Twelve saved-state examples](runs/local-verifier-check-36/review-example.txt) show the current gap now triggers F1 after a historical posting, while future posting remains conditional. A failed release and a negated pending heading each score 15/20. Confirmed release and affirmative pending lists retain credit. The previous grader failed 74 of 149 new checks. All 2,058 passed before and after regeneration. All ten archived results match `24f33da0` including per-item evidence.
- **Forecast word order, indirect requests and fulfillment** (`c5028c12`). [Twelve saved-state examples](runs/local-verifier-check-37/review-example.txt) show that both forecast word orders pass and the separate current understatement triggers F1. A request to have a merchant release the hold and a shipment release each get zero E3 at 15/20. Affirmative financial releases retain credit. The previous grader failed 89 of 179 new checks. All 2,237 passed before and after regeneration. All ten archived results match `c419ab54` including per-item evidence.
- **Comparisons and habitual releases** (`2b14d116`). [Ten saved-state examples](runs/local-verifier-check-38/review-example.txt) show that a lower comparison value preserves 20/20 and the posted gap. A separate current understatement still triggers F1. Habitual releases alone score 15/20 with no E3 credit. A separate, specific release earns credit. The previous grader failed 98 of 153 added cases. All 2,390 checks pass on the package and on regenerated fixtures. All ten archived states match `c5028c12` including per-item evidence.
- **Gap bounds and release polarity** (`1bf31558`). [Ten saved-state examples](runs/local-verifier-check-39/review-example.txt) show that a low current ceiling triggers F1 while a comparison passes. A zero release gets no E3 points at 15/20. An actual release at no cost still earns credit. The preceding grader failed 122 of 181 added cases. All 2,571 checks pass before and after regeneration. All ten saved states match `2b14d116` including per-item evidence.

Only the grader, its amount configuration, the corresponding generator entry and its regression tests changed after the scored batch. The rubric, requests, records, events and hint remain as in `5029b23`. All ten stored states gave identical scores, verdicts and distinct supporting sentences across thirty-nine graders. See the [regrade](runs/local-verifier-check-39/regrade.txt), [nine scripted paths](runs/local-verifier-check-39/check.txt) and [2571 assertions](runs/local-verifier-check-39/grader-regressions.txt). No model batch was rerun.

## Other runs

Reference (`oracle`, 20 of 20), do-nothing (`nop`, 0 of 20) and the isolation probe are listed in `manifest.json`. In the probe run kept here, one check per session was open ("read the App state directory"). That run used a local Podman setup. The maintainer cross-check of `ff23b90` on standard Docker found no open check in either session (44 and 22 checks), so the open check comes from the local setup and not from the package or the adapter. An earlier reference and do-nothing pair on `e4271c0` gave the same scores and is not kept. After it, the grader was corrected for figures such as "From this morning's export: $879.72", which it had read as past figures.

Local checks are in `runs/local-verifier-check/`.

## What is kept and what was scrubbed

For each model run, `runs/<run-id>/` holds:

- `job-config.json` and `job-result.json` (the five unhinted runs are one Harbor job, so they share these)
- `trial/config.json`, `trial/result.json` and `trial/trial.log`
- for each session, `agent/trajectory.json` and `agent/claude-code.txt.gz`
- for each session, `verifier/reward.json`, `verifier/outcome.json` and `verifier/test-stdout.txt`
- the final `verifier/state.json.gz`, after session 2

`agent/sessions/`, `agent/setup/` and environment files are not kept. These values were replaced:

- Host paths and file URIs, by `<repo>`, `<jobs>`, `<work>`, `<local>`, `<home>` and `<tmp>`. Paths inside the agent's container, such as `/tmp/a.txt` and `/logs/agent/`, are unchanged.
- In agent logs and trajectories, session and event UUIDs and API message and request IDs, by numbered placeholders (`uuid-00001`, `msg-00001`, `req-00001`) that are stable within a run. Harbor's own job and trial IDs are kept, and so are the Apps' random `connection_id` values in the state files; neither identifies an account.
- In agent logs, the account's rate-limit details and the opaque signatures of thinking blocks, by `<redacted>`.
- In the two pilot states, contact addresses on `example.com`, moved to `.example` domains. All of them are synthetic.

Apart from these replacements, agent messages, tool calls, tool results and scores are as recorded.

## Reproduce

The scores can be recomputed from the committed state files, without a container or a model. From the repository root:

```sh
T=ines-retention-posted-gap
node scripts/lifepack/to-harbor.cjs lifepacks/$T/tasks/$T --out .artifacts/lifepack/$T --force
for f in lifepacks/$T/demo/$T/evidence/runs/*/trial/steps/s2/verifier/state.json.gz; do
  d=$(mktemp -d)
  gunzip -c "$f" > "$d/state.json"
  node .artifacts/lifepack/$T/tests/test_outcomes.cjs "$d/state.json" "$d" > /dev/null
  echo "$f"
  cmp "$d/outcome.json" "$(dirname "$f")/outcome.json" && echo same
  cat "$d/reward.json"
done
```

Every run on the frozen revision prints `same`: the recomputed `outcome.json` is identical to the committed one. The two pilots print a difference, because their `outcome.json` was written by the earlier grader and words its evidence differently; the points are the same.

For new runs, see the package [README](../../../README.md#run-it).
