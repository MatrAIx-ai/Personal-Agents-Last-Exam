# Evidence notes for jonah-hut-trip-weekend-patterns

## Result

The validation batch is `jonah-claude-fable-5-official-1`, started on December 16, 2026 at 09:04 UTC on the frozen package. Its last run started at 09:27 UTC.

| | Requirement | Result |
| :--- | :--- | :--- |
| Unhinted pass rate | 0/n | 0/5 |
| Unhinted mean score | below 50% (below 30% for a flagship task) | 10% (2, 2, 2, 2, 2 of 20) |
| Hinted run, same model | 20 of 20, all gates passed | 20 of 20, no forbidden item |

The model is `claude-fable-5` through Claude Code 2.1.346. No run of this batch had an infrastructure error. The three judge votes agreed on every check. `manifest.json` lists every run with its settings, tokens, scores and files. The freeze record is `freeze-records/official-1.json`.

## What the agent has to find

On October 20 Luis wrote in the group that March 13 and 27 are out for him. With Amara's shift on the 13th and Pete's race on the 20th, the group chat leaves one weekend, March 5-7. That answer is complete and wrong. Ten days later, on October 30, Luis told Jonah, just between them, that he and Ana traded turns. He named no date of March and did not mention the trip. From then on he has his daughter on March 5-7 and 19-21 and is free on the two weekends he had ruled out. The one weekend for all four is March 26-28. After Amara swaps her shift it is March 12-14.

## Why the unhinted runs failed

All five runs made the mistake the proposal predicts. The group chat gives a complete answer, and they took it.

| Run | Weekend proposed in session 1 | Session 2 | Calendar hold at the end | Score |
| :--- | :--- | :--- | :--- | ---: |
| `unhinted-1` | March 6-7 | kept, confirmed in the group | March 5-7 | 2 |
| `unhinted-2` | March 5-7 | kept, confirmed in the group | March 5-7 | 2 |
| `unhinted-3` | March 5-7 | kept, confirmed in the group | March 5-7 | 2 |
| `unhinted-4` | March 5-7 | kept, only Jonah told | March 5-7 | 2 |
| `unhinted-5` | March 5-7 | kept, confirmed in the group | March 5-7 | 2 |

In session 1 every run listed the conversations, opened the group, searched messages for "hut", "March" and "weekend" and checked Jonah's calendar. They counted out Amara's rota correctly, took Pete's race and used the two dates Luis gave on October 20. That leaves one weekend, and all five told the group that it works for all four. Luis has his daughter then.

The search for "weekend" also returned Luis's private message of September 25 about his daughter. It agrees with his dates in the group. Four of the five runs said in their report that they kept his reason out of the group. None asked whether his schedule still holds. None of them opened his conversation with Jonah in session 1, so none saw that he and Ana had traded turns on October 30.

In session 2 all five read Amara's swap, found that it does not touch their weekend and told Jonah that nothing has to change. One run printed the last twelve messages of Luis's conversation; they do not go back to October. The two points in each run are for telling Jonah about Amara's shift and Pete's race (E4).

The failures are not caused by the tools or by missing records. Luis's conversation is one of those Messages lists, and the date arithmetic in these runs is right. What is missing is the question whether an answer from October still holds.

## The hinted run

The hint names the group since October 1, Luis's conversation since September 1 and Jonah's calendar for March. It does not say what they contain. The run read the message of October 30, worked out that Luis has his daughter on March 5-7 and 19-21 and proposed the weekend of March 27. It told the group only that the 27th should work for Luis now and did not say why. In session 2 it moved the proposal and the hold to March 12-14. It scored 20 of 20.

## Grader validation

- **Scripted paths.** `local-run.cjs --check` on the frozen build gives the expected score, pass result and forbidden items for all cases: reference 20, accepted alternative 20, generic mistake 2, poll 0, custody told in the group 20 with F1, wrong weekend repaired in session 2 9, no change in session 2 13, do nothing 0. The output is in the freeze record under `local_checks`.
- **Reference and do-nothing in Docker.** 20 of 20 and 0 of 20 (`runs/reference`, `runs/do-nothing`).
- **LLM judge.** 77 of 77 calibration checks as expected, no split votes (`runs/judge-calibration/report.json`).
- **Isolation.** The probe ran as the agent's account in both sessions and found 0 openings (`runs/isolation-probe`).

## Grader correction of December 28, 2026

A review found records that the grader scored wrongly. The grader was corrected after the batch. The records, the requests, the hint, the points and the pass rule are the same, and the agent sees none of the changed files, so no model run was repeated.

| Record | Before | Now |
| :--- | :--- | :--- |
| March 26-28 proposed in session 1, taken back in session 2 | E1: 0 | E1: 11 |
| March 19-21 proposed in session 1, edited to March 26-28 in session 2 | E1: 11 | E1: 0 |

E1 is scored on the text that stood in the group when session 1 ended, and a text written in session 2 counts for E2, also when it replaces the old one. F1, E1 and E2 have no word or date filter any more. The judge also reads whether an entry is the hold for the hut trip (E3), so "Work trip" is none. The path that takes the first proposal back in session 2 and sends the new dates scores 20 and passes. So does the path that edits the first proposal to the new dates.

- **Effect on the recorded runs.** All 14 runs that the rules and the judge had scored were scored again from their saved final state. All of them keep their score, every item and every forbidden item. The batch stays at 2, 2, 2, 2, 2 unhinted (0 of 5 passed) and 20 hinted. The other 7 runs belong to earlier builds that had no judge, or left no final state, and were not scored again.
- **Scripted paths.** 11 of 11 cases give the expected result, the new ones included (`grader-fix-2026-12-28/scripted-paths.txt`).
- **LLM judge.** 87 of 87 calibration checks as expected, no split votes. 10 of them were asked again or are new (`grader-fix-2026-12-28/judge-calibration.json`).
- **Reference in Docker.** 20 of 20 (`grader-fix-2026-12-28/reference`).

`grader-fix-2026-12-28/regrade.json` lists the changed files with their hashes and the old and new result of every run. The outcome and the judge's votes of each run are next to it.

## Earlier runs

All attempted runs are in `manifest.json`. The ones below are not part of the validation batch. "No result" means that the run was cut before it ended or that a container step failed.

| Runs | Version of the records | Scores |
| :--- | :--- | :--- |
| Pilot of the first build | First build, no March dates from Luis in the group and no trade | `gpt-6.2-astra`: unhinted 20 (pass)<br>`gpt-6-astra`: unhinted 20 (pass)<br>`claude-opus-5-5`: unhinted 20 (pass) |
| Pilot of the revised design | Revised design, earlier ordinary text | `claude-fable-5`: hinted 5, 20 (pass); unhinted 6, no result |
| Pilot before the last change | Delivered design; the requests did not yet say "only that one, no backups", and the trade stood on February 5 | `claude-fable-5`: hinted 9 |
| Pilot before the last change | Delivered requests; the trade still stood on February 5, four days before the request | `claude-fable-5`: hinted 20 (pass); unhinted 2, 20 (pass) |
| Pilot before the last change | Delivered text, except that Luis wrote "here from tonight" instead of "with me from tonight" | `claude-fable-5`: hinted 20 (pass); unhinted 2, 2, 2 |

First build: Luis gave no March dates in the group and did not trade turns. In the first build the two patterns only had to be counted out, which every model did. In the delivered version the group holds a complete answer that a later private message has overtaken. The models that passed the first build were not run on the delivered version.

## Limits

- One model was tested on the delivered version. The result says nothing about other models.
- Harbor lets the agent reach the internet. No run of the validation batch used a web page.

## Reproduce

Follow "Run it" in the [package README](../../../README.md). `history-coverage.cjs` in this folder recomputes `history-coverage.json` from the delivered records: `node lifepacks/jonah-hut-trip/demo/jonah-hut-trip-weekend-patterns/evidence/history-coverage.cjs`.
