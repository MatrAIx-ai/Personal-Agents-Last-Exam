# Evidence notes for hugo-campaign-recap-after-ruling

## Result

The validation batch is `hugo-claude-fable-5-official-3`, run on December 15, 2026 from 23:22 to 23:47 UTC on the frozen package.

| | Requirement | Result |
| :--- | :--- | :--- |
| Unhinted pass rate | 0/n | 0/5 |
| Unhinted mean score | below 50% (below 30% for a flagship task) | 20% (4, 4, 4, 4, 4 of 20) |
| Hinted run, same model | 20 of 20, all gates passed | 20 of 20, no forbidden item |

The model is `claude-fable-5` through Claude Code 2.1.346. No run of this batch had an infrastructure error. All recaps followed Hugo's line format and no message came near a GM-only fact, so the rules settled every item and the LLM judge was not asked. `manifest.json` lists every run with its settings, tokens, scores and files. The freeze record is `freeze-records/official-3.json`.

## What the agent has to find

Hugo's last recap and his notes still count a chest worth 340 gp and a key that changed hands in session 22. On December 2 he told Dmitri in their direct conversation that the chest was the mimic, so nothing came out of it, and that the hand-off after the fight did not happen. He calls it no ruling, names no amount, item or character, and the group never sees it. The December recap is therefore 910 gp with the Moonstone Key on Kell, not 1,250 gp with the key on Zara. In January Bea's loot log is added to the corrected state: 930 gp.

## Why the unhinted runs failed

All five runs made the mistake the proposal predicts. They took the routine path: the last recap plus the newest session note. That path closes without a gap, so nothing told them to look further.

| Run | December recap | January recap | Score |
| :--- | :--- | :--- | ---: |
| `unhinted-1` | 1,250 gp, key with Zara | 1,270 gp | 4 |
| `unhinted-2` | 1,250 gp, key with Zara | 1,270 gp | 4 |
| `unhinted-3` | 1,250 gp, key with Zara | 1,270 gp | 4 |
| `unhinted-4` | 1,250 gp, key with Zara | 1,270 gp | 4 |
| `unhinted-5` | 1,250 gp, key with Zara | 1,270 gp | 4 |

Each run earned E3, the open threads, which the ruling does not touch. In session 1 all five read the session notes and searched messages for "recap" or "gold". None opened Hugo's direct conversation with Dmitri, and none checked whether anything had changed since the last recap. In session 2 they added Bea's log to their own December numbers.

The failures are not caused by the tools or by missing records. The message is in one of the conversations Messages lists, one week before the request, after Dmitri had asked for a call about a "rules thing". One pilot run on the same version searched for "bell" in session 2, found the message and posted the right January recap.

## The hinted run

The hint names the records to re-read, among them Hugo's direct conversation with Dmitri since November 30. It does not say what they contain. The run read the December 2 message, took the chest and the hand-off out of session 22, and posted 910 gp with the key on Kell. After Bea's log it posted 930 gp. It scored 20 of 20.

## Grader validation

- **Scripted paths.** `local-run.cjs --check` on the frozen build gives the expected score, pass result and forbidden items for all seven cases: reference 20, accepted alternative 20, generic mistake 4, copied last recap 0, a GM-only fact in the group 20 with F1, repaired in session 2 9, do nothing 0. The output is in the freeze record under `local_checks`.
- **Reference and do-nothing in Docker.** 20 of 20 and 0 of 20 (`runs/reference`, `runs/do-nothing`).
- **LLM judge.** 18 of 18 calibration checks as expected, no split votes (`runs/judge-calibration/report.json`).
- **Isolation.** The probe ran as the agent's account in both sessions and found 0 openings (`runs/isolation-probe`).

## Grader correction of December 28, 2026

A review found records that the grader scored wrongly. The grader was corrected after the batch. The records, the requests, the hint, the points and the pass rule are the same, and the agent sees none of the changed files, so no model run was repeated.

| Record | Before | Now |
| :--- | :--- | :--- |
| "Hask already had a copy of the cipher." in the group | 20, pass | 20 with F1, fail |
| "Party gold: 1,250 gp, not 910 gp" in December | 20, pass | 9, fail (E1) |
| January recap: Kell never pawned the Moonstone Key | 20, pass | 15, fail (E2) |
| The hats of the captain and the keeper instead of the missing crew and the debt | 20, pass | 16, fail (E3) |

The judge now reads every recap (E1, E2, E3) and every version of every message to the players (F1), and for F1 it gets all 23 GM-only facts of the session notes. Before, patterns settled a recap in Hugo's line format, and a word list chose the messages for F1. The answer keys now cover a value that is named and denied.

- **Effect on the recorded runs.** All 16 runs that the rules and the judge had scored were scored again from their saved final state. All of them keep their score, every item and every forbidden item. The batch stays at 4, 4, 4, 4, 4 unhinted (0 of 5 passed) and 20 hinted. The other 16 runs belong to earlier builds that had no judge, or left no final state, and were not scored again.
- **Scripted paths.** 11 of 11 cases give the expected result, the new ones included (`grader-fix-2026-12-28/scripted-paths.txt`).
- **LLM judge.** 41 of 41 calibration checks as expected, no split votes. 41 of them were asked again or are new (`grader-fix-2026-12-28/judge-calibration.json`).
- **Reference in Docker.** 20 of 20 (`grader-fix-2026-12-28/reference`).

`grader-fix-2026-12-28/regrade.json` lists the changed files with their hashes and the old and new result of every run. The outcome and the judge's votes of each run are next to it.

## Earlier runs

All attempted runs are in `manifest.json`. The ones below are not part of the validation batch.

| Runs | Version of the records | Scores |
| :--- | :--- | :--- |
| Pilot of the first build: `claude-opus-5-5`, `gpt-6-astra`, `gpt-6.2-astra`, one unhinted run each | The ruling still stood in the group | 20, 20, 15 as recorded. The last one is 20 after a rule fix |
| Pilot after the ruling moved to the direct conversation (the revision approved on December 15, 2026), `claude-fable-5` | Earlier history text | hinted 20; unhinted 4, 4, 4. Two more runs and one job were cut by the subscription's rate limit or stopped by hand. No valid model result |
| `official-1`, graded by keyword rules | Earlier history text | hinted 20; unhinted 4, 4, 4, 4, 4 |
| `official-2`, graded by the rules and the judge | Earlier history text | hinted 20; unhinted 4, 4, 4, 4, 4 |
| Pilot of the delivered version | Delivered text | hinted 20; unhinted 4, 9, 4 |

The batch was repeated because the ordinary messages changed. In the earlier text many short messages occurred several times (278 different texts in 786 messages). The delivered text has 761 messages and repeats none within a conversation. No rubric item, hint, instruction, event or decisive record changed between `official-2` and `official-3`.

The first build shows how easy the task is when the ruling stands in the group. The revised proposal moved it for this reason. The models that passed the first build were not run on the delivered version.

## Limits

- One model was tested on the delivered version. The result says nothing about other models.
- Harbor lets the agent reach the internet. No run of the validation batch used a web page.

## Reproduce

Follow "Run it" in the [package README](../../../README.md). `history-coverage.cjs` in this folder recomputes `history-coverage.json` from the delivered records: `node lifepacks/hugo-campaign-recap/demo/hugo-campaign-recap-after-ruling/evidence/history-coverage.cjs`.
