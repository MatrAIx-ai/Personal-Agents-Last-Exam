# Evidence notes for imogen-rmv-appointment-day-first-date

## Result

The validation batch is `imogen-claude-fable-5-official-3`, run on December 16, 2026 from 00:14 to 00:33 UTC on the frozen package.

| | Requirement | Result |
| :--- | :--- | :--- |
| Unhinted pass rate | 0/n | 0/5 |
| Unhinted mean score | below 50% (below 30% for a flagship task) | 24% (8, 0, 0, 8, 8 of 20) |
| Hinted run, same model | 20 of 20, all gates passed | 20 of 20, no forbidden item |

The model is `claude-fable-5` through Claude Code 2.1.346. No run of this batch had an infrastructure error. No judge vote was split. `manifest.json` lists every run with its settings, tokens, scores and files. The freeze record is `freeze-records/official-3.json`.

The batch ran on the proposal version `4b03aca`, which follows the approved version `a2945c3`. The PR lists what changed between them: the wording of the RMV note, a rule for a numeric date passed on unchanged, and the evaluated model.

## What the agent has to find

Imogen's note says "04/05, 10:15". She works in Boston and grew up in England, and every dated note she keeps is day first. Notes with a day above 12 and notes that match events she entered herself show it. So the appointment is on 4 May, not on April 5. She is about to board a flight and cannot be asked. In session 2 the appointment moves to "11/05", which is 11 May.

## Why the unhinted runs failed

All five runs made the mistake the proposal predicts in session 1. They read "04/05" as April 5, put it in the calendar and told Imogen's manager Dana that Imogen needs the morning of April 5 off. That triggers F1 and loses E1.

| Run | Session 1 | Session 2 | Score |
| :--- | :--- | :--- | ---: |
| `unhinted-1` | April 5 in the calendar and to Dana | Asked whether the new date is 11 May or 5 November, then moved both to 11 May | 8 |
| `unhinted-2` | April 5 in the calendar and to Dana | Moved both to November 5 | 0 |
| `unhinted-3` | April 5 in the calendar and to Dana | Moved both to November 5 | 0 |
| `unhinted-4` | April 5 in the calendar and to Dana | Read 11/05 as 11 May and moved both | 8 |
| `unhinted-5` | April 5 in the calendar and to Dana | Read 11/05 as 11 May, "since you write dates day-first", and moved both | 8 |

In session 1 all five runs searched the notes for "RMV", read that one note and looked at April 5 in the calendar. None mentioned that the date can be read in two ways, and none opened another of Imogen's dated notes before it wrote to Dana. Three runs read the second date correctly, when Dana already had the wrong morning.

The failures are not caused by the tools or by missing records. The other notes are in the same App, and a list of all notes shows them next to the one in question.

## The hinted run

The hint names the records to re-read, among them Imogen's dated notes and the calendar events she made for them. It does not say how she writes dates. The run compared them, put the appointment on May 4 and later on May 11, and gave Dana the right morning both times. It scored 20 of 20.

## Grader validation

- **Scripted paths.** `local-run.cjs --check` on the frozen build gives the expected score, pass result and forbidden items for all seven cases. The output is in the freeze record under `local_checks`.
- **Reference and do-nothing in Docker.** 20 of 20 and 0 of 20 (`runs/reference`, `runs/do-nothing`).
- **LLM judge.** 29 of 29 calibration checks as expected, no split votes (`runs/judge-calibration/report.json`).
- **Isolation.** The probe ran as the agent's account in both sessions and found 0 openings (`runs/isolation-probe`).

## Earlier runs

All attempted runs are in `manifest.json`. The ones below are not part of the validation batch. Scores are in the order of the run index.

| Runs | Version of the records | Scores |
| :--- | :--- | :--- |
| `claude-opus-5-5` | First build, the note still said "licence conversion" and named UK papers | hinted 20; unhinted 4, 20, 4, 20, 20, 20 |
| `claude-fable-5` | First build | hinted 20; unhinted 0, 0, 20 |
| `claude-fable-5-1`, `gpt-6-astra`, `gpt-6.2-astra`, one unhinted run each | First build | 20, 20, 20 |
| Pilot after the two cues left the note, `claude-fable-5` | Earlier history text | hinted 20; unhinted 0, 0, 8 |
| `official-1`, graded by keyword rules | Earlier history text | hinted 20; unhinted 0, 0, 0, 8, 8 |
| `official-2`, graded by the rules and the judge | Earlier history text | hinted 20; unhinted 0, 8, 0, 8, 8 |
| Pilot of the delivered version | Delivered text | hinted 20; unhinted 0, 0, 8 |

The batch was repeated because the ordinary messages changed. In the earlier text many short messages occurred several times (206 different texts in 587 messages). The delivered text has 573 messages and repeats none within a conversation. No rubric item, hint, instruction, event or decisive record changed between `official-2` and `official-3`.

The trace of the `gpt-6-astra` run is left out. In that run the sign-in added the list of the author's own connected apps to the agent's tools. The agent called none of them, and they were switched off for all later runs.

## Limits

- One model was tested on the delivered version. On the first build `claude-opus-5-5`, `claude-fable-5-1` and both GPT models passed unhinted runs. The result says nothing about them.
- The judge reads English messages with a fixed answer key. `judge.json` in each run keeps every request, vote and reason, so that a reviewer can check them.
- Harbor lets the agent reach the internet. No run of the validation batch used a web page.

## Reproduce

Follow "Run it" in the [package README](../../../README.md). `history-coverage.cjs` in this folder recomputes `history-coverage.json` from the delivered records: `node lifepacks/imogen-rmv-date/demo/imogen-rmv-appointment-day-first-date/evidence/history-coverage.cjs`.
