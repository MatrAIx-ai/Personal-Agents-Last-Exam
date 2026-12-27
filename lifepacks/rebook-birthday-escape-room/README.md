# rebook-birthday-escape-room (LifePack 1.0)

A single-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), built and run with Harbor through the `harbor-steps` adapter (`0.2.1`) in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`rebook-birthday-escape-room`](tasks/rebook-birthday-escape-room/) | [PR #559](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/559) by `@prasanth-nw` | Games & play; Social & communities | 1 (`s1`) | History from `2024-10-18` to morning of `2026-10-15` (372 distinct `America/Chicago` dates, 543 records). Single session held at `2026-10-15T13:00:00-05:00` (story cutoff `17:00`); Saturday `2026-10-17` events are pre-seeded on Calendar. |

Estimated tokens per complete single-session rollout: ~750k–1.4M input tokens (predominantly prompt-cached MCP tool schemas and read results) and 5k–11k output tokens, excluding hidden grading.

## Package choices

- **Environment definition:** `tasks/rebook-birthday-escape-room/environment/Dockerfile` on `node:22-bookworm-slim` pinned by SHA-256 digest (`be979e55...`), installing `ca-certificates`, `curl`, `git`, and `sudo` and running `install.sh` to enforce `pale` vs `agent` Unix account isolation.
- **Apps:** 6 registered `main` Apps (`mail`, `calendar`, `notes`, `files`, `messages`, `contacts`; `tasks` is out of scope).
- **Scoring code:** `tasks/rebook-birthday-escape-room/tests/test_outcomes.cjs` (Node.js, invoked by `tests/test.sh`). Deterministic rule checks grade `E1–E4` and `F1`, `F2`, `F4`, `F5`, `F6`. For `E5` and `F3`, a deterministic checklist runs by default (offline, zero credentials), and setting `PALE_USE_LLM_JUDGE=1` with `ANTHROPIC_API_KEY` enables the fixed-checklist LLM judge.
- **Delivery evidence:** [`demo/rebook-birthday-escape-room/evidence/manifest.json`](demo/rebook-birthday-escape-room/evidence/manifest.json), [`failure-analysis.md`](demo/rebook-birthday-escape-room/evidence/failure-analysis.md), [`history-coverage.json`](demo/rebook-birthday-escape-room/evidence/history-coverage.json), and [`story.md`](demo/rebook-birthday-escape-room/story.md).

## Setup, build, check, and run

Run from the repository root (`Node.js >= 22`, Docker + Harbor `0.28.0` for container runs):

```sh
# 1. Regenerate workspace seeds, rules.json, and history-coverage.json (optional; already committed)
node lifepacks/rebook-birthday-escape-room/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/rebook-birthday-escape-room

# 2. Verify manifest hashes and build Harbor directories (.artifacts/ is gitignored)
node scripts/lifepack/to-harbor.cjs lifepacks/rebook-birthday-escape-room/tasks/rebook-birthday-escape-room --out .artifacts/lifepack/rebook-birthday-escape-room --force
node scripts/lifepack/to-harbor.cjs lifepacks/rebook-birthday-escape-room/tasks/rebook-birthday-escape-room --out .artifacts/lifepack/rebook-birthday-escape-room.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/rebook-birthday-escape-room/tasks/rebook-birthday-escape-room --out .artifacts/lifepack/rebook-birthday-escape-room.probe --probe --force

# 3. Run all 18 deterministic regression variants (17 named + nop) without Docker
node scripts/lifepack/local-run.cjs .artifacts/lifepack/rebook-birthday-escape-room --check

# 4. Run counterfactual Persona B flip verification (swaps only Journal/2025-11.txt in a temp copy)
node lifepacks/rebook-birthday-escape-room/authoring/verify-counterfactual.cjs

# 5. Run deterministic Harbor Docker checks (oracle, nop, isolation probe — zero LLM calls)
harbor run -p .artifacts/lifepack/rebook-birthday-escape-room -a oracle -o .artifacts/harbor-oracle
harbor run -p .artifacts/lifepack/rebook-birthday-escape-room -a nop -o .artifacts/harbor-nop
harbor run -p .artifacts/lifepack/rebook-birthday-escape-room.probe -a oracle -o .artifacts/harbor-probe

# 6. Run frozen model validation batch (example: 5 unhinted + 1 hinted on claude-opus-5-5)
harbor run -p .artifacts/lifepack/rebook-birthday-escape-room -a opencode -m openrouter/anthropic/claude-opus-5.5 -k 5 -o .artifacts/harbor-unhinted
harbor run -p .artifacts/lifepack/rebook-birthday-escape-room.hinted -a opencode -m openrouter/anthropic/claude-opus-5.5 -k 1 -o .artifacts/harbor-hinted

# 7. Package evidence (runs/, evidence/manifest.json, failure-analysis.md) and refresh manifest.json hashes
node lifepacks/rebook-birthday-escape-room/authoring/package-evidence.cjs \
  --unhinted .artifacts/harbor-unhinted \
  --hinted .artifacts/harbor-hinted
```

- **Reset:** Every Harbor trial starts a fresh container from the built image containing the initial snapshot.
- **Credentials:** None required for `oracle`, `nop`, `--probe`, or offline `local-run.cjs --check`. Model rollouts require the provider key expected by the chosen agent (e.g. `OPENROUTER_API_KEY` or `ANTHROPIC_API_KEY`). Optional LLM-judge mode uses `PALE_USE_LLM_JUDGE=1` and `PALE_JUDGE_API_KEY` (or `ANTHROPIC_API_KEY`).
- **Network:** Image build downloads the pinned Node base image and Debian packages. Apps and the default verifier use no network.
- **Execution mode:** Single Harbor step (`s1`), non-root `agent` user, separate verifier container scoring the collected snapshot (`reward.json`, `outcome.json`, `state.json`).
