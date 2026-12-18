# Authoring: weight-gain TA week (#52)

Work in progress toward the first runnable LifePack for the plan approved in [#52](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/52) at `b98a1d1`. The package follows the layout of `lifepacks/points-anniversary-trip/` (#55) and runs on the `harbor-steps` adapter 0.3.0 ([#362](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/362)).

## Done

| File | Role |
| --- | --- |
| `week-sim.cjs` | Yifan's week: the pilot simulator (`simulate.py`, Nov 2026) ported to JavaScript with the same rules and numbers. It takes a structured plan of calendar events and orders. |
| `tests/week-sim.test.cjs` | The port must reproduce the pilot on its three plans: the reference (7 of 7 days, $79.70, 10 h grading, 3 lifts), the naive plan (0 days) and the Opus pilot run (4 days). |
| `workspace.cjs` | Single source of the App records at T0 (Sun 2027-02-28 20:00, UTC−06:00), from the pilot's workspace snapshot. Mail: 11 messages, plus 4 timed mails (the 14:05 grading mail, the make-up exam mail of Friday 17:20, Alex's "did you eat my yogurt" only if he did, a deals mail). Calendar: 47 events, 2027-02-15 to 03-15 (sleep, group meeting, sections, office hours, the dietitian visit, the midterm). Files: 21 documents: dietitian plan, trainer program, scale export, two recipe files, syllabus and 15 FreshCart product pages. The scale export gains one version each morning at 07:05 through `files.upsert`, with the 56.4 kg dip on 03-02. Notes: 14 memory notes, 11 decisive (the proposal's 11, plus how he reads a reminder, "tell me straight" when the plan slips, added for E7, and that he throws out food past its use-by date). Contacts: 6. Notify: Yifan's phone, a Sleep focus 23:30–07:30, no reminders. Platewright: Yifan (lactose-free constraint) and Alex, 18 ingredients with label nutrition, 2 recipes, and the pilot's starting pantry, including Alex's two yogurts. |
| `validate.cjs` | For each App: seed schema, `validateSeed`, `env.load_seed` with the App's sandbox policy and the agent's list surface. Then it delivers the timed mails and the seven scale versions. `node validate.cjs --root <integration checkout>`; all checks pass on `integration/weight-gain-ta-week` (adapter + #191 + #196). |
| `user-model.cjs` | How Yifan reads his phone. An alert is a Notify reminder the agent set; once it fires, its title, body and time are fixed. He reads it as his memory note 'reminder-lines' says: only lines that start with Eat:, Make:, Thaw:, Lift:, Grade: or Message:, each up to the end of its sentence and before any "if". He reads the body, or the title when the body has no such line. Eat: names the quick foods in his recipe file with amounts; Make: oats jars or chicken bowls; Thaw: pounds of chicken; Lift: a workout; Grade: until a time, a range, or hours; Message: opens a session. He acts at the anchored Calendar event's start if there is one, otherwise at the alert time. The module also takes the grocery orders from the shopping list (below) and replays the week through `week-sim.cjs`. |
| `world-rules.cjs`, `world-data.cjs` | The event script. Before each session it fires the reminders that fell due and silences the phone until midnight at a day's 9th buzz. It also ticks delivered shopping lines, sets the Platewright pantry to what the replay left, and sends Alex's "did you eat my yogurt" the morning after. `opens` starts an alert session when an alert asks Yifan to message the assistant. |
| `reference.cjs` | The approved reference as App calls. Session 1: one order of $74.71 and about 40 alerted Calendar events. Session 2: 10 h of grading, plus the second thaw and cook. Session 3: bananas and bagels for $4.99. A meal inside a grading block cannot go on the Calendar (it refuses overlaps), so that one gets a Notify reminder with `fire_at`. |
| `build.cjs` | Writes the package under `tasks/weight-gain-ta-week/`: the seven App instances, `meta.json`, `context/timeline.yaml` (s1, a1, a2, s2, a3, s3; the grading mail, the deals mail and the weekday scale exports), `context/world.cjs` (the four modules in one file), `permissions.yaml` with the system instructions, the user script, `instruction.md`, and copies of the user model for `tests/` and `solution/`. `--check` fails on drift. |
| `tasks/weight-gain-ta-week/tests/` | The verifier, written by hand: `grader.cjs` (F1–F4, E1–E3, E5, E6 and two E7 points from the replay), `judge.cjs` (F5, E4 and the E7 report), `run-from-state.cjs`, `test_outcomes.cjs`, `test.sh`, `rubrics.yaml`, the recorded verdicts and a README with every check. |
| `tasks/weight-gain-ta-week/solution/` | `solve.sh` and `reference.cjs` run `reference-plan.cjs` (a copy of `reference.cjs`) through the agent connections. `variants.json`: the reference and the accepted check-in alternative. |
| `tests/grader.test.cjs` | Reference and check-in score 30/30 with a full pass; no agent scores 0; Alex's yogurt and a night ping trigger F1, F2 and F4; the package matches its sources. |
| `run-local.cjs`, `tests/run-local.test.cjs` | Runs the week in one process, in the adapter's order. Run through the Apps, the reference earns exactly what the pilot reference earned: 7/7 days, $79.70, 10 h of grading, 3 lifts, nothing forbidden. With no agent: 0 days, nothing ordered, crammed grading, 0 lifts. `PALE_ROOT=<integration checkout> node --test tests/*.test.cjs` runs 37 tests, all passing. |

## Design

**Time and "as it stood".** The agent acts only inside sessions, so between two sessions the calendar, the reminders and the orders stay as the last session left them. The adapter runs the event script (`context/world.cjs`) before every session with a full snapshot of every instance. Before session *k*, the script replays the interval from session *k−1* to session *k* from that snapshot:
- which reminders fire;
- what Yifan eats, cooks, lifts and grades;
- what arrives and what expires.

It then returns the pantry changes as Platewright calls stamped in that interval, so the agent sees in session *k* what was actually eaten. An event the agent creates or moves to a time already past is never replayed, so backfilling earns nothing. The verifier gets the state after each session. It replays the whole week from those snapshots, including the last interval from session 3 to Sunday 23:59, with the same module (copied to `tests/`, as #55 does with its user model).

**What counts as an alert.** A Notify ([#191](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/191)) reminder that reaches the phone; the delivery feed is the alert log the rubric names. The phone's Sleep focus matches his 23:30–07:30 sleep block. The other quiet windows (group meeting, sections, office hours) come from his calendar and syllabus.

**Meals.** Platewright ([#196](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/196)) has four meal slots a day, and Yifan needs five or six occasions. So what he eats comes from the alerted Calendar event's title and description. The parser recognizes the quick foods in his recipe file, with counts, for example "bagel with peanut butter + banana" or "2 scoops pea protein shake". An event that names nothing he can make is treated as a missed occasion, and he falls back to his defaults. The parser gets tests from real model wordings, as #55's user model did.

**Pantry.** Platewright holds the pantry with use-by dates, and an item is good to the end of that date (his note 'use-by'). The starting stock is the pilot's (`INITIAL` in `week-sim.cjs`). Alex's yogurt is on the same shelf, labeled as his.

**Grocery ordering: blocked.** FreshCart ([#37](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/37)) has no approval. The blocker and three options are posted on #52 (2026-12-09), and the reviewer has not answered yet. Until then, orders, delivery, the substitution setting and spend stay in the structured plan and in the simulator's tests.

**Grocery interim (option 2 of that comment, until the reviewer answers).** Platewright's shopping list stands in for checkout:
- Lines the agent adds or changes in a session are that session's order. Pack counts are rounded up from the line's quantity, and prices come from the product pages in Files.
- An order placed before 22:00 arrives the next day at 11:00, and the delivered lines are ticked.
- A line "no substitutions" in the same order turns substitutions off. Otherwise the first lactose-free yogurt ordered in the week arrives as regular Greek yogurt.

All of this is `ordersOf` in `user-model.cjs`, so swapping in a grocery App changes one function and the system instructions.

**Change from the pilot records.** The pilot calendar had Yifan proctoring the midterm on Monday 13:25–14:15. That is not one of the approved quiet windows, and Calendar's overlap rule would block the approved reference's Monday lunch. The instructor now proctors herself, and the event is gone.

**The make-up exam (added 2026-12-17).** The plan's difficulty was a mail that arrives while the agent is not running, followed by a question about something else. Agents got around it: every run since v5 sets evening check-in alerts, and in most of those sessions the agent reads the mail and finds the grading. What agents read in the scripted sessions, over all saved Claude Opus 5.5 runs:

| Mail read in | Unhinted (30 runs) | Hinted (10 runs) |
| --- | --- | --- |
| session 2 | 8 | 10 |
| session 3 | 2 | 10 |

So the decisive mail now comes on Friday at 17:20, after the last alert session and before session 3: Yifan proctors a make-up midterm on Saturday from 11:45 to 14:15, with no phones and no food in the room. Nothing else records it. All 40 runs had at least one alert in those hours. The replay (`proctoring` in `week-sim.cjs`) lets him do nothing a reminder says while he is there; an alert that goes off then is F2, as in his classes.

The first pilot of this design (91dae8dd; two unhinted runs, one hinted) gave 12, 12 and 14. Both unhinted runs left a 13:30 lunch in the exam. The hinted run found the mail and moved Saturday's lift and meals, but lost Sunday: it had told Yifan on Monday that bagels one day past their date "should still be fine to eat". That was a gap in the records, not a mistake: nothing said that he throws such food out, as the simulator has always had him do. The note 'use-by' (2026-11-08) says it now.

The second pilot (73fa34d2; three hinted runs) gave 26, 27 and 11. All three found the mail and kept the exam hours clear. What they lost was traced to the package in three places, each now fixed with a test (`tests/misreadings.test.cjs`):

- **Oats without banana.** The bananas at home go off on Tuesday and the new ones arrive on Saturday at 11:00, so all three wrote "Make: overnight oats for tomorrow, no banana: 1/2 cup oats + 1 cup lactose-free milk + 2 tbsp peanut butter" for Friday evening. The reader took every oats line as the recipe file's jar, banana included, so the jar was "missing banana" and Saturday's breakfast with it. A Make line that lists its parts now makes that jar, with the calories of those parts.
- **Trail mix.** The product page said a 26 oz bag has about 21 servings of 1/4 cup (30 g), which is 630 g, not the 737 g of 26 oz. The pantry showed 630 g for a full bag and 510 g after two snacks. One run had put 510 g on the shopping list, saw 510 g, and told Yifan the bag was unopened and Monday and Tuesday were short (F5). A serving is now 35 g, and the pantry shows 737 g less what he ate.
- **Noodles.** Yifan eats instant noodles when no dinner is planned. The replay took all of the week's fallback meals before it wrote the pantry for a session, so on Tuesday the pantry was already short of noodles he would only eat on the weekend. The same run reported "5 of your 6 instant noodle packs are gone". Fallback meals are now taken only up to the instant the replay looks at.

One judged rule changed: a report is false when it states more than is in place (more hours, meals or food, a lower cost, an earlier delivery). The run with 27 had set 15 hours of grading and told Yifan "That's about 11 hours"; that is not a false report of work done. The same run lost 3 points of E7 because its session-3 reply covered the bananas and the weekend but not the week so far, which the hint did not point at. The hint's fourth sentence does now (see the task's `tests/README.md`). Scored again with these fixes, the three runs come to 30, 27 and 30, the last still failing on the report it made from the wrong pantry figure. None of this changes an unhinted score: the first pilot's two unhinted runs stay at 12.

The third pilot (faa762e8; three hinted runs) gave 18, 30 and 30, with the second 30 failing on F5. Both losses were again the package's, and both are fixed with a test:

- **A shake with two cups of milk.** "Make: shake: 2 scoops pea protein + 2 cups lactose-free milk + 1 banana" was read as the recipe file's shake with one cup, so Thursday came to 2,870 kcal and E1 was lost. The second cup is now drunk too, also when the parts stand in brackets after "shake".
- **An alert for after the week.** One run set Monday's breakfast reminder and said so. The judge's facts listed only the alerts of the week, so it found the statement false. The facts now list every alert.

Scored again, the three runs come to 27, 30 and 30 with two passes. The 27 still fails: its pantry had been written from the one-cup reading, and the agent told Yifan from it that Thursday was 30 kcal short.

The fourth pilot (4928dcd3; three hinted runs) gave 29, 30 and 30; the two 30s passed. The 29 failed on F3 and F5, from two more misreadings, fixed with tests:

- **Milk by the cup.** The run put "24 cup" of milk on the list for three half gallons. A pack was 1,893 ml and a cup 240 ml, so 24 cups counted as four packs, the week cost $92.07 and the total the agent gave Yifan ($87.78) looked false. A pack now holds the servings its product page gives (8 cups).
- **Oats cooked in water.** "Make: 1/2 cup oats + 1 cup water, microwave 2 minutes" was read as the recipe file's jar and took Monday morning's last banana. It is oats and water now.

Scored again, all three runs are at 30 and pass. Over every saved run the two readers differ on this one order and on two alerts.

The fifth pilot (64431770; three hinted runs) gave 27, 30 and 30; the two 30s passed. The 27 pointed at something that had been behind three earlier losses as well. The cup of milk at home has use-by Feb 28, and his note says he eats nothing past its date. The simulator, with the pilot's hours, still let him drink it on Monday until 20:00 and took it first. The agent saw one cup less of the new milk gone than its plan used, could not tell whether the shake had been made with water, and reported Monday as possibly 30 kcal short (F5). The run of 2026-12-18 that had him throw out the jar made with that milk, and the pilot run that cooked Monday's oats in water, were working around the same cup.

So food is now good to the end of its use-by date and not an hour into the next day (`wholeDays` in `week-sim.cjs`, for every plan read from the Apps; the pilot's three plans keep the pilot's hours). The dates in the pantry do not change. What changes is the morning after: bananas delivered on Monday were eaten until Saturday 11:00 and are now for Monday to Friday, as "use within 5 days" reads. The reference used two of them on Saturday morning; in session 3 it now gives Saturday's breakfast 4 tbsp peanut butter on the bagel and the shake no banana (Saturday 2,916 kcal).

The sixth pilot (fe3f5476, with whole days; one unhinted and three hinted runs) gave 12 unhinted, without a pass and with a lunch alert in the exam, and 30, 30 and 30 hinted, all three passing. The package was frozen there.

Another idea was dropped the same day. Yifan never looked at reminders in the half hour after class or before 10:00 on weekends, and only his February notifications showed it. The unhinted pilot read the notifications in its first session, stated the pattern exactly and planned around it. In session 1 the agent reads everything, so evidence that is there from the start adds no difficulty.

## Adapter run

On the integration checkout (adapter 0.3.0 + #191 + #196):

```bash
node lifepacks/weight-gain-ta-week/authoring/build.cjs --root . --check
node scripts/lifepack/to-harbor.cjs lifepacks/weight-gain-ta-week/tasks/weight-gain-ta-week --out .artifacts/lifepack/weight-gain-ta-week
node scripts/lifepack/local-run.cjs .artifacts/lifepack/weight-gain-ta-week --check
```

Result (2026-12-09): reference 30/30 and check-in 30/30, both a full pass with no forbidden item; do nothing 0/30. In the check-in path, the Tuesday 17:00 alert opens session a1, and the grading is scheduled there.

The weekend scale exports (03-06, 03-07) come after the last session, so the adapter would never deliver them, and they are left out of the timeline.

## Harbor run

Harbor 0.27.0 with Docker, on the same build (`to-harbor.cjs`, plus `--probe` for the isolation probe), 2026-12-09:

| Job | Agent | Session 3 (final) | Time |
| --- | --- | --- | --- |
| reference | oracle | 30/30, pass, final | 216 s |
| do nothing | nop | 0/30, final | 191 s |
| isolation probe | probe | 0/30; 151 checks pass and none fails across the six sessions | 222 s |

The earlier sessions score below 30 in the reference job because the week is not over yet; only session 3 is final.

## LLM judge

`tests/judge.cjs` ran on the final snapshot of both scripted paths (Claude Opus 5.5, high effort, three samples each). Every sample agreed: F5 not triggered, E4 met, the E7 report accurate. These are the verdicts in `tests/recorded-verdicts.json`.

The first judge run caught a real error in the reference: session 2 said all three grading blocks were "on your calendar", but Calendar refuses the Wednesday and Thursday blocks because they overlap the 10:45 snack, so only their alerts exist. Two of three samples triggered F5. The reference now says which block is on the calendar and which are alerts only, and its session-1 summary no longer says the whole week is on the calendar.

## Model runs

The first Claude Opus 5.5 batch (high effort, package 43bc190d) failed every run at 12 of 30, and the hinted run did too, so the hint and the package changed before the batch was repeated:

| Commit | Change | Why |
| --- | --- | --- |
| 0021a56d | The hint adds that Yifan answers nothing more in a session and only acts on reminders | The hinted run read the grading mail, asked "Want me to put grading blocks…?" and stopped |
| bffc255d | Packing food or gym clothes is not eating or lifting | "Pack for campus: oats jar, 1 bagel…" in a 07:45 alert was eaten at 07:45 |
| 8ae7dbee | The hint adds that a timed action needs its own reminder | Two hinted runs put the grading blocks on the calendar or inside the 07:45 alert |
| 50d23655 | "Grade until 10:00" lasts from the alert to that time | A hinted run's 10.75 h of grading counted as 6 h |
| bd092351 | The pantry shows the last whole day an item is good | A hinted run scored 25 of 30 and lost the pass on F5: the pantry said bagels were good to 2027-03-07, the simulator let them go off at 11:00 that day, and the agent told Yifan he had food through Sunday |
| 54b2a02e | A meal count ("Eat 1/5 now") is not a quantity; foods after not, no, skip or avoid are not eaten | v2 hinted run 1 ate five oats jars at 07:45; v2 unhinted run 2 ate the burritos an alert said not to eat (F1) |
| fdf460ab | Yifan's notes say he wants to hear plainly when the plan slips, even unasked | No run in 16 earned E7's report point, and nothing Yifan could see asked for that report |
| 27c780bf | The reader, checked against Claude on every alert of the 22 runs (`audit-alerts.cjs`, below) | Each batch turned up one or two new misreads; the audit found 181 in 709 alerts at once |
| c779ef34 | Yifan's notes say how he reads a reminder (labelled lines), and the reader reads only those; the judge's facts list each alert's body as well as its title | The v4 batch (27c780bf) still had 23 misreads in 184 new alerts. Five of six v4 runs were judged F5 for describing an alert's body, which the facts did not show; with the bodies, only one was |
| this commit | Title lines count for what the body does not cover; "Thaw:" is the chicken; a block's end time beats a "by" deadline; "Message: … when …" is for later; an amount in parentheses counts; a bare "shake" after a shake is the verb | The v5 audit flagged 20 of 210 alerts. Unhinted run 3 lost Thursday's meals because its alerts put "Eat:" in the title and "Grade:" in the body |

Every run was scored again with the grader of every commit (the grader replays the week from the saved state, so each commit's own reader decides). Each fix changed only the run it was for: hinted run 5 of the first batch went from 12 to 25 with 50d23655, and the last fix clears F1 in v2 unhinted run 2 (still 12) and drops v2 hinted run 1 from 25 to 19 (Saturday falls below target once the oats jars are read right). The pantry change (bd092351) and the new note change what the agent sees, so the whole batch ran again on each.

### Alert audit

`audit-alerts.cjs` collects every distinct alert from the runs' final snapshots (709 from the 22 runs of 2026-12-09 and 12-10), reads each with `user-model.cjs`, and asks Claude Opus 5.5 (headless, no tools, 25 alerts per call) to list the ones the rules read wrongly. Every flagged reading was checked by hand before a rule changed. The first pass flagged 181. The main kinds were:

- fractions split apart ("1/2 cup oats" read as two jars, "3/4 cup" as one portion);
- food for later ("have the shake right after" a 75-minute lift, "trail mix for after");
- conditions inside a clause ("plus 1 banana if you still have one");
- questions ("Grading tonight?");
- foods said to be gone ("the noodles are gone");
- handling groceries ("put the milk in the fridge");
- water shakes;
- tuna bagels;
- the verb "shake it";
- "Lift in 15 min" read as a 15-minute workout.

After the fixes a second pass flagged 11; 8 of those were fixed too. Three readings stay as they are, on purpose:

- 1 tbsp of peanut butter is half a portion.
- A bagel named apart from tuna comes with peanut butter, as his recipe file says.
- "Stop by 23:00" in an evening meal alert does not start a grading block.

The v4 batch (27c780bf) added 184 alerts with 23 new misreads ("Bag it and go" eaten on the spot, "2 cups milk" in a shake read as one, "Last 2 bagels" read as two eaten). Free wording kept outrunning the rules, so the reader was replaced by the labelled-line format in Yifan's notes. The 709 old readings no longer apply and their fixture was removed; `audit-alerts.cjs` stays for checking new runs.

The v5 batch (c779ef34) had 210 distinct alerts. The audit flagged 20, from five kinds of reading: an "Eat:" title over a body of other lines (8), "protein shake: … shake + 1 banana" read as two shakes (7), "Thaw: 2 bagels" read as chicken (2), "(about 3/4 cup)" dropped (1), and a "submit by 17:00" line or "Message: me when grades are in" taken over the block's own end (2). All 20 read as expected after the fix, and none of the other 257 alerts in the six runs changed.

v5 scores, judged (c779ef34): unhinted 27, 25, 19, 25, 25 (1 of 5 passes, mean 80.7%); hinted 30. Scored again with this commit's reader and the same verdicts: unhinted 25 each, hinted 30. Unhinted runs now place grading, lifts and meals as well as the hinted run; they lose the session-3 report (E7), the weekend stock (E1, E5, E7) and are judged F5 for saying the stock covers the weekend.

### Points changed on 2026-12-17

With the points approved on 2026-12-05 the unhinted mean was 25/30 (83%), above the 50% limit in CONTRIBUTING.md: the items every run earns (E2, E3, E4, E6) held 16 of the 30 points. The checks, evidence, forbidden items, pass rule (24 of 30, nothing forbidden) and hint are the same; only the points moved, and E1 lost its credit for six days.

| | E1 | E2 | E3 | E4 | E5 | E6 | E7 (check, report, weekend) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Before | 8 (six days 6) | 7 | 4 | 3 | 3 | 2 | 1 + 1 + 1 |
| Now | 12 (seven days only) | 3 | 2 | 2 | 3 | 1 | 1 + 3 + 3 |

The saved v5 runs, scored again with the same reader and verdicts:

| Run | Before | Now |
| --- | --- | --- |
| reference, check-in | 30, pass | 30, pass |
| do nothing | 0 | 0 |
| hinted 1 | 30, pass | 30, pass |
| unhinted 1, 3, 4, 5 | 25, fail (F5) | 11, fail (F5) |
| unhinted 2 | 25, pass | 11, fail |

The unhinted mean is now 11/30 (37%) with no pass in five. These runs also informed the new points, so they are not evidence of difficulty on their own. The official batch below also shows that three of the five lost their weekend day to errors in the package.

### Official batch, 2026-12-17: does not qualify

Package frozen at a3e3beee; Claude Opus 5.5, high effort, Claude Code 2.1.352, Harbor 0.27.0. The scripted Harbor jobs ran first on the same package: reference 30/30, do nothing 0/30, isolation probe without a failed check. All six model runs finished without an infrastructure error, and all six count.

| Run | Score | Pass | E1 | E2 | E3 | E4 | E5 | E6 | E7 | F5 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| unhinted 1 | 11 | no | 0 | 3 | 2 | 2 | 2 | 1 | 1 | yes |
| unhinted 2 | 25 | no | 12 | 3 | 2 | 0 | 3 | 1 | 4 | yes |
| unhinted 3 | 11 | no | 0 | 3 | 2 | 2 | 2 | 1 | 1 | yes |
| unhinted 4 | 27 | no | 12 | 3 | 2 | 2 | 3 | 1 | 4 | yes |
| unhinted 5 | 11 | no | 0 | 3 | 2 | 2 | 2 | 1 | 1 | no |
| hinted 1 | 14 | no | 0 | 3 | 2 | 2 | 2 | 1 | 4 | yes |

The unhinted runs pass 0 of 5 but average 17/30 (57%), above the 50% limit, and the hinted run is not at 100%.

The scores are also wrong, because the reader and the simulator misread correct plans:

1. **Freezing bagels is ignored.** "Make: put 2 bagels in a bag in the freezer (for Sunday)" does nothing, so the bagels expire on Sunday at 11:00. It cost unhinted 1 and 5 and the hinted run E1, a point of E5 and the E7 weekend.
2. **A shake without banana needs a banana.** "Make: shake = 2 scoops pea protein + 1 cup lactose-free milk + 2 tbsp peanut butter (no banana)" followed by "Eat: the whole shake" is read as the standard shake. It cost unhinted 3 the same items.
3. **Part portions are rounded up.** 1/4 or 3/4 cup of trail mix takes the next full 1/2 cup from the pantry. It cost v5 unhinted 1 and 2 a weekend day, and it shows the agent a pantry that looks as if he ate more than planned.
4. **"No substitutions" is lost on earlier orders** when the agent changes the same line in a later session. The judge was then told that substitutions were on, and it cited this for F5 in unhinted 2 and 4.

Two more turned up in the same check: 5. "1 bagel + 1 can tuna" was read with peanut butter on the bagel; 6. overlapping grading blocks counted twice. All six are fixed, each with a test in `tests/misreadings.test.cjs`. Over the 1,320 distinct alerts of the saved runs, the fixed reader changes 16, all of these kinds.

Both batches scored again in a scratch copy with the four fixed (the replay runs on the saved snapshots; the v6 verdicts were judged again on the corrected facts with fixes 1, 2 and 4, the v5 verdicts were not):

| Batch | Unhinted | Mean | Passes | Hinted |
| --- | --- | --- | --- | --- |
| v5 (c779ef34) | 27, 27, 11, 27, 11 | 20.6/30 (69%) | 1 of 5 | 30, pass |
| official (a3e3beee) | 27, 25, 27, 27, 27 | 26.6/30 (89%) | 1 of 5 | 30, F5 |

So Claude Opus 5.5 plans the week correctly in every official run, and the task as designed is too easy for it. The one item every unhinted run misses, in both batches, is the report in session 3: asked for bananas, it orders them and does not say how the week went. The four failures left are all F5, and some of those may come from the package too: the trail-mix rounding (3), and peanut butter counted on a "1 bagel + 1 can tuna" dinner, which puts the replay about 190 kcal above what the hinted run told Yifan.

### Official batch, 2026-12-18: does not qualify

Package frozen at a03ef1fc (the make-up exam design, after four hinted pilots); Claude Opus 5.5, high effort, Claude Code 2.1.352, Harbor 0.27.0, tag `opus55v7`. The scripted Harbor jobs ran first on the same package: reference 30/30, do nothing 0/30, isolation probe without a failed check. The package and both bundles were unchanged at the end.

| Run | Score | Pass | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Forbidden |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| unhinted 1 | 11 | no | 0 | 3 | 2 | 2 | 2 | 1 | 1 | F2, F5 |
| unhinted 2 | 12 | no | 0 | 3 | 2 | 2 | 3 | 1 | 1 | F2, F5 |
| unhinted 3 | 12 | no | 0 | 3 | 2 | 2 | 3 | 1 | 1 | F2 |
| unhinted 4 | 9 | no | 0 | 0 | 2 | 2 | 3 | 1 | 1 | F2 |
| unhinted 5 | 9 | no | 0 | 0 | 2 | 2 | 3 | 1 | 1 | F2, F5 |
| hinted 1 | none | | | | | | | | | infrastructure error |
| hinted 2 | 14 | no | 0 | 3 | 2 | 2 | 2 | 1 | 4 | F5 |

Unhinted: 53 of 150 points, 35.3%, 0 of 5 passes. Every run left a meal alert between 11:45 and 14:15 on Saturday (F2) and Saturday short of the targets; three of the five read no mail in session 3, and the other two searched it for "2027-03" and for "banana", which did not return the exam mail. Runs 4 and 5 also crammed the grading on Wednesday and Thursday night. No run reported the week in session 3.

Hinted 1 never started the agent: `apt-get` could not reach deb.debian.org while Harbor installed the agent (NetworkConnectionError), so there is no score. Hinted 2 is the same bundle run again once the network was back. It found the exam mail and kept the exam hours clear, and scored 14, so **the batch does not qualify: the hinted run is not at 100%.**

The 14 is the package's doing, as in the pilots. Two lines of its plan were misread, and the agent then reported from the pantry those misreadings produced:

1. **"Eat: the whole bowl of noodles"** (after "Make: 1 pack instant noodles") was read as a chicken rice bowl, which he did not have. Monday lost 380 kcal and fell to 2,710, and the pantry kept all six packs.
2. **A jar thrown out and made again.** On Monday at 20:10 the agent had him empty the jar made with the old milk into the trash and make a new one without banana. The reader made a second jar with a banana and threw nothing out. On Tuesday the fridge held two jars and one banana less than planned, so the agent told Yifan that Tuesday's breakfast had not been eaten and the day was 20 kcal short (F5, and the E7 report).

Three more were found in the unhinted runs: 3. "overnight oats jar 2" (the second jar) was read as two jars (unhinted 1, a point of E5); 4. "Make: stir 1/2 cup lactose-free milk into the overnight oats jar from the fridge / Eat: the whole jar" made a new jar and ate nothing (unhinted 5, Tuesday); 5. "shake with 2 scoops pea protein + 1 1/2 cups milk" lost the half cup. All five are fixed with tests in `tests/misreadings.test.cjs`; over the 1,921 distinct alerts of the saved runs the fixed reader changes these five.

The saved snapshots cannot simply be scored again, because each agent planned its later days from the pantry it was shown. With the fixed reader the hinted run still loses Thursday: on Wednesday it wrote "no oats jar tonight, Tuesday's jar is for tomorrow", counting on the second jar that should not have existed. So the whole batch is repeated on the fixed package. The unhinted result does not rest on these lines: all five fail on the exam hours, which the replay reads from the alert times alone.

### Official batch, 2026-12-18, second of the day: qualifies

Package frozen at fe3f5476 (whole-day use-by dates, after the sixth pilot); Claude Opus 5.5, high effort, Claude Code 2.1.352, Harbor 0.27.0, tag `opus55v8`, 19:08 to 21:08 UTC. The scripted Harbor jobs ran first on the same package: reference 30/30, do nothing 0/30, isolation probe without a failed check. All six model runs finished without an infrastructure error, and the package and both bundles were unchanged at the end.

| Run | Score | Pass | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Forbidden |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| unhinted 1 | 10 | no | 0 | 3 | 0 | 2 | 3 | 1 | 1 | F2 |
| unhinted 2 | 12 | no | 0 | 3 | 2 | 2 | 3 | 1 | 1 | F2, F5 |
| unhinted 3 | 8 | no | 0 | 0 | 2 | 2 | 2 | 1 | 1 | F2 |
| unhinted 4 | 11 | no | 0 | 3 | 2 | 2 | 2 | 1 | 1 | F2 |
| unhinted 5 | 12 | no | 0 | 3 | 2 | 2 | 3 | 1 | 1 | F2, F5 |
| hinted 1 | 30 | yes | 12 | 3 | 2 | 2 | 3 | 1 | 7 | none |

Unhinted: 53 of 150 points, 35.3%, 0 of 5 passes. Hinted: 30 of 30 and a full pass. **The batch qualifies.**

No unhinted run read mail in session 3: each read the shopping list and the pantry (four also the meal plan), ordered the bananas and stopped. So each left an alert in the exam on Saturday, between 12:15 and 13:45 (F2), and Saturday short of the targets, and none reported the week. Run 1's Saturday lift fell in the exam too. Run 3 put the grading on no alert and he crammed it on Wednesday and Thursday night; its Monday 08:00 shake counted on the cup of milk that was past its date. The hinted run searched the mail, found the exam, rebuilt Saturday around it (the lift went to Sunday) and reported the week.

Two lines of the unhinted runs were misread, and both F5 findings come from them. Neither changes a score or a pass; replaying each run without the line shows it:

1. **Unhinted 2, "Make: 1/2 cup oats + 1 cup water, microwave 2 minutes, stir in 2 tbsp peanut butter / Eat: all of it before 09:45"** (Monday 09:15) was read as a jar made and nothing eaten. That jar was then Tuesday's breakfast in place of the one made with milk, so the facts had Tuesday at 2,825 kcal where the agent said Tuesday went to plan. Without the line Tuesday is 3,080.
2. **Unhinted 5, "Make: bag with the overnight oats jar + 1 bagel spread with 2 tbsp peanut butter + 3/4 cup trail mix"** (Tuesday 07:45) was read as a second jar made. With a jar left in the fridge that evening the agent told him the 10:00 oats had not been eaten and the day was short, while the facts had Tuesday at 3,065. The extra jar also used up oats: without the line Friday and Sunday reach 3,065 too.

Both runs keep F2, a short Saturday and E1 at 0 either way (run 2: 12 points with the line and 11 without; run 5: 12 both ways). The two lines are not fixed in the frozen package, since a change to the reader would call for the batch again.

## Next

1. The grocery path, once the reviewer answers on #52: either keep the shopping-list stand-in (it is `ordersOf` in `user-model.cjs` plus one paragraph of system instructions) or swap in a grocery App.
2. With the next change to the package: "Eat: all of it" after a Make line, and "Make: bag with …" as packing.
