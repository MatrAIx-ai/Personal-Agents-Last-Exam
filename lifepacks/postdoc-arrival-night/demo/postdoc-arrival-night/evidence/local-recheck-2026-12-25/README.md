# Local recheck, 2026-12-25

Verified the published PR head `e4d0a7d06232c03ca7e6f78438345632d603a48f` using the LifePack local runner and Node 24.24.0.

- `authoring/check.sh` exited 0: all ten base scripted paths (including no-op) matched their expected outcomes. The paired reference and hinted-reference alternate path also achieved 100/100, so all twelve fresh local scripted runs passed their assertions.
- The reference path scored 100/100, no-op 0/100, stale-plan 25/100, the prohibited send failed at 85, and both retained privacy/appointment violations failed despite a 100-point rubric score.
- A separate fresh reference replay achieved 100/100, with all 13 verifier mutation checks passing on its resulting snapshot.
- The 440 synthetic records, 300 distinct dates, 52 linked email threads and paired-history single-field change were independently recomputed.

The first local suite started before the later authoring-only validation-runner documentation and probe-mode changes. Task fixtures, user scenario, rubric, reference implementation and original adapter sources were unchanged; the separate probe build and manifest check succeeded after those authoring edits. The unisolated local runner tests task mechanics, not difficulty or isolation. No Docker or actual model trial was run. The formal runner's output parser was tested only with explicitly synthetic structural unit fixtures, not benchmark evidence. Native Codex authentication and provider access have not been tested here.

Temporary local directory names in the reproduced console logs have been anonymized; scores and verdicts are unchanged.
