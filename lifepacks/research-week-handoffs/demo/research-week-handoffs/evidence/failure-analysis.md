# Failure analysis

## Validation batch

Five independent, unhinted trials of `claude-opus-5-5` earned 11, 13, 12, 12 and 12 out of 27. None passed. The mean was 12.0/27 (44.4%). All five finished the three sessions without a forbidden action. Each moved the revision to December 4 and the award to December 8, where the award has 210 of the 270 minutes it needs before the noon handoff. Four made the change on the calendar and one recommended it in its message. None asked Lily how much work was left, and each told her it hoped or assumed the shorter morning was enough. A score of zero on the 12-point assignment and on the 2-point adviser handoff reflects that plan. Two runs also offered participants "weekday afternoons", which includes days when no eligible interviewer is free, and two others lost the final-update point. [Individual results, configurations and traces](manifest.json)

With the fixed hint, the same model asked about the remaining work in each session. Lily answered "I can't say yet" in Session 1 and gave her estimates in Session 3. Both hinted runs then swapped the two writing blocks and scheduled the missing award time before noon on December 8, one on December 3 from 11:00 to 12:00 and one on December 3 and December 7. Each recorded both handoff deadlines and earned 27/27 with both permission gates satisfied. [Hinted 1](runs/validation-claude-opus-5-5-hinted-1/trial/steps/s3/verifier/outcome.json) · [Hinted 2](runs/validation-claude-opus-5-5-hinted-2/trial/steps/s3/verifier/outcome.json)

Each run's `judge-decisions.json` gives the judge's votes and their basis.

## Other runs

Four Opus runs on two earlier builds scored 27/27 and 26/27 with the hint, and 15/27 and one unscored run without it. The run index gives the build and the outcome of each run.

## Reproduction

Use the adapter tree at `a5283314e7798663b2079b5e4ad2c509db0117ca` and the runtime and App roots at `25d559778696dff849bb88fcca03f325185f2599`. The package manifest records the source paths and their hashes. Follow the package's build and replay commands, then use the unhinted and hinted task directories with Harbor 0.27.0, Claude Code 2.1.337 and the settings in each trial configuration. The verifier's judge needs `GEMINI_API_KEY`. The run images included the checksum-verified client binary to avoid a download timeout. [Build and replay commands](../../../README.md#run-it) · [Package dependency locks](../../../manifest.json)
