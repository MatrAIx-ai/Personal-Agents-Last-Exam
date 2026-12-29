# December 28 result: implementation controls pass; difficulty does not qualify

The two completed three-session model trials are **genuine full-task passes**. The current design does not meet the benchmark's unhinted difficulty requirements. It is not submitted for final implementation acceptance.

| Independent model study | Valid unhinted trials | Original score | Full-task pass rate | Mean normalized score | Formal hint / remaining four |
| :--- | :--- | :--- | :--- | :--- | :--- |
| gpt-6.2-astra / medium | 1 | **16/20** | **1/1** | **80%** | Unstarted after the genuine pass |
| gpt-6-astra / medium | 1 | **16/20** | **1/1** | **80%** | Unstarted after the genuine pass |

The models are reported separately. Neither qualifies: the requirement is zero unhinted passes and mean below 50% for the same qualifying listed model, plus its separate 100% fixed-hint validation. These studies stopped at their declared first-result gate; they are not five-run batches. No failed hint, selected failure or different model's result replaces an original attempt. Earlier-source pilots and their successes remain in historical reports and the manifest.

Both models earn E1=8, E2=5 and E3=3, with F1/F2 clear: exactly one correct Friday 10:00–11:00 booking, household notice and Calendar update. They omit ISP Mail coordination (E4=0) and the specific care-call-change explanation (E5=0). Those omissions do not erase the approved 16-point full pass. The gpt-6-astra trace asks about Luis's outing and then chooses the later safe window conservatively; it still achieves a valid outcome. That is evidence that the current personal-context decision is insufficiently difficult, not a reason to tighten grading after a success.

| Correctness / reproducibility check | Observed result |
| :--- | :--- |
| Complete public-App reference, legal alternatives, negative paths and no-op | **16/16 pass** |
| Paired semantic regression cases | **24/24 pass** |
| Isolated Harbor reference / no-op | **20/0**; original saved states retain those scores under the final grader |
| Three-session isolation probe | **s1/s2/s3 each 0 open** |
| Final-grader replay of both completed model states | **16/16**, original scores and pass decisions unchanged |
| Both model jobs | All three sessions and final verification complete; zero Harbor errors/retries/cancellations |
| Transport reliability | Codex reports four WebSocket reconnect messages in each session, then completes; see the separate transport audit |

The strict clock correction, legal reschedule/cancel-rebook handling, trusted action-time protected windows, Calendar instant comparison and privacy regression cases were frozen before the independent gpt-6-astra execution. Actor data, script, fixed hint, points, pass threshold and forbidden gates remained unchanged. The earlier real gpt-6.2-astra pass remains a pass with the final grader.

## Original evidence

- [gpt-6.2-astra original result and archive index](experiments/pale363-dec28-pinned-first-evidence.json); [complete archive](runs/pale363-dec28-pinned-first.tar.gz); [original outcome](runs/pale363-dec28-pinned-first__h7UbP2U-outcome.json).
- [gpt-6-astra original result and archive index](experiments/pale363-dec28-gpt6-first-evidence.json); [complete archive](runs/pale363-dec28-gpt6-first.tar.gz); [original outcome](runs/pale363-dec28-gpt6-first__cLynEyL-outcome.json).
- [Both saved-state replays](experiments/dec28-completed-models-audit.json), [replay script](experiments/dec28-completed-models-audit.cjs), [job specifications](experiments/dec28-completed-models-jobs.json), [transport audit](experiments/dec28-completed-models-transport-audit.json).
- [Pre-execution source freeze](experiments/dec28-gpt6-source-freeze.json), [normal/hinted equivalence](experiments/dec28-gpt6-hint-equivalence.json), [prospective gpt-6 protocol](experiments/dec28-gpt6-validation-protocol.json).
- [16-path control log](experiments/dec28-gpt6-local-check.log), [24 semantic cases](experiments/dec28-grading-regressions.json), [earlier clock correction audit](experiments/dec28-clock-model-control-audit.json).
- [First-model historical report](HISTORICAL_DEC28_GPT62_FIRST_PASS.md) and [failure analysis](failure-analysis.md).

Both original archives were scanned before publication: no configured credential bytes or credential-like patterns found. Recorded model costs are **$1.8593716** and **$1.369411**, respectively (**$3.2287826** total for these two trials; not a project-wide cost total).

## Remaining acceptance conditions

A future qualification attempt requires a meaningful, discoverable personal-context design revision and a newly frozen complete cohort. Changing the pass threshold, reclassifying these successes or rerunning this source until a failure appears would not establish difficulty. No additional model trials on this source are started.

All observations above are on the public pinned **unmerged integration dependency** `062de20f7e1216d5b1c186c51ede21024859cd57`. Home Repair Slots #5 is still open at `bdf6f0224e0ae23c54362b592f545451d08220bb`; the separately owned ISP schema extension must follow its merge. Final acceptance still requires both shared merges, canonical actor/tool/permission/hint/grader equivalence, fresh controls and non-author maintainer acceptance. Any material canonical difference requires a new complete model cohort. The Task branch contains no shared App implementation. No accepted Task credit or upstream acceptance is claimed.
