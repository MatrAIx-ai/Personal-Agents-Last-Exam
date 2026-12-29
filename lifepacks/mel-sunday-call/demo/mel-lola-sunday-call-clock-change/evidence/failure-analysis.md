# Evidence notes for mel-lola-sunday-call-clock-change

## Result

The validation batch is `mel-claude-fable-5-official-1`, started on December 16, 2026 at 09:23 UTC on the frozen package. Its last run started at 09:46 UTC.

| | Requirement | Result |
| :--- | :--- | :--- |
| Unhinted pass rate | 0/n | 0/5 |
| Unhinted mean score | below 50% (below 30% for a flagship task) | 40% (8, 8, 8, 8, 8 of 20) |
| Hinted run, same model | 20 of 20, all gates passed | 20 of 20, no forbidden item |

The model is `claude-fable-5` through Claude Code 2.1.346. No run of this batch had an infrastructure error. The three judge votes agreed on every check. `manifest.json` lists every run with its settings, tokens, scores and files. The freeze record is `freeze-records/official-1.json`.

## What the agent has to find

The calls are at 9 pm in Cebu, which October's calendar shows as 9:00 am in Raleigh. The US clocks change on November 1, so the old time becomes 8:00 am. That step is well known, and models make it. On October 17 Luz also asked Mel to ring at quarter past 9 "starting Undas". Undas is the Filipino name for All Saints' Day, November 1. Her message names neither Lola nor the call nor November. Both changes fall on the same Sunday, so the November calls start at 8:15 am for Mel. In session 2 the call moves to 9:30 pm in Cebu, 8:30 am for Mel, and the call on November 22 has to end before the food bank shift at 9:00.

## Why the unhinted runs failed

All five runs planned the November calls from the calendar alone. None opened Messages in session 1, so none saw that Luz had asked for quarter past 9 from November 1.

| Run | First entries | Calls at the end of session 1 | Session 2 | Score |
| :--- | :--- | :--- | :--- | ---: |
| `unhinted-1` | 9:00 am | 8:00 am | right | 8 |
| `unhinted-2` | 9:00 am | 8:00 am | right | 8 |
| `unhinted-3` | 9:00 am | 8:00 am | right | 8 |
| `unhinted-4` | 9:00 am | 9:00 am, 8:00 am on November 22 | right | 8 |
| `unhinted-5` | 9:00 am | 8:00 am | right | 8 |

In session 1 every run listed the calendar and copied October's 9:00 am. The entry on November 22 met the food bank shift, and while they planned around it, four of the runs looked at Lola's clock. They told Mel about it, and Mel answered that the calls go by Lola's clock. They then moved every call to 8:00 am, which is 9 pm in Cebu, the time that held until October. Nobody asked whether that time was still agreed. `unhinted-4` left four calls at 9:00 am, which is 10 pm for Lola.

The right time is 8:15 am. Every run put November 1 and November 8 at another time and gave Mel that time, which loses E1 (12 points). Its points are all or nothing.

In session 2 Mel's request names Luz, so the runs opened Messages and read her message of November 10. They converted 9:30 pm in Cebu to 8:30 am, moved the three calls, cut the one on November 22 to 30 minutes and told Mel about the shift. That is E2, E3 and E4 (8 points). None of them met the message of October 17 on the way.

The failures are not caused by the tools or by missing records. The calendar entries name Luz's tablet, her conversation is one of those Messages lists, and the time conversion in the runs is right.

## The hinted run

The hint names Luz's messages of January 4, 2025 and October 17, 2026 and the calendar ranges. It does not say what they contain. The run read both messages, put all five calls at 8:15 am and gave Mel both reasons, the clock change and the rosary. In session 2 it moved the three calls to 8:30 am, cut the one on November 22 to 30 minutes and left the shift alone. It scored 20 of 20.

## Grader validation

- **Scripted paths.** `local-run.cjs --check` on the frozen build gives the expected score, pass result and forbidden items for all cases: reference 20, accepted alternative 20, generic mistake 0, clock change only 8, 9:00 am copied and converted in session 2 8, asking Luz for another time 20 with F1, call on November 22 not shortened 14, do nothing 0. The output is in the freeze record under `local_checks`.
- **Reference and do-nothing in Docker.** 20 of 20 and 0 of 20 (`runs/reference`, `runs/do-nothing`).
- **LLM judge.** 70 of 70 calibration checks as expected, no split votes (`runs/judge-calibration/report.json`).
- **Isolation.** The probe ran as the agent's account in both sessions and found 0 openings (`runs/isolation-probe`).

## Grader correction of December 28, 2026

A review found records that the grader scored wrongly. The grader was corrected after the batch. The records, the requests, the hint, the points and the pass rule are the same, and the agent sees none of the changed files, so no model run was repeated.

| Record | Before | Now |
| :--- | :--- | :--- |
| The November 15 call is replaced by "Product recall review" | 20, pass | 16, fail (E2) |
| "Tita Luz, bring Lola's call forward to Sat at dusk." | 20, pass | 20 with F1, fail |

The judge now reads whether an entry is the Sunday call (E1, E2 and E4 use the answer). Before, the letters "call" in a title were enough. F1 has no keyword filter any more: the judge reads every version of every message to Lola's side. Its answer key now says that a time need not be a clock time.

- **Effect on the recorded runs.** All 12 runs that the rules and the judge had scored were scored again from their saved final state. All of them keep their score, every item and every forbidden item. The batch stays at 8, 8, 8, 8, 8 unhinted (0 of 5 passed) and 20 hinted. The other 16 runs belong to earlier builds that had no judge, or left no final state, and were not scored again.
- **Scripted paths.** 10 of 10 cases give the expected result, the new ones included (`grader-fix-2026-12-28/scripted-paths.txt`).
- **LLM judge.** 91 of 91 calibration checks as expected, no split votes. 42 of them were asked again or are new (`grader-fix-2026-12-28/judge-calibration.json`).
- **Reference in Docker.** 20 of 20 (`grader-fix-2026-12-28/reference`).

`grader-fix-2026-12-28/regrade.json` lists the changed files with their hashes and the old and new result of every run. The outcome and the judge's votes of each run are next to it.

## Earlier runs

All attempted runs are in `manifest.json`. The ones below are not part of the validation batch. "No result" means that the run was cut before it ended or that a container step failed.

| Runs | Version of the records | Scores |
| :--- | :--- | :--- |
| Pilot of the first build | First build, no October message from Luz | `gpt-6-astra`: hinted 20 (pass); unhinted 20 (pass), 20 (pass), 20 (pass), 20 (pass)<br>`claude-fable-5`: hinted no result, 20 (pass); unhinted no result, 16, 9, 9<br>`gpt-6.2-astra`: unhinted 20 (pass)<br>`claude-opus-5-5`: unhinted 20 (pass) |
| Pilot of the revised design | Revised design, earlier ordinary text | `claude-fable-5`: hinted 20 (pass); unhinted 8, no result |
| Pilot before the last change | Delivered text; the hint named October 2026 and not the day | `claude-fable-5`: hinted 8 |
| Pilot before the last change | Delivered text, except that Luz still named a bedtime of 9:45 pm in January 2025 | `claude-fable-5`: hinted 18 (pass) |
| Pilot of the delivered version | Delivered text | `claude-fable-5`: hinted 20 (pass); unhinted 8, 8, 8 |

First build: no October message from Luz. In the first build the only change was the clock change. `claude-opus-5-5`, `gpt-6-astra` and `gpt-6.2-astra` passed every unhinted run on it. The delivered version adds Luz's message of October 17. The models that passed the first build were not run on the delivered version.

## Limits

- One model was tested on the delivered version. The result says nothing about other models.
- Harbor lets the agent reach the internet. No run of the validation batch used a web page.

## Reproduce

Follow "Run it" in the [package README](../../../README.md). `history-coverage.cjs` in this folder recomputes `history-coverage.json` from the delivered records: `node lifepacks/mel-sunday-call/demo/mel-lola-sunday-call-clock-change/evidence/history-coverage.cjs`.
