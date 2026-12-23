# Show Dan when to meet Tobi after his mocks

Helen Okafor asks her assistant to put her son's January exams on the family calendar. Her partner Dan fits electrical jobs around collecting him. Six days later the school moves one paper and sends the rest of the timetable.

This LifePack uses two sessions in Europe/London, the fictional persona `okafor-helen-2027` (version 1) and a single family calendar. The assistant can read Mail, Contacts and Messages. Only Calendar accepts edits. There is no external communication.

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

See [the construction notes](BUILD_NOTES.md) for the history, grading and comparison. This is a local build for validation before proposal submission. The manifest points to the local proposal until there is a public proposal URL. No model evaluations are included.
