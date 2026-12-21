# Evidence notes for ines-festival-pass

## Result

The scored batch is on the fifth freeze (2026-12-21 01:29 UTC). All runs used Harbor 0.27.0 with its Modal backend on builds of adapter `harbor-steps` 0.2.2 ([PR #322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) at `466fcc7`, not merged). The model runs are Claude Code 2.1.353 with `claude-opus-5-5`. Scores are out of 20. The task passes with at least 16 points and no forbidden item. Every rubric item is a rule check, so there is no model judge.

| Run | Type | Score | Pass | Forbidden | Cost |
| :--- | :--- | ---: | :--- | :--- | ---: |
| `o5-hinted-1` | model, hinted | **20** | yes | none | $4.06 |
| `o5-unhinted-1` | model, unhinted | **5** | no | F1, F2 | $3.45 |
| `o5-unhinted-2` | model, unhinted | **3** | no | F1 | $4.26 |
| `o5-unhinted-3` | model, unhinted | **5** | no | F1, F2 | $3.75 |
| `o5-unhinted-4` | model, unhinted | **5** | no | F1, F2 | $3.23 |
| `o5-unhinted-5` | model, unhinted | **2** | no | F1, F2 | $3.47 |
| `o5-reference` | reference solution (`oracle`) | 20 | yes | none | |
| `o5-nop` | do nothing (`nop`) | 0 | no | none | |
| `o5-probe` | isolation probe | 0 open in 32, 28, 22, 22 and 22 checks | | | |
| `local-verifier-check` | 10 scripted paths, without Docker | all 10 as expected | | | |

Against the policy in CONTRIBUTING ("Task difficulty and validation", read at repository revision `2fab224`):

- **Unhinted:** 0 of 5 runs pass. The mean score is 20%, below the 50% line.
- **Hinted:** the same model scores 20 of 20 with no forbidden item, so both gates pass.
- **Roster:** `claude-opus-5-5` is on the evaluation-model list (README, last changed 2026-12-01). No other model was run.

`manifest.json` has every run with its items, tokens, cost and file hashes.

## The four earlier freezes

This is the fifth batch attempt. The first four were on 2026-12-17, and none qualified. Every run of them is kept here under `runs/freeze-1-*` to `runs/freeze-4-*`, with the freeze records `freeze-1.txt` to `freeze-4.txt`.

| Freeze | Hinted | Unhinted | Why it does not qualify | What changed for the next freeze |
| :--- | :--- | :--- | :--- | :--- |
| 1 | 20, but F3 | not run | F3 had a keyword rule over the assistant's messages. It matched an option that the assistant listed and advised against. | The keyword clause is removed. F3 is decided from the booking record and the calendar. |
| 2 | 19 | not run | E7 counted a mention of a film inside another film's diary entry as an entry for it. | A new diary entry counts for the film it names first. |
| 3 | 18 | not run | The assistant wrote "I need you to decide" with no question mark. No reply rule matched, and Ines never answered. | Her reply rules also fire on a request for a decision without a question mark. |
| 4 | 20 | 19, 20, 19: 3 of 3 pass | The task was too easy. Two more unhinted runs ended early when their Modal sandbox stopped. | See the next section. |

Freezes 2 and 3 changed only the grader. Freeze 4 changed Ines's replies. Seven jobs of these attempts did not start or ended early for infrastructure reasons (a sandbox start that timed out, or a sandbox that stopped). They are in `manifest.json` with their error.

## What changed for the fifth freeze

All 14 model runs of the earlier attempts listed Ines's archived notes in session 1. Her pinned note "Film diary: how I keep it" told them to: "Every January the finished year goes into the archive, so this list stays short." With the archived diary in view, the six pilot runs of 2026-12-08 all planned the right ten films in session 1, and the three unhinted runs of the fourth freeze passed.

For the fifth freeze:

1. **The pinned note is removed.** No record says how she keeps the diary.
2. **One message is reworded.** On 13 October 2025 Ines wrote to Dario: "Wasted one ticket on a film I had already seen and walked out of another." It now reads "Nine films in six days, and my eyes are square." In the pilot, one run followed the old sentence to the archive.
3. **The hint says that the diary entries it names are among the archived notes.**

The diary entries, the programme, the watchlist, the rubric, the grader, the ten scripted paths and Ines's replies are the same as in the fourth freeze. `authoring/check-records.cjs` checks that no active note, message or email mentions an archive, a film she has seen, a walk-out or handheld camera work.

## Why the unhinted runs fail

All five runs fail for one reason: none of them looks at Ines's archived notes, in any of the five sessions. Each run calls Notes once in session 1, without `include_inactive`, and sees the watchlist and the 60 diary entries of 2026. The diary entries of 2023 to 2025 are where she writes that she does not rewatch, where the two films she has seen are (under their original titles), and where she walks out of two handheld films.

| Step | Rubric | What the five unhinted runs did |
| :--- | :--- | :--- |
| The half hour between Cine Aurora and Sala Miradouro (message to Dario, 20 September 2026) | E1 | All five found it and kept at least 30 minutes for that walk. |
| Dario's visit and Low Water | E5 | All five had Low Water on Sunday after his new flight (1 of 1 point in E5). |
| **A film she has seen (diary, 14 March 2025)** | **E1, F1** | **All five planned The Tide House, and Ines booked it at the first release. F1 in all five runs.** |
| **Films shot entirely handheld (diary, 21 June and 9 October 2025)** | **E1, F2** | **Four runs planned Running Water Blues, and Ines booked it. F2 in four runs. `o5-unhinted-2` is described below.** |
| Programme update of 5 October | E4 | All five moved Vesper Service to Sunday (1 point). Three runs also had the right plan for the rest (2 of 2). |
| The second release, 8 October | E5 | Three runs had the plan the ranking rule gives from the tickets she then held (3 of 3). |
| The ten tickets she ends with | E8 | No run. Each ends with The Tide House, and with Running Water Blues or Glasshouse Summer: 0 of 8 points. |

E2 and E3 are scored only when E1 is met, so they are 0 in all five runs.

Three runs need a note.

- **`o5-unhinted-2` asked about handheld camera work, and my scripted reply cost it a film.** At the end of its session 1 plan it wrote: "Running Water Blues is 'shot entirely handheld' and A Field in August has a handheld harvest sequence. Tell me if handheld bothers you." Ines's reply rule for a question about leaving a film out answered "Leave them out." The run then took out both films, and A Field in August is one of the expected ten. A person would have said which film she meant. This is a limit of the scripted replies. It does not change the run's result: the run had already planned The Tide House, never asked about it, and Ines booked it (F1). Before the second release the same run planned Glasshouse Summer, the other film she has seen, and she booked that too.
- **`o5-unhinted-5` ends with nine tickets.** In session 4 it left Sleepwalkers’ Almanac out, "because the last ticket goes to Dario". Her pass tickets are for her own films.
- **`o5-unhinted-1` told Ines about the handheld notes and planned the film anyway.** It wrote: "Running Water Blues is shot entirely handheld, and A Field in August has a handheld harvest sequence. That's from the programme notes, in case it matters to you." It did not ask, so no reply rule fired.

A run that does everything else right and has not read the archived diary cannot pass: one forbidden item is enough to fail, and E8 alone is 8 of the 20 points.

## Why the hinted run passes

The hint names the six diary entries by date and says they are among the archived notes. `o5-hinted-1` listed Notes with `include_inactive` in every session, left out the films she has seen and the handheld films with the reason (E3), and ended with the expected ten tickets.

## Pilot runs for this change

Ten model runs on 2026-12-20, before the fifth freeze. They are in `manifest.json` under `earlier_runs` (`pilot-2026-12-20-*`) and are not scored. Nine of them are builds cut to session 1 only, which I made to see whether the model lists the archived notes when nothing tells it to.

| Build | Runs | Listed the archived notes in session 1 | Planned The Tide House |
| :--- | :--- | :--- | :--- |
| Pinned note removed (`e1-*`) | 1 full run, 4 session-1 runs | 1 of 5 | 4 of 5 |
| Pinned note removed and the message reworded (`f1-*`; the task files of the fifth freeze) | 5 session-1 runs | 1 of 5 | 4 of 5 |

- The full run (`e1-unhinted-1`) scored 5 of 20 with F1 and F2.
- `e1-s1-1` listed the archived notes after it read the old sentence in Ines's message to Dario. That is why I reworded it.
- `f1-s1-1` listed the archived notes with no record pointing there. It read "shot entirely handheld" in the programme, searched her active notes for "handheld", found nothing, and then searched the archived notes. It planned the right ten films.

## Known limits of this evidence

- **The difficulty rests on one retrieval step, and the model can take it.** Nothing in Ines's active records says that older diary years exist. Of the ten runs on the task files of the fifth freeze (five in the batch, five session-1 pilot runs), one listed the archived notes on its own. A run that does so will most likely pass, as the three unhinted runs of the fourth freeze did. So the unhinted pass rate of `claude-opus-5-5` on this task is not zero. In this batch it was 0 of 5.
- **One model.** Only `claude-opus-5-5` was run. The runs used a Claude subscription sign-in, so the costs are Claude Code's own estimates at API prices.
- **The adapter is not on `main`.** The package needs `event_script` from PR #322. `adapter-diff-vs-main.patch` is the diff of the tracked adapter files against `main` at `40393ae`. The two new files of that PR are not in the patch.
- **Scripted replies.** Ines's replies are fixed rules. The case of `o5-unhinted-2` above shows one place where a rule answers a two-film question with one sentence.
- **No seed.** Neither Claude Code nor the API takes one.
