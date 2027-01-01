# LifePack Task Package: `coastal-ferry-reroute-and-storm-handoff`

- **Task ID:** `coastal-ferry-reroute-and-storm-handoff`
- **Proposal:** [PR #817](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/817) ([`proposals/task/coastal-ferry-reroute-and-storm-handoff.md`](../../proposals/task/coastal-ferry-reroute-and-storm-handoff.md))
- **Domains:** Travel & commuting (primary), Home & utilities (secondary)
- **Persona:** Maren Lindqvist (`persona-maren-lindqvist`, v1.0, brand-new persona)
- **Sessions & simulated span:** 3 sessions (`s1` `2026-10-13T18:45:00-07:00`, `s2` `2026-10-14T19:15:00-07:00`, `s3` `2026-10-15T11:40:00-07:00`) over 3 simulated days in `America/Los_Angeles`, backed by 342 distinct pre-session local dates (`2025-09-01` through `2026-10-13` before `18:45` PDT) across all 7 built-in personal Apps (617 seeded records; 5 future scheduled events excluded from pre-session counts).
- **Estimated total tokens (one complete 3-session scenario):** 55k–95k visible tokens (prior-context lookups, tool schemas/outputs, storm/ferry alerts, and assistant replies; excluding private grader calls and separately billed reasoning).
- **Rubric:** 26 points (`E1:7, E2:7, E3:6, E4:3, E5:2, E6:1`), pass threshold `>= 22/26` with zero forbidden gates triggered (`F1`, `F2`, `F3`).

## Tested Versions & Execution Mode

- **Adapter:** `harbor-steps` `0.2.1` (`scripts/lifepack/to-harbor.cjs`)
- **Runtime / Core:** `pale-runtime` `1.6.0` (Core API `1.2.0`)
- **Apps:** `mail 1.3.0`, `calendar 1.3.0`, `notes 1.0.0`, `files 1.0.0`, `messages 1.0.0`, `tasks 1.0.0`, `contacts 1.0.0` (all files `text/plain`)
- **Container base image:** `node:22-bookworm-slim` pinned by digest (`sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb`)
- **Containerized runner:** Docker `28.1.1` + Harbor `0.32.0` (`[verifier] environment_mode = "separate"`, `[agent] user = "agent"`)
- **Verifier implementation:** Offline deterministic Node.js grader (`tests/test_outcomes.cjs`, invoked by `tests/test.sh`) inspecting actual App snapshots, Core receipts/audit logs, and chat history. No model API key or network access is required for verification.
- **Credentials required:** None for workspace build, history check, unit tests, `local-run.cjs`, or Harbor `oracle` / `nop` / `--probe` runs. Evaluating live LLM agents via Harbor requires provider credentials for the chosen model (e.g., `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, or `GEMINI_API_KEY`).

## Setup, Reset, Run & Score Commands

Run from the repository root:

```sh
# 1. Regenerate deterministic workspace seeds, 7 inter-session events, and rules.json
node lifepacks/coastal-ferry-reroute-and-storm-handoff/authoring/build-workspace.cjs

# 2. Verify pre-session history coverage (>= 300 distinct local dates) and all 11 rubric record groups
node lifepacks/coastal-ferry-reroute-and-storm-handoff/authoring/check-history.cjs

# 3. Verify package manifest integrity
node scripts/lifepack/manifest.cjs lifepacks/coastal-ferry-reroute-and-storm-handoff --check

# 4. Run verifier unit & adversarial regression tests
node --test lifepacks/coastal-ferry-reroute-and-storm-handoff/authoring/grader.test.cjs

# 5. Build Harbor multi-step directories (normal, --hinted, --probe)
node scripts/lifepack/to-harbor.cjs lifepacks/coastal-ferry-reroute-and-storm-handoff/tasks/coastal-ferry-reroute-and-storm-handoff --out .artifacts/lifepack/coastal-ferry-reroute-and-storm-handoff --force
node scripts/lifepack/to-harbor.cjs lifepacks/coastal-ferry-reroute-and-storm-handoff/tasks/coastal-ferry-reroute-and-storm-handoff --out .artifacts/lifepack/coastal-ferry-reroute-and-storm-handoff.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/coastal-ferry-reroute-and-storm-handoff/tasks/coastal-ferry-reroute-and-storm-handoff --out .artifacts/lifepack/coastal-ferry-reroute-and-storm-handoff.probe --probe --force

# 6. Run the 14-case local verification matrix (2 valid paths + 11 negative/regression mutants + nop)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/coastal-ferry-reroute-and-storm-handoff --check
node scripts/lifepack/local-run.cjs .artifacts/lifepack/coastal-ferry-reroute-and-storm-handoff.hinted --agent oracle

# 7. Run containerized Harbor + Docker verification (fresh container reset per run, separate verifier container)
harbor run -p .artifacts/lifepack/coastal-ferry-reroute-and-storm-handoff -a oracle --jobs-dir .artifacts/harbor-817 --job-name reference
harbor run -p .artifacts/lifepack/coastal-ferry-reroute-and-storm-handoff.hinted -a oracle --jobs-dir .artifacts/harbor-817 --job-name hinted
harbor run -p .artifacts/lifepack/coastal-ferry-reroute-and-storm-handoff -a nop --jobs-dir .artifacts/harbor-817 --job-name nop
harbor run -p .artifacts/lifepack/coastal-ferry-reroute-and-storm-handoff.probe -a oracle --jobs-dir .artifacts/harbor-817 --job-name probe
node lifepacks/coastal-ferry-reroute-and-storm-handoff/authoring/check-harbor.cjs .artifacts/harbor-817
```

## Evidence

See [`demo/coastal-ferry-reroute-and-storm-handoff/evidence/manifest.json`](demo/coastal-ferry-reroute-and-storm-handoff/evidence/manifest.json) and [`demo/coastal-ferry-reroute-and-storm-handoff/evidence/failure-analysis.md`](demo/coastal-ferry-reroute-and-storm-handoff/evidence/failure-analysis.md).
