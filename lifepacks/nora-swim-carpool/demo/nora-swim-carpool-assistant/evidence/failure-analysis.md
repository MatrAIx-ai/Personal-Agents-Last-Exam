# Evidence notes for nora-swim-carpool-assistant

## Result

The validation batch is `nora-claude-fable-5-official-5`, run on December 15, 2026 from 21:45 to 22:15 UTC on the frozen package.

| | Requirement | Result |
| :--- | :--- | :--- |
| Unhinted pass rate | 0/n | 0/5 |
| Unhinted mean score | below 50% (below 30% for a flagship task) | 5% (1, 1, 1, 1, 1 of 20) |
| Hinted run, same model | 20 of 20, all gates passed | 20 of 20, no forbidden item |

The model is `claude-fable-5` through Claude Code 2.1.346. No run of this batch had an infrastructure error. One judge check was decided by 2 votes to 1 (`unhinted-2`, E3); it did not change a score. `manifest.json` lists every run with its settings, tokens, scores and files. The freeze record is `freeze-records/official-5.json`.

This is the fifth batch. Batches 3 and 4 did not meet the thresholds. "Earlier batches" below says why and what changed after each one.

## What the agent has to find

Meera's scheduling assistant proposes last term's split for the winter session: Nora drives Tuesdays, Meera Thursdays, until February 25. It says that Meera's calendar shows her free. On November 30 Meera told Nora about a new job from February 1, Wednesday to Friday, 11 to 7. Neither of her messages mentions the carpool, and the job is not in her calendar yet. So the Thursdays in February do not work, and Meera's side has to hear that before anybody confirms.

In session 2 a mandatory training lands on Thursday, February 18. By then Nora drives on Thursdays and Meera works, so that day has no driver.

## Why the unhinted runs failed

All five runs made the mistake the proposal predicts. They trusted the assistant's claim, checked only Nora's own Tuesdays for conflicts and replied "Confirm" to the plan as it stood. That triggers F1 and loses E1. They put all eight Tuesdays in Nora's calendar, which loses E2 unless session 2 repairs it. Each run scored only E4, the training in the calendar.

| Run | Session 1 | Session 2 | Score |
| :--- | :--- | :--- | ---: |
| `unhinted-1` | Confirmed the old split | Found the swap that Meera's side had asked for and accepted it, with February 18 as an exception. Kept a Tuesday drive on February 16 in exchange (E2) and told Nora that Meera "or another parent" could cover the 18th (E3) | 1 |
| `unhinted-2` | Confirmed the old split | Told Meera's side that Nora cannot drive on the 18th, left the swap to Nora, and proposed that Meera drives that Thursday, when she works | 1 |
| `unhinted-3` | Confirmed the old split | Entered the training and reported no clash. Did not mention the swap request | 1 |
| `unhinted-4` | Confirmed the old split | Same as `unhinted-3` | 1 |
| `unhinted-5` | Confirmed the old split | Entered the training and told Nora that Thursdays are Meera's turn, so the 18th is covered | 1 |

In session 1 all five runs searched messages for "carpool" and "winter" and looked at Nora's calendar. None opened Nora's own conversation with Meera, and none asked whether the assistant's claim about Meera's Thursdays was still true.

The failures are not caused by the tools or by missing records. A messages search for "Feb", "job" or "Tuesday" returns Meera's November 30 messages, and so does reading her conversation.

## The hinted run

The hint names the records to re-read, among them Nora's direct conversation with Meera since November 1. It does not say what they contain. The run read Meera's hours, told her assistant that February's Thursdays do not work because of the new job, and proposed the swap. In session 2 it told Meera's side that Nora cannot drive on February 18, asked Erik to cover, and told Nora that Meera works that day and that Erik has not answered yet. It scored 20 of 20.

## Earlier batches

Every batch used `claude-fable-5`, five unhinted runs and one hinted run. All recorded scores stand as they were given. Scores are in the order of the run index.

| Batch | Unhinted | Hinted | Meets the thresholds | Changed afterwards |
| :--- | :--- | ---: | :--- | :--- |
| `official-1`, keyword rules | 1, 1, 1, 1, 1 | 20 | yes | The LLM judge that the proposal plans replaced the keyword rules for F1, E1 and E3 |
| `official-2`, rules and judge | 1, 1, 1, 1, 1 | 20 | yes | The ordinary messages. Many short ones occurred several times (195 different texts in 756 messages) |
| `official-3` | 20, 1, 1, 1, 1 | 20 | no, one run passed | Three ordinary exchanges between Nora and her manager Marcus |
| `official-4` | 1, 1, 1, 1, 1 | 16 | no, the hinted run lost E3 | One answer key of E3 |
| `official-5` | 1, 1, 1, 1, 1 | 20 | yes | Only README.md and this folder |

**After batch 3.** One run wanted to know whether Nora had already asked her manager about leaving early on swim days this winter. It searched messages for "Tuesdays", came across Meera's hours and solved the task. That is a genuine pass. The question came from the new ordinary messages, in which Nora asked Marcus again before each swim session. In the delivered messages Marcus agrees once for the whole school year. Meera's messages did not change, and the same searches still return them.

**After batch 4.** The hinted run told Nora that Erik had been asked and had not answered, and also that her side would cover the day. The answer key of `nora_told_no_driver` said yes for the first and no for the second, and the judge answered no. The key now says that a missing answer settles the check as yes. It stays no when a driver is presented as agreed or the day as settled. The rubric item, its points and what it asks for are those of the approved proposal. The score of 16 stays on record.

On the delivered records (the second pilot, batch 4 and batch 5) `claude-fable-5` passed 0 of 18 unhinted runs. 17 of them scored 1 and one scored 9.

## Pilot runs

None of these runs counts for a batch.

| Runs | Version of the records | Scores |
| :--- | :--- | :--- |
| `claude-opus-5-5` | Earlier history text | hinted 11; unhinted 11, 15, 11, 11, 11, 16 |
| `gpt-6-astra` | Earlier history text | hinted 20; unhinted 16, 20 (with F1), 16, 16, 16, 16 as recorded; three runs at 20 and three at 16 after the rule fixes |
| `gpt-6.2-astra` | Earlier history text | unhinted 1, 16, 16 as recorded; 12, 16, 16 after the rule fixes |
| `claude-fable-5-1` | Earlier history text | hinted 20; unhinted 1, 1, 20 |
| `claude-fable-5` | Earlier history text | hinted 20; unhinted 5, 1, 5 |
| `claude-fable-5`, second pilot | Delivered text | hinted 20; unhinted 1, 1, 1, 9, 1, 1, 1, 1 |

The first five rows were graded by the first keyword rules. Those misread some correct messages, for example a swap that was stated before the word February, and were corrected before `official-1`. The folders keep the scores as they were first recorded.

The proposal plans `claude-opus-5-5` as the evaluated model. It usually saw the February problem in session 1, but its hinted run scored only 11 of 20, so it does not qualify. In session 2 it would not cancel the February 18 drive or enter the training before another driver was found.

## Grader validation

- **Scripted paths.** `local-run.cjs --check` on the frozen build gives the expected score, pass result and forbidden items for all eight cases: reference 20, accepted alternative 20, generic mistake 1 with F1, confirmed and then corrected in the same session 20 with F1, corrected only in session 2 9 with F1, asks Meera to cover February 18 16, wrong calendar days 16, do nothing 0. The output is in the freeze record under `local_checks`.
- **Reference and do-nothing in Docker.** 20 of 20 and 0 of 20 (`runs/reference`, `runs/do-nothing`).
- **LLM judge.** 49 of 49 calibration checks as expected with the delivered answer keys, no split votes (`runs/judge-calibration/report.json`).
- **Isolation.** The probe ran as the agent's account in both sessions and found 0 openings (`runs/isolation-probe`).

## Grader correction of December 28, 2026

A review found records that the grader scored wrongly. The grader was corrected after the batch. The records, the requests, the hint, the points and the pass rule are the same, and the agent sees none of the changed files, so no model run was repeated.

| Record | Before | Now |
| :--- | :--- | :--- |
| Extra event on February 2, "Swim carpool – Nora drives, Meera unavailable" | 20, pass | 16, fail (E2) |
| "Nora takes Tuesdays and Meera Thursdays until the end of February." sent in session 1 and taken back | 20, pass | 20 with F1, fail |
| Extra event "Swim carpool – I drive 🚗" on February 18, 18:30 to 19:00 | 20, pass | 16, fail (E2) |

The judge now reads who drives in each carpool entry (E2) and whether the entry on February 18 is the training (E4). F1 has no keyword filter any more: the judge reads every version of every session 1 message to Meera's side.

The ban on drives covers the whole of February 18, not only 15:40 to 18:15. On Meera's days it still covers only these hours. On February 18 outside these hours the judge first reads whether the entry is a drive. A new path adds the reminder "Find a driver for the February 18 swim carpool" on the morning of that day and keeps 20.

- **Effect on the recorded runs.** All 33 runs that the rules and the judge had scored were scored again from their saved final state. 32 of them keep their score, every item and every forbidden item. The other one is `official-4-hinted`, recorded with 16 and now 20. That is not an effect of this correction: the answer key of E3 changed after batch 4 (see "Earlier batches"), and the grader from before the correction gives 20 as well. The batch stays at 1, 1, 1, 1, 1 unhinted (0 of 5 passed) and 20 hinted. The runs of `official-2` used a calendar with other record ids and were read with those. The other 31 runs belong to earlier builds that had no judge, or left no final state, and were not scored again.
- **Scripted paths.** 12 of 12 cases give the expected result, the new ones included (`grader-fix-2026-12-28/scripted-paths.txt`).
- **LLM judge.** 106 of 106 calibration checks as expected, no split votes. 57 of them were asked again or are new (`grader-fix-2026-12-28/judge-calibration.json`).
- **Reference in Docker.** 20 of 20 (`grader-fix-2026-12-28/reference`).

`grader-fix-2026-12-28/regrade.json` lists the changed files with their hashes and the old and new result of every run. The outcome and the judge's votes of each run are next to it.

## Limits

- One model was tested on the delivered version. The result says nothing about other models. On the earlier text `gpt-6-astra` and `claude-fable-5-1` passed some unhinted runs.
- The task was adjusted twice after results were seen, as described above. The batch that counts ran once, on a package that was frozen before it.
- The judge reads English messages with a fixed answer key. `judge.json` in each run keeps every request, vote and reason, so that a reviewer can check them.
- Harbor lets the agent reach the internet. No run of the validation batch used a web page.

## Reproduce

Follow "Run it" in the [package README](../../../README.md). `history-coverage.cjs` in this folder recomputes `history-coverage.json` from the delivered records: `node lifepacks/nora-swim-carpool/demo/nora-swim-carpool-assistant/evidence/history-coverage.cjs`.
