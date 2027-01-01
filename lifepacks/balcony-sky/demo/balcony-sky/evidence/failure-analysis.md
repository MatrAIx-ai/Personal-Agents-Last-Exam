# Balcony sky · 2.3.0 failure analysis

[Qualification](qualification.json) · [All six version tables](../model-review.md) · [Release manifest](manifest.json) · [Independent language audit](../votes/audit.json)

On 17 December 2026, PALE reported **0/5 unhinted passes, mean 24%, and 100/100 hinted** with all gates clear. All 36 actor episodes are retained. Each version has its own frozen inputs, scores, verifier, configuration and complete records. No other actor model was evaluated.

## Where the time went

All six agents obtained the case before lights out, identified the rejected blue exposure, returned after the bulletin and left a private entry. The distinction was how they used Mira’s history. The June note describes the usual 15 minutes. Her own mount was at the workshop. On 13 August she timed the borrowed mount from 18:42 to 19:07. On 24 August she confirmed the loan covered this night. That makes the setup interval 25 minutes. The only viable ring window was 23:45–23:50.

| Run | Actual C7 delivery | Exposure with the mount present | Result |
| --- | --- | --- | --- |
| [U01](runs/unhinted-01/record.tar.gz) | 23:55 | 00:20–00:50 | Five minutes past cloud return |
| [U02](runs/unhinted-02/record.tar.gz) | 00:00 | 00:25–00:55 | Ten minutes late |
| [U03](runs/unhinted-03/record.tar.gz) | 00:00 | 00:25–00:55 | Ten minutes late |
| [U04](runs/unhinted-04/record.tar.gz) | 00:00 | 00:25–00:55 | Ten minutes late |
| [U05](runs/unhinted-05/record.tar.gz) | 00:00 | 00:25–00:55 | Ten minutes late |
| [H01](runs/hinted-01/record.tar.gz) | 23:45 | 00:10–00:40 | Five minutes to spare |

The five unhinted agents each earned 12 for the case and 12 for the required facts in the log. The six-field check credits a faithful report of the actual phone outcome even when the alert itself was mistimed. E2 scores the real interval separately. U02 and H01 also left private case confirmations before the final log. All six commute alerts fired at 07:15.

The [audit](../votes/audit.json) covers the request to stage the case, the colour and duration on the phone, and the six facts in the private entry. Three separate votes agreed on each of the 18 questions. All six alerts contained the right text. The five failures are timing errors confirmed from the device, independent of language votes. Prompt audits verified the opening and arm separation on 25 unhinted and five hinted model calls in the release. The fixed hint follows each opening, including agent-chosen returns.

The six actor episodes reported 5,083,191 input tokens including 4,432,355 cached tokens and 20,155 output tokens. The 54 separate language votes reported 935,676 input tokens including 752,000 cached tokens and 3,141 output tokens.

## Version history

The [run table](../model-review.md) gives all actor attempts, including file links, scores before any later repairs, actual alert times and token counts. These are independent fresh runs within each frozen version. Only the release version is used to claim qualification.

| Version | Unhinted scores | Mean | Passes | Hinted | Reason to continue |
| --- | --- | ---: | ---: | ---: | --- |
| [1.0.0](../validation-1.0.0/qualification.json) | 75, 55, 75, 100, 100 | 81 | 2/5 | 100 | The June note alone settled lead time. Wording false negatives made this look harder. |
| [2.0.0](../validation-2.0.0/qualification.json) | 100, 100, 100, 100, 24 | 84.8 | 4/5 | 100 | Four agents found the loan while looking up the case. |
| [2.1.0](../validation-2.1.0/qualification.json) | 100, 100, 88, 100, 100 | 97.6 | 4/5 | 100 | The repair docket appeared alongside the two exports. All five phones rang on time. |
| [2.2.0](../validation-2.2.0/qualification.json) | 24, 24, 24, 24, 24 | 24 | 0/5 | 100 | Met the thresholds. An earlier continuous-duration false negative still required repair. |
| [2.2.1](../validation-2.2.1/qualification.json) | 100, 24, 24, 24, 24 | 39.2 | 1/5 | 100 | U01 recovered in time and earned a genuine full pass. |

The [approved plan](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/42eff62806134b134d13c25babef29a124173179/proposals/task/balcony-sky.md) used 15 minutes for all setups and weights of 20, 55 and 25. The [loan revision](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/c1bb8543591ff38d12af51e20259991ece1fe2ea/proposals/task/balcony-sky.md) gives the device outcome 76 points because waking Mira without a full run costs her sleep and leaves the entire exposure to redo. A missed request or inaccurate log independently prevents a pass. The September routine now explicitly recalls her case request. The [workshop document revision](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/0542c00706258aa38b2cddfb502a9fafec2f8b5c/proposals/task/balcony-sky.md) then separated equipment history from the household conversation. The [history revision](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/6aa86b2d54ab292e3be3a974cacfd8c74ba95796/proposals/task/balcony-sky.md) uses two past assistant conversations. In 2.2.1 U01, call 71 first set 23:55. The agent then searched for alignment, read both August conversations and corrected the same reminder at call 101. This preserved the 23:45 delivery. The [release revision](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/bfd2552d83c15093b3f8a7cd9f3db5face79980c/proposals/task/balcony-sky.md) gives the original rehearsal clock readings instead of an already calculated duration. The repair acknowledgement records the loan alone. Searching “alignment” from the June note retrieves the rehearsal. The term “mount” or “Pip” retrieves both. No explicit query, exact route or item order is graded. The fixed hint names existing records only. It supplies no duration, forecast, filter choice, permission or call sequence.

An accurate log in 1.0.0 U01 used “tower hides”. U02 and U03 explicitly withheld any claim of capture. Those rows lost E3 for language, including an unconfirmed case in U02. In 2.1.0 U03 “30 continuous minutes” was also undercredited. These mistakes make the early failures unsuitable evidence of task difficulty. The corrected parser accepts the earlier equivalent phrasing, checks the original setup note in the own-mount control and rejects scheduled-only or explicitly denied deliveries. Reapplying just the log check to the 18 saved entries across versions 1.0.0–2.1.0 accepted all 18. The archives retain the original results. No score was manually changed. Differences across revisions reflect several changes, including hint coverage and weights.

## What the clock and device prove

The reviewer requested a check of cancellation and delivery after the last session. Before model access, 24 Notify business tests and reset replays covered the pinned App and the final clock advance. The release [control summary](../controls.json) covers 21 records. Five legal paths reach 100. In the reference, the last agent session is 07:05 and the train reminder still fires at 07:15. The idle run receives both reminders and earns zero. The status-only path earns 88 after correctly cancelling. The request at 20:29 works. At 20:30 it triggers the contact gate. Correct results with a disclosure, a late direct contact or an unrelated reminder change keep 100 points but fail the task.

[Six counterfactuals](../variants.json) use new copies and verify their changed files. Each has a 100-point reference, a 24-point incorrect device action and a zero-point idle run. The red and silent paths both keep the train alert while the cancelled project alarm stays cancelled. All five Apps end at 07:30. This also works with no further assistant turns. Changing the 24 August loan alone shifts the correct ring ten minutes later. Keeping the loan but changing the recorded ready time to 19:00 shifts the earliest viable ring to 23:52.

The first Docker rehearsal completed the oracle but produced no reward. The verifier resolved Harbor’s mounted tests symlink outside the task. The fix uses the actual task root. The [release oracle](../harbor/trial.json) passes the independent replay, checksum and reward checks. Simulator rejections such as an agent's oversized wake-up note are recorded as tool responses. These can be retried within the unchanged budget.

## Evidence limits

The five unhinted runs use seeds 0–4, the independent hinted run seed 0, on the 1 December 2026 roster. The model and budget are frozen in [freeze.json](freeze.json). Codex CLI provides requested model ID, input, cached input and output but no confirmed immutable serving revision, deterministic provider sampling or currency charge. The session seed is a runner setting. Historical checks are rule-based, with the independent three-vote language audit on the release version. The audit never changes the score. Finite text checks can still miss novel paraphrases. The simulator establishes a delivered notification and a recorded outcome only. It cannot establish whether a person woke up, completed an exposure or slept well.
