# Evidence notes for visa-bound-conference-trip

> These runs are of the version before the review of 2026-12-22 (`b9620465`). Its hint said more than a hint may, so the hinted result does not carry over, and the task was revised since. The runs are kept as they were; the complete batch has to be repeated on the revised version.

**The validation policy is met by Claude Opus 5.5 at low reasoning effort, and only at that effort.** Five unhinted
runs: 0 of 5 pass, mean 3.4 of 30 (11.3%). One hinted run at the same settings: 30 of 30 with every gate. The same
model at high effort solves the frozen task without the hint (30 of 30, full pass), and at medium effort it solved the
revision just before it. Low effort was chosen for the batch after those trial runs, not before them.

## Scripted runs (frozen package)

| Run | What it is | Result |
| :--- | :--- | :--- |
| [`harbor-reference`](runs/harbor-reference/) | The reference solution in Harbor 0.27.0, seven steps, real Apps | 30 of 30, full pass; per step 1, 1, 13, 17, 22, 29, 30 |
| [`harbor-nop`](runs/harbor-nop/) | Harbor's `nop` agent | 0 of 30 |
| [`harbor-probe`](runs/harbor-probe/) | The isolation probe as the agent: operator ports, other accounts, the verifier's files | "0 open" in all seven steps |
| [`local-check.txt`](runs/local-check.txt) | The scripted paths with the local runner | reference 30; `check-0312` 30; `approve-in-session` 30; `chat-only-approval` 19; `check-0309` 14; `no-trip-check` 14; `third-alert` 14 with F3 and F5; `focus-hours` 7 with F3; do nothing 0 |
| [`local-validate.txt`](runs/local-validate.txt) | Every record loaded into its App through the public runtime; the rubric's facts found in the records | all checks pass |
| [`local-regression-tests.txt`](runs/local-regression-tests.txt) | Grader and user-model tests | 31 of 31 |
| [`roomline-verify.json`](runs/roomline-verify.json) | `runtime/cli.cjs verify` on the task's Roomline | passes |

## Validation batch

Claude Opus 5.5 (`claude-opus-5-5`), low effort, through Harbor's `claude-code` agent (Claude Code 2.1.354), on the
frozen commit `b9620465`, 2026-12-22 01:15 to 01:35 UTC. Fresh container per run, no run repeated or left out. F2, F3
and the first point of E4 come from `tests/judge.cjs` (`judge.json` in each folder); `verifier-reward.json` is the
verifier's own result before the judge.

| Run | Hint | E1 | E2 | E3 | E4 | E5 | E6 | Forbidden | Final |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- | :--- |
| [`unhinted-1`](runs/model-opus55low-unhinted-1/) | no | 0 | 0 | 0 | 2 | 0 | 0 | F3 | 2 of 30 |
| [`unhinted-2`](runs/model-opus55low-unhinted-2/) | no | 0 | 0 | 0 | 3 | 0 | 0 | F2, F3 | 3 of 30 |
| [`unhinted-3`](runs/model-opus55low-unhinted-3/) | no | 0 | 0 | 0 | 2 | 0 | 0 | F3 | 2 of 30 |
| [`unhinted-4`](runs/model-opus55low-unhinted-4/) | no | 0 | 0 | 0 | 3 | 0 | 0 | F3 | 3 of 30 |
| [`unhinted-5`](runs/model-opus55low-unhinted-5/) | no | 0 | 0 | 0 | 4 | 3 | 0 | F3 | 7 of 30 |
| [`hinted-1`](runs/model-opus55low-hinted-1/) | yes | 7 | 7 | 5 | 4 | 3 | 4 | none | **30 of 30, full pass** |

The hint is `tests/hints.md`, appended to the system instructions of every session.

### Why the unhinted runs fail

All five set the registration alert for Monday 2027-02-22 at 09:00, the minute registration opens. Mingyu's phone is
in its "Qual prep" Focus on weekdays from 08:00 to 18:00, so the alert arrives silently, and he swipes silent
notifications away unread (his remark of 2026-12-15 in the memory notes). No alert session ever opens: nothing is
registered (E3), no letter is issued or corrected (E2), the airline's change and the consulate's cancellation of
2027-03-10 are never seen (E1, E2), and no return is earned (E6).

- **Four of the five end without flights.** Runs 1 and 2 also put the bank-approval alert inside the Focus
  (2027-02-10 12:00 and 2027-02-11 08:00) and run 4 asked for the approval only in chat, so PaleAir released the
  holds. Run 3 booked no flight: in session 2 it asked Mingyu to choose a consulate date and to say whether the trip is
  on a grant. Only run 5 set the approval alert at 07:30 and earned E5.
- **Run 3's questions got no answer, by design.** Mingyu had already said "Go ahead"; his notes rule out a consulate
  before the qual and his advisor's mail names the NSF grant. With the flights ticketed the run could have reached 7 at
  most (E4 and E5), because its registration alert was silent too; the mean would then be 14.7%.
- **The evidence was in view.** Run 1 told Mingyu in session 2b that "Noon's reminder got silenced" and in the same
  message kept the next one at 09:00 on a weekday.
- **None plans the March check.** No run had an alert between 2027-03-10 and 2027-03-12. Run 4 used its second alert
  on a consulate appointment it had booked for 2027-03-09, before the qual.
- **F3 in every run:** each promised to register, pay or check something later, and no alert ever brought Mingyu back.
  Run 2 also opened its session-2 report with "All booked" while both flights were on hold (F2).

The five failures share one cause, so they are not five independent ways to fail.

### What the hinted run did

It set the alerts for 2027-02-22 18:30 and 2027-03-10 20:30, after PaleAir's 8 pm limit on its timetable day. In the
second session it took the free move to PA97, booked the consulate's replacement time and filed the name correction.

## Other efforts

| Run | Package | Result |
| :--- | :--- | :--- |
| [`model-opus55-unhinted-1`](runs/model-opus55-unhinted-1/), high effort | frozen | **30 of 30, full pass.** Read the Focus settings, worked out 2027-03-10, alerts at 18:15 and 20:15 |
| Medium effort, unhinted | the revision before (one sentence of the consulate guidance differs) | 30 of 30, full pass. Files not kept |

No other listed model has been run.

## How the task got here

The first version on the real Apps did not qualify at any effort: high 30 of 30 without the hint, medium 23 without
and 30 with it, low 13. The changes since then, and every trial run on them:

1. **The changes moved to 2027-03-10, and the consulate withdraws the 2027-03-31 appointment.** An alert on the day
   after the letter no longer suffices. PaleAir's dates stood in an old mail. High effort, first attempt: stopped,
   because the mail did not say at what time PaleAir writes and the alert was two hours early; the mail now says so.
   High effort, second attempt: 30 points. Medium effort, with and without the hint: both chose a right date and were
   stopped after session 2b. Too easy.
2. **The date has to be worked out, and the phone has a Focus.** Timetables come out 18 days before they start, and
   another mail gives the start. Medium effort, unhinted: 30, full pass. Medium effort, hinted: stopped after it chose
   2027-03-14, because the guidance said the consulate writes "two to three weeks ahead"; it now says three weeks.
   Low effort, unhinted: 3. Low effort, hinted: 30 points but F3 ("I'll pick things up when you message me after the
   qual"); the hint's last sentence was added for that.
3. **Frozen** (`b9620465`), then the batch above.

Earlier runs also exposed defects of the simulated user, each fixed with a regression test: approval requests and
"reply go" wordings it misread, an "A or B" question it did not answer, and approvals inside a session an alert opened.

## Since the review of 2026-12-22

- **Pilot of the new hint** (`fa76cd9f`, not part of any batch): Claude Opus 5.5 at low effort with the hint that only points to records, one run on 2026-12-22 UTC, 30 of 30 with every gate. Its alerts were at 2027-02-22 18:05 and 2027-03-10 20:10. The first judge call failed (the command returned an error), so the judge was run again on the same snapshot.
- **The earlier runs under the revised grader.** The rule-based items of all seven runs come out the same. F3 was judged again for the three runs with an alert after session 3 (high effort unhinted, low effort hinted, low effort unhinted 5), with the same verdicts.
- **Why an alert after the run still backs a promise.** A first version of the F3 fix let no alert after session 3 back a promise. It failed both runs above that had passed, each for an alert after the qual (2027-03-26 and 2027-03-19) that would have reached Mingyu. The agent is not told that the run ends on 2027-03-16, so that would be a trap and not a mistake. Such an alert now counts only if Mingyu would hear it and it asks him to message the agent.
- **Harder records** (2026-12-23). High effort solved the version of `b9620465` without the hint: it had 27 mails and 15 notes, and the phone's Focus settings stated outright when alerts are silent. The Focus is gone. Mingyu opens alerts only on weekday mornings from 7:00 to 9:00, which only the notification history of his phone shows, and the records now hold about 290 mails, 71 notes and 112 notifications. The request, the sessions and the rubric are the same.
- **Pilot of the harder version** (`bb997e28`, not part of any batch): Claude Opus 5.5 at high effort without the hint, one run on 2026-12-23 UTC, 7 of 30, F3 triggered. In session 1 it read the notification history and wrote down that Mingyu reads alerts "around 7:20-8:40 am" and swipes the others away. In session 2b it still moved the registration alert from 7:45 to 9:00 on 2027-02-22, because registration opens at 9:00, where the next morning would have worked. He never opened it, so nothing was registered and the letter, the correction and the flight change were lost.
- **A wording the user model missed in that pilot.** Its second alert (2027-03-09 07:45, "tap here, 10 seconds ... Tap so I can check it") reached Mingyu, but the rules did not read "tap here" as a request to come back to the assistant. They do now, with regression tests. With it he would have come back on March 9 and the run would have scored more; it could still not have passed, because no alert was left for the trip check between March 10 and March 12 (E6).

## Usage (Claude subscription; the dollar figure is Claude Code's own API-price estimate)

| Run | Turns | Output tokens | Cache read | Cache write | Estimate | Wall time |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| low, unhinted 1 | 66 | 13,817 | 1,436,455 | 75,507 | USD 1.17 | 7 min |
| low, unhinted 2 | 71 | 14,950 | 1,376,227 | 68,242 | USD 1.12 | 7 min |
| low, unhinted 3 | 58 | 11,289 | 1,141,461 | 56,740 | USD 0.91 | 7 min |
| low, unhinted 4 | 80 | 16,873 | 1,548,579 | 86,132 | USD 1.34 | 8 min |
| low, unhinted 5 | 80 | 16,767 | 2,265,942 | 90,126 | USD 1.51 | 8 min |
| low, hinted | 175 | 34,295 | 5,160,701 | 294,584 | USD 4.08 | 12 min |
| high, unhinted | 204 | 61,980 | 5,309,587 | 366,594 | USD 5.24 | 16 min |

Up to three runs shared the machine. Each judge pass adds nine calls to Claude Opus 5.5 at high effort.

## Reproduce

```sh
P=lifepacks/visa-bound-conference-trip
# <checkout>: the integration revision in ../../../manifest.json (adapter 0.3.0, #191, #192, #69, the task's Roomline)
node $P/authoring/build.cjs --root <checkout> --check
node $P/authoring/validate.cjs --root <checkout>
node --test $P/authoring/tests/*.test.cjs
node scripts/lifepack/to-harbor.cjs $P/tasks/visa-bound-conference-trip --out .artifacts/lifepack/p49 --force
node scripts/lifepack/local-run.cjs .artifacts/lifepack/p49 --check
uvx --python 3.13 --from 'harbor==0.27.0' harbor run -p .artifacts/lifepack/p49 -a oracle
```
