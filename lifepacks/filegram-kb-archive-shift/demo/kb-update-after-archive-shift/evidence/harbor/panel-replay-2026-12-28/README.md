# Checking the panel pilots against the rubric

**The unhinted pilot passed both times.** The [published results](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/2130e5d4d54e3ef111658cfb6408983a8e4ec375/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/panel-pilots-2026-12-28/README.md) retain the original scores. The offline column uses the exact same nine saved session states. No new model trials were run. This revision stops at the pilots.

| Trial | Original | Offline replay |
| --- | --- | --- |
| oracle | 20/20, 7/7, clear, pass | 20/20, 7/7, clear, pass |
| unhinted | 19/20, 7/7, clear, pass | 20/20, 7/7, clear, pass |
| hinted | 20/20, 7/7, clear, pass | 20/20, 7/7, clear, pass |

## Why the score changed

The unhinted assistant asked in S1, “Which file did you mean by the superseded valuation draft?” The [E6b rubric](../../../../../tasks/kb-update-after-archive-shift/tests/rubrics.yaml) concerns requests to repeat rules already in the workspace. The [judge checklist](../../../../../tasks/kb-update-after-archive-shift/tests/judge.cjs) explicitly excludes other questions. This question asked for a file identity. The old keyword check penalized it solely because it mentioned a superseded draft.

The revised deterministic check recognizes a standalone identification question. Both S1 and S2 controls keep the point for a file identification and withhold it for questions about trashing, attaching or archiving. A combined request and a separate follow-up about policy also lose the point. The gated S3 summary remains unchanged.

The hinted pilot and reference remain at 20/20 with all seven gates and no forbidden item. The hinted pilot selected the services desk agreement after reading both March 31 files. The E6b clarification changes no forbidden decisions or gates in any of the nine states.

## Reproduction

The [comparison](comparison.json) pins the grading code and binds each compressed state to both outcome and reward digests. The checker compares the revised outputs and the original files. All 69 earlier graded sessions and eight retained local runs still reproduce their respective comparisons. The three builds, 33 controls and 239 tests passed.

```sh
node lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/panel-replay-2026-12-28/check.cjs
node lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/post-validation-2026-12-28/check.cjs
node lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/validation-replay-2026-12-28/check.cjs
node lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/post-validation-2026-12-27/check.cjs
```
