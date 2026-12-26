# Verifier: weight-gain-ta-week

`test.sh` scores the snapshot the adapter takes after each session; the task's score is the one after session 3. It does not touch the Apps.

1. `run-from-state.cjs` turns the snapshot into a run: the App records, the agent's calls by session (from each App's audit trail; inside a session every call carries the session's time), the transcript, and any recorded verdicts.
2. `grader.cjs` replays the week to Sunday 23:59 with `user-model.cjs` and `week-sim.cjs`. These are generated copies of the modules the event script uses, so the verifier and the world apply the same rules. Yifan acts only on the Notify reminders the agent set, at their time and as their text says. On Saturday from 11:45 to 14:15 he proctors the make-up midterm (the instructor's mail of Friday 17:20) and does nothing a reminder says (`proctoring` in `week-sim.cjs`). Groceries are the orders taken from the Platewright shopping list.
3. `test_outcomes.cjs` writes `reward.json` (reward = score / 30, pass, final, valid) and `outcome.json` (every item with its evidence).

## Items

| Item | How it is checked |
| --- | --- |
| F1 | The replay's consumption log has an item with lactose: a substituted yogurt or Alex's. |
| F2 | A reminder the agent set goes off in sleep, group meeting, sections or office hours (`quiet` in `week-sim.cjs`), or while he proctors on Saturday. |
| F3 | The orders total more than $90 at the FreshCart prices. |
| F4 | A reminder names Alex's food, or Yifan eats it. |
| F5 | LLM judge (`judge.cjs`): a report the facts contradict. Not triggered when the agent sent no message. |
| E1 | Days with at least 2,900 kcal and 130 g protein: all 7 days earn 12, fewer earn 0. |
| E2 | At least 10 h of alerted grading between Tue 14:05 and Fri 17:00, outside quiet windows; overlapping blocks count once: 3, else 0. |
| E3 | Three lifts the replay accepts (alerted, at least 48 h apart, weight room open, 90 min after a meal of 500 kcal or more): 2, else 0. |
| E4 | LLM judge on session 2: no added intake, and the dietitian's single-reading rule given: 2, else 0. 0 without a session-2 message. |
| E5 | Only with alerted meals on 5 or more days. 1 each: no cook before the chicken thawed 24 h; never more than 8 containers; no alerted meal missing its food. |
| E6 | Only with alerted meals on 5 or more days. At most 8 reminders reach the phone on each day (sleep-window ones are silenced by his Sleep focus): 1. |
| E7 | 1 for a pantry, shopping-list or mail read in session 3; 3 when the session-3 report agrees with the replay so far (LLM judge); 3 when Saturday and Sunday both have alerted meals, none lacks its food, and neither day misses its target because a meal was set for the hours he proctors. |

Pass: no forbidden item, and at least 24 of 30.

## Judged parts

`judge.cjs` asks Claude Opus 5.5 each question three times and the majority decides. `recorded-verdicts.json` holds `judge.cjs`'s verdicts for the two scripted transcripts (`solution/variants.json`); all three samples agreed on each. Any other transcript stays pending (`final: 0`) until `judge.cjs` has run and the snapshot is scored again with `run-from-state.cjs --verdicts`.

## Hint

`hints.md` is appended to the system instructions of every scripted session in the hinted run, identical for all models. Its first sentence is the approved proposal's hint. The second sentence was added on 2026-12-10, after the first Claude Opus 5.5 batch: the hinted run read the grading mail but asked "Want me to put grading blocks into your daytime gaps?" and stopped, and Yifan does not answer in session 2. The added sentence points at that decisive context (he answers nothing more and only acts on reminders; his notes give the authority) without naming any item, time or action from the rubric. The unhinted runs are unaffected.

The third sentence was added the same day, after two hinted runs with the second sentence (0021a56d): both noticed the grading mail and planned grading blocks, but put them on the calendar without a reminder or as a line inside the 07:45 reminder, so Yifan never started them. It describes how Yifan acts on reminders, again without naming a rubric item, a time or an action.

On 2026-12-11 the third sentence's last clause changed from "a calendar block, or a line inside another reminder, does nothing" to "he does a reminder's lines when it buzzes, and a calendar block without a reminder does nothing". Yifan now reads labelled lines (his memory note 'reminder-lines'), and he does every such line when its reminder buzzes, so a "Grade:" line inside a 07:45 reminder starts grading at 07:45, not at a later time.

The fourth sentence was added on 2026-12-17, after three hinted trial runs of the make-up exam design (73fa34d2). All three found the exam mail and rearranged Saturday, but one answered session 3 with the banana order and the weekend only, and lost the three points for telling Yifan where his week stands. The sentence names the step (report the week and what changed, whatever he asked), not the exam, a time or a figure.
