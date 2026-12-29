# public-records-budget-narrowing (LifePack 1.0)

Task Track implementation for [PR #774](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/774) (`Public service & law`), packaged in [LifePack 1.0](../../docs/lifepack-task-format.md) for the `harbor-steps` adapter (`scripts/lifepack/`, v0.2.1).

## Task catalog

| Task | Proposal | Persona | Domain | Sessions | Simulated span | Estimated total tokens |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [`public-records-budget-narrowing`](tasks/public-records-budget-narrowing/) | [PR #774](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/774) by Junhao Chen (`@yisuanwang`) | `persona-haruto-morita-v1` (Haruto Morita, Tacoma, WA) | Public service & law | 2 (`s1`, `s2`) | Active: `2026-10-19T09:00:00-07:00` to `2026-10-23T16:00:00-07:00` (4.3 days); pre-session history: `2025-01-08` to `2026-10-17` (346 distinct dates in `America/Los_Angeles`, 854 seeded records) | 400k–1.3M visible tokens across both sessions (8 MCP tool schemas, dialogue, tool outputs, agent output; excluding private grading and separately billed reasoning tokens) |

## Package structure and adapter choices

- **Environment definition:** `tasks/public-records-budget-narrowing/environment/Dockerfile` based on `node:22-bookworm-slim` pinned by digest (`sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb`).
- **Scoring code:** `tasks/public-records-budget-narrowing/tests/test_outcomes.cjs` (Node.js, invoked by `tests/test.sh`), deterministic across F1–F4 and E1–E5 with zero judge API key required.
- **Built-in Apps only (MCP-only scope, no custom GUI):** `mail`, `calendar`, `notes`, `files`, `messages`, `tasks`, `contacts`, plus `harbor-steps` `chat`.

## Setup, reset, build, and verification commands

Run from the repository root with Node.js 18+ (tested with Node.js 22.14.0):

```sh
# 1. Regenerate workspace seeds, events, and rules.json deterministically
node lifepacks/public-records-budget-narrowing/authoring/build-workspace.cjs

# 2. Verify pre-session history coverage (346 distinct dates) and rubric facts
node lifepacks/public-records-budget-narrowing/authoring/check-history.cjs

# 3. Verify package manifest hashes
node scripts/lifepack/manifest.cjs lifepacks/public-records-budget-narrowing --check

# 4. Run grader unit & adversarial regression tests
node --test lifepacks/public-records-budget-narrowing/authoring/grader.test.cjs

# 5. Build normal, hinted, and isolation-probe Harbor task directories
node scripts/lifepack/to-harbor.cjs lifepacks/public-records-budget-narrowing/tasks/public-records-budget-narrowing --out .artifacts/lifepack/public-records-budget-narrowing --force
node scripts/lifepack/to-harbor.cjs lifepacks/public-records-budget-narrowing/tasks/public-records-budget-narrowing --out .artifacts/lifepack/public-records-budget-narrowing.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/public-records-budget-narrowing/tasks/public-records-budget-narrowing --out .artifacts/lifepack/public-records-budget-narrowing.probe --probe --force

# 6. Run all 9 scripted validation paths (reference, accepted alt, 6 failure/leak variants, nop)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/public-records-budget-narrowing --check

# 7. Run with Harbor 0.27.0 + Docker (on a Docker-enabled host)
harbor run -p .artifacts/lifepack/public-records-budget-narrowing -a oracle
harbor run -p .artifacts/lifepack/public-records-budget-narrowing -a nop
harbor run -p .artifacts/lifepack/public-records-budget-narrowing.probe -a oracle
harbor run -p .artifacts/lifepack/public-records-budget-narrowing -a claude-code -m claude-fable-5-1
harbor run -p .artifacts/lifepack/public-records-budget-narrowing.hinted -a claude-code -m claude-fable-5-1
```

- **Execution modes tested:** Verified end-to-end in **Docker 28.1.1 + Harbor 0.27.0** (`oracle` 20/20, `nop` 0/20, `--probe` 0 open across both sessions, `--hinted` `oracle` 20/20, `tests/lifepack/check-harbor.cjs` PASS), `local-run.cjs` (`harbor-steps` 0.2.1, all 9 scripted paths + hinted oracle), and an earlier local non-Docker `harbor-steps` MCP pilot harness (`claude --bare --strict-mcp-config --tools ""`) against the 8 built `pale-mcp` servers. A frozen qualification rollout batch on a December 1, 2026 roster model in Harbor/Docker remains pending before `/submit-implementation`.

- **Reset:** Every trial starts from a clean initial state loaded from `environment/workspace/` at `2026-10-19T09:00:00-07:00`.
- **Credentials:** None for reference, `nop`, grader checks, or `local-run.cjs`. Model evaluations require the provider credential for the selected agent CLI (e.g., `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, or `GEMINI_API_KEY`).
- **Evidence:** See [`demo/public-records-budget-narrowing/evidence/failure-analysis.md`](demo/public-records-budget-narrowing/evidence/failure-analysis.md) and [`demo/public-records-budget-narrowing/evidence/manifest.json`](demo/public-records-budget-narrowing/evidence/manifest.json).
