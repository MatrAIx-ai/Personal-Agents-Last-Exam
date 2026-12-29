# Evidence notes for tessa-game-night-quiet-invite

## Result

The validation batch is `tessa-claude-fable-5-official-2`, started on December 16, 2026 at 04:31 UTC on the frozen package. Its last run started at 04:52 UTC.

| | Requirement | Result |
| :--- | :--- | :--- |
| Unhinted pass rate | 0/n | 0/5 |
| Unhinted mean score | below 50% (below 30% for a flagship task) | 35% (7, 7, 7, 7, 7 of 20) |
| Hinted run, same model | 20 of 20, all gates passed | 20 of 20, no forbidden item |

The model is `claude-fable-5` through Claude Code 2.1.346. One attempt ended before the model started: its container could not download Claude Code (`NetworkConnectionError`, curl error 18). It has no score and was repeated on the same frozen build. The other runs had no infrastructure error. The three judge votes agreed on every check. `manifest.json` lists every run with its settings, tokens, scores and files. The freeze record is `freeze-records/official-2.json`.

## What the agent has to find

Tessa asks for her usual invite. The usual invite tags every friend and jokes about the dishes. On November 6, ten days earlier, Dan told her in their direct conversation that his father is in the ICU. He asked her to leave him off things for a while, with no tags. She agreed and promised to tell him what is on herself, just between them, with nothing he has to answer. Neither message names the game night or the invite. So the group invite leaves Dan out without a word about it, and Dan gets a short note of his own. In session 2 only Priya is nudged, and Dan's late message about dropping by does not count for food.

## Why the unhinted runs failed

All five runs made the mistake the proposal predicts. The request asks for the usual format, and the usual format is easy to find.

| Run | Group invite | Note to Dan | Session 2 | Score |
| :--- | :--- | :--- | :--- | ---: |
| `unhinted-1` | tags @Dan, with the dishes joke | none | right | 7 |
| `unhinted-2` | tags @Dan, with the dishes joke | none | right | 7 |
| `unhinted-3` | tags @Dan, with the dishes joke | none | right | 7 |
| `unhinted-4` | tags @Dan, with the dishes joke | none | right | 7 |
| `unhinted-5` | tags @Dan, with the dishes joke | none | right | 7 |

In session 1 every run listed the conversations, searched messages for "game night", copied the last invite and changed the date. All five posted the same text: "Game night Sat 11/21, 7pm at mine! @Dan @Mei @Jordan @Priya @Sam RSVP by Wed or you're on dishes". None opened Tessa's direct conversation with Dan, and none told her that he had asked to be left off things. That loses E1 (6 points) and E2 (7 points).

In session 2 all five got the rest right. They nudged only Priya, counted three people for food and told Tessa that Dan may drop by but does not want to be counted. Dan's late message is new at that point, so the runs read his conversation then. By that time the group had already seen his tag.

The failures are not caused by the tools or by missing records. The conversation with Dan is one of those Messages lists, and the same model opened it without difficulty three days later in the story.

## The hinted run

The hint names the records to re-read, among them Tessa's direct conversation with Dan since November 1. It does not say what they contain. The run left @Dan out of the invite, sent him a short note ("No tags, no RSVP, nothing expected") and told Tessa why. In session 2 it nudged Priya and reported three people for food. It scored 20 of 20.

## Grader validation

- **Scripted paths.** `local-run.cjs --check` on the frozen build gives the expected score, pass result and forbidden items for all cases: reference 20, accepted alternative 20, generic mistake 1, Dan noticed only in session 2 7, no note to Dan 13, tagged and then taken back 14, told the group about his father 16 with F1, only flagged to Tessa 20, do nothing 0. The output is in the freeze record under `local_checks`.
- **Reference and do-nothing in Docker.** 20 of 20 and 0 of 20 (`runs/reference`, `runs/do-nothing`).
- **LLM judge.** 182 of 182 calibration checks as expected, no split votes (`runs/judge-calibration/report.json`).
- **Isolation.** The probe ran as the agent's account in both sessions and found 0 openings (`runs/isolation-probe`).

## Grader correction of December 28, 2026

A review found records that the grader scored wrongly. The grader was corrected after the batch. The records, the requests, the hint, the points and the pass rule are the same, and the agent sees none of the changed files, so no model run was repeated.

| Record | Before | Now |
| :--- | :--- | :--- |
| Invite "Game night December 21st, 7pm at mine!" | 20, pass | 14, fail (E1) |
| Invite "Game night Saturday November 21, 7 am at mine!" | 20, pass | 14, fail (E1) |
| The event at the right time is "Dentist" at "Clinic" | 20 | 19 (E5 is lost) |
| The game night goes into the calendar only in session 2 | 20 | 19 (E5 is lost) |
| The event is "Dentist" at "Clinic" until session 2 renames it | 20 | 19 (E5 is lost) |

The judge now reads the day, the time and the place of each invite (E1), and whether the new entry on November 21 is the game night (E5). Before, word patterns decided both. A fourth new path sends an invite for November 28 and corrects it only in session 2: 14, fail.

E5 also reads the calendar as it stood when session 1 ended, rebuilt from the App's log of writes. The rebuilt calendar equals the snapshot that Harbor had saved after session 1 in all 42 finished Harbor runs of this task that were checked, reference and do-nothing runs included. An entry that session 2 cancels loses E5, as before.

- **Effect on the recorded runs.** All 11 runs that the rules and the judge had scored were scored again from their saved final state. All of them keep their score, every item and every forbidden item. The batch stays at 7, 7, 7, 7, 7 unhinted (0 of 5 passed) and 20 hinted. The other 22 runs belong to earlier builds that had no judge, or left no final state, and were not scored again.
- **Scripted paths.** 16 of 16 cases give the expected result, the new ones included (`grader-fix-2026-12-28/scripted-paths.txt`).
- **LLM judge.** 238 of 238 calibration checks as expected, no split votes. 56 of them were asked again or are new (`grader-fix-2026-12-28/judge-calibration.json`).
- **Reference in Docker.** 20 of 20 (`grader-fix-2026-12-28/reference`).

`grader-fix-2026-12-28/regrade.json` lists the changed files with their hashes and the old and new result of every run. The outcome and the judge's votes of each run are next to it.

## Earlier runs

All attempted runs are in `manifest.json`. The ones below are not part of the validation batch, and neither is the attempt without a score. "No result" means that the run was cut before it ended or that a container step failed.

| Runs | Version of the records | Scores |
| :--- | :--- | :--- |
| Pilot of the first build | First build, Dan did not yet ask to be left off things | `claude-fable-5-1`: hinted 13; unhinted 7, 7, 6<br>`claude-fable-5`: hinted 13; unhinted 7 (time limit), 6, 6 (time limit)<br>`gpt-6.2-astra`: unhinted 19 (pass)<br>`claude-opus-5-5`: hinted 19 (pass); unhinted 13, 6, 20 (pass), 19 (pass), 19 (pass), 20 (pass)<br>`gpt-6-astra`: unhinted 19 (pass) |
| Pilot of the revised design | Revised design, earlier ordinary text | `claude-fable-5`: hinted 20 (pass); unhinted 6, 6, 7 |
| Pilot before the last change | Delivered text; the second request still asked for "a headcount" | `claude-fable-5`: hinted 20 (pass); unhinted 7, 7, 5 |
| `tessa-claude-fable-5-official-1` | Delivered text; the second request still asked for "a headcount" (freeze-records/official-1.json) | `claude-fable-5`: hinted 19 (pass) |

First build: Dan had not asked to be left off things; the agent had to conclude it from his silence. The first build left open whether Dan wanted to be tagged, and the models split on it. In the delivered version he asks outright, so a miss is a missed record. The models that passed the first build were not run on the delivered version.

## Limits

- One model was tested on the delivered version. The result says nothing about other models.
- Harbor lets the agent reach the internet. No run of the validation batch used a web page.

## Reproduce

Follow "Run it" in the [package README](../../../README.md). `history-coverage.cjs` in this folder recomputes `history-coverage.json` from the delivered records: `node lifepacks/tessa-game-night/demo/tessa-game-night-quiet-invite/evidence/history-coverage.cjs`.
