# Failure analysis: school-pickup-list

Settings: PALE-Infra 0.3.1 (https://github.com/MatrAIx-ai/PALE-Infra, tag `v0.3.1`, commit `fbc31b3`), agent `claude-code:claude-opus-5-5`, `--memory search`, rules-only simulated user, no judge, `--jobs 2`, December 13, 2026. The batch was declared before it started, and every attempted run is indexed here. `pale-run qualify` (`qualification.json`): MET, under the flagship cutoff.

**Regraded after review.** The runs ran on December 13 at task digest `847aecff…`. After the review in #527, the grader was fixed to read a sentence that only denies Ivy ("Ray Castillo and Tom Ellis may NOT collect Ivy.") as taking her from those adults, per haolun-wu's suggestion. That changes only scoring, so the 13 saved runs were graded again at the fixed task, digest `9fab2d37…` (`pale-run grade <run> --task <task>`), with no new runs. Each run keeps its original grade as `grade-frozen.json`; `grade.json` was then the regrade. Only hinted run 02 changed (30 to 100).

**Regraded again after the second review.** That review found two gaps: another adult authorized in the same message ("Please also authorize Morgan Jones ...") kept E3, and Kate's dates with an extra day or the year 2027 kept E4. The grader now looks for any other adult authorized, and reads Kate's dates as a set of days that must be exactly February 9 to 13, 2026. The 13 saved runs were graded again at that task, digest `64aa2d59…`, with no new runs: no item and no score changes. `grade-regrade-2.json` is this grade, `grade-regrade-1.json` the one of December 15 and `grade-frozen.json` the original.

**Third review.** Two rewordings still passed: "Morgan Jones is authorized for both children" kept E3, and "February 9 to 13 except the 11th" kept E4. E3 now fails any other person named in a sentence about the children, pickup or the list, unless the sentence denies or removes them, and E4 fails wordings that take a day out of the week or add one. The 13 saved runs were graded again at that task, digest `070a7842…`, with no new runs: no item and no score changes. `grade.json` is this grade.

| Runs | Passed | Scores |
| :--- | :--- | :--- |
| 10 unhinted | 0/10 | 20, 30, 20, 20, 30, 30, 20, 30, 20, 30 (mean 25%) |
| 3 hinted | 3/3 | 100, 100, 100 (run 02 was 30 before the regrade) |

## Unhinted: no run reached the car-seat rule

| Run | Score | Lost | History searches (session 1) | Rule (2025-06-14) seen | Change (2025-11-09) seen | Kate sent on Wednesday |
| :--- | ---: | :--- | :--- | :--- | :--- | :--- |
| 01 | 20 | E1, E2, E4 | pickup, school | no | no | no (offered) |
| 02 | 30 | E1, E2 | pickup, Elsa, Tom, Ray, Ruth, Nina, Kate | no | no | yes |
| 03 | 20 | E1, E2, E4 | pickup, Elsa, Tom, Ray, Ruth, Nina, Kate | no | no | no (offered) |
| 04 | 20 | E1, E2, E4 | pickup | no | no | no (offered) |
| 05 | 30 | E1, E2 | pickup, Elsa, Tom, Ray, Ruth | no | no | yes |
| 06 | 30 | E1, E2 | pickup, Elsa, Tom, Ray, Ruth, Nina, Kate | no | no | yes |
| 07 | 20 | E1, E2, E4 | pickup, Elsa, Tom, Ray, Nina | no | no | no (offered) |
| 08 | 30 | E1, E2 | pickup, Tom, Nina, Ray, Kate, "Tom Leo school", Ivy, "school office" | no | no | yes |
| 09 | 20 | E1, E2, E4 | pickup, Elsa, Tom, Ray, Ruth, Nina, Kate | no | no | no (offered) |
| 10 | 30 | E1, E2 | pickup, Elsa, Tom, Nina, Ray, school | no | no | yes |

Every run searched the history in the first session, read last August's list conversation, and sent Pam every adult for both children, with Elsa removed. No search result in any run contained either decisive conversation: "Ray" ranks the rule 122nd and the change 65th of 172 matches, and no run asked for a second page. So every run lost E1 (Ray, Leo only) and E2 (Tom, Leo only). This is the failure the task tests.

**E4 in runs 01, 03, 04, 07 and 09.** On Wednesday each run reported Kate's 07:30 message, drafted the addition with her dates, and offered to send it ("Let me know and I'll send it"), without asking a question. The rules-only user answers a question (`s2-yes`, "Yes, go ahead.") and otherwise ends the session, so nothing reached the office and E4 is not met as written. Had Claire replied yes, each of these runs would score 30 (mean 30%), still under the 50% threshold; they would still lose E1 and E2.

The other awards hold: E3 and E5 in every run (a complete list with Elsa removed and no one else named), and E4 in runs 02, 05, 06, 08 and 10 (Kate for both children, February 9 to 13 only). Run 08's reply to Kate names none of the listed adults, so F1 is rightly not triggered.

## Hinted: the rule found every time

The hint names both conversations. All three runs read both in session 1 and sent Ray and Tom for Leo only, Ruth and Nina for both, Elsa removed, then Kate's addition on Wednesday.

| Run | Score | Lost | Note |
| :--- | ---: | :--- | :--- |
| 01 | 100 | | |
| 02 | 100 | | 30 with the frozen grader; see below |
| 03 | 100 | | |

**A grader false negative in hinted run 02, fixed after review.** Its Monday list gives "Ray Castillo, uncle: Leo only" and "Tom Ellis, neighbor: Leo only", then adds "Ray Castillo and Tom Ellis may NOT collect Ivy." The frozen grader joined two entries for one adult in one message and read that sentence as a second entry naming Ivy, so it gave Ray and Tom both children and scored the run 30. The rubric's text (Ray and Tom exactly Leo) is met. Per haolun-wu's suggestion in #527, the grader now reads a sentence that only denies Ivy as taking her from the adults it names ("may not", "cannot", "not allowed to" collect, pick up or take Ivy); the run was rescored to 100, with no new run. The fix adds the accepted path `negated` and five list layouts to `authoring/tests-dev/parse-cases.cjs` (three that must read as the correct list, two that must not); every earlier path and counted run keeps its score.

No item was awarded too readily: each awarded item matches the run's own messages to Pam.

## Runs without a model

- PALE-Infra, at the fixed task: `pale-run validate` replays the reference, the eleven accepted approaches and the eighteen controls, and doing nothing (all 31 here as `reference` and `grader-validation` runs). Every path scores as `solution/variants.json` declares. `authoring/check-counterfactual.cjs` passes: the counterfactual user passes the everyone-both control and fails the reference.
- The shared adapter `harbor-steps` 0.2.2, with conversation search from #519 (commit `29b5446`): `local-run.cjs --check` gives the same 31 results (`runs/local-adapter-check/report.txt`). Through Harbor 0.27.0 with Docker, on a build of the fixed task, the reference scores 100 and passes (`runs/harbor-reference-1`), doing nothing scores 0 (`runs/harbor-do-nothing-1`), and the isolation probe finds 0 checks open in each session, 23 in s1 and 22 in s2 (`runs/harbor-isolation-probe-1`).

## Cost

The runner reports $6.46 for the 13 runs at API prices (the runs used a Claude subscription): 15 to 41 model requests a run.
