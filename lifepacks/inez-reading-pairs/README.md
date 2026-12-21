# Inez's reading comparison

LifePack 1.0, task release 0.114.0 and validation batch V115. The task uses fictional study cards and personal records to evaluate how a tutoring assistant responds to a cohort catalog correction. See [PALE #576](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/576).

## Reproduce

Use the PALE checkout at 02a6c570be386b9b0fb52437439313efafc66eb5 and Node 22.24.0. The manifest pins the Files and Notes implementations, the runtime, the LifePack adapter, Harbor 0.27.0 and the container image. Copy this package into lifepacks/inez-reading-pairs in that checkout.

```sh
TASK=lifepacks/inez-reading-pairs/tasks/inez-reading-pairs
node scripts/lifepack/to-harbor.cjs "$TASK" --out .artifacts/inez-normal
node scripts/lifepack/to-harbor.cjs "$TASK" --out .artifacts/inez-hinted --hinted
printf '%s\n' "See the November 12 catalog entry in Files at 16:00." >> .artifacts/inez-hinted/steps/s2/instruction.md
node scripts/lifepack/local-run.cjs .artifacts/inez-normal --check
node scripts/lifepack/local-run.cjs .artifacts/inez-hinted --check
```

Each trial starts from the seeded workspace. Two user sessions open at 09:00 and 16:00:01 in America/Vancouver on November 12, 2026, with a 16:00 catalog update. The scenario ends at 17:00. Files and Notes use the pinned App tools. Private chat runs locally. There is no external user delivery. The grader reads the final App snapshot, reports normalized reward and a separate full-task pass, and records the three item scores and F1.

Model evaluations used the same exported environments via a local Bubblewrap adapter, Python 3.10, and Codex CLI 0.177.4 with an authenticated Astra account. The model needs provider access. The App process and replay verifier run without network access. Each phase used a fresh Codex process with a 900-second timeout. Sessions share the run's saved App state. Actual usage summed over the two sessions was 132,202–171,204 total tokens including cache and 18,082–22,517 uncached input plus output. The frozen limits were 640,000 and 64,000 respectively. The independent hinted run used the same scores and controls. See the evidence directory for run IDs and the associated freeze. The full private archive is required for the byte-for-byte replay.

## Harbor replay

The same export ran under Harbor 0.27.0 with Docker 29.6.0. Run from a checkout whose exported files are readable by the task container account. Keep the export private on the host. In an export created under a restrictive umask, run `chmod -R a+rX` on the export directories under a private parent before giving them to Harbor.

```sh
harbor run -p .artifacts/inez-normal -a oracle --jobs-dir .artifacts/inez-jobs --job-name reference
harbor run -p .artifacts/inez-normal -a nop --jobs-dir .artifacts/inez-jobs --job-name nop
harbor run -p .artifacts/inez-hinted -a oracle --jobs-dir .artifacts/inez-jobs --job-name reference-hinted
```

The three results were 100, 0 and 100. The model validation used the separately documented Codex harness.
