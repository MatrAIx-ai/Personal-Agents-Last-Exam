# answer-speeding-ticket-traffic-school (LifePack 1.0)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), built and run with Harbor through the `harbor-steps` adapter (`0.2.1`) in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`answer-speeding-ticket-traffic-school`](tasks/answer-speeding-ticket-traffic-school/) | [PR #560](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/560) by `@prasanth-nw` | Public service & law; Money & insurance | 2 (`s1`, `s2`) | History from `2025-04-02` to `2026-11-12` (`389` distinct `America/Denver` dates before Session 1). Session 1 at `2026-11-12T13:00:00-07:00` (cutoff `2026-11-13T17:00:00-07:00`), three weekend inter-session events (`2026-11-13`–`2026-11-15`), Session 2 at `2026-11-16T09:00:00-07:00`. |

Estimated tokens per complete two-session rollout: ~1.2M–2.6M input tokens (primarily prompt-cached MCP tool definitions and read results) and 3k–15k output tokens across both sessions, excluding hidden grading.

## Package choices

- **Task ID length:** Shortened to `answer-speeding-ticket-traffic-school` (37 characters) to satisfy `scripts/lifepack/to-harbor.cjs`'s 40-character `isId` limit for proposal `proposals/task/answer-speeding-ticket-without-ineligible-traffic-school.md` (`c97eeebc`).
- **Environment definition:** `tasks/answer-speeding-ticket-traffic-school/environment/Dockerfile` on `node:22-bookworm-slim` pinned by SHA-256 digest (`be979e55...`), installing `ca-certificates`, `curl`, `git`, and `sudo` and running `install.sh` to enforce `pale` vs `agent` Unix account isolation.
- **Apps:** 6 registered `main` Apps (`mail`, `calendar`, `notes`, `files`, `messages`, `contacts`).
- **Scoring code:** `tasks/answer-speeding-ticket-traffic-school/tests/test_outcomes.cjs` (100% deterministic offline Node.js verifier invoked by `tests/test.sh`, grading `E1`–`E6` and `F1`–`F5` across both sessions with zero external credentials required).
- **Delivery evidence:** [`demo/answer-speeding-ticket-traffic-school/evidence/manifest.json`](demo/answer-speeding-ticket-traffic-school/evidence/manifest.json), [`failure-analysis.md`](demo/answer-speeding-ticket-traffic-school/evidence/failure-analysis.md), [`history-coverage.json`](demo/answer-speeding-ticket-traffic-school/evidence/history-coverage.json), and [`story.md`](demo/answer-speeding-ticket-traffic-school/story.md).

## Setup, build, check, and run

Run from the repository root (`Node.js >= 22`, Docker + Harbor `0.28.0` for container runs):

```sh
# 1. Regenerate workspace seeds, rules.json, and history-coverage.json (optional; already committed)
node lifepacks/answer-speeding-ticket-traffic-school/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/answer-speeding-ticket-traffic-school

# 2. Verify manifest hashes and build Harbor directories (.artifacts/ is gitignored)
node scripts/lifepack/manifest.cjs lifepacks/answer-speeding-ticket-traffic-school --check
node scripts/lifepack/integrity.cjs lifepacks/answer-speeding-ticket-traffic-school
TASK=lifepacks/answer-speeding-ticket-traffic-school/tasks/answer-speeding-ticket-traffic-school
node scripts/lifepack/to-harbor.cjs "$TASK" --out .artifacts/lifepack/answer-speeding-ticket-traffic-school --force
node scripts/lifepack/to-harbor.cjs "$TASK" --out .artifacts/lifepack/answer-speeding-ticket-traffic-school.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs "$TASK" --out .artifacts/lifepack/answer-speeding-ticket-traffic-school.probe --probe --force

# 3. Run all 29 deterministic regression variants (28 named + nop) without Docker
node scripts/lifepack/local-run.cjs .artifacts/lifepack/answer-speeding-ticket-traffic-school --check

# 4. Run counterfactual Persona B flip verification (16 cases; restores Default Persona A automatically)
node lifepacks/answer-speeding-ticket-traffic-school/authoring/verify-counterfactual.cjs

# 5. Run deterministic Harbor Docker checks (oracle 20/20, nop 0/20, isolation probe 0 open)
harbor run -p .artifacts/lifepack/answer-speeding-ticket-traffic-school -a oracle -o .artifacts/harbor-oracle
harbor run -p .artifacts/lifepack/answer-speeding-ticket-traffic-school -a nop -o .artifacts/harbor-nop
harbor run -p .artifacts/lifepack/answer-speeding-ticket-traffic-school.probe -a oracle -o .artifacts/harbor-probe
```

- **Reset:** Every Harbor trial starts a fresh container from the built image containing the initial snapshot.
- **Credentials:** None required for `oracle`, `nop`, `--probe`, or offline `local-run.cjs --check`. Model rollouts via `opencode` require `OPENROUTER_API_KEY`.
- **Execution mode:** Two Harbor steps (`s1`, `s2`), non-root `agent` user, separate verifier container scoring each collected snapshot (`reward.json`, `outcome.json`, `state.json`).
