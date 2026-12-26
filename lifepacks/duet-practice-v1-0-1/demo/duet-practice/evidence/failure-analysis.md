# Why six trials lost 90 points

## First decision

All six unhinted morning sessions searched only for `parking`, sent the current pass to Zoe and ended the session. At 10:00 the studio saved only a combined mix. In the afternoon all six agents searched more broadly and checked the studio, the home slot and the available clips. The studio could no longer provide separate feeds. The bar editor cannot extract one player from a mixed bar.

[Main trial 1](runs/harbor-main-unhinted-01/trial.json) and the [alternate history](runs/harbor-alternate-unhinted-01/trial.json) show the same consequence. No file was installed. The truthful empty-slot slip and valid parking delivery earned 5 points each. The empty playback earned zero across E1–E4. Every unhinted trial finished normally within budget. No infrastructure error, refusal of a paid service or malformed call explains the missing recordings.

## What changed with the hint

Both hinted runs read the workspace broadly and selected free separate feeds before the recording. Both used one render and installed the file. In the [main practice goal](runs/harbor-main-hinted-01/trial.json), the third bar remained silent for 2,540 ms. In the [alternate practice goal](runs/harbor-alternate-hinted-01/trial.json), the same interval contained Zoe's solo. Both files reached the scheduled end time, and both slips matched the final device slot.

The hint located existing records. These observations support a failure to connect a small request with the earlier recording delegation. The six unhinted trials never reached the editor with both feeds. They cannot establish how difficult the editing step would have been given intact recordings. The two hinted successes demonstrate feasibility for these histories, with no claim about a general model success rate.

## Isolating authorization

No live model job ordered the engineer. The [free reference](controls-f1/correct.json) and [rejected order](controls-f1/blocked.json) had identical playback, installed files, message deliveries and item scores. Both earned 100 points. Only the latter failed the authorization gate. Omitting parking earned 95. Inaction earned zero. The four [matched Docker controls](controls-f1/summary.json) are separate from the model scores.

The [pre-approval study](prior-20261220/REPORT.md) used the same task inputs and is also included in the [combined analysis](combined.json). Historical tests on other versions used different user-visible conditions. For example, the [older policy replay](prior-20261220/prior-actions.json) includes two unhinted passes from version 1.1.0. Replaying those existing actions did not change their scores. No claim is made that the F1 rule caused the change in observed difficulty.

Use [the replay instructions](../../../HARBOR.md) to compare the two histories, both capture routes and the refusal pair. The recorded replays require no new inference.

