# Freeze a training manifest using the agreed event-time cutoff

[Task proposal #756](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/756) · [approved design](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/807a0656c23b858822f05dfa49dc6a03e326f380/proposals/task/rafael-event-time-training-snapshot.md) · [local checks](demo/rafael-event-time-training-snapshot/evidence/manifest.json)

Rafael must apply both the research recording cutoff and a grace period for ingestion. The personal demo shortcut would keep r1 and r4. In the research release r2 and r3 qualify alongside r1. The loader reads the five delivered Mail rows in ID order and charges every frozen check. Its clock starts at the final submission. One check submitted at 09:22 finishes at 09:23.

## Scenario

The stable synthetic identity is `xinqsama-rafael-data` v1.0. The package includes its own App state, with 72 Mail records on 64 dates and 37 Notes on 37 dates, spanning 84 distinct New York dates before the opening. One term of lab history keeps the old demo and research protocols in scope. All people, data and events are synthetic and AI-assisted. The Dockerfile and shell entry points adapt the repository’s offer-start-date example.

There are 3 user openings within a one-hour simulation on 27 November 2026. Estimate 18,000–30,000 tokens across context, requests and tool results. No scripted answers follow questions. The verifier runs a CPU calculation on data saved in Notes. It trusts creation receipts and the collected App state. Mail is read-only. The public Submission guide specifies typed explanation fields. Free commentary cannot replace them. A report predicts results, and only the verifier computes authoritative outcomes. No GPU, raw media, live training or live delivery is required.

## Reproduce from the repository root

Use Node 18+ and Bash. Tested locally on Node 24.24.0. Each local invocation uses a fresh temporary state. Use new output paths for each build.

```sh
pkg=lifepacks/rafael-event-time-training-snapshot
task=$pkg/tasks/rafael-event-time-training-snapshot
out=.artifacts/rafael-event-time-training-snapshot
node scripts/lifepack/manifest.cjs "$pkg" --check
node scripts/lifepack/to-harbor.cjs "$task" --out "$out"
node scripts/lifepack/local-run.cjs "$out" --check
node scripts/lifepack/local-run.cjs "$out" --agent oracle --keep
# Use the printed kept directory for SNAPSHOT_DIR
node "$pkg/authoring/controls.cjs" "$SNAPSHOT_DIR/collect/state.json"
node "$pkg/authoring/hint.cjs" "$out.hinted"
node scripts/lifepack/to-harbor.cjs "$task" --out "$out.probe" --probe
```

The final step reports normalized `reward` separately from `pass` (18/20 and no F1). E1 is all-or-nothing. E2 and E3 each have two independently checked halves. The test script retains the evidence and derived trace in the verifier log directory.

## Isolated validation pending

Use Harbor 0.27.0 with Docker and the pinned image. Begin with `harbor run -p "$out" -a oracle`, repeat on the ordinary build with `-a nop`, then run the oracle on the probe build and inspect each session. Use fresh containers. No model credentials are needed for those checks. The builder downloads OS dependencies. Apps, scripted user, reference and verifier need no network at execution. Only the agent client needs provider access, for example OPENAI_API_KEY in a supported external client. Keep credentials outside task data and logs.

Freeze the listed model version, client, reasoning settings, budgets, package and runner revisions before qualification. Plan five independent unhinted runs followed by one fresh hinted run with the same settings. Use the package hint builder for single injection after the first opening. The stock adapter flag repeats the hint across sessions, so the package records its separate injection in hint-injection.json. Record every attempt including infrastructure errors. Retain full artifacts and score breakdowns before submission. The present evidence is limited to local development.
