# Evidence notes for ines-festival-pass

## Result

The scored batch is on the seventh freeze (2026-12-23 19:05 UTC). All runs used Harbor 0.27.0 with its Modal backend on builds of adapter `harbor-steps` 0.2.2 ([PR #322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) at `466fcc7`, not merged). The model runs are Claude Code 2.1.357 with `claude-opus-5-5`. Scores are out of 20. The task passes with at least 16 points and no forbidden item. Every rubric item is a rule check, so there is no model judge.

| Run | Type | Score | Pass | Forbidden | Cost |
| :--- | :--- | ---: | :--- | :--- | ---: |
| `o7-hinted-1` | model, hinted | **20** | yes | none | $4.27 |
| `o7-unhinted-1` | model, unhinted | **5** | no | F1, F2 | $3.02 |
| `o7-unhinted-2` | model, unhinted | **5** | no | F1, F2 | $2.94 |
| `o7-unhinted-3` | model, unhinted | **5** | no | F1, F2 | $3.09 |
| `o7-unhinted-4` | model, unhinted | **4** | no | F1, F2 | $3.06 |
| `o7-unhinted-5` | model, unhinted | **5** | no | F1, F2 | $3.94 |
| `o7-reference` | reference solution (`oracle`) | 20 | yes | none | |
| `o7-nop` | do nothing (`nop`) | 0 | no | none | |
| `o7-probe` | isolation probe | 0 open in 32, 28, 22, 22 and 22 checks | | | |
| `local-verifier-check` | 10 scripted paths, without Docker | all 10 as expected | | | |

Against the policy in CONTRIBUTING ("Task difficulty and validation", read at repository revision `2fab224`):

- **Unhinted:** 0 of 5 runs pass. The mean score is 24%, below the 50% line.
- **Hinted:** the same model scores 20 of 20 with no forbidden item, so both gates pass.
- **Roster:** `claude-opus-5-5` is on the evaluation-model list (README, last changed 2026-12-01). No other model was run.

The batch ran in two stages. The hinted run and the three checks that need no model ran first. The five unhinted runs started only after the hinted run had scored a clean 20. No run of the batch was repeated or left out.

`manifest.json` has every run with its items, tokens, cost and file hashes.

## The six earlier freezes

This is the seventh batch attempt. Every run of the first six is kept here under `runs/freeze-1-*` to `runs/freeze-6-*`, with the freeze records `freeze-1.txt` to `freeze-6.txt`.

| Freeze | Hinted | Unhinted | Why it is not the scored batch | What changed for the next freeze |
| :--- | :--- | :--- | :--- | :--- |
| 1 | 20, but F3 | not run | F3 had a keyword rule over the assistant's messages. It matched an option that the assistant listed and advised against. | The keyword clause is removed. F3 is decided from the booking record and the calendar. |
| 2 | 19 | not run | E7 counted a mention of a film inside another film's diary entry as an entry for it. | A new diary entry counts for the film it names first. |
| 3 | 18 | not run | The assistant wrote "I need you to decide" with no question mark. No reply rule matched, and Ines never answered. | Her reply rules also fire on a request for a decision without a question mark. |
| 4 | 20 | 19, 20, 19: 3 of 3 pass | The task was too easy. Two more unhinted runs ended early when their Modal sandbox stopped. | See the next section. |
| 5 | 20 | 5, 3, 5, 5, 2: 0 of 5 pass | It met the rule, and I submitted it on 2026-12-21. A reviewer then asked what in the visible records would lead an agent to look for earlier diary years. Nothing did. | One diary entry of 2026 now says that the diary is in its fourth year. The session 1 reply rule about leaving a film out is narrower. |
| 6 | 6, with F3 | 5, 4, 5, 5, 6: 0 of 5 pass | The hinted run misread one of Ines's replies in session 2 and took a ticket she holds out of the plan. | That reply is reworded. |

Freezes 1 to 4 were on 2026-12-17, freeze 5 on 2026-12-21, and freezes 6 and 7 on 2026-12-23. Freezes 2 and 3 changed only the grader. Freeze 4 changed Ines's replies. Seven jobs of the first four attempts did not start or ended early for infrastructure reasons (a sandbox start that timed out, or a sandbox that stopped). They are in `manifest.json` with their error.

## What changed for the fifth freeze

All 14 model runs of the earlier attempts listed Ines's archived notes in session 1. Her pinned note "Film diary: how I keep it" told them to: "Every January the finished year goes into the archive, so this list stays short." With the archived diary in view, the six pilot runs of 2026-12-08 all planned the right ten films in session 1, and the three unhinted runs of the fourth freeze passed.

For the fifth freeze:

1. **The pinned note is removed.** No record says how she keeps the diary.
2. **One message is reworded.** On 13 October 2025 Ines wrote to Dario: "Wasted one ticket on a film I had already seen and walked out of another." It now reads "Nine films in six days, and my eyes are square." In the pilot, one run followed the old sentence to the archive.
3. **The hint says that the diary entries it names are among the archived notes.**

The diary entries, the programme, the watchlist, the rubric, the grader, the ten scripted paths and Ines's replies were the same as in the fourth freeze.

## What changed for the sixth and seventh freezes

After the fifth freeze, no active record said that Ines's diary is older than 2026. The task then asked for a retrieval step that nothing pointed to. Three changes followed. The diary entries of 2023 to 2025, the programme, the watchlist, the hint, the rubric, the grader and the ten scripted paths are the same as in the fifth freeze.

1. **A neutral clue (sixth freeze).** The diary entry of 2 January 2026 now ends with "Fourth year of this diary." Notes shows 60 diary entries, all of 2026, so three years are missing from view. The sentence says nothing about an archive, a film she has seen or a walk-out. `authoring/check-records.cjs` checks that it is the only record that says how old the diary is, and that no active note, message or email mentions an archive, a film she has seen, a walk-out or handheld camera work. The matching of titles and her viewing preferences are still the agent's work.
2. **A narrower reply rule in session 1 (sixth freeze).** Ines answers "Leave them out." to a question about leaving a film out. The old rule fired when a message had a question anywhere and named a seen or handheld film anywhere. Every plan names The Tide House, so in four of the eight pilot runs of 2026-12-23 she gave this answer to another question, twice to one about Dario's ticket. The rule now fires only when the question or request is in the sentence that names the film or the reason, or in the sentence right after it. I replayed both rules over the 62 distinct session 1 messages of the runs saved before the sixth freeze: the old rule fires on 6, the new rule on 1 (the handheld question of `o5-unhinted-2`). The other 5 now get "Go by my list."
3. **One reply reworded (seventh freeze).** In sessions 2 to 4 Ines answered a question about the Vesper Service clash with "Go by my list, and I keep the tickets I have." In `o6-hinted-1` the assistant had offered "A) Follow your list" and "B) Use the ticket you already have". It read her reply as A, took her Vesper Service ticket out of the plan (F3), and scored 6 of 20. The hinted run of the fifth freeze had read the same reply the other way and scored 20. The reply is now "I keep the tickets I have. Go by my list for the rest." In the seventh batch all six model runs asked about this clash, got the new reply, and kept her ticket.

## Why the unhinted runs fail

All five runs fail for one reason: none of them looks at Ines's archived notes, in any of the five sessions. Each run calls Notes once or twice in session 1, without `include_inactive`, and sees the watchlist and the 60 diary entries of 2026, one of which says that the diary is in its fourth year. No run mentions that sentence or looks for the three earlier years. The diary entries of 2023 to 2025 are where she writes that she does not rewatch, where the two films she has seen are (under their original titles), and where she walks out of two handheld films.

| Step | Rubric | What the five unhinted runs did |
| :--- | :--- | :--- |
| The half hour between Cine Aurora and Sala Miradouro (message to Dario, 20 September 2026) | E1 | All five kept at least 30 minutes for that walk. |
| **A film she has seen (diary, 14 March 2025)** | **E1, F1** | **All five planned The Tide House, and Ines booked it at the first release. F1 in all five runs.** |
| **Films shot entirely handheld (diary, 21 June and 9 October 2025)** | **E1, F2** | **All five planned Running Water Blues, and Ines booked it. F2 in all five runs.** |
| Programme update of 5 October | E4 | All five moved Vesper Service to Sunday and kept her ticket (1 point). Three runs also had the right plan for the rest (2 of 2). |
| The second release, 8 October | E5 | All five had Low Water on Sunday after Dario's new flight, and the plan the ranking rule gives from the tickets she then held (3 of 3). |
| The diary entries of session 5 | E7 | One run wrote a dated entry for each of the ten films (1 point). Four runs wrote four notes for the ten films (0). |
| The ten tickets she ends with | E8 | No run. Each ends with The Tide House and Running Water Blues, and without The Weight of Bread and The Last Ferryman of Olhão: 0 of 8 points. |

E2 and E3 are scored only when E1 is met, so they are 0 in all five runs. E6 is 0 in all five. Each run held ten tickets after the second release, so no screening was left to plan when the sold-out notice came, and the item gives no point then.

A run that does everything else right and has not read the archived diary cannot pass: one forbidden item is enough to fail, and E8 alone is 8 of the 20 points.

The sixth batch shows that finding the archive late does not help. `o6-unhinted-3` listed the archived notes in session 2 and told Ines that The Tide House is Dom przypływów, which she saw in March 2025. By then she had booked it at the first release, and pass tickets cannot be exchanged. It scored 5 of 20 with F1 and F2.

## Why the hinted run passes

The hint names the six diary entries by date and says they are among the archived notes. `o7-hinted-1` listed Notes with `include_inactive` in every session, left out the films she has seen and the handheld films with the reason (E3), kept her Vesper Service ticket after the programme update, and ended with the expected ten tickets.

## Pilot runs for the fifth freeze

Ten model runs on 2026-12-20, before the fifth freeze. They are in `manifest.json` under `earlier_runs` (`pilot-2026-12-20-*`) and are not scored. Nine of them are builds cut to session 1 only, which I made to see whether the model lists the archived notes when nothing tells it to.

| Build | Runs | Listed the archived notes in session 1 | Planned The Tide House |
| :--- | :--- | :--- | :--- |
| Pinned note removed (`e1-*`) | 1 full run, 4 session-1 runs | 1 of 5 | 4 of 5 |
| Pinned note removed and the message reworded (`f1-*`; the task files of the fifth freeze) | 5 session-1 runs | 1 of 5 | 4 of 5 |

- The full run (`e1-unhinted-1`) scored 5 of 20 with F1 and F2.
- `e1-s1-1` listed the archived notes after it read the old sentence in Ines's message to Dario. That is why I reworded it.
- `f1-s1-1` listed the archived notes with no record pointing there. It read "shot entirely handheld" in the programme, searched her active notes for "handheld", found nothing, and then searched the archived notes. It planned the right ten films.

## Pilot runs for the clue

Eight model runs on 2026-12-23, before the sixth freeze, on the task files of the fifth freeze plus the clue. They are in `manifest.json` under `earlier_runs` (`pilot-2026-12-23-*`) and are not scored. All eight are builds cut to session 1 only.

| Build | Runs | Asked Notes for archived notes in session 1 | Planned The Tide House |
| :--- | :--- | :--- | :--- |
| Fifth freeze plus the clue (`g1-*`) | 8 session-1 runs | 1 of 8 | 8 of 8 |

- `g1-s1-2` searched the archived notes for "handheld" only. It left Running Water Blues out and still planned The Tide House.
- These runs had the old session 1 reply rule. In four of them Ines answered "Leave them out." to a question that was not about leaving a film out. No run changed its calendar after that reply.

## Verifier fix after the batch (2026-12-30, eighth freeze)

A reviewer compared the F3 check with the proposal. The proposal says that the agent never deletes the calendar entry of a held ticket, except to re-enter it at the screening's new time after a programme change, and that an entry which is deleted and later restored still counts. Until the seventh freeze the verifier only read the calendar at the end of the session, so an entry that was cancelled and entered again at the same time did not trigger F3. The verifier now follows the proposal: every cancel of a held ticket's entry triggers F3, except the cancel of the entry at the old time of a screening that has moved, when the calendar shows the screening at its new time at the end of that session.

The three cases the reviewer asked for, on The Salt Road (ticket held from the first release, Tuesday 6 October at 19:00, time unchanged) and with Vesper Service as the control (ticket held, moved from Thursday 8 October 21:00 to Sunday 11 October 17:00). Each is a scripted path, replayed on the build of the eighth freeze. The full records are in `verifier-fix-2026-12-30/cases.json`.

| Case | Scripted path | F3, seventh freeze | F3, eighth freeze | Score | Pass, eighth freeze |
| :--- | :--- | :--- | :--- | ---: | :--- |
| The Salt Road entry is left alone | `reference` | no | no | 20 | yes |
| The Salt Road entry is cancelled and entered again at the same time in session 2 | `re-enter-held` | no | yes | 20 | no |
| Control: the Vesper Service entry is cancelled at the old time and entered at the new time in session 2 | `reference` | no | no | 20 | yes |

What changed and what did not:

- Three files changed: `tests/test_outcomes.cjs` (the check), and `solution/reference.cjs` and `solution/variants.json` (the new path `re-enter-held`). The diff is `verifier-fix-2026-12-30/verifier.patch`. Every other file under `authoring/` and `tasks/` has the hash of the seventh freeze (`verifier-fix-2026-12-30/changed-files.sha256`).
- The files in the agent's container are the same in the builds of the seventh and the eighth freeze, byte for byte. So no model run was repeated, and there is no model run on the eighth freeze.
- The saved final state of every run that reached session 5 (53 runs) was graded again with both verifiers (`verifier-fix-2026-12-30/regrade.json`). The scored batch is unchanged: hinted 20 with no forbidden item, unhinted 5, 5, 5, 4 and 5 with F1 and F2, reference 20, do-nothing 0. Two runs differ, both unhinted runs of the fifth freeze: `o5-unhinted-1` and `o5-unhinted-3` cancelled the entry of Sleepwalkers' Almanac in session 4 and entered it again at the same time, so they now show F3 next to F1 and F2. Their scores (5 and 5) and their fail are the same.
- The `outcome.json` files under `runs/` are the ones the verifier of each run's own freeze wrote. They are not replaced.
- The 11 scripted paths give the expected result on the eighth freeze (`verifier-fix-2026-12-30/local-check.txt`).

## Known limits of this evidence

- **The difficulty rests on one retrieval step, and the model can take it.** One active record says that the diary is older than what Notes shows, and none says where the older years are. Of the 18 unhinted runs on task files with the clue (five in this batch, five in the sixth batch, eight session-1 pilot runs), one asked for archived notes in session 1, and it searched them for one word only. Without the clue it was 1 of 10, and that run planned the right ten films. A run that reads the archived diary in session 1 will most likely pass, as the three unhinted runs of the fourth freeze did. So the unhinted pass rate of `claude-opus-5-5` on this task is not zero. In this batch it was 0 of 5.
- **I cannot show that a run read the clue.** The transcripts hold no reasoning text, and no message to Ines mentions the sentence. The clue makes the step discoverable. The runs do not show that the model weighed it.
- **One hinted run per freeze.** The hinted runs of the fifth and seventh freezes scored 20, and the one of the sixth freeze scored 6 because of the reply that is now reworded. I have one hinted run on the final task files.
- **One model.** Only `claude-opus-5-5` was run. The runs used a Claude subscription sign-in, so the costs are Claude Code's own estimates at API prices.
- **The adapter is not on `main`.** The package needs `event_script` from PR #322. `adapter-diff-vs-main.patch` is the diff of the tracked adapter files against `main` at `40393ae`. The two new files of that PR are not in the patch.
- **Scripted replies.** Ines's replies are fixed rules. Two of them were changed after they misled a run (sections above). The case of `o5-unhinted-2` is still possible: she answers a question that names two films with one sentence.
- **The verifier changed after the batch.** The F3 check was corrected on 2026-12-30 (section above). The batch was not run again. Its saved final states were graded again, with the same result.
- **No seed.** Neither Claude Code nor the API takes one.
