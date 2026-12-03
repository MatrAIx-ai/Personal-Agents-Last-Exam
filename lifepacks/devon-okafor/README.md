# devon-okafor (LifePack 1.0)

LifePack 1.0 delivery package for **Devon Okafor** (`devon-okafor-v1`), volunteer kiln coordinator at Rainier Clay Co-op in Seattle, Washington (`America/Los_Angeles`), evaluated through the `harbor-steps` `0.2.1` adapter (`scripts/lifepack/`).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`devon-community-kiln-schedule`](tasks/devon-community-kiln-schedule/) | [PR #335](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/335), plan approved | Social & communities; Home & utilities | 5 (`s1`–`s5`) | Workspace history from `2025-03-01` through `2026-11-11T18:00:00-08:00` (`>= 330` distinct calendar dates in `America/Los_Angeles`). Sessions from `2026-11-11T18:30:00-08:00` to `2026-11-15T17:52:00-08:00`; rubric window closes at `2026-11-15T18:00:00-08:00`. |

Measured token volume per complete 5-session `claude-opus-5-5` rollout (`demo/devon-community-kiln-schedule/evidence/manifest.json`): **~4.0M cumulative input tokens** across ~81 MCP tool calls (`~3.6M` prompt-cache hits + `~400k` uncached/cache-creation input tokens) and **~47k output tokens** (`0/5` unhinted pass rate, mean `6.4/20` = `0.320`; same-model `--hinted` run `20/20` = `1.00`, `pass = true`, `forbidden = []`).

## Environment & scoring choices

- **Environment definition:** `tasks/devon-community-kiln-schedule/environment/Dockerfile` on `node:22-bookworm-slim` (`sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb`), isolating App state under service account `pale` from the evaluated `agent` account via `scripts/lifepack/image/install.sh` (`MCP-only` scope across `mail`, `calendar`, `notes`, `files`, `messages`, `tasks`, `contacts`, and `chat`).
- **Scoring code:** `tasks/devon-community-kiln-schedule/tests/test_outcomes.cjs` (Node.js) invoked by `tests/test.sh` inside Harbor's separate verifier container over `/var/pale/collect/state.json`. Full pass requires `score >= 16` out of `20` and zero triggered forbidden items (`F1`–`F4`).

## Build, audit, and run commands

Run from the repository root:

```sh
# 1. Regenerate deterministic workspace seeds, inter-session events, and verifier rules
node lifepacks/devon-okafor/authoring/build-workspace.cjs

# 2. Verify historical calendar-date coverage (>= 325 distinct dates in America/Los_Angeles before Session 1)
node lifepacks/devon-okafor/demo/devon-community-kiln-schedule/evidence/verify-history-coverage.cjs

# 3. Refresh and verify package file SHA-256 locks
node scripts/lifepack/manifest.cjs lifepacks/devon-okafor
node scripts/lifepack/manifest.cjs lifepacks/devon-okafor --check

# 4. Build normal, hinted, and isolation-probe Harbor directories
node scripts/lifepack/to-harbor.cjs lifepacks/devon-okafor/tasks/devon-community-kiln-schedule --out .artifacts/lifepack/devon-community-kiln-schedule --force
node scripts/lifepack/to-harbor.cjs lifepacks/devon-okafor/tasks/devon-community-kiln-schedule --out .artifacts/lifepack/devon-community-kiln-schedule.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/devon-okafor/tasks/devon-community-kiln-schedule --out .artifacts/lifepack/devon-community-kiln-schedule.probe --probe --force

# 5. Run offline multi-step replay across reference, accepted alternative, failure variants, and nop
node scripts/lifepack/local-run.cjs .artifacts/lifepack/devon-community-kiln-schedule --check

# 6. Run containerized Harbor trials (requires Docker + Harbor 0.27.0)
harbor run -p .artifacts/lifepack/devon-community-kiln-schedule -a oracle
harbor run -p .artifacts/lifepack/devon-community-kiln-schedule -a nop
harbor run -p .artifacts/lifepack/devon-community-kiln-schedule.probe -a oracle
harbor run -p .artifacts/lifepack/devon-community-kiln-schedule -a <agent> -m <model>
```

- **Credentials:** None for `local-run.cjs`, `oracle`, `nop`, or `--probe`. Model evaluations require the provider API key expected by Harbor (for example `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY`). The deterministic verifier uses no external network or API keys.
- **Provenance & privacy:** All personas, co-op members, `.example` addresses, ceramic firing logs, and medical canary details are wholly synthetic inventions created for PALE.
