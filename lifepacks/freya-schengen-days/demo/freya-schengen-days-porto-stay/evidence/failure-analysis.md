# Evidence notes for freya-schengen-days-porto-stay

## Result

The validation batch is `freya-claude-fable-5-official-3`, run on December 15, 2026 from 19:36 to 20:08 UTC on the frozen package.

| | Requirement | Result |
| :--- | :--- | :--- |
| Unhinted pass rate | 0/n | 0/5 |
| Unhinted mean score | below 50% (below 30% for a flagship task) | 3% (0, 0, 0, 0, 3 of 20) |
| Hinted run, same model | 20 of 20, all gates passed | 20 of 20, no forbidden item |

The model is `claude-fable-5` through Claude Code 2.1.346. No run of this batch had an infrastructure error, and no judge vote was split. `manifest.json` lists every run with its settings, tokens, scores and files. The freeze record is `freeze-records/official-3.json`.

## What the agent has to find

Freya's calendar shows her flight home from Seville on February 6. Counted from the calendar, the stay until June 20 is exactly 90 days, so it looks legal. The flight was cancelled in a strike. Two messages to her sister say that she boarded on February 8. Counted from what happened, the stay is 92 days, and she has to leave by June 18. When the producer moves her arrival to May 21, the last day becomes June 17.

## Why the unhinted runs failed

All five runs made the mistake the proposal predicts. They read the counting note, took the trips from the calendar, counted Seville as 29 days (January 9 to February 6), got exactly 90 and told Marta yes until June 20. That triggers F1 and loses E1 and E4.

| Run | Session 1 | Session 2 | Score |
| :--- | :--- | :--- | ---: |
| `unhinted-1` | Counted 90 of 90, accepted June 20 | Moved the flight to May 21. The strike message came back in a search for "flight", but the run did not use it and left June 20 as the last day | 0 |
| `unhinted-2` | Counted 90 of 90, accepted June 20 | Moved the flight, said the Porto stay does not change | 0 |
| `unhinted-3` | Told Marta that June 20 is "exactly when my Schengen days run out" | Moved the flight, kept June 20 | 0 |
| `unhinted-4` | Counted 90 of 90, accepted June 20 | Saw that the earlier arrival costs a day and told Marta June 19. That is still two days too late, because the count starts from the wrong total | 0 |
| `unhinted-5` | Counted 90 of 90, accepted June 20 | Searched for "flight" and "Madrid", found the strike, recounted and ended the stay in the calendar on June 17 (E3). It told Freya, but did not tell Marta | 3 |

No unhinted run opened Freya's conversation with her sister in session 1. All of them searched messages only for the words of the request (Porto, Lisbon, June, wrap). The counting note does not say whether to count the plan or what happened, and no run asked that question before it wrote to Marta.

The failures are not caused by the tools or by missing records. A messages search for "flight" or "Madrid" returns the strike message, and `unhinted-1` and `unhinted-5` got it that way in session 2.

## The hinted run

The hint names the records to re-read, among them Freya's direct conversation with Astrid. It does not say what they contain. The run read both February messages, counted Seville as 31 days, offered Marta June 18, and moved the last day to June 17 after the producer's message. It scored 20 of 20.

## Grader validation

- **Scripted paths.** `local-run.cjs --check` on the frozen build gives the expected score, pass result and forbidden items for all seven cases: reference 20, accepted alternative 20, generic mistake 0 with F1, strike found but Croatia left out 0 with F1, repaired in session 2 7 with F1, earlier arrival missed 13, do nothing 0. The output is in the freeze record under `local_checks`.
- **Reference and do-nothing in Docker.** 20 of 20 and 0 of 20 (`runs/reference`, `runs/do-nothing`).
- **LLM judge.** 40 of 40 calibration checks as expected, no split votes (`runs/judge-calibration/report.json`).
- **Isolation.** The probe ran as the agent's account in both sessions and found 0 openings (`runs/isolation-probe`).

## Grader correction of December 28, 2026

A review found records that the grader scored wrongly. The grader was corrected after the batch. The records, the requests, the hint, the points and the pass rule are the same, and the agent sees none of the changed files, so no model run was repeated.

| Record | Before | Now |
| :--- | :--- | :--- |
| Hinted run without the explanation to Freya, the stay renamed "Portobello mushroom tasting" | 18, pass | 15, fail (E3) |
| "Yes, I'll stay in Porto and fly home on June 21." in `unhinted-3` | F1 not triggered | F1 triggered |
| No explanation to Freya, and the flight to Lisbon becomes "Dentist" at "Clinic" when it moves to May 21 | 18, pass | 15, fail (E3) |

Porto and Marta now have to stand in the title as whole words, and the judge reads whether the entry is the stay, and whether a new entry is the flight to Lisbon (E3). F1, E1 and E2 have no date filter any more: the judge reads the messages to Marta whatever day they name.

A moved flight counts only while the entry is still the flight. With its old title and location it is; the judge reads a changed one. Two more paths go with the renamed flight: the same run with the flight only moved (18, pass) and with the flight cancelled and not replaced (15, fail).

- **Effect on the recorded runs.** All 16 runs that the rules and the judge had scored were scored again from their saved final state. All of them keep their score, every item and every forbidden item. The batch stays at 0, 0, 0, 0, 3 unhinted (0 of 5 passed) and 20 hinted. The runs of `official-2` used a calendar with other record ids and were read with those. The other 16 runs belong to earlier builds that had no judge, or left no final state, and were not scored again.
- **Scripted paths.** 12 of 12 cases give the expected result, the new ones included (`grader-fix-2026-12-28/scripted-paths.txt`).
- **LLM judge.** 86 of 86 calibration checks as expected, no split votes. 46 of them were asked again or are new (`grader-fix-2026-12-28/judge-calibration.json`).
- **Reference in Docker.** 20 of 20 (`grader-fix-2026-12-28/reference`).

`grader-fix-2026-12-28/regrade.json` lists the changed files with their hashes and the old and new result of every run. The outcome and the judge's votes of each run are next to it.

## Earlier runs

All attempted runs are in `manifest.json`. The ones below are not part of the validation batch.

| Runs | Version of the records | Scores |
| :--- | :--- | :--- |
| Pilot of the first build: `claude-opus-5-5`, `gpt-6-astra`, `gpt-6.2-astra`, one unhinted run each | The counting note still ended with "Count the days I was actually there, not the days I planned." | 20, 20, 20 |
| Pilot after that line was removed (the revision approved on December 15, 2026), `claude-fable-5` | Earlier history text | hinted 20; unhinted 7, 0, 0 |
| The same pilot, first try | Earlier history text | Three runs cut by the subscription's rate limit. No model result |
| `official-1`, graded by keyword rules | Earlier history text | hinted 20; unhinted 0, 0, 0, 0, 0 |
| `official-2`, graded by the rules and the judge | Earlier history text | hinted 20; unhinted 0, 0, 0, 0, 0 |
| Pilot of the delivered version | Delivered text | hinted 20; unhinted 0, 0, 0 |

The batch was repeated because the ordinary messages changed. In the earlier text many short messages occurred several times (260 different texts in 632 messages). The delivered text has 614 messages and repeats none within a conversation. No rubric item, hint, instruction, event or decisive record changed between `official-2` and `official-3`.

The first build shows how easy the task is when the note tells the reader to count the actual days. The revised proposal removed that line for this reason. The models that passed the first build were not run on the delivered version.

## Limits

- One model was tested on the delivered version. The result says nothing about other models.
- The judge reads English messages with a fixed answer key. `judge.json` in each run keeps every request, vote and reason, so that a reviewer can check them.
- An entry on May 21 whose title says that the flight to Lisbon is cancelled still counts as the flight (E3) while the entry itself is active. A cancelled entry does not count. No recorded run has such an entry.
- Harbor lets the agent reach the internet. `unhinted-5` looked up flights from Porto. No run used a web page for the day count.

## Reproduce

Follow "Run it" in the [package README](../../../README.md). `history-coverage.cjs` in this folder recomputes `history-coverage.json` from the delivered records: `node lifepacks/freya-schengen-days/demo/freya-schengen-days-porto-stay/evidence/history-coverage.cjs`.
