# v0.3.11 saved-state verification

Base delivery: `3823ae76fd396a46388338ea5af71092ed53a4c5`.
Application and saved-state regrading requested by Yeechin in issuecomment-8124773192.

Local verification on December 28, 2026 used Node 24.24.0. Both task regression suites passed 13/13, retaining the original 11 checks and adding two groups. The 17 retained final states have zero score/pass changes: 12 qualifying post-approval states and 5 other disclosed attempts. Tess remains 0/5, mean 40%; Nora 0/5, mean 23%; both separate hinted states score 100. Do not treat the other attempts as additional qualifying denominator.

`boundary-results.json` records author-constructed development controls, not model trials. The unsafe contradictory draft loses E1 and scores 85/fails; the negative-warning regression preserves 100.

To reproduce, keep an unmodified package checkout at the base SHA and run:

```sh
node compare_saved.cjs BASE_PACKAGE NEW_PACKAGE OUTPUT.json
node NEW_PACKAGE/tasks/family-cycling-tess/tests/unit.test.cjs
node NEW_PACKAGE/tasks/family-cycling-nora/tests/unit.test.cjs
```

`BASE_PACKAGE` and `NEW_PACKAGE` refer to the respective `lifepacks/family-cycling` directories. The script reads original public saved states and emits only per-run scores and pass flags. Original model attempts, states, scores and task inputs are retained. No new API/model run, fresh Docker validation, task acceptance, or authorship qualification is claimed.
