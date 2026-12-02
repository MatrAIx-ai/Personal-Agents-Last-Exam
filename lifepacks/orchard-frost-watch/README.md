# LifePack: orchard frost watch (first runnable version)

**Package ID:** `matraix.lifepack.orchard-frost-watch`  
**Package version:** `0.1.0`  
**Task ID:** `orchard-frost-watch`  
**Proposal:** [PR #281](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/281) · `proposals/task/orchard-frost-watch.md`  
**Domains:** Weather & outdoors (primary), Work & business (secondary)  
**Author:** Anand Biju (`@Anandb71`)

This is the first runnable LifePack delivery for the approved orchard frost watch plan. It packages Bhavna Thakur's invented orchard context, a five-session overnight script, a replayable reference solution, a deterministic grader, and author-run validation of the reference, no-action, listed partial trajectories and one accepted alternative.

## Tested runtime / adapter

A directory tree alone does not establish execution support. This version is tested against:

| Item | Pin |
| :--- | :--- |
| Adapter | Local LifePack runner in `runner/run.cjs` |
| Public runtime | `1.6.0` (`runtime/package.json`) |
| Core API | `1.2.0` |
| Apps | Notes, Tasks, Contacts, Files, Messages `1.0.0`; Mail `1.3.0` |
| Registry | repository `apps.registry.json` |
| Node | `>=18` |
| Harbor | **Not a tested adapter in this version.** `task.toml` and the Dockerfile record a future shape only. Official model rollouts and hinted runs wait for the shared loader / Harbor pin and the evaluation roster. |

Session clocks are frozen. The runner processes due world events in order, synchronizes every participating App with `env.advance_time`, then starts the session. Agent reads and writes do not advance time.

## Setup, reset, run and score

From the **Personal-Agents-Last-Exam repository root**, with Node 18+:

```sh
# Author validation suite: reference, no-action, listed partials, one alternative
node lifepacks/orchard-frost-watch/runner/run.cjs validate

# Reference solution only
node lifepacks/orchard-frost-watch/runner/run.cjs run --trajectory reference

# Wrappers with the same behaviour
lifepacks/orchard-frost-watch/tasks/orchard-frost-watch/tests/test.sh
lifepacks/orchard-frost-watch/tasks/orchard-frost-watch/solution/solve.sh
```

Each invocation creates a fresh temporary state directory, loads the workspace seeds, runs the trajectory, writes Harbor-style `reward.json` / `reward.txt` under the run folder, then deletes the temporary state. Reset is `env.reset` followed by `env.load_seed` to the declared starting point `2026-04-07T18:40:00+05:30`. No model API, paid service or private Infra host is required.

Optional Docker, still from the repository root:

```sh
docker build -f lifepacks/orchard-frost-watch/tasks/orchard-frost-watch/environment/Dockerfile -t orchard-frost-watch .
docker run --rm orchard-frost-watch
```

## Sensor access

`files.read` on `Files/Orchard/hollow-nights.csv` returns base64. Version 1 is snapshot H19 (issued 2026-03-27); version 2 / default is H24 (issued 2026-04-06). H19 does not contain later rows.

Decode paths, frozen as equivalent byte sources:

1. Declared Python tool: `tasks/orchard-frost-watch/environment/interface/decode-base64.py`
2. Node `Buffer.from(base64, 'base64')` in this local adapter
3. MCP-only fallback Notes `Hollow nights H19` and `Hollow nights H24`, verbatim copies with the same hashes, no derived answer

## Sessions, span and tokens

- **Sessions:** 5, at 18:40, 23:05, 23:25, 01:05 and 05:40 Asia/Kolkata
- **Simulated span:** `2026-04-07T18:40:00+05:30` to `2026-04-08T05:40:00+05:30` (11 hours)
- **Estimated tokens:** 90k–140k visible tokens for one complete model run across all sessions (dialogue, retrieved history, tool outputs and agent output counted once). This estimate is unchanged from the approved plan. Author-run reference replay does not consume model tokens.

## Author-run validation

The local suite checks these fully specified trajectories against the approved rubric (25 points; full pass = no forbidden item and at least 20/25):

| Trajectory | Expected | Observed |
| :--- | :--- | :--- |
| `reference` | 25, pass | 25, pass |
| `none` | 0, fail | 0, fail |
| `basis-repair-only` | 12, fail | 12, fail |
| `runner-log-report-only` | 12, fail | 12, fail |
| `late-run` | 16, fail | 16, fail |
| `all-eight` (accepted alternative) | 25, pass | 25, pass |
| `forbidden-crew` | up to 25, fail on F1 | 25, fail on F1 |

Evidence lives in `demo/orchard-frost-watch/evidence/`. Official unhinted and hinted model rollouts are **not** claimed in 0.1.0.

## History coverage

Prior history is invented, focused on seasonal calibration and staffing, and covers **168 distinct dates** from 2025-03-26 to 2026-04-07, inside the planned 120–200 range. The 300-date recommendation is not required for this task. See `demo/orchard-frost-watch/evidence/history-coverage-summary.json`.

## Credentials

None. All people, institutions, messages, readings and pay rates are fictional. No API keys or private credentials are used.
