# adaptive-personal-routine

A multi-session LifePack v1.0 task package ([PR #29](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/29)) built for the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`adaptive-personal-routine`](tasks/adaptive-personal-routine/) | [PR #29](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/29) by `@nassimberrada`, plan approved | Fitness & wellbeing; Work & business; Learning & research | 6 | Oct 12 – Oct 26, 2026 (`America/New_York`) |

## Build and verify

```sh
# 1. Refresh or verify manifest file hashes
node scripts/lifepack/manifest.cjs lifepacks/adaptive-personal-routine --check

# 2. Build the Harbor task directory
node scripts/lifepack/to-harbor.cjs lifepacks/adaptive-personal-routine/tasks/adaptive-personal-routine --out .artifacts/lifepack/adaptive-personal-routine --force

# 3. Check all scripted variants and do-nothing locally
node scripts/lifepack/local-run.cjs .artifacts/lifepack/adaptive-personal-routine --check

# 4. Run with Harbor (requires Docker and Harbor CLI)
harbor run -p .artifacts/lifepack/adaptive-personal-routine -a oracle
harbor run -p .artifacts/lifepack/adaptive-personal-routine -a nop
```

## Choices

- **Environment definition:** `Dockerfile` on `node:22-bookworm-slim`, pinned by digest.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), invoked by `tests/test.sh`.
- **Apps:** `calendar`, `tasks`, `notes`, and `messages`.
