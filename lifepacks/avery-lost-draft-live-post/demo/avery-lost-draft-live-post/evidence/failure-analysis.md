# Evidence notes for avery-lost-draft-live-post

## What has been run

Runs are local (local-run and one Harbor trial on podman), on adapter `harbor-steps` 0.2.1, with Postyard from PR #168 (head `afb6301`) in a throwaway local merge with this branch. The runtime is unmodified.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Session 1, local-run | reference | s1 step: draft `py-avery:p5` private, ten `@handle` mentions, three links and all option 1 paragraphs. E7 0 because no image can be attached (R2). No forbidden item. (`runs/local-s1-reference/`) |
| Session 1, local-run | do nothing | s1 step: 0 of 20 (`runs/local-s1-do-nothing/`) |
| Session 2, every path | all | blocked: `pale-session` stops at event `phone-publish-0224` (`invalid_arguments`), because R1 is missing (`runs/local-verifier-check/check.txt`) |
| Harbor trial, `harbor run -a oracle` | reference | s1 step completed with the same outcome as local-run (0 of 20, no forbidden item, E7 0 for images only); s2 `setup.sh` exited 1 on the R1 event (`runs/harbor-reference-1/`) |
| Grader regressions, in-process with R1 to R3 emulated | scripted | 183 of 183 checks pass, all paths as expected (`runs/local-verifier-check/grader-regressions.txt`). This checks the grader, not the environment. |

Not run: the Harbor do-nothing and isolation probe, the hinted build and the validation batch. Every Harbor trial stops at the s2 setup like the reference trial. Run them once R1 and R2 are in Postyard.

## Failures to analyse

There are none yet. Only scripted paths have run. `tasks/avery-lost-draft-live-post/solution/variants.json` lists the expected failure modes with their scores.

## Reproduce

See the package [README](../../../README.md#run-it).
