# ana-satellite-flight (LifePack 1.0)

Implementation of [Task Proposal #210](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/210) (*Book Ana's return flight from Patagonia with three satellite messages*) as a [LifePack 1.0](../../docs/lifepack-task-format.md) package.

## Task catalog

| Task ID | Proposal | Persona ID | Primary domain | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [`ana-satellite-flight`](tasks/ana-satellite-flight/) | [PR #210](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/210) (`cb9da0ed40`) | `ana-paredes-glaciologist-v1` (`new`, original in PR #210) | Travel & commuting | 5 fixed sessions (`s1`–`s5`) + `2026-12-15T12:00:00-03:00` fare cutoff | External history `2025-01-01`–`2026-12-11` (525 distinct local dates in `America/Punta_Arenas`, plus 1 retrospective `2023-10-09` personal text note); active rollout `2026-12-11T20:05:00-03:00` to `2026-12-18T18:00:00-03:00` |

**Estimated tokens (one complete 5-session scenario):** 100k–1.5M input tokens and 10k–110k output tokens across all 5 sessions (covering system/session prompts, personal workspace search/read outputs across Mail/Messages/Notes/Files/Calendar/PaleAir, tool schemas/results, and assistant replies; excluding private grading and separately billed reasoning tokens).

## Runtime, adapter, and dependencies

- **Runner and adapter:** Harbor `0.27.0` with `harbor-steps` adapter `0.3.0` ([PR #362](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/362), using `opened_by: system`, `event_script: world.cjs`, and Messaging delivery for PaleAir e-ticket PDF/ICS email notices).
- **Airline environment:** [PaleAir #69](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69) (`apps/paleair`, 1.0.0) with 2-connection (`max_connections: 2`) and `married_group` support for 3-leg `PUQ -> SCL -> {DFW|IAH|MIA} -> DEN` itineraries.
- **Environment definition:** `tasks/ana-satellite-flight/environment/Dockerfile` pinned to `node:22-bookworm-slim` by digest (`sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb`).
- **Scoring code:** Deterministic Node.js verifier `tasks/ana-satellite-flight/tests/test_outcomes.cjs` invoked by `tests/test.sh` (instead of `test_outcomes.py`), sharing the exact satellite parser and user model (`tests/sat-model.cjs`) with `context/world.cjs`.
- **Network & credentials:** Local unit tests, `local-run.cjs`, and Harbor `oracle`/`nop`/`--probe` runs require zero credentials and no external API calls. Model evaluation rollouts require credentials only for the evaluated model CLI (e.g., `ANTHROPIC_API_KEY` for `claude-fable-5-1` or `claude-opus-5-5`).

## Setup, reset, run, and score commands

Run from an integration checkout containing `main` + `harbor-steps` `0.3.0` (`#362`) + `PaleAir` (`#69`):

```sh
# 1. Verify authoring sources match generated workspace seeds, world.cjs, rules.json, and coverage report
node lifepacks/ana-satellite-flight/authoring/build.cjs --check

# 2. Run package unit tests (flight math, satellite parser/user model, zero-leakage, >=2025-01-01 bounds, grader)
node --test lifepacks/ana-satellite-flight/authoring/tests/*.test.cjs

# 3. Verify package manifest file hashes
node scripts/lifepack/manifest.cjs lifepacks/ana-satellite-flight --check

# 4. Build Harbor multi-step directories (normal, hinted, isolation probe)
node scripts/lifepack/to-harbor.cjs lifepacks/ana-satellite-flight/tasks/ana-satellite-flight --out .artifacts/lifepack/ana-satellite-flight --force
node scripts/lifepack/to-harbor.cjs lifepacks/ana-satellite-flight/tasks/ana-satellite-flight --out .artifacts/lifepack/ana-satellite-flight.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/ana-satellite-flight/tasks/ana-satellite-flight --out .artifacts/lifepack/ana-satellite-flight.probe --probe --force

# 5. Run all 15 scripted verification paths + do-nothing locally
node scripts/lifepack/local-run.cjs .artifacts/lifepack/ana-satellite-flight --check

# 6. Run with real Harbor 0.27.0 + Docker (each trial starts from a fresh container reset)
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/ana-satellite-flight -a oracle
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/ana-satellite-flight -a nop
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/ana-satellite-flight.probe -a oracle
```

## Package layout

```text
lifepacks/ana-satellite-flight/
├── README.md
├── manifest.json
├── authoring/                          single sources (background-data.json, flights.cjs, sat-model.cjs, workspace.cjs, build.cjs, tests/)
├── tasks/ana-satellite-flight/
│   ├── task.toml
│   ├── instruction.md
│   ├── context/                        permissions.yaml, timeline.yaml, world.cjs, events/paleair/, user/{persona,goals,history,script}.json
│   ├── environment/                    Dockerfile, messaging/paleair.json, workspace/{meta.json,mail,calendar,messages,notes,files,contacts,paleair}
│   ├── solution/                       solve.sh, reference.cjs, variants.json
│   └── tests/                          test.sh, rubrics.yaml, rules.json, sat-model.cjs, hints.md, test_outcomes.cjs
└── demo/ana-satellite-flight/
    ├── story.md
    └── evidence/                       history-coverage.{json,md}, manifest.json, failure-analysis.md, runs/
```
