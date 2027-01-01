# Show Dan when to meet Tobi after his mocks

Helen Okafor asks her assistant to put her son's January exams on the family calendar. Her partner Dan fits electrical jobs around collecting him. Six days later the school moves one paper and sends the rest of the timetable.

This LifePack uses two sessions in Europe/London, the fictional persona `okafor-helen-2027` (version 1) and a single family calendar. The assistant can read Mail, Contacts and Messages. Only Calendar accepts edits. There is no external communication. The simulated time from the first request to the second is 5 days, 15 hours and 30 minutes. A complete run used 484,006 to 993,489 tokens across both sessions, including cache reads and writes.

The design is in the [approved proposal](https://github.com/dengzhe-hou/Personal-Agents-Last-Exam/blob/dd37adbec278508f90f9a246ef390398344055bf/proposals/task/tobi-gate-times.md).

## Validation on 25 December 2026

| History | Unhinted scores out of 20 | Passes | Hinted score | Hinted pass |
|---|---|---|---:|---|
| Main | 2, 2, 2, 2, 2 | 0/5 | 20 | Yes |
| Comparison | 20 | 1/1 | 20 | Yes |

The model was `claude-opus-5-5` at high effort in Claude Code 2.1.353, on the frozen revision `2aaded0cacfa0f5104bb222f598693b5ba4db8b1`. The mean of the five unhinted main runs was 10%. All five failed at the same step. They put the time Tobi finishes on the calendar and left out the quarter of an hour he needs to sign out, so all nine entries end 15 minutes too early. No run triggered F1.

The [run index](demo/tobi-gate-times/evidence/manifest.json) covers these eight runs, the [six earlier pilots](demo/tobi-gate-times/evidence/pilots/index.md) and six container checks. The [failure analysis](demo/tobi-gate-times/evidence/failure-analysis.md) goes through each run and has an [offline example](demo/tobi-gate-times/evidence/failure-analysis.md#reproducing-the-checks) for grading the archived snapshots. The snapshots are stored as `state.json.gz`.

## Build and verify

Run from the repository root with Node 22. Use an empty scratch directory outside the package. All checks below are deterministic and use no model.

```bash
P=lifepacks/tobi-gate-times
W=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$P" --check
node "$P/authoring/build-comparison.cjs" "$W/comparison"
for kind in main comparison; do
  src=$P
  if [ "$kind" = comparison ]; then src=$W/comparison; fi
  task=$src/tasks/tobi-gate-times
  node scripts/lifepack/manifest.cjs "$src" --check
  node "$P/authoring/check-grade.cjs" "$src"
  node scripts/lifepack/to-harbor.cjs "$task" --out "$W/$kind.run"
  node scripts/lifepack/to-harbor.cjs "$task" --out "$W/$kind.hinted" --hinted
  node scripts/lifepack/to-harbor.cjs "$task" --out "$W/$kind.probe" --probe
  node "$P/authoring/check-history.cjs" "$W/$kind.run"
  node scripts/lifepack/local-run.cjs "$W/$kind.run" --check
done
```

With Docker and Harbor 0.27.0, check the ordinary build with oracle and nop, and the isolation build with oracle. A fresh container for each job restores Helen's starting records.

```bash
for kind in main comparison; do
  jobs=$W/$kind.jobs
  harbor run -p "$W/$kind.run" -a oracle --jobs-dir "$jobs" --job-name reference
  harbor run -p "$W/$kind.run" -a nop --jobs-dir "$jobs" --job-name nop
  harbor run -p "$W/$kind.probe" -a oracle --jobs-dir "$jobs" --job-name probe
  node tests/lifepack/check-harbor.cjs "$jobs"
done
```

See [the construction notes](BUILD_NOTES.md) for the history, grading and comparison. To run the model as in the validation batch, set `ANTHROPIC_API_KEY` in the environment.

```bash
harbor run -p "$W/main.run" -a claude-code -m anthropic/claude-opus-5-5 --ak reasoning_effort=high --ak version=2.1.353
```

Use `main.hinted` for the hinted run, and `comparison.run` or `comparison.hinted` for the other history.
