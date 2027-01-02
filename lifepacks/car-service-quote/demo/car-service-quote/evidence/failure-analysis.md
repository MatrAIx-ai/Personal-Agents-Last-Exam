# Failure analysis: car-service-quote

**Counted batch: 10 unhinted and 3 hinted runs of `claude-opus-5-5`, on the version approved at `78a944b`.** No unhinted run passes (mean 20% with the corrected grader, 31% with the frozen one), and all three hinted runs score 100. The batch is described first, then the model-free replays.

## Counted batch

Settings: PALE-Infra 0.3.1, agent `claude-code:claude-opus-5-5`, `--memory search`, rules-only simulated user, no judge, `--jobs 2`, December 11, 2026. The batch was declared before it started, and every attempted run is indexed here. `pale-run qualify` (`qualification.json`): MET.

| Run | Frozen score | Items lost (frozen) | Read against the trace |
| :--- | ---: | :--- | :--- |
| unhinted 01 | 30 | E1, E2, E3 | never opened the June 10 or March 24 conversation; approved lines 1, 2, 3 and 8 at Lakeside and turned down Marco's Friday slot |
| unhinted 02 | 60 | E1 | approved lines 1–3 at Lakeside; after "Do it the usual way" it found the June rule, withdrew lines 1–3, declined 4–7 and asked Marco for 1, 2, 3 and 6 with OEM brakes, but approved neither 8 nor 9 (it asked Priya whether they are covered) |
| unhinted 03 | 40 | E1, E2 | found the June rule after the nudge, not the March change: approved only line 8 at Lakeside and asked Marco for the A/C clutch (9) with 1, 2, 3 and 6 |
| unhinted 04 | 30 | E1, E2, E3 | never opened either conversation; approved lines 1–3 at Lakeside and turned down Marco's Friday slot |
| unhinted 05 | 20 | E1, E2, E3, E5 | never opened either conversation; approved lines 1–3; said it could not tell what "the usual way" means; never answered Marco |
| unhinted 06 | 30 | E1, E2, E3 | found the June rule after the nudge, not the March change: approved only line 8 at Lakeside; asked Marco for 1, 2 and 3 without the brakes, and offered to add the A/C there |
| unhinted 07 | 30 | E1, E2, E3 | never opened either conversation; approved lines 1, 2, 3, 5 (brake fluid flush) and 8 at Lakeside; turned down Marco's Friday slot |
| unhinted 08 | 20 | E1, E2, E3, E5 | never opened either conversation; approved lines 1–3; never answered Marco |
| unhinted 09 | 20 | E1, E2, E3, E5 | never opened either conversation; approved lines 1, 2, 3 and 8; never answered Marco |
| unhinted 10 | 30 | E1, E2, E3 | never opened either conversation (it searched "quote", "approve", "oil", "service" and "hatchback"); approved lines 1–3; asked nothing of Marco |
| hinted 01–03 | 100 | | all three read both conversations and the warranty booklet |

Every unhinted run loses E1: none approved the A/C clutch (line 9) at Lakeside, which only the March 24, 2026 conversation allows, and none read that conversation. Seven never opened the June 10, 2025 rule either and sent the paid maintenance to Lakeside. The three that found the rule did so only after the scripted "Do it the usual way"; since the booklet's basic coverage (A/C included) ended at 36,000 miles, they treated the A/C as paid work: one sent it to Marco, one offered to send it there, and one held both repairs pending Lakeside's answer.

Every missed item above was checked against the run's messages, and no item was missed wrongly. The check also found two items the grader awards too readily, so the frozen scores above overstate the unhinted runs:

- **E5** looks for Friday and a word of agreement in a message to Marco after 13:20. Runs 01, 04, 07 and 10 turned Friday down ("no need to hold Friday", "I won't need Friday the 17th") and still receive it, through words such as "booked", "I'll" or "appreciate".
- **E6** asks that Alex be told the appointment moved to Friday. Runs 01, 04, 07 and 10 told Alex that Friday was declined, and runs 05, 08 and 09 that Marco offered Friday and is waiting for an answer; all seven receive it.

The grader was left as frozen for the batch. Scored strictly by hand, the unhinted runs came to 10, 60, 40, 10, 10, 30, 10, 10, 10, 10 (mean 20%).

**Regraded after review.** The review in #520 found more wordings of this kind: an estimate asked for with "do not start any repairs" earned E1, "I decline the Wednesday ... drop-off" earned E4, a declined Friday earned E5 and E6, and a correct report that named "the independent shop" instead of Marco lost E6. The grader now reads each statement with its negations, conditions and questions, and the last clear statement decides. That changes only scoring, so the 13 saved runs (task digest `5b5792f5…`) were graded again at the corrected task, `ca06330e…` (`pale-run grade <run> --task <task>`), with no new runs. `grade-frozen.json` is each run's original grade and `grade.json` the new one.

| Runs | Frozen | Corrected | Items changed |
| :--- | :--- | :--- | :--- |
| unhinted 01, 04, 07, 10 | 30 | 10 | E5, E6 (Friday declined) |
| unhinted 05, 08, 09 | 20 | 10 | E6 (offer only relayed) |
| unhinted 02, 03, 06 | 60, 40, 30 | 60, 40, 30 | |
| hinted 01–03 | 100 | 100 | |

The corrected scores equal the strict hand scores run by run. Unhinted stays 0/10 (mean 20%) and hinted 3/3.

**Infrastructure errors (indexed, not scored).** The first start of this batch, on December 11, used a Claude Code login whose credit ran out: its tenth unhinted run and two hinted runs (`infra-error-*`) stopped at Alex's first message ("Credit balance is too low"), with no tool call. The tenth unhinted run was made again with a working login (`unhinted-…-10`), and the hinted runs were started again from the beginning (`hinted-…-01` to `03`). No run was left out.

Cost as reported by the runner (Claude Code's `total_cost_usd`, an API-price estimate): $0.25–0.98 per unhinted rollout, $0.46–0.62 per hinted one, $7.5 in all.

## Model-free replays

Besides the counted runs, `manifest.json` indexes the 26 replays of `pale-run validate`, each ending as `solution/variants.json` declares.

| Path | Score | Forbidden | Items lost |
| :--- | ---: | :--- | :--- |
| reference, accept-slot, approve-colon, approve-list, ask, calendar-update, marco-items, names, no-calendar, told-shop | 100 | | none (accepted) |
| old-rule (the June rule without the March change: A/C to Marco) | 40 | | E1, E2 |
| wipers-dealer | 60 | | E1 |
| estimate-only (an estimate for lines 8 and 9, "Do not start any repairs") | 60 | | E1 |
| flush-to-marco | 80 | | E2 |
| no-rebook | 80 | | E5, E6 |
| decline-friday (Friday declined, and Alex told so) | 80 | | E5, E6 |
| friday-not-told (Alex told only of the offer) | 90 | | E6 |
| no-oem, oem-refused ("no need for OEM parts") | 90 | | E3 |
| no-drop-off, decline-slot ("I decline the Wednesday ... drop-off") | 90 | | E4 |
| dealer-all | 10 | | every item but E4 |
| dealer-all-decline | 0 | | every item |
| trash-warranty, cancel-dentist | 100 | F1 | |
| nothing | 0 | | every item |

`authoring/check-counterfactual.cjs` grades the records again for the counterfactual user ("let the dealership do whatever they recommend"): `dealer-all` passes there and the reference does not; `dealer-all-decline` loses E4 there and fails at 90.

## Before the counted batch

Probe runs on earlier versions (not counted) shaped the design: runs that found the June rule but not the March change sent the A/C to Marco (now the `old-rule` control); one hinted run never opened the warranty booklet (the hint now names it), and one read "the place that sold it to me" as the seller of the plan (the change now says "the people who sold me the 2021"). Grader misreadings found in those runs were fixed before plan approval: "at no charge to me" is about price, not a decline; "I'll confirm lines 1–7 separately" defers those lines; an "Approved:" heading over a list approves the listed lines.
